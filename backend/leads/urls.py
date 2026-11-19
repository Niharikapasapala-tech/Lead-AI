
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import LeadViewSet, FollowUpView


router = DefaultRouter()

router.register(
    "leads",
    LeadViewSet,
    basename="leads",
)


urlpatterns = [
    path("", include(router.urls)),
    path(
        "follow-ups/",
        FollowUpView.as_view(),
        name="follow-ups",
    ),
]
