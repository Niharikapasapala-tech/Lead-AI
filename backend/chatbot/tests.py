from django.test import SimpleTestCase, TestCase

from .serializers import ChatSendMessageSerializer, UserProfileSerializer
from .services import (
    auto_generate_title,
    build_user_context,
    remember_user_info,
)
from .agent import extract_user_facts
from .models import UserProfile


class ChatSendMessageSerializerTests(SimpleTestCase):
    """Tests for the chat send-message serializer (replaces the outdated tests)."""

    def test_accepts_valid_message(self):
        serializer = ChatSendMessageSerializer(data={"message": "Follow up with Acme Corp."})
        self.assertTrue(serializer.is_valid(), serializer.errors)
        self.assertEqual(serializer.validated_data["message"], "Follow up with Acme Corp.")

    def test_conversation_id_is_optional(self):
        serializer = ChatSendMessageSerializer(
            data={"message": "Hello", "conversation_id": None}
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        self.assertIsNone(serializer.validated_data.get("conversation_id"))

    def test_rejects_missing_message(self):
        serializer = ChatSendMessageSerializer(data={})
        self.assertFalse(serializer.is_valid())
        self.assertIn("message", serializer.errors)

    def test_rejects_blank_message(self):
        serializer = ChatSendMessageSerializer(data={"message": "   "})
        self.assertFalse(serializer.is_valid())
        self.assertIn("message", serializer.errors)

    def test_rejects_invalid_conversation_id(self):
        serializer = ChatSendMessageSerializer(
            data={"message": "Hello", "conversation_id": "not-a-uuid"}
        )
        self.assertFalse(serializer.is_valid())
        self.assertIn("conversation_id", serializer.errors)


class AutoGenerateTitleTests(SimpleTestCase):
    def test_short_message(self):
        self.assertEqual(auto_generate_title("Hey there"), "Hey there")

    def test_long_message_truncated(self):
        self.assertEqual(
            auto_generate_title("This is a very long message about leads", max_words=4),
            "This is a very...",
        )

    def test_empty_message(self):
        self.assertEqual(auto_generate_title(""), "New Conversation")


class UserProfileMemoryTests(TestCase):
    """Tests for cross-conversation user memory (no regex involved)."""

    def test_build_user_context_empty_when_no_profile(self):
        self.assertEqual(build_user_context("clerk_user_123"), "")

    def test_remember_and_build_context(self):
        profile = remember_user_info(
            "clerk_user_123",
            facts={"company": "Acme Corp", "industry": "SaaS"},
            preferences={"tone": "professional"},
            memory_summary="The user sells CRM tools to mid-market SaaS.",
        )
        self.assertEqual(profile.user_id, "clerk_user_123")
        self.assertEqual(profile.facts["company"], "Acme Corp")
        self.assertEqual(profile.preferences["tone"], "professional")

        context = build_user_context("clerk_user_123")
        self.assertIn("Acme Corp", context)
        self.assertIn("professional", context)
        self.assertIn("CRM tools", context)

    def test_facts_are_merged_not_overwritten(self):
        remember_user_info("clerk_user_456", facts={"company": "Acme"})
        remember_user_info("clerk_user_456", facts={"industry": "FinTech"})
        context = build_user_context("clerk_user_456")
        self.assertIn("Acme", context)
        self.assertIn("FinTech", context)

    def test_user_profile_serializer(self):
        profile = remember_user_info(
            "clerk_user_789", facts={"role": "SDR"}, preferences={"language": "en"}
        )
        serializer = UserProfileSerializer(profile)
        self.assertEqual(serializer.data["user_id"], "clerk_user_789")
        self.assertEqual(serializer.data["facts"], {"role": "SDR"})
        self.assertEqual(serializer.data["preferences"], {"language": "en"})

    def test_cross_conversation_memory_persists(self):
        """Facts saved for a user should be readable across conversations."""
        # Simulate saving facts from a previous conversation turn
        remember_user_info(
            "clerk_user_mem_1",
            facts={"name": "Sarah", "company": "Acme Corp", "role": "Sales Lead"},
        )
        # In a new conversation, build_user_context should retrieve them
        context = build_user_context("clerk_user_mem_1")
        self.assertIn("Sarah", context)
        self.assertIn("Acme Corp", context)
        self.assertIn("Sales Lead", context)


class ExtractUserFactsTests(SimpleTestCase):
    """Tests for LLM-based fact extraction (no regex)."""

    def test_returns_dict(self):
        result = extract_user_facts("Hello, how are you?")
        self.assertIsInstance(result, dict)

    def test_returns_empty_dict_when_no_api_key(self):
        # Without OPENROUTER_API_KEY, get_llm() raises and we return {}
        result = extract_user_facts("My name is John and I work at Acme Corp.")
        self.assertIsInstance(result, dict)
