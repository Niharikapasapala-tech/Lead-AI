import json
import logging
import uuid

from django.db.models import Count, Sum
from django.http import StreamingHttpResponse
from django.utils import timezone
from drf_spectacular.utils import OpenApiExample, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.renderers import BaseRenderer, JSONRenderer
from rest_framework.response import Response
from rest_framework.views import APIView

from .attachments import (
    AttachmentTooLarge,
    UnsupportedAttachment,
    extract_text,
    sanitize_filename,
    validate_extension,
    validate_size,
)
from .document_rag import index_document_chunks
from .lead_actions import (
    AIProviderError,
    LeadNotFound,
    draft_email,
    load_lead,
    summarize_lead,
)
from .models import ChatMessage, Conversation, UploadedDocument
from .serializers import (
    ChatResponseSerializer,
    ChatSendMessageSerializer,
    ConversationCreateUpdateSerializer,
    ConversationDetailSerializer,
    ConversationListSerializer,
    DraftEmailRequestSerializer,
    DraftEmailResponseSerializer,
    ErrorResponseSerializer,
    HealthDataSerializer,
    LeadSummaryResponseSerializer,
    MessageOnlyResponseSerializer,
    UploadRequestSerializer,
    UploadResponseSerializer,
    UsageResponseSerializer,
    UserProfileSerializer,
    envelope_serializer,
)
from .services import (
    ConversationNotFound,
    DailyQuotaExceeded,
    delete_conversation,
    delete_document,
    enforce_daily_quota,
    finish_turn,
    get_or_create_user_profile,
    prepare_turn,
    process_chat_message,
    remember_user_info,
    stream_turn_events,
)
from .storage import upload_document
from .throttling import AIChatThrottle, ConversationThrottle

logger = logging.getLogger(__name__)


def _err_resp(status_code: int, description: str, name: str, message: str) -> OpenApiResponse:
    return OpenApiResponse(
        response=ErrorResponseSerializer,
        description=description,
        examples=[
            OpenApiExample(
                name,
                value={"success": False, "message": message},
                response_only=True,
                status_codes=[str(status_code)],
            )
        ],
    )


AI_ERROR_RESPONSES = {
    400: _err_resp(400, "Invalid request payload or unsupported file.", "BadRequestExample", "Invalid input."),
    404: _err_resp(404, "Requested resource was not found for this user.", "NotFoundExample", "Resource not found."),
    429: _err_resp(429, "Rate limit or daily AI message quota exceeded.", "RateLimitExample", "The AI service is busy, please try again in a minute."),
    502: _err_resp(502, "Upstream AI provider failed or returned invalid output.", "BadGatewayExample", "The AI service failed."),
    504: _err_resp(504, "Upstream AI provider timed out.", "GatewayTimeoutExample", "The AI took too long to answer."),
}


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
    status_code = getattr(err, "status_code", None)
    if status_code == 429:
        return status.HTTP_429_TOO_MANY_REQUESTS, (
            "The AI service is busy, please try again in a minute."
        )
    return status.HTTP_502_BAD_GATEWAY, "The AI service failed."


