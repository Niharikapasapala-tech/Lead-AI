
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    CallbackDetailView,
    CallbackListCreateView,
    CallbackTransferView,
    FollowUpView,
    LeadViewSet,
)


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
    path(
        "callbacks/",
        CallbackListCreateView.as_view(),
        name="callbacks",
    ),
    path(
        "callbacks/<int:callback_id>/",
        CallbackDetailView.as_view(),
        name="callback-detail",
    ),

    path(
    "callbacks/<int:callback_id>/transfer/",
    CallbackTransferView.as_view(),
    name="callback-transfer",
),
]
