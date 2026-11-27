
from rest_framework.routers import DefaultRouter

from .views import (
    LeadContactViewSet,
    ContactMethodViewSet,
    ContactProgressViewSet,
)

router = DefaultRouter()

router.register("contacts", LeadContactViewSet, basename="contact")
router.register("methods", ContactMethodViewSet, basename="contact-method")
router.register("progress", ContactProgressViewSet, basename="contact-progress")

urlpatterns = router.urls