class ChatbotHealthCheckView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        tags=["AI"],
        summary="Chatbot health check",
        responses={200: envelope_serializer("ChatbotHealthEnvelope", HealthDataSerializer())},
    )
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

    @extend_schema(
        tags=["AI"],
        summary="List user conversations",
        responses={
            200: envelope_serializer(
                "ConversationListEnvelope",
                ConversationListSerializer(many=True),
            ),
            429: AI_ERROR_RESPONSES[429],
        },
    )
    def get(self, request):
        user_id = str(request.user.id)
        conversations = Conversation.objects.filter(user_id=user_id).order_by("-updated_at")
        serializer = ConversationListSerializer(conversations, many=True)
        return Response({
            "success": True,
            "data": serializer.data,
        }, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["AI"],
        summary="Create a new conversation",
        request=ConversationCreateUpdateSerializer,
        responses={
            201: envelope_serializer(
                "ConversationCreateEnvelope",
                ConversationDetailSerializer(),
            ),
            400: AI_ERROR_RESPONSES[400],
            429: AI_ERROR_RESPONSES[429],
        },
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

    @extend_schema(
        tags=["AI"],
        summary="Get conversation details and messages",
        responses={
            200: envelope_serializer(
                "ConversationDetailEnvelope",
                ConversationDetailSerializer(),
            ),
            404: AI_ERROR_RESPONSES[404],
            429: AI_ERROR_RESPONSES[429],
        },
    )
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
        tags=["AI"],
        summary="Rename conversation",
        request=ConversationCreateUpdateSerializer,
        responses={
            200: envelope_serializer(
                "ConversationRenameEnvelope",
                ConversationDetailSerializer(),
            ),
            400: AI_ERROR_RESPONSES[400],
            404: AI_ERROR_RESPONSES[404],
            429: AI_ERROR_RESPONSES[429],
        },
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

    @extend_schema(
        tags=["AI"],
        summary="Delete conversation",
        responses={
            200: MessageOnlyResponseSerializer,
            404: AI_ERROR_RESPONSES[404],
            429: AI_ERROR_RESPONSES[429],
        },
    )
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
        tags=["AI"],
        summary="Send a chat message",
        request=ChatSendMessageSerializer,
        responses={
            200: OpenApiResponse(
                response=envelope_serializer("ChatResponseEnvelope", ChatResponseSerializer()),
                examples=[
                    OpenApiExample(
                        "ChatSuccess",
                        value={
                            "success": True,
                            "data": {
                                "conversation_id": "a1b2c3d4-1111-2222-3333-444455556666",
                                "conversation_title": "Which of my leads are hot?",
                                "user_message": "Which of my leads are hot?",
                                "assistant_response": "You have 2 hot leads: LEAD-0001 and LEAD-0002.",
                                "created_at": "2026-12-07T10:00:00Z",
                                "extracted_facts": {},
                            },
                        },
                        response_only=True,
                        status_codes=["200"],
                    )
                ],
            ),
            **AI_ERROR_RESPONSES,
        },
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

    @extend_schema(
        tags=["AI"],
        summary="Stream a chat response (SSE)",
        description=(
            "Streams Server-Sent Events (`text/event-stream`) for a chat turn.\n\n"
            "### Event Types\n"
            "- `meta`: Initial conversation metadata (`{\"conversation_id\", \"conversation_title\"}`).\n"
            "- `tool`: Emitted when a lead tool is invoked (`{\"name\": \"search_leads\"}`).\n"
            "- `token`: Assistant response text chunk (`{\"text\": \"...\"}`).\n"
            "- `done`: Final event once persisted (`{\"message_id\": \"...\"}`).\n"
            "- `error`: Emitted if generation fails (`{\"message\": \"...\"}`).\n\n"
            "### Example Stream\n"
            "```text\n"
            "event: meta\n"
            "data: {\"conversation_id\": \"a1b2c3d4-...\", \"conversation_title\": \"Hot leads\"}\n\n"
            "event: tool\n"
            "data: {\"name\": \"search_leads\"}\n\n"
            "event: token\n"
            "data: {\"text\": \"You have 2 hot leads.\"}\n\n"
            "event: done\n"
            "data: {\"message_id\": \"f9e8d7c6-...\"}\n"
            "```"
        ),
        request=ChatSendMessageSerializer,
        responses={
            200: OpenApiResponse(
                description="Server-Sent Events (`text/event-stream`) stream.",
                examples=[
                    OpenApiExample(
                        "SSEStreamExample",
                        value=(
                            'event: meta\ndata: {"conversation_id": "a1b2c3d4-1111-2222-3333-444455556666", '
                            '"conversation_title": "Hot leads"}\n\n'
                            'event: tool\ndata: {"name": "search_leads"}\n\n'
                            'event: token\ndata: {"text": "You have 2 hot leads."}\n\n'
                            'event: done\ndata: {"message_id": "f9e8d7c6-1111-2222-3333-444455556666"}\n\n'
                        ),
                        response_only=True,
                        media_type="text/event-stream",
                    )
                ],
            ),
            **AI_ERROR_RESPONSES,
        },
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
    """
    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]

    @extend_schema(
        tags=["AI"],
        summary="Get user AI memory profile",
        responses={
            200: envelope_serializer("UserProfileEnvelope", UserProfileSerializer()),
            429: AI_ERROR_RESPONSES[429],
        },
    )
    def get(self, request):
        user_id = str(request.user.id)
        profile = get_or_create_user_profile(user_id)
        return Response({
            "success": True,
            "data": UserProfileSerializer(profile).data,
        }, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["AI"],
        summary="Update user AI memory profile",
        request=UserProfileSerializer,
        responses={
            200: envelope_serializer("UserProfileUpdateEnvelope", UserProfileSerializer()),
            400: AI_ERROR_RESPONSES[400],
            429: AI_ERROR_RESPONSES[429],
        },
    )
    def patch(self, request):
        user_id = str(request.user.id)
        profile = get_or_create_user_profile(user_id)

        serializer = UserProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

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

    @extend_schema(
        tags=["AI"],
        summary="Generate an AI summary for a lead",
        request=None,
        responses={
            200: OpenApiResponse(
                response=envelope_serializer("LeadSummaryEnvelope", LeadSummaryResponseSerializer()),
                examples=[
                    OpenApiExample(
                        "LeadSummarySuccess",
                        value={
                            "success": True,
                            "data": {
                                "summary": "Hot enterprise lead interested in solar package.",
                                "next_step": "Schedule a 30-minute discovery call tomorrow.",
                                "urgency": "High",
                                "sentiment": "Positive",
                            },
                        },
                        response_only=True,
                        status_codes=["200"],
                    )
                ],
            ),
            **AI_ERROR_RESPONSES,
        },
    )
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
            code, msg = _map_provider_error(err)
            return Response(
                {"success": False, "message": msg},
                status=code,
            )

        return Response(
            {"success": True, "data": data},
            status=status.HTTP_200_OK,
        )


class UsageView(APIView):
    """GET /api/v1/chatbot/usage/ — the caller's token usage, by model."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]

    @extend_schema(
        tags=["AI"],
        summary="Get AI token usage for current user",
        responses={
            200: OpenApiResponse(
                response=envelope_serializer("UsageEnvelope", UsageResponseSerializer()),
                examples=[
                    OpenApiExample(
                        "UsageSuccess",
                        value={
                            "success": True,
                            "data": {
                                "today": [
                                    {
                                        "model": "openai/gpt-4o-mini",
                                        "messages": 4,
                                        "prompt_tokens": 1200,
                                        "completion_tokens": 350,
                                    }
                                ],
                                "all_time": [
                                    {
                                        "model": "openai/gpt-4o-mini",
                                        "messages": 22,
                                        "prompt_tokens": 8400,
                                        "completion_tokens": 2100,
                                    }
                                ],
                            },
                        },
                        response_only=True,
                        status_codes=["200"],
                    )
                ],
            ),
            429: AI_ERROR_RESPONSES[429],
        },
    )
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

    @extend_schema(
        tags=["AI"],
        summary="Draft an outreach email for a lead",
        request=DraftEmailRequestSerializer,
        responses={
            200: OpenApiResponse(
                response=envelope_serializer("DraftEmailEnvelope", DraftEmailResponseSerializer()),
                examples=[
                    OpenApiExample(
                        "DraftEmailSuccess",
                        value={
                            "success": True,
                            "data": {
                                "subject": "Quick demo for Acme Corp?",
                                "body": "Hi Alice, I'd love to schedule a brief demo this week.",
                            },
                        },
                        response_only=True,
                        status_codes=["200"],
                    )
                ],
            ),
            **AI_ERROR_RESPONSES,
        },
    )
    def post(self, request, lead_id):
        user_id = str(request.user.id)
        try:
            lead = load_lead(lead_id, user_id)
        except LeadNotFound as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = DraftEmailRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tone = serializer.validated_data["tone"]
        goal = serializer.validated_data["goal"]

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
            code, msg = _map_provider_error(err)
            return Response(
                {"success": False, "message": msg},
                status=code,
            )

        return Response(
            {"success": True, "data": data},
            status=status.HTTP_200_OK,
        )


class ChatAttachmentUploadView(APIView):
    """POST /api/v1/chatbot/upload/ — validate, extract text, store, and index a file."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ConversationThrottle]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(
        tags=["AI"],
        summary="Upload and index a document for chat RAG",
        request=UploadRequestSerializer,
        responses={
            200: OpenApiResponse(
                response=envelope_serializer("UploadEnvelope", UploadResponseSerializer()),
                examples=[
                    OpenApiExample(
                        "UploadSuccess",
                        value={
                            "success": True,
                            "data": {
                                "document_id": "d4e5f6a7-1111-2222-3333-444455556666",
                                "filename": "proposal.pdf",
                                "content_type": "application/pdf",
                                "chunk_count": 3,
                                "text": "Proposal overview...",
                            },
                        },
                        response_only=True,
                        status_codes=["200"],
                    )
                ],
            ),
            400: AI_ERROR_RESPONSES[400],
            429: AI_ERROR_RESPONSES[429],
        },
    )
    def post(self, request):
        serializer = UploadRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"success": False, "message": "No file was uploaded."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        upload = serializer.validated_data["file"]

        # 1. Check size before reading bytes into memory.
        try:
            validate_size(getattr(upload, "size", None))
        except AttachmentTooLarge as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 2. Check lowercased file extension before reading.
        safe_filename = sanitize_filename(upload.name)
        try:
            ext = validate_extension(safe_filename)
        except UnsupportedAttachment as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 3. Read bytes once, validate magic bytes & extract text.
        data = upload.read()
        try:
            text = extract_text(safe_filename, data)
        except AttachmentTooLarge as err:
            return Response(
                {"success": False, "message": str(err)},
                status=status.HTTP_400_BAD_REQUEST,
            )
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

        # 4. Store bytes using a UUID key (never the uploaded filename).
        user_id = str(request.user.id)
        content_type = getattr(upload, "content_type", "") or ""
        storage_key = f"{uuid.uuid4().hex}{ext}"
        stored_path = upload_document(user_id, storage_key, data, content_type)

        # 5. Persist DB record with sanitized original filename.
        document = UploadedDocument.objects.create(
            user_id=user_id,
            filename=safe_filename,
            content_type=content_type,
            file_path=stored_path,
            text=text,
        )

        # 6. Index document chunks synchronously.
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
                    "filename": safe_filename,
                    "content_type": content_type,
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

    @extend_schema(
        tags=["AI"],
        summary="Delete an uploaded document",
        responses={
            200: MessageOnlyResponseSerializer,
            404: AI_ERROR_RESPONSES[404],
            429: AI_ERROR_RESPONSES[429],
        },
    )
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
