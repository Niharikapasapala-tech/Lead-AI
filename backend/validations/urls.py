from rest_framework.routers import DefaultRouter
from .views import LeadValidationViewSet

router = DefaultRouter()
router.register(
    r"validations",
    LeadValidationViewSet,
    basename="validation"
)

urlpatterns = router.urls