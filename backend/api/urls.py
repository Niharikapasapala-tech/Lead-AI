
from django.urls import path, include

from .endpoints import ENDPOINTS
from .views import HealthView, MeAPIView, build_view

from leads.views import FollowUpListAPIView

app_name = "api"

urlpatterns = [
    path(
        "health/",
        HealthView.as_view(),
        name="health"
    ),

    *[
        path(
            f"{spec.path}/",
            build_view(spec).as_view(),
            name=spec.name
        )
        for spec in ENDPOINTS
    ],

    path(
        "me/",
        MeAPIView.as_view(),
        name="me"
    ),

    path(
        "leads/",
        include("leads.urls", namespace="leads")
    ),
    

    path(
        "follow-ups/",
        FollowUpListAPIView.as_view(),
        name="follow-ups"
    ),
    path(
        "chatbot/",
        include("chatbot.urls", namespace="chatbot")
    ),
]
