import logging
from typing import Optional, Tuple

from django.db import transaction
from .models import Conversation, ChatMessage, UserProfile
from .agent import execute_turn, extract_user_facts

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
) -> Tuple[Conversation, ChatMessage, str, dict]:
    """
    Processes a user message for a conversation:
    1. Loads or creates the Conversation belonging to user_id.
    2. Records the user's message.
    3. Ensures a cross-conversation UserProfile exists for the user.
    4. Builds cross-conversation user memory context and runs LangGraph.
    5. Records the assistant's response.
    6. Auto-extracts sales-relevant facts from the user message via LLM
       (no regex) and merges them into the UserProfile.
    7. Updates conversation title if needed.

    Returns (conversation, ai_message, ai_response, extracted_facts).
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

    # Ensure a cross-conversation profile row exists for this user so that
    # facts saved later (via /api/v1/chatbot/me/) are associated correctly.
    get_or_create_user_profile(user_id)

    # Build cross-conversation user memory context (no regex parsing).
    # This is injected into the system prompt so the assistant remembers
    # the logged-in user across all of their conversations.
    user_context = build_user_context(user_id)
    logger.info(
        "User context for user %s: %s",
        user_id,
        user_context if user_context else "(none - no facts saved yet)",
    )

    # 2. Execute turn in LangGraph (memory checkpointed to PostgreSQL)
    logger.info("Executing LangGraph turn for conversation %s, user %s", conversation.id, user_id)
    ai_response = execute_turn(
        thread_id=str(conversation.id),
        message=message,
        user_context=user_context,
    )

    # 3. Record assistant message
    ai_msg_obj = ChatMessage.objects.create(
        conversation=conversation,
        role="assistant",
        content=ai_response,
    )

    # Touch conversation updated_at
    conversation.save(update_fields=["updated_at"])

    # 6. Auto-extract sales-relevant facts from the user message (no regex)
    #    and merge them into the cross-conversation user profile.
    extracted_facts = extract_user_facts(message)
    logger.info(
        "Extracted facts for user %s from message: %s",
        user_id,
        extracted_facts if extracted_facts else "(none)",
    )
    if extracted_facts:
        remember_user_info(user_id, facts=extracted_facts)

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
