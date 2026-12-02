from django.urls import path
from .views import (
    ChatbotHealthCheckView,
    ConversationListCreateView,
    ConversationDetailView,
    ChatAPIView,
    ChatStreamAPIView,
    UserProfileView,
    LeadSummaryView,
    LeadDraftEmailView,
    UsageView,
    ChatAttachmentUploadView,
    DocumentDeleteView,
)

app_name = "chatbot"

urlpatterns = [
    path("health/", ChatbotHealthCheckView.as_view(), name="health-check"),
    path("chat/", ChatAPIView.as_view(), name="chat"),
    path("chat/stream/", ChatStreamAPIView.as_view(), name="chat-stream"),
    path("upload/", ChatAttachmentUploadView.as_view(), name="chat-upload"),
    path("usage/", UsageView.as_view(), name="usage"),
    path("me/", UserProfileView.as_view(), name="user-profile"),
    path(
        "leads/<str:lead_id>/summary/",
        LeadSummaryView.as_view(),
        name="lead-summary",
    ),
    path(
        "leads/<str:lead_id>/draft-email/",
        LeadDraftEmailView.as_view(),
        name="lead-draft-email",
    ),
    path("conversations/", ConversationListCreateView.as_view(), name="conversation-list-create"),
    path(
        "conversations/<uuid:conversation_id>/",
        ConversationDetailView.as_view(),
        name="conversation-detail",
    ),
    path(
        "conversations/<uuid:conversation_id>/messages/",
        ChatAPIView.as_view(),
        name="conversation-messages",
    ),
    path(
        "documents/<uuid:document_id>/",
        DocumentDeleteView.as_view(),
        name="document-delete",
    ),
]
