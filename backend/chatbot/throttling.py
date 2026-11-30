from rest_framework.throttling import UserRateThrottle, AnonRateThrottle


class AIChatThrottle(UserRateThrottle):
    """
    Stricter rate limit for AI chat turns so a single user can't exhaust
    the OpenRouter budget / hit provider limits. Keyed by Clerk user id
    (ClerkUser.pk returns request.user.id).
    """
    rate = "30/minute"


class ConversationThrottle(UserRateThrottle):
    """
    Rate limit for conversation CRUD endpoints.
    """
    rate = "120/minute"


class AnonChatThrottle(AnonRateThrottle):
    """
    Rate limit for unauthenticated access (e.g. health check).
    """
    rate = "60/minute"
