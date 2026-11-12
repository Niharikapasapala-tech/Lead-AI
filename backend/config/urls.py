from django.contrib import admin
from django.urls import path, re_path
from django.http import JsonResponse
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)
from lead_tasks.lead_sentiment import lead_sentiment_view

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
            "sentiment": "/api/sentiment/",
            "admin": "/admin/"
        }
    })

def sample_api(request):
    return JsonResponse({"message": "Lead Pilot backend is working!"})

urlpatterns = [
    path('', home_view, name='home'),
    path('admin/', admin.site.urls),
    path('api/status/', sample_api, name='api_status'),
    
    # Lead Note Sentiment Checker
    # Matches both /api/sentiment/ and /api/sentiment
    re_path(r'^api/sentiment/?$', lead_sentiment_view, name='lead_sentiment'),

    # OpenAPI 3 Schema & Swagger UI
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/swagger/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui-alt'),
    path('docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='docs'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
]
