from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field, inline_serializer

from .models import Conversation, ChatMessage, UserProfile


def envelope_serializer(name: str, data_field):
    """Wrap a serializer or field in the standard { success, data } envelope."""
    return inline_serializer(
        name=name,
        fields={
            "success": serializers.BooleanField(default=True),
            "data": data_field,
        },
    )


class ErrorResponseSerializer(serializers.Serializer):
    success = serializers.BooleanField(default=False)
    message = serializers.CharField()


class MessageOnlyResponseSerializer(serializers.Serializer):
    success = serializers.BooleanField(default=True)
    message = serializers.CharField()


class HealthDataSerializer(serializers.Serializer):
    application = serializers.CharField()
    engine = serializers.CharField()
    backend = serializers.CharField()
    status = serializers.CharField()


class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ("id", "role", "content", "created_at")
        read_only_fields = fields


class LastMessagePreviewSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    role = serializers.CharField()
    content = serializers.CharField()
    created_at = serializers.DateTimeField()


class ConversationListSerializer(serializers.ModelSerializer):
    last_message = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ("id", "title", "created_at", "updated_at", "last_message")
        read_only_fields = fields

    @extend_schema_field(LastMessagePreviewSerializer(allow_null=True))
    def get_last_message(self, obj):
        last = obj.messages.order_by("-created_at").first()
        if last:
            return {
                "id": str(last.id),
                "role": last.role,
                "content": last.content[:100],
                "created_at": last.created_at,
            }
        return None


class ConversationDetailSerializer(serializers.ModelSerializer):
    messages = ChatMessageSerializer(many=True, read_only=True)

    class Meta:
        model = Conversation
        fields = ("id", "title", "created_at", "updated_at", "messages")
        read_only_fields = ("id", "created_at", "updated_at", "messages")


class ConversationCreateUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255,
        trim_whitespace=True,
        default="New Conversation",
    )


class ChatSendMessageSerializer(serializers.Serializer):
    conversation_id = serializers.UUIDField(
        required=False,
        allow_null=True,
        help_text="UUID of an existing conversation thread. Omit to start a new conversation.",
    )
    message = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=4000,
        trim_whitespace=True,
    )
    attachment_name = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255,
        help_text="Original filename of an attached file (optional).",
    )
    attachment_text = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=20000,
        help_text="Extracted text of the attached file, used as LLM context (optional).",
    )


class ChatResponseSerializer(serializers.Serializer):
    conversation_id = serializers.UUIDField()
    conversation_title = serializers.CharField()
    user_message = serializers.CharField()
    assistant_response = serializers.CharField()
    created_at = serializers.DateTimeField()
    extracted_facts = serializers.DictField(
        child=serializers.CharField(),
        required=False,
    )


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ("user_id", "facts", "preferences", "memory_summary", "updated_at")
        read_only_fields = ("user_id", "updated_at")


class LeadSummaryResponseSerializer(serializers.Serializer):
    summary = serializers.CharField()
    next_step = serializers.CharField()
    urgency = serializers.ChoiceField(choices=("High", "Medium", "Low"))
    sentiment = serializers.ChoiceField(choices=("Positive", "Neutral", "Negative"))


class DraftEmailRequestSerializer(serializers.Serializer):
    tone = serializers.ChoiceField(
        choices=("friendly", "formal", "short"),
        required=False,
        default="friendly",
    )
    goal = serializers.CharField(
        max_length=200,
        required=False,
        allow_blank=True,
        default="",
        trim_whitespace=True,
    )


class DraftEmailResponseSerializer(serializers.Serializer):
    subject = serializers.CharField()
    body = serializers.CharField()


class UploadRequestSerializer(serializers.Serializer):
    file = serializers.FileField(
        required=True,
        help_text="File to upload (.pdf, .docx, .txt, .md, .csv; max 5 MB).",
    )


class UploadResponseSerializer(serializers.Serializer):
    document_id = serializers.UUIDField()
    filename = serializers.CharField()
    content_type = serializers.CharField(allow_blank=True)
    chunk_count = serializers.IntegerField(min_value=0)
    text = serializers.CharField(help_text="Extracted text preview (up to MAX_TEXT_LEN).")


class UsageModelItemSerializer(serializers.Serializer):
    model = serializers.CharField(allow_blank=True)
    messages = serializers.IntegerField(min_value=0)
    prompt_tokens = serializers.IntegerField(min_value=0)
    completion_tokens = serializers.IntegerField(min_value=0)


class UsageResponseSerializer(serializers.Serializer):
    today = UsageModelItemSerializer(many=True)
    all_time = UsageModelItemSerializer(many=True)
