from django.urls import path
from .views import (
    ChatbotHealthCheckView,
    ConversationListCreateView,
    ConversationDetailView,
    ChatAPIView,
)

app_name = "chatbot"

urlpatterns = [
    path("health/", ChatbotHealthCheckView.as_view(), name="health-check"),
    path("chat/", ChatAPIView.as_view(), name="chat"),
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
]
