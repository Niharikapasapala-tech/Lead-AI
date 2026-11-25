from rest_framework.routers import DefaultRouter
from .views import LeadClosingViewSet

router = DefaultRouter()

router.register(
    r"closings",
    LeadClosingViewSet,
    basename="closing"
)

urlpatterns = router.urls