import logging
from drf_spectacular.utils import OpenApiExample, extend_schema, OpenApiResponse
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from .models import ClerkUserProfile
import re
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



class MeResponseSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClerkUserProfile
        fields = [
            "id",
            "clerk_id",
            "email",
            "full_name",
            "phone",
            "created_at",
        ]
        read_only_fields = fields


class MeUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(
        required=False,
        max_length=255,
        allow_blank=False
    )

    phone = serializers.CharField(
        required=False,
        allow_blank=False
    )

    def to_internal_value(self, data):
        # Reject fields that users are not allowed to update
        allowed_fields = {"full_name", "phone"}
        unknown_fields = set(data.keys()) - allowed_fields

        if unknown_fields:
            field = sorted(unknown_fields)[0]
            raise serializers.ValidationError({
                field: "This field cannot be updated."
            })

        return super().to_internal_value(data)

    def validate_phone(self, value):
        if not re.fullmatch(r"\d{10}", value):
            raise serializers.ValidationError(
                "Phone number must contain 10 digits"
            )

        return value

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError(
                "At least one field is required."
            )

        return attrs

    

class MeAPIView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        summary="Get current user profile",
        description=(
            "Retrieve the authenticated user's profile. "
            "Creates the profile on the first request."
        ),
        responses={200: MeResponseSerializer},
    )
    def get(self, request):
        # 1. Get Clerk user information
        clerk_id = request.user.id
        payload = request.user.payload

        email = payload.get("email", "")
        full_name = payload.get("full_name", "")

        # 2. Validate required Clerk claims
        if not email:
            return Response(
                {
                    "error": "Email claim missing from Clerk token",
                    "field": "email",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not full_name:
            return Response(
                {
                    "error": "Full name claim missing from Clerk token",
                    "field": "full_name",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 3. Find the user or create a new profile
        profile, created = ClerkUserProfile.objects.get_or_create(
            clerk_id=clerk_id,
            defaults={
                "email": email,
                "full_name": full_name,
            },
        )

        # 4. Serialize the database record
        serializer = MeResponseSerializer(profile)

        # 5. Return the response
        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    
    @extend_schema(
        summary="Update current user profile",
        description=(
            "Update the authenticated user's full name "
            "and/or phone number."
        ),
        request=MeUpdateSerializer,
        responses={
            200: MeResponseSerializer,
            400: ErrorResponse,
        },
    )
    def patch(self, request):
        # 1. Get the authenticated user's Clerk ID
        clerk_id = request.user.id

        # 2. Validate incoming data
        serializer = MeUpdateSerializer(data=request.data)

        if not serializer.is_valid():
            errors = serializer.errors

            # Return the KT-required error format
            field = next(iter(errors))

            if isinstance(errors[field], list):
                message = str(errors[field][0])
            else:
                message = str(errors[field])

            return Response(
                {
                    "error": message,
                    "field": field,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 3. Find the authenticated user's profile
        profile = ClerkUserProfile.objects.filter(
            clerk_id=clerk_id
        ).first()

        if profile is None:
            return Response(
                {
                    "error": "User profile not found",
                    "field": "profile",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 4. Update only validated fields
        for field, value in serializer.validated_data.items():
            setattr(profile, field, value)

        profile.save()

        # 5. Return updated profile
        response_serializer = MeResponseSerializer(profile)

        return Response(
            response_serializer.data,
            status=status.HTTP_200_OK,
        )



