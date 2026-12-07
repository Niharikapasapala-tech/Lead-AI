import logging
from typing import Optional, Tuple

from django.conf import settings
from django.utils import timezone

from .models import Conversation, ChatMessage, UserProfile, UploadedDocument
from .agent import execute_turn, extract_user_facts, stream_turn
from .document_rag import index_unindexed_documents, delete_document_chunks

logger = logging.getLogger(__name__)

_FirstPersonWords = ("i", "i'm", "my", "our", "we")
_FACT_MIN_LEN = 40


class ConversationNotFound(Exception):
    """Raised when a conversation is missing or owned by another user."""


class DailyQuotaExceeded(Exception):
    """Raised when the user exceeds their daily AI message limit."""


def enforce_daily_quota(user_id: str) -> None:
    """
    Count today's assistant messages for the user and raise DailyQuotaExceeded
    if the limit is reached.
    """
    limit = getattr(settings, "CHATBOT_DAILY_AI_LIMIT", 100)
    today = timezone.now().date()
    count = ChatMessage.objects.filter(
        conversation__user_id=user_id,
        role="assistant",
        created_at__date=today,
    ).count()
    if count >= limit:
        raise DailyQuotaExceeded(
            f"Daily AI message limit ({limit}) exceeded. Try again tomorrow."
        )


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


def prepare_turn(
    user_id: str,
    message: str,
    conversation_id: Optional[str] = None,
    attachment_name: str = "",
    attachment_text: str = "",
):
    """Step 1 (shared by streaming & non-streaming): load/create the
    conversation, persist the user message, ensure a UserProfile exists and
    build the cross-conversation user memory context.

    If an attachment is provided, its extracted text is appended to the message
    sent to the LLM (the stored user message only gains a small 📎 marker).

    Returns ``(conversation, user_context, llm_message)``.
    """
    # Ensure any unindexed documents are indexed before retrieval
    index_unindexed_documents(user_id)

    if conversation_id:
        try:
            conversation = Conversation.objects.get(id=conversation_id, user_id=user_id)
        except Conversation.DoesNotExist:
            raise ConversationNotFound(
                f"Conversation {conversation_id} not found for this user."
            )
    else:
        conversation = Conversation.objects.create(
            user_id=user_id,
            title=auto_generate_title(message),
        )

    # Record user message (visible text + a small attachment marker).
    stored_content = message
    if attachment_name:
        stored_content = f"{message}\n\n📎 {attachment_name}"
    ChatMessage.objects.create(
        conversation=conversation,
        role="user",
        content=stored_content,
    )

    # If conversation has default title and this is the first user message, update title
    if conversation.title in ("New Conversation", "New Chat") and conversation.messages.count() <= 2:
        conversation.title = auto_generate_title(message)
        conversation.save(update_fields=["title"])

    # Ensure a cross-conversation profile row exists for this user so that
    # facts saved later (via /api/v1/chatbot/me/) are associated correctly.
    get_or_create_user_profile(user_id)

    # Build cross-conversation user memory context (no regex parsing).
    user_context = build_user_context(user_id)
    logger.info(
        "User context for user %s: %s",
        user_id,
        user_context if user_context else "(none - no facts saved yet)",
    )

    # The message the LLM sees (includes extracted attachment text).
    llm_message = message
    if attachment_text:
        label = attachment_name or "attachment"
        llm_message = (
            f"{message}\n\n[Attached file: {label}]\n{attachment_text}"
        )

    return conversation, user_context, llm_message


def finish_turn(
    conversation: Conversation,
    user_id: str,
    message: str,
    ai_response: str,
    usage: Optional[dict] = None,
) -> Tuple[ChatMessage, dict]:
    """Step 3 (shared): persist the assistant message, touch the conversation,
    and conditionally extract facts.

    Fact extraction runs only when the message is at least 40 characters and
    contains a first-person word; otherwise it is skipped (and logged).

    Returns ``(ai_message_obj, extracted_facts)``.
    """
    ai_msg_obj = ChatMessage.objects.create(
        conversation=conversation,
        role="assistant",
        content=ai_response,
        model=(usage or {}).get("model", "") or "",
        prompt_tokens=(usage or {}).get("prompt_tokens"),
        completion_tokens=(usage or {}).get("completion_tokens"),
        latency_ms=(usage or {}).get("latency_ms"),
    )

    # Touch conversation updated_at
    conversation.save(update_fields=["updated_at"])

    extracted_facts = _maybe_extract_facts(user_id, message)
    return ai_msg_obj, extracted_facts


