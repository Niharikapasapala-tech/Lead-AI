import uuid
from django.db import models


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
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "chatbot_messages"
        ordering = ["created_at"]

    def __str__(self):
        return f"[{self.role}] {self.content[:30]}..."
