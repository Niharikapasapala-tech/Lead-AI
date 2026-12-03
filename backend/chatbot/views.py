import json
import logging
import os
import uuid
from pathlib import Path

from django.conf import settings
from django.db.models import Count, Sum
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from django.http import StreamingHttpResponse
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.renderers import BaseRenderer, JSONRenderer
from rest_framework.response import Response
from rest_framework.views import APIView

from .lead_actions import (
    AIProviderError,
    LeadNotFound,
    draft_email,
    load_lead,
    summarize_lead,
)
from .attachments import extract_text, UnsupportedAttachment
from .models import ChatMessage, Conversation, UploadedDocument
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
    prepare_turn,
    finish_turn,
    stream_turn_events,
    ConversationNotFound,
    DailyQuotaExceeded,
    enforce_daily_quota,
    delete_conversation,
    delete_document,
)
from .throttling import AIChatThrottle, ConversationThrottle
from .document_rag import index_document_chunks

logger = logging.getLogger(__name__)


def _map_provider_error(err: Exception):
    """Map an LLM/provider exception to a safe (status, message) tuple.

    Never returns the raw exception text to the client.
    """
    try:
        from openai import APITimeoutError, RateLimitError
    except Exception:  # noqa: BLE001 - openai not available
        return status.HTTP_502_BAD_GATEWAY, "The AI service failed."

    if isinstance(err, RateLimitError):
        return status.HTTP_429_TOO_MANY_REQUESTS, (
            "The AI service is busy, please try again in a minute."
        )
    if isinstance(err, APITimeoutError):
        return status.HTTP_504_GATEWAY_TIMEOUT, "The AI took too long to answer."
    # A few provider errors surface as generic APIStatusError with a status_code.
    status_code = getattr(err, "status_code", None)
    if status_code == 429:
        return status.HTTP_429_TOO_MANY_REQUESTS, (
            "The AI service is busy, please try again in a minute."
        )
    return status.HTTP_502_BAD_GATEWAY, "The AI service failed."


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

        delete_conversation(conversation)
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
        attachment_name = serializer.validated_data.get("attachment_name", "")
        attachment_text = serializer.validated_data.get("attachment_text", "")

        try:
            enforce_daily_quota(user_id)
        except DailyQuotaExceeded as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        try:
            conversation, ai_msg, ai_response, extracted_facts = process_chat_message(
                user_id=user_id,
                message=message,
                conversation_id=str(conversation_id) if conversation_id else None,
                attachment_name=attachment_name,
                attachment_text=attachment_text,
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
        except ConversationNotFound as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_404_NOT_FOUND,
            )
        except Exception as err:
            logger.exception("Error processing chat message with LangGraph: %s", err)
            code, message = _map_provider_error(err)
            return Response(
                {"success": False, "message": message},
                status=code,
            )


def _sse_event(name: str, payload: dict) -> str:
    return f"event: {name}\ndata: {json.dumps(payload)}\n\n"


class EventStreamRenderer(BaseRenderer):
    """DRF renderer so ``Accept: text/event-stream`` passes content negotiation.

    The streaming view returns a ``StreamingHttpResponse`` directly, so this is
    only used to render non-streaming error responses; those are JSON-encoded.
    """

    media_type = "text/event-stream"
    format = "event-stream"
    charset = None

    def render(self, data, accepted_media_type=None, renderer_context=None):
        if isinstance(data, (bytes, str)):
            return data
        return json.dumps(data)


class ChatStreamAPIView(APIView):
    """
    Streaming chat endpoint. Returns a text/event-stream of `meta`, `token`,
    `tool`, `done` and (on failure) `error` events.
    """
    permission_classes = [IsAuthenticated]
    throttle_classes = [AIChatThrottle]
    renderer_classes = [EventStreamRenderer, JSONRenderer]

    @extend_schema(request=ChatSendMessageSerializer, responses={200: None})
    def post(self, request):
        serializer = ChatSendMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_id = str(request.user.id)
        message = serializer.validated_data["message"]
        conversation_id = serializer.validated_data.get("conversation_id")
        attachment_name = serializer.validated_data.get("attachment_name", "")
        attachment_text = serializer.validated_data.get("attachment_text", "")

        try:
            enforce_daily_quota(user_id)
        except DailyQuotaExceeded as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        try:
            conversation, user_context, llm_message = prepare_turn(
                user_id, message, conversation_id, attachment_name, attachment_text
            )
        except ConversationNotFound as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_404_NOT_FOUND,
            )
        except ValueError as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        def generator():
            usage: dict = {}
            chunks = []
            try:
                yield _sse_event(
                    "meta",
                    {
                        "conversation_id": str(conversation.id),
                        "conversation_title": conversation.title,
                    },
                )
                for kind, payload in stream_turn_events(
                    conversation, llm_message, user_context, user_id, usage
                ):
                    if kind == "token":
                        chunks.append(payload)
                        yield _sse_event("token", {"text": payload})
                    elif kind == "tool":
                        yield _sse_event("tool", {"name": payload})
                full_text = "".join(chunks).strip()
                ai_msg, _facts = finish_turn(
                    conversation, user_id, llm_message, full_text, usage
                )
                yield _sse_event("done", {"message_id": str(ai_msg.id)})
            except Exception as err:  # noqa: BLE001
                logger.exception("Streaming chat failed for user %s: %s", user_id, err)
                _code, safe_message = _map_provider_error(err)
                yield _sse_event("error", {"message": safe_message})

        response = StreamingHttpResponse(
            generator(), content_type="text/event-stream"
        )
        response["Cache-Control"] = "no-cache"
        response["X-Accel-Buffering"] = "no"
        return response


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