def _maybe_extract_facts(user_id: str, message: str) -> dict:
    """Run the LLM fact extractor only for substantial first-person messages."""
    text = (message or "").strip()
    lowered = text.lower()
    has_first_person = any(word in lowered for word in _FirstPersonWords)
    if len(text) < _FACT_MIN_LEN or not has_first_person:
        logger.info(
            "Skipping fact extraction for user %s (len=%d, first_person=%s)",
            user_id,
            len(text),
            has_first_person,
        )
        return {}

    extracted_facts = extract_user_facts(message)
    logger.info(
        "Extracted facts for user %s from message: %s",
        user_id,
        extracted_facts if extracted_facts else "(none)",
    )
    if extracted_facts:
        remember_user_info(user_id, facts=extracted_facts)
    return extracted_facts


def run_turn(
    conversation: Conversation,
    message: str,
    user_context: str,
    user_id: str,
) -> Tuple[str, dict]:
    """Step 2 (non-streaming): execute the graph and return (text, usage)."""
    usage: dict = {}
    logger.info(
        "Executing LangGraph turn for conversation %s, user %s",
        conversation.id,
        user_id,
    )
    ai_response = execute_turn(
        thread_id=str(conversation.id),
        message=message,
        user_context=user_context,
        user_id=user_id,
        response_usage=usage,
    )
    return ai_response, usage


def stream_turn_events(
    conversation: Conversation,
    message: str,
    user_context: str,
    user_id: str,
    response_usage: dict = None,
):
    """Step 2 (streaming): yield (kind, payload) events from stream_turn."""
    return stream_turn(
        thread_id=str(conversation.id),
        message=message,
        user_context=user_context,
        user_id=user_id,
        response_usage=response_usage,
    )


def process_chat_message(
    user_id: str,
    message: str,
    conversation_id: Optional[str] = None,
    attachment_name: str = "",
    attachment_text: str = "",
) -> Tuple[Conversation, ChatMessage, str, dict]:
    """
    Processes a user message for a conversation (non-streaming):
    1. prepare_turn — load/create conversation, save the user message, build memory.
    2. run_turn — execute the LangGraph turn.
    3. finish_turn — save the assistant message, conditionally extract facts.

    Returns (conversation, ai_message, ai_response, extracted_facts).
    """
    conversation, user_context, llm_message = prepare_turn(
        user_id, message, conversation_id, attachment_name, attachment_text
    )
    ai_response, usage = run_turn(conversation, llm_message, user_context, user_id)
    ai_msg_obj, extracted_facts = finish_turn(
        conversation, user_id, llm_message, ai_response, usage
    )
    return conversation, ai_msg_obj, ai_response, extracted_facts


def get_or_create_user_profile(user_id: str) -> UserProfile:
    """Returns the UserProfile for a Clerk user_id, creating it if needed."""
    profile, _ = UserProfile.objects.get_or_create(user_id=user_id)
    return profile


def build_user_context(user_id: str) -> str:
    """
    Builds a concise context string from the user's cross-conversation
    profile (facts, preferences, running summary). Returns an empty string
    when there is nothing to remember. No regex is involved.
    """
    try:
        profile = UserProfile.objects.get(user_id=user_id)
    except UserProfile.DoesNotExist:
        logger.warning("No UserProfile found for user %s", user_id)
        return ""

    parts = []
    if profile.facts:
        facts_text = "; ".join(f"{k}: {v}" for k, v in profile.facts.items())
        parts.append(f"Known facts about the user: {facts_text}.")
        logger.info(
            "Build user context for %s - facts: %s",
            user_id,
            profile.facts,
        )
    if profile.preferences:
        pref_text = "; ".join(f"{k}: {v}" for k, v in profile.preferences.items())
        parts.append(f"User preferences: {pref_text}.")
    if profile.memory_summary:
        parts.append(f"Running summary: {profile.memory_summary}")

    return " ".join(parts)


