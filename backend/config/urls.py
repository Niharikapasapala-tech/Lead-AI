
from django.contrib import admin
from django.urls import include, path, re_path
from django.http import JsonResponse
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)


def home_view(request):
    return JsonResponse({
        "message": "Welcome to Lead Pilot API home",
        "documentation": {
            "swagger_ui": "/api/docs/",
            "swagger_ui_alt": "/api/swagger/",
            "redoc": "/api/redoc/",
            "openapi_schema": "/api/schema/"
        },
        "endpoints": {
            "status": "/api/status/",
            "health": "/api/v1/health/",
            "lead_tasks": "/api/v1/ (see /api/docs/)",
            "admin": "/admin/"
        }
    })

def sample_api(request):
    return JsonResponse({"message": "Lead Pilot backend is working!"})

urlpatterns = [
    path('', home_view, name='home'),
    path('admin/', admin.site.urls),
    path('api/status/', sample_api, name='api_status'),
    path('api/v1/', include('api.urls')),
        
    path("api/v1/", include("leads.urls")),
    path("api/", include("contacts.urls")),
    path("api/", include("validations.urls")),
    path("api/", include("closings.urls")),
    # Same Closing API under the versioned prefix the frontend uses (/api/v1).
    path("api/v1/", include("closings.urls")),

    # OpenAPI 3 Schema & Swagger UI
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/swagger/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui-alt'),
    path('docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='docs'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),

]