class LeadSummaryView(APIView):
    """POST /api/v1/chatbot/leads/{lead_id}/summary/ — AI lead summary."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [AIChatThrottle]

    @extend_schema(request=None, responses={200: None})
    def post(self, request, lead_id):
        user_id = str(request.user.id)
        try:
            lead = load_lead(lead_id, user_id)
        except LeadNotFound as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            data = summarize_lead(lead)
        except ValueError as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except AIProviderError as err:
            logger.warning("Lead summary AI error for %s: %s", lead_id, err)
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except Exception as err:  # noqa: BLE001
            logger.exception("Lead summary failed for %s: %s", lead_id, err)
            return Response(
                {"success": False, "message": "The AI service failed."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {"success": True, "data": data},
            status=status.HTTP_200_OK,
        )


class UsageView(APIView):
    """GET /api/v1/chatbot/usage/ — the caller's token usage, by model.

    Returns today's and all-time totals of messages, prompt tokens and
    completion tokens, grouped by model.
    """

    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]

    @extend_schema(responses={200: None})
    def get(self, request):
        user_id = str(request.user.id)
        today = timezone.now().date()

        base = ChatMessage.objects.filter(
            conversation__user_id=user_id, role="assistant"
        )

        def _aggregate(qs):
            rows = (
                qs.values("model")
                .annotate(
                    messages=Count("id"),
                    prompt_tokens=Sum("prompt_tokens"),
                    completion_tokens=Sum("completion_tokens"),
                )
                .order_by("model")
            )
            return [
                {
                    "model": row["model"] or "",
                    "messages": row["messages"],
                    "prompt_tokens": row["prompt_tokens"] or 0,
                    "completion_tokens": row["completion_tokens"] or 0,
                }
                for row in rows
            ]

        return Response(
            {
                "success": True,
                "data": {
                    "today": _aggregate(base.filter(created_at__date=today)),
                    "all_time": _aggregate(base),
                },
            },
            status=status.HTTP_200_OK,
        )


class LeadDraftEmailView(APIView):
    """POST /api/v1/chatbot/leads/{lead_id}/draft-email/ — AI email draft."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [AIChatThrottle]

    @extend_schema(request=None, responses={200: None})
    def post(self, request, lead_id):
        user_id = str(request.user.id)
        try:
            lead = load_lead(lead_id, user_id)
        except LeadNotFound as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_404_NOT_FOUND,
            )

        tone = request.data.get("tone") or "friendly"
        goal = request.data.get("goal") or ""

        try:
            data = draft_email(lead, tone=tone, goal=goal)
        except ValueError as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except AIProviderError as err:
            logger.warning("Draft email AI error for %s: %s", lead_id, err)
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except Exception as err:  # noqa: BLE001
            logger.exception("Draft email failed for %s: %s", lead_id, err)
            return Response(
                {"success": False, "message": "The AI service failed."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {"success": True, "data": data},
            status=status.HTTP_200_OK,
        )


class ChatAttachmentUploadView(APIView):
    """POST /api/v1/chatbot/upload/ — extract text from an uploaded file.

    Accepts multipart form data with a ``file`` field and returns the extracted
    plain text (truncated) so the frontend can attach it to the next chat
    message. Supports text files, PDF and DOCX.
    """

    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]

    @extend_schema(request=None, responses={200: None})
    def post(self, request):
        upload = request.FILES.get("file")
        if not upload:
            return Response(
                {"success": False, "message": "No file was uploaded."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            text = extract_text(upload.name, upload.read())
        except UnsupportedAttachment as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception as err:  # noqa: BLE001
            logger.exception("Attachment extraction failed: %s", err)
            return Response(
                {"success": False, "message": "Could not read the file."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Save file to MEDIA_ROOT
        user_id = str(request.user.id)
        media_root = Path(settings.MEDIA_ROOT)
        user_dir = media_root / "chat_attachments" / user_id
        user_dir.mkdir(parents=True, exist_ok=True)

        # Generate unique filename to avoid collisions
        file_ext = Path(upload.name).suffix
        unique_filename = f"{uuid.uuid4().hex}{file_ext}"
        file_path = user_dir / unique_filename

        with open(file_path, "wb") as f:
            f.write(upload.read())

        # Create UploadedDocument record
        relative_path = file_path.relative_to(media_root)
        document = UploadedDocument.objects.create(
            user_id=user_id,
            filename=upload.name,
            content_type=getattr(upload, "content_type", ""),
            file_path=str(relative_path),
            text=text,
        )

        # Index document chunks synchronously
        try:
            chunk_count = index_document_chunks(document)
        except Exception as err:  # noqa: BLE001
            logger.exception("Failed to index document %s: %s", document.id, err)
            chunk_count = 0

        return Response(
            {
                "success": True,
                "data": {
                    "document_id": str(document.id),
                    "filename": upload.name,
                    "content_type": getattr(upload, "content_type", ""),
                    "text": text,
                    "chunk_count": chunk_count,
                },
            },
            status=status.HTTP_200_OK,
        )


class DocumentDeleteView(APIView):
    """DELETE /api/v1/chatbot/documents/{document_id}/ — delete an uploaded document."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]

    def delete(self, request, document_id):
        user_id = str(request.user.id)
        try:
            document = UploadedDocument.objects.get(id=document_id, user_id=user_id)
        except UploadedDocument.DoesNotExist:
            return Response(
                {"success": False, "message": "Document not found"},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            delete_document(document)
        except Exception as err:  # noqa: BLE001
            logger.exception("Failed to delete document %s: %s", document_id, err)
            return Response(
                {"success": False, "message": "Failed to delete document"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {"success": True, "message": "Document deleted successfully"},
            status=status.HTTP_200_OK,
        )
