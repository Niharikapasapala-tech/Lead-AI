
from django.urls import path

from .views import health_check, chat

app_name = "chatbot"
urlpatterns = [
    path(
        "health/",
        health_check,
        name="health-check"
    ),

    path(
        "chat/",
        chat,
        name="chat"
    ),
]
