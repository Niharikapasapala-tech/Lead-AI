import logging
from typing import Optional, Tuple

from django.db import transaction
from .models import Conversation, ChatMessage
from .agent import execute_turn

logger = logging.getLogger(__name__)


def auto_generate_title(text: str, max_words: int = 6) -> str:
    """
    Generates a concise conversation title from the first user message.
    """
    clean_text = " ".join(text.strip().split())
    words = clean_text.split()
    if not words:
        return "New Conversation"
    title = " ".join(words[:max_words])
    if len(words) > max_words:
        title += "..."
    # Capitalize first letter
    return title[:60]


def process_chat_message(
    user_id: str,
    message: str,
    conversation_id: Optional[str] = None,
) -> Tuple[Conversation, ChatMessage, str]:
    """
    Processes a user message for a conversation:
    1. Loads or creates the Conversation belonging to user_id.
    2. Records the user's message.
    3. Runs LangGraph with database checkpointer (memory persisted under thread_id = conversation.id).
    4. Records the assistant's response.
    5. Updates conversation title if needed.
    """
    if conversation_id:
        try:
            conversation = Conversation.objects.get(id=conversation_id, user_id=user_id)
        except Conversation.DoesNotExist:
            raise ValueError(f"Conversation {conversation_id} not found for this user.")
    else:
        conversation = Conversation.objects.create(
            user_id=user_id,
            title=auto_generate_title(message),
        )

    # 1. Record user message
    user_msg_obj = ChatMessage.objects.create(
        conversation=conversation,
        role="user",
        content=message,
    )

    # If conversation has default title and this is the first user message, update title
    if conversation.title in ("New Conversation", "New Chat") and conversation.messages.count() <= 2:
        conversation.title = auto_generate_title(message)
        conversation.save(update_fields=["title"])

    # 2. Execute turn in LangGraph (memory checkpointed to PostgreSQL)
    logger.info("Executing LangGraph turn for conversation %s, user %s", conversation.id, user_id)
    ai_response = execute_turn(thread_id=str(conversation.id), message=message)

    # 3. Record assistant message
    ai_msg_obj = ChatMessage.objects.create(
        conversation=conversation,
        role="assistant",
        content=ai_response,
    )

    # Touch conversation updated_at
    conversation.save(update_fields=["updated_at"])

    return conversation, ai_msg_obj, ai_response
