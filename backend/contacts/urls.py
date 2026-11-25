from rest_framework.routers import DefaultRouter
from .views import LeadContactViewSet


router = DefaultRouter()

router.register(
    r"contacts",
    LeadContactViewSet,
    basename="contact"
)
urlpatterns = router.urls