from django.urls import path, include
from django.http import JsonResponse
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated

@api_view(['GET'])
@permission_classes([AllowAny])
def health_view(request):
    return JsonResponse({
        "success": True,
        "message": "Lead Pilot backend is running",
        "data": {
            "application": "Lead Pilot Backend",
            "status": "healthy",
        },
    })

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me_view(request):
    user = request.user
    return JsonResponse({
        "success": True,
        "data": {
            "id": str(getattr(user, 'id', '')),
            "email": getattr(user, 'email', '') or getattr(user, 'username', ''),
            "name": getattr(user, 'username', '') or getattr(user, 'email', ''),
        }
    })

urlpatterns = [
    # Frontend expects these
    path("health/", health_view, name="api-health"),
    path("me/", me_view, name="api-me"),

    # Leads API
    path("", include("leads.urls")),

    # Contacts API
    path("", include("contacts.urls")),

    # Validations API
    path("", include("validations.urls")),

    # Closings API
    path("", include("closings.urls")),

    # Chatbot API
    path("chatbot/", include("chatbot.urls")),
]