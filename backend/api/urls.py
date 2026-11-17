from django.urls import path

from .endpoints import ENDPOINTS
from .views import HealthView, build_view

app_name = "api"

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    *[path(f"{spec.path}/", build_view(spec).as_view(), name=spec.name) for spec in ENDPOINTS],
]
