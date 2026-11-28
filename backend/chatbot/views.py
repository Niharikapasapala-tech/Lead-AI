import logging

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Conversation, UserProfile
from .serializers import (
    ChatSendMessageSerializer,
    ConversationCreateUpdateSerializer,
    ConversationDetailSerializer,
    ConversationListSerializer,
    UserProfileSerializer,
)
from .services import (
    process_chat_message,
    remember_user_info,
    get_or_create_user_profile,
)
from .throttling import AIChatThrottle, ConversationThrottle

logger = logging.getLogger(__name__)


class ChatbotHealthCheckView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(
            {
                "success": True,
                "message": "AI Chatbot Backend is running successfully",
                "data": {
                    "application": "AI Chatbot",
                    "engine": "LangGraph + PostgreSQL Checkpointer",
                    "backend": "Django",
                    "status": "healthy",
                },
            },
            status=status.HTTP_200_OK,
        )


class ConversationListCreateView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]

    @extend_schema(responses={200: ConversationListSerializer(many=True)})
    def get(self, request):
        user_id = str(request.user.id)
        conversations = Conversation.objects.filter(user_id=user_id).order_by("-updated_at")
        serializer = ConversationListSerializer(conversations, many=True)
        return Response({
            "success": True,
            "data": serializer.data,
        }, status=status.HTTP_200_OK)

    @extend_schema(
        request=ConversationCreateUpdateSerializer,
        responses={201: ConversationDetailSerializer},
    )
    def post(self, request):
        user_id = str(request.user.id)
        serializer = ConversationCreateUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        title = serializer.validated_data.get("title") or "New Conversation"
        conversation = Conversation.objects.create(
            user_id=user_id,
            title=title,
        )
        return Response({
            "success": True,
            "data": ConversationDetailSerializer(conversation).data,
        }, status=status.HTTP_201_CREATED)


class ConversationDetailView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]

    def get_object(self, conversation_id, user_id):
        try:
            return Conversation.objects.get(id=conversation_id, user_id=user_id)
        except Conversation.DoesNotExist:
            return None

    @extend_schema(responses={200: ConversationDetailSerializer})
    def get(self, request, conversation_id):
        user_id = str(request.user.id)
        conversation = self.get_object(conversation_id, user_id)
        if not conversation:
            return Response(
                {"success": False, "message": "Conversation not found"},
                status=status.HTTP_404_NOT_FOUND,
            )

        return Response({
            "success": True,
            "data": ConversationDetailSerializer(conversation).data,
        }, status=status.HTTP_200_OK)

    @extend_schema(
        request=ConversationCreateUpdateSerializer,
        responses={200: ConversationDetailSerializer},
    )
    def patch(self, request, conversation_id):
        user_id = str(request.user.id)
        conversation = self.get_object(conversation_id, user_id)
        if not conversation:
            return Response(
                {"success": False, "message": "Conversation not found"},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = ConversationCreateUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        title = serializer.validated_data.get("title")
        if title:
            conversation.title = title
            conversation.save(update_fields=["title", "updated_at"])

        return Response({
            "success": True,
            "data": ConversationDetailSerializer(conversation).data,
        }, status=status.HTTP_200_OK)

    def delete(self, request, conversation_id):
        user_id = str(request.user.id)
        conversation = self.get_object(conversation_id, user_id)
        if not conversation:
            return Response(
                {"success": False, "message": "Conversation not found"},
                status=status.HTTP_404_NOT_FOUND,
            )

        conversation.delete()
        return Response({
            "success": True,
            "message": "Conversation deleted successfully",
        }, status=status.HTTP_200_OK)


class ChatAPIView(APIView):
    """
    Primary endpoint for chatting with persistent LangGraph memory.
    """
    permission_classes = [IsAuthenticated]
    throttle_classes = [AIChatThrottle]

    @extend_schema(
        request=ChatSendMessageSerializer,
        responses={200: None},
    )
    def post(self, request):
        serializer = ChatSendMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_id = str(request.user.id)
        message = serializer.validated_data["message"]
        conversation_id = serializer.validated_data.get("conversation_id")

        try:
            conversation, ai_msg, ai_response, extracted_facts = process_chat_message(
                user_id=user_id,
                message=message,
                conversation_id=str(conversation_id) if conversation_id else None,
            )

            return Response({
                "success": True,
                "message": "AI response generated successfully",
                "data": {
                    "conversation_id": str(conversation.id),
                    "conversation_title": conversation.title,
                    "user_message": message,
                    "assistant_response": ai_response,
                    "created_at": ai_msg.created_at,
                    "extracted_facts": extracted_facts,
                },
            }, status=status.HTTP_200_OK)

        except ValueError as err:
            logger.warning("Invalid chat request from user %s: %s", user_id, err)
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception as err:
            logger.exception("Error processing chat message with LangGraph: %s", err)
            return Response(
                {
                    "success": False,
                    "message": "An error occurred while generating the AI response. Please try again.",
                    "details": str(err),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class UserProfileView(APIView):
    """
    Get or update the logged-in user's cross-conversation memory profile.
    Stored facts/preferences are injected into the AI system prompt on every
    chat turn, so the assistant remembers the user across all conversations.
    """
    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]

    @extend_schema(responses={200: UserProfileSerializer})
    def get(self, request):
        user_id = str(request.user.id)
        profile = get_or_create_user_profile(user_id)
        return Response({
            "success": True,
            "data": UserProfileSerializer(profile).data,
        }, status=status.HTTP_200_OK)

    @extend_schema(
        request=UserProfileSerializer,
        responses={200: UserProfileSerializer},
    )
    def patch(self, request):
        user_id = str(request.user.id)
        profile = get_or_create_user_profile(user_id)

        serializer = UserProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        # Keep the structured fields in sync with the serialized payload.
        remember_user_info(
            user_id,
            facts=serializer.validated_data.get("facts"),
            preferences=serializer.validated_data.get("preferences"),
            memory_summary=serializer.validated_data.get("memory_summary"),
        )

        profile.refresh_from_db()
        return Response({
            "success": True,
            "data": UserProfileSerializer(profile).data,
        }, status=status.HTTP_200_OK)
