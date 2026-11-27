from django.urls import include, path

from .endpoints import ENDPOINTS
from .views import HealthView, MeAPIView, build_view

app_name = "api"

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),

    *[
        path(f"{spec.path}/", build_view(spec).as_view(), name=spec.name)
        for spec in ENDPOINTS
    ],

    path("me/", MeAPIView.as_view(), name="me"),

    path("chatbot/", include("chatbot.urls", namespace="chatbot")),

    # Contact Management
    path("", include("contacts.urls")),
]