
from django.utils import timezone

from drf_spectacular.utils import extend_schema

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ContactProgress
from .progress_serializers import ContactProgressSerializer
from .views import get_user_lead


@extend_schema(
    tags=["Contact"],
    responses=ContactProgressSerializer
)
class ContactProgressView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, lead_id):

        lead = get_user_lead(request, lead_id)

        progress, created = ContactProgress.objects.get_or_create(
            lead=lead
        )

        serializer = ContactProgressSerializer(progress)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )

    @extend_schema(
        request=ContactProgressSerializer,
        responses=ContactProgressSerializer
    )
    def patch(self, request, lead_id):

        lead = get_user_lead(request, lead_id)

        progress, created = ContactProgress.objects.get_or_create(
            lead=lead
        )

        serializer = ContactProgressSerializer(
            progress,
            data=request.data,
            partial=True
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )


@extend_schema(
    tags=["Contact"],
    request=None,
    responses=ContactProgressSerializer
)
class ContactProgressCompleteView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request, lead_id):

        lead = get_user_lead(request, lead_id)

        progress, created = ContactProgress.objects.get_or_create(
            lead=lead
        )

        if progress.completed_at is None:

            progress.completed_at = timezone.now()

            progress.save(
                update_fields=[
                    "completed_at",
                    "updated_at"
                ]
            )

        serializer = ContactProgressSerializer(progress)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )
