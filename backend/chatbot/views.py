import logging

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Conversation
from .serializers import (
    ChatSendMessageSerializer,
    ConversationCreateUpdateSerializer,
    ConversationDetailSerializer,
    ConversationListSerializer,
)
from .services import process_chat_message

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
            conversation, ai_msg, ai_response = process_chat_message(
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
