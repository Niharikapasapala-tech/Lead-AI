from rest_framework import serializers
from .models import Conversation, ChatMessage, UserProfile


class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ("id", "role", "content", "created_at")
        read_only_fields = fields


class ConversationListSerializer(serializers.ModelSerializer):
    last_message = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ("id", "title", "created_at", "updated_at", "last_message")
        read_only_fields = fields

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


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ("user_id", "facts", "preferences", "memory_summary", "updated_at")
        read_only_fields = ("user_id", "updated_at")