def remember_user_info(
    user_id: str,
    facts: Optional[dict] = None,
    preferences: Optional[dict] = None,
    memory_summary: Optional[str] = None,
) -> UserProfile:
    """
    Merges structured facts/preferences and/or a running summary into the
    user's cross-conversation profile. Replaces regex-based extraction with
    explicit, auditable storage.
    """
    profile = get_or_create_user_profile(user_id)
    updated = False
    if facts:
        profile.facts = {**profile.facts, **facts}
        updated = True
        logger.info(
            "Saving facts for user %s: %s",
            user_id,
            facts,
        )
    if preferences:
        profile.preferences = {**profile.preferences, **preferences}
        updated = True
    if memory_summary is not None:
        profile.memory_summary = memory_summary
        updated = True
    if updated:
        profile.save()
        logger.info("UserProfile saved for user %s", user_id)
    return profile


def delete_conversation(conversation: Conversation) -> None:
    """
    Delete a conversation and its associated LangGraph checkpoint data.
    
    This cascades to ChatMessage rows via FK and also attempts to clean up
    the LangGraph checkpointer rows for the thread_id (conversation.id).
    """
    thread_id = str(conversation.id)
    # First, try to delete checkpointer state via PostgresSaver API
    try:
        from .agent import get_saver
        saver = get_saver()
        if hasattr(saver, "delete_thread"):
            saver.delete_thread(thread_id)
            logger.info("Deleted LangGraph checkpoint for thread %s", thread_id)
        else:
            # Fallback: raw SQL against LangGraph checkpoint tables
            _delete_checkpoint_rows_raw(thread_id)
    except Exception as e:
        # Log but don't fail the conversation deletion
        logger.warning("Failed to delete checkpointer state for thread %s: %s", thread_id, e)
    
    # Remove any rows in chatbot_user_memories that reference this
    # conversation as their source_conversation (no Django model exists for
    # that table, so clean it up with raw SQL to avoid an FK violation).
    try:
        from django.db import connection
        with connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM chatbot_user_memories WHERE source_conversation_id = %s",
                [str(conversation.id)],
            )
    except Exception as e:  # noqa: BLE001
        logger.warning("Failed to clean up chatbot_user_memories for %s: %s", thread_id, e)

    # Delete the conversation (cascades to ChatMessage)
    conversation.delete()
    logger.info("Deleted conversation %s and cascaded messages", thread_id)


def delete_document(document: UploadedDocument) -> None:
    """
    Delete an uploaded document: remove Qdrant chunks, delete stored object, delete DB row.
    """
    # 1. Delete Qdrant chunks
    try:
        delete_document_chunks(document)
    except Exception as e:
        logger.warning("Failed to delete Qdrant chunks for document %s: %s", document.id, e)

    # 2. Delete stored file via chatbot.storage
    try:
        from .storage import delete_document as storage_delete_document
        storage_delete_document(document.file_path)
    except Exception as e:
        logger.warning("Failed to delete stored object for document %s: %s", document.id, e)

    # 3. Delete DB row
    document.delete()
    logger.info("Deleted document %s", document.id)


def _delete_checkpoint_rows_raw(thread_id: str) -> None:
    """
    Raw SQL fallback to delete LangGraph checkpoint rows for a thread.
    Tries common table names used by langgraph-checkpoint-postgres.
    """
    from django.db import connection
    
    # Common table names for langgraph checkpoints
    tables = [
        "langgraph_checkpoints",
        "langgraph_checkpoint_writes",
        "langgraph_checkpoint_blobs",
    ]
    
    with connection.cursor() as cursor:
        for table in tables:
            try:
                cursor.execute(
                    f'DELETE FROM "{table}" WHERE thread_id = %s',
                    [thread_id],
                )
                if cursor.rowcount:
                    logger.info("Deleted %d rows from %s for thread %s", cursor.rowcount, table, thread_id)
            except Exception:
                # Table might not exist; continue to next
                pass
