
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from drf_spectacular.utils import extend_schema
from chatbot.serializers import ChatRequestSerializer

from .services import (
    generate_ai_response,
    OpenRouterError
)


@api_view(["GET"])
def health_check(request):

    return Response(
        {
            "success": True,
            "message": "AI Chatbot Backend is running successfully",
            "data": {
                "application": "AI Chatbot",
                "backend": "Django",
                "database": "PostgreSQL",
                "status": "healthy",
            },
        },
        status=status.HTTP_200_OK,
    )


@extend_schema(
    request=ChatRequestSerializer,
    responses={200: None},
)
@api_view(["POST"])
def chat(request):

    serializer = ChatRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    user_message = serializer.validated_data["message"]
    conversation_history = serializer.validated_data.get(
        "conversation_history",
        [],
    )

    try:
        ai_response = generate_ai_response(
            user_message,
            conversation_history=conversation_history,
        )

        return Response({
            "success": True,
            "message": "AI response generated successfully",
            "data": {
                "user_message": user_message,
                "assistant_response": ai_response
            }
        }, status=status.HTTP_200_OK)

    except OpenRouterError as error:
        return Response({
            "success": False,
            "message": str(error)
        }, status=status.HTTP_502_BAD_GATEWAY)
