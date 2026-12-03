import uuid
from django.db import models
from django.conf import settings


class Conversation(models.Model):
    """
    Represents a conversation session for a logged-in user.
    The primary key UUID serves as the LangGraph thread_id.
    """
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )
    user_id = models.CharField(
        max_length=255,
        db_index=True,
        help_text="Clerk user ID who owns this conversation",
    )
    title = models.CharField(
        max_length=255,
        default="New Conversation",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        db_table = "chatbot_conversations"
        ordering = ["-updated_at"]

    def __str__(self):
        return f"{self.title} ({self.id})"


class UserProfile(models.Model):
    """
    Cross-conversation memory for a logged-in user (Clerk user_id).

    Instead of parsing free-text with regex, user information is stored
    here as structured facts/preferences plus an optional running summary.
    The AI assistant loads this profile and injects it into the system
    prompt on every turn, so it remembers the user across all of their
    conversations (not just within a single LangGraph thread).
    """
    user_id = models.CharField(
        max_length=255,
        unique=True,
        db_index=True,
        help_text="Clerk user ID who owns this profile",
    )
    facts = models.JSONField(
        default=dict,
        blank=True,
        help_text="Key-value facts remembered about the user (e.g. company, industry, role).",
    )
    preferences = models.JSONField(
        default=dict,
        blank=True,
        help_text="User preferences (e.g. tone, language, outreach style).",
    )
    memory_summary = models.TextField(
        blank=True,
        help_text="Running natural-language summary of what the user has shared.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "chatbot_user_profiles"

    def __str__(self):
        return f"UserProfile({self.user_id})"


class ChatMessage(models.Model):
    """
    Individual message records in a conversation.
    Mirrored with LangGraph checkpoints for fast querying & UI rendering.
    """
    ROLE_CHOICES = (
        ("user", "User"),
        ("assistant", "Assistant"),
        ("system", "System"),
    )

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )
    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
    )
    content = models.TextField()
    model = models.CharField(max_length=120, blank=True, default="")
    prompt_tokens = models.PositiveIntegerField(null=True, blank=True)
    completion_tokens = models.PositiveIntegerField(null=True, blank=True)
    latency_ms = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "chatbot_messages"
        ordering = ["created_at"]

    def __str__(self):
        return f"[{self.role}] {self.content[:30]}..."


class UploadedDocument(models.Model):
    """
    Registry of user-uploaded documents for RAG.
    Stores the original file under MEDIA_ROOT and extracted text for re-indexing.
    """
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )
    user_id = models.CharField(
        max_length=255,
        db_index=True,
        help_text="Clerk user ID who owns this document",
    )
    filename = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100, blank=True, default="")
    file_path = models.CharField(
        max_length=512,
        help_text="Path relative to MEDIA_ROOT where the original file is stored",
    )
    text = models.TextField(
        blank=True,
        default="",
        help_text="Extracted text content (truncated to MAX_TEXT_LEN)",
    )
    chunk_count = models.PositiveIntegerField(default=0)
    is_indexed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "chatbot_uploaded_documents"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.filename} ({self.id})"
