import logging
from drf_spectacular.utils import OpenApiExample, extend_schema, OpenApiResponse
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
import re
from .endpoints import Endpoint
logger = logging.getLogger(__name__)
from api.models import UserProfile
from api.serializers import MeUpdateSerializer,ProfileErrorSerializer,UserProfileSerializer
from rest_framework.exceptions import AuthenticationFailed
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
    # Public endpoint: skip token parsing so a stale Clerk cookie can't 401 it.
    authentication_classes = []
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



# class MeResponseSerializer(serializers.ModelSerializer):
#     class Meta:
#         model = ClerkUserProfile
#         fields = [
#             "id",
#             "clerk_id",
#             "email",
#             "full_name",
#             "phone",
#             "created_at",
#         ]
#         read_only_fields = fields


# class MeUpdateSerializer(serializers.Serializer):
#     full_name = serializers.CharField(
#         required=False,
#         max_length=255,
#         allow_blank=False
#     )

#     phone = serializers.CharField(
#         required=False,
#         allow_blank=False
#     )

#     def to_internal_value(self, data):
#         # Reject fields that users are not allowed to update
#         allowed_fields = {"full_name", "phone"}
#         unknown_fields = set(data.keys()) - allowed_fields

#         if unknown_fields:
#             field = sorted(unknown_fields)[0]
#             raise serializers.ValidationError({
#                 field: "This field cannot be updated."
#             })

#         return super().to_internal_value(data)

#     def validate_phone(self, value):
#         if not re.fullmatch(r"\d{10}", value):
#             raise serializers.ValidationError(
#                 "Phone number must contain 10 digits"
#             )

#         return value

#     def validate(self, attrs):
#         if not attrs:
#             raise serializers.ValidationError(
#                 "At least one field is required."
#             )

#         return attrs

    


class MeAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def get_clerk_claims(self, request):
        claims = request.user.payload

        if not isinstance(claims, dict):
            raise AuthenticationFailed(
                "Invalid Clerk authentication payload"
            )

        if not claims.get("sub"):
            raise AuthenticationFailed(
                "Clerk user ID not found in token"
            )

        return claims

    def get_or_create_profile(self, request):

        claims = self.get_clerk_claims(request)

        clerk_id = claims.get("sub")
        email = claims.get("email")
        full_name = claims.get("full_name") or ""

        if not email:
            raise AuthenticationFailed(
                "Email not found in Clerk token. "
                "Configure Clerk session claims."
            )

        profile, created = UserProfile.objects.get_or_create(
            clerk_id=clerk_id,
            defaults={
                "email": email,
                "full_name": full_name,
            },
        )

        if created:
            logger.info(
                "Created profile for Clerk user: %s",
                clerk_id
            )

        return profile

    @extend_schema(
        operation_id="getCurrentUser",
        tags=["Authentication"],
        summary="Get current user account",
        description=(
            "Returns the authenticated user's account details "
            "from Supabase. Creates a profile if it does not exist."
        ),
        responses={
            200: UserProfileSerializer,
            401: OpenApiResponse(
                description="Missing or invalid Clerk token."
            ),
        },
    )
    def get(self, request):

        profile = self.get_or_create_profile(request)

        serializer = UserProfileSerializer(profile)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    @extend_schema(
        operation_id="updateCurrentUser",
        tags=["Authentication"],
        summary="Update current user account",
        description=(
            "Updates the authenticated user's full name "
            "and phone number. Email cannot be changed here."
        ),
        request=MeUpdateSerializer,
        responses={
            200: UserProfileSerializer,
            400: ProfileErrorSerializer,
            401: OpenApiResponse(
                description="Missing or invalid Clerk token."
            ),
        },
    )
    def patch(self, request):

        serializer = MeUpdateSerializer(
            data=request.data,
            partial=True,
        )

        if not serializer.is_valid():
            errors = serializer.errors
            field = next(iter(errors), None)
            message = errors.get(field, ["Invalid input"])[0]

            return Response(
                {
                    "error": str(message),
                    "field": field,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile = self.get_or_create_profile(request)

        for field, value in serializer.validated_data.items():
            setattr(profile, field, value)

        profile.save()

        response_serializer = UserProfileSerializer(profile)

        return Response(
            response_serializer.data,
            status=status.HTTP_200_OK,
        )



