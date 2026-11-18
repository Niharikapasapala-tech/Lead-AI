import logging
from drf_spectacular.utils import OpenApiExample, extend_schema, OpenApiResponse
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated

from .endpoints import Endpoint

logger = logging.getLogger(__name__)


class ErrorResponse(serializers.Serializer):
    detail = serializers.CharField()


class HealthResponse(serializers.Serializer):
    status = serializers.CharField()
    endpoints = serializers.IntegerField()


class TaskView(APIView):
    """Base view: validate input, call the task, return JSON.

    These endpoints are pure calculations with no database access, so they
    are open (AllowAny) but rate-limited. When real lead data is involved,
    switch permission_classes to IsAuthenticated.
    """

    permission_classes = [IsAuthenticated] 
    throttle_classes = [AnonRateThrottle, UserRateThrottle]
    endpoint: Endpoint

    def handle(self, request):
        spec = self.endpoint
        serializer = self.request_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if spec.validate:
            try:
                spec.validate(data)
            except serializers.ValidationError as exc:
                return Response(exc.detail, status=status.HTTP_400_BAD_REQUEST)
        try:
            result = spec.handler(data)
        except (ValueError, KeyError, TypeError, IndexError, ZeroDivisionError):
            # Never leak a traceback to the client; keep it in the server log.
            logger.exception("Task %s failed", spec.name)
            return Response(
                {"detail": "The input could not be processed."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(result)


def build_view(spec: Endpoint):
    request_serializer = type(f"{spec.name}Request", (serializers.Serializer,), dict(spec.request))
    response_serializer = type(f"{spec.name}Response", (serializers.Serializer,), dict(spec.response))

    description = spec.description
    credit = f"Source: `backend/{spec.source}`" + (f" · Author: {spec.author}" if spec.author else "")
    description = f"{description}\n\n{credit}" if description else credit

    @extend_schema(
        operation_id=spec.name[0].lower() + spec.name[1:],
        tags=[spec.tag],
        summary=spec.summary,
        description=description,
        request=request_serializer,
        responses={
            200: response_serializer,
            400: ErrorResponse,
            429: ErrorResponse,
        },
        examples=[OpenApiExample("Example", value=spec.example, request_only=True)],
    )
    def post(self, request):
        return self.handle(request)

    return type(
        f"{spec.name}View",
        (TaskView,),
        {"endpoint": spec, "request_serializer": request_serializer, "post": post},
    )


class HealthView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AnonRateThrottle, UserRateThrottle]

    @extend_schema(
        operation_id="health",
        tags=["System"],
        summary="API health check",
        auth=[],
        responses={200: HealthResponse},
    )
    def get(self, request):
        from .endpoints import ENDPOINTS

        return Response({"status": "ok", "endpoints": len(ENDPOINTS)})


class MeResponseSerializer(serializers.Serializer):
    id = serializers.CharField()
    email = serializers.EmailField(allow_blank=True)


class MeAPIView(APIView):

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Authentication"],
        summary="Get current authenticated user",
        description="Returns the currently authenticated Clerk user details.",
        responses={
            200: MeResponseSerializer,
            401: OpenApiResponse(
                description="Authentication credentials were not provided or are invalid."
            ),
        },
    )
    def get(self, request):

        return Response(
            {
                "id": request.user.id,
                "email": request.user.payload.get("email", ""),
            },
            status=status.HTTP_200_OK,
        )