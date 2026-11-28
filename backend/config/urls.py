from django.urls import path, include
from django.contrib import admin
from django.urls import include, path, re_path
from django.conf import settings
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

def health_view(request):
    return JsonResponse({
        "success": True,
        "message": "Lead Pilot backend is running",
        "data": {
            "application": "Lead Pilot Backend",
            "status": "healthy",
        },
    })


def models_view(request):
    """OpenAI-compatible /v1/models endpoint for clients that discover models."""
    model = getattr(settings, "OPENROUTER_MODEL", None) or "nvidia/nemotron-3-ultra-550b-a55b:free"
    return JsonResponse({
        "object": "list",
        "data": [
            {
                "id": model,
                "object": "model",
                "created": 0,
                "owned_by": "openrouter",
            }
        ],
    })


urlpatterns = [
    path('', home_view, name='home'),
    path('admin/', admin.site.urls),
    path('health/', health_view, name='root-health'),
    path('v1/models', models_view, name='v1-models'),
    path('api/status/', sample_api, name='api_status'),
    path('api/v1/', include('api.urls')),
        
    path("api/v1/", include("leads.urls")),
    path("api/", include("contacts.urls")),
    path("api/", include("validations.urls")),
    path("api/", include("closings.urls")),

    # Same Closing API under the versioned prefix the frontend uses (/api/v1).
    path("api/v1/", include("closings.urls")),
t

    # OpenAPI 3 Schema & Swagger UI
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/swagger/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui-alt'),
    path('docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='docs'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),

]
