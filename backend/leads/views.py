
from datetime import timedelta
import uuid

from django.db import transaction
from django.db.models import Count
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.models import UserProfile

from .models import Lead, Status
from .serializers import LeadSerializer
from .csv_utils import lead_csv_parse, lead_duplicates

from drf_spectacular.utils import extend_schema
from drf_spectacular.types import OpenApiTypes


# --------------------------------------------------
# 1. Get authenticated user's profile
# --------------------------------------------------

def get_clerk_profile(request):

    clerk_user_id = getattr(
        request.user,
        "id",
        None
    )

    if not clerk_user_id:
        raise NotFound(
            "Authenticated Clerk user ID not found."
        )

    try:
        return UserProfile.objects.get(
            clerk_id=clerk_user_id
        )

    except UserProfile.DoesNotExist:
        raise NotFound(
            "User profile not found. Please complete your profile first."
        )


# --------------------------------------------------
# 2. Lead ViewSet
# --------------------------------------------------

class LeadViewSet(viewsets.ModelViewSet):

    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = "lead_code"

    def get_queryset(self):

        profile = get_clerk_profile(self.request)

        return Lead.objects.filter(
            owner=profile
        ).order_by("-created_at")

    def generate_lead_code(self):

        while True:

            lead_code = (
                f"LEAD-{uuid.uuid4().hex[:8].upper()}"
            )

            if not Lead.objects.filter(
                lead_code=lead_code
            ).exists():

                return lead_code

    def perform_create(self, serializer):

        profile = get_clerk_profile(self.request)

        serializer.save(
            owner=profile,
            lead_code=self.generate_lead_code()
        )

    # --------------------------------------------------
    # 3. Update lead status
    # --------------------------------------------------

    @action(
        detail=True,
        methods=["post"],
        url_path="status"
    )
    def update_status(self, request, lead_code=None):

        lead = self.get_object()

        new_status = request.data.get("status")

        valid_statuses = [
            choice[0]
            for choice in Status.choices
        ]

        if new_status not in valid_statuses:

            raise ValidationError({
                "status": (
                    "Invalid status. Allowed values: "
                    + ", ".join(valid_statuses)
                )
            })

        lead.status = new_status

        lead.save(update_fields=[
            "status",
            "updated_at"
        ])

        return Response(
            LeadSerializer(lead).data,
            status=status.HTTP_200_OK
        )

    # --------------------------------------------------
    # 4. Lead statistics
    # --------------------------------------------------

    @action(
        detail=False,
        methods=["get"],
        url_path="stats"
    )
    def statistics(self, request):

        queryset = self.get_queryset()

        today = timezone.localdate()

        status_counts = {
            item["status"]: item["count"]
            for item in queryset.values(
                "status"
            ).annotate(
                count=Count("id")
            )
        }

        category_counts = {
            item["category"]: item["count"]
            for item in queryset.values(
                "category"
            ).annotate(
                count=Count("id")
            )
        }

        return Response({
            "total_leads": queryset.count(),
            "by_status": status_counts,
            "by_category": category_counts,
            "follow_ups_today": queryset.filter(
                follow_up_date=today
            ).count(),
            "overdue_follow_ups": queryset.filter(
                follow_up_date__lt=today
            ).count(),
        })

    # --------------------------------------------------
    # 5. CSV Import
    # --------------------------------------------------

    @extend_schema(
        operation_id="import_leads_csv",
        summary="Import leads from CSV",
        description=(
            "Upload a CSV file to import leads. "
            "The CSV must contain a name column. "
            "Maximum file size is 5 MB."
        ),
        request={
            "multipart/form-data": {
                "type": "object",
                "properties": {
                    "file": {
                        "type": "string",
                        "format": "binary",
                        "description": "Select a CSV file."
                    }
                },
                "required": ["file"]
            }
        },
        responses={
            200: OpenApiTypes.OBJECT,
            400: OpenApiTypes.OBJECT,
        }
    )
    @action(
        detail=False,
        methods=["post"],
        url_path="import",
        parser_classes=[
            MultiPartParser,
            FormParser
        ]
    )
    def import_csv(self, request):

        profile = get_clerk_profile(request)

        uploaded_file = request.FILES.get("file")

        if not uploaded_file:
            raise ValidationError({
                "file": "Please upload a CSV file."
            })

        if not uploaded_file.name.lower().endswith(".csv"):
            raise ValidationError({
                "file": "Only CSV files are supported."
            })

        if uploaded_file.size > 5 * 1024 * 1024:
            raise ValidationError({
                "file": "Maximum CSV file size is 5 MB."
            })

        # Parse CSV using existing helper
        rows, parsing_errors = lead_csv_parse(
            uploaded_file
        )

        # Find duplicates using existing helper
        duplicates = lead_duplicates(
            rows,
            profile
        )

        imported = []
        failed = []
        duplicate_rows = []

        for error in parsing_errors:
            failed.append(error)

        for row in rows:

            row_number = row["_row_number"]

            if row_number in duplicates:

                duplicate_rows.append({
                    "row": row_number,
                    "reasons": duplicates[row_number]
                })

                continue

            # Convert comma-separated tags into a list
            tags_value = row.get("tags", "")

            if isinstance(tags_value, str):
                row["tags"] = [
                    tag.strip()
                    for tag in tags_value.split(",")
                    if tag.strip()
                ]

            row.pop("_row_number", None)

            # Validate each CSV row
            serializer = LeadSerializer(
                data=row
            )

            if not serializer.is_valid():

                failed.append({
                    "row": row_number,
                    "errors": serializer.errors
                })

                continue

            try:

                with transaction.atomic():

                    lead_code = self.generate_lead_code()

                    lead = serializer.save(
                        owner=profile,
                        lead_code=lead_code
                    )

                    imported.append({
                        "row": row_number,
                        "lead_code": lead.lead_code,
                        "name": lead.name
                    })

            except Exception as exc:

                failed.append({
                    "row": row_number,
                    "errors": str(exc)
                })

        return Response({
            "message": "CSV import completed.",
            "summary": {
                "total_rows": len(rows),
                "imported": len(imported),
                "duplicates": len(duplicate_rows),
                "failed": len(failed)
            },
            "imported": imported,
            "duplicates": duplicate_rows,
            "failed": failed
        }, status=status.HTTP_200_OK)


# --------------------------------------------------
# 6. Follow-up list API
# --------------------------------------------------

class FollowUpListAPIView(ListAPIView):

    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        profile = get_clerk_profile(self.request)

        today = timezone.localdate()

        queryset = Lead.objects.filter(
            owner=profile,
            follow_up_date__isnull=False
        )

        due = self.request.query_params.get("due")

        if due == "today":

            queryset = queryset.filter(
                follow_up_date=today
            )

        elif due == "overdue":

            queryset = queryset.filter(
                follow_up_date__lt=today
            )

        elif due == "week":

            next_week = today + timedelta(days=7)

            queryset = queryset.filter(
                follow_up_date__gte=today,
                follow_up_date__lte=next_week
            )

        elif due is not None:

            raise ValidationError({
                "due": (
                    "Allowed values are today, overdue, week."
                )
            })

        return queryset.order_by("follow_up_date")
