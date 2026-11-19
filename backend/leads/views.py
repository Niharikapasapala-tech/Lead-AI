
from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.models import UserProfile
from .models import Lead, Status
from .serializers import LeadSerializer


def get_clerk_profile(request):
    """
    Find the database profile belonging to
    the currently authenticated Clerk user.
    """

    clerk_user_id = request.user.id

    try:
        return UserProfile.objects.get(
            clerk_id=clerk_user_id
        )
    except UserProfile.DoesNotExist:
        raise NotFound(
            "User profile not found. Please complete your profile first."
        )


class LeadViewSet(viewsets.ModelViewSet):

    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = "lead_code"

    def get_profile(self):
        return get_clerk_profile(self.request)

    def get_queryset(self):
        profile = self.get_profile()

        return Lead.objects.filter(
            owner=profile
        )

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(owner=profile)

    # ---------------------------------------
    # POST /api/v1/leads/{lead_code}/status/
    # ---------------------------------------

    @action(
        detail=True,
        methods=["post"],
        url_path="status"
    )
    def update_status(self, request, lead_code=None):

        lead = self.get_object()
        new_status = request.data.get("status")

        valid_statuses = [
            choice[0] for choice in Status.choices
        ]

        if new_status not in valid_statuses:
            return Response(
                {
                    "success": False,
                    "message": "Invalid status",
                    "allowed_statuses": valid_statuses
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        lead.status = new_status

        lead.save(
            update_fields=["status", "updated_at"]
        )

        return Response(
            {
                "success": True,
                "message": "Lead status updated successfully",
                "data": {
                    "lead_code": lead.lead_code,
                    "status": lead.status
                }
            },
            status=status.HTTP_200_OK
        )

    # ---------------------------------------
    # GET /api/v1/leads/stats/
    # ---------------------------------------

    @action(
        detail=False,
        methods=["get"],
        url_path="stats"
    )
    def stats(self, request):

        queryset = self.get_queryset()

        today = timezone.localdate()

        total_leads = queryset.count()

        status_counts = list(
            queryset.values("status").annotate(
                count=Count("id")
            ).order_by("status")
        )

        category_counts = list(
            queryset.values("category").annotate(
                count=Count("id")
            ).order_by("category")
        )

        today_count = queryset.filter(
            follow_up_date=today
        ).count()

        overdue_count = queryset.filter(
            follow_up_date__lt=today
        ).count()

        return Response(
            {
                "success": True,
                "data": {
                    "total_leads": total_leads,
                    "by_status": status_counts,
                    "by_category": category_counts,
                    "follow_ups_today": today_count,
                    "overdue_follow_ups": overdue_count
                }
            },
            status=status.HTTP_200_OK
        )


# -------------------------------------------
# GET /api/v1/follow-ups/?due=today
# GET /api/v1/follow-ups/?due=overdue
# GET /api/v1/follow-ups/?due=week
# -------------------------------------------

class FollowUpListAPIView(ListAPIView):

    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        profile = get_clerk_profile(self.request)

        today = timezone.localdate()

        due = self.request.query_params.get("due")

        queryset = Lead.objects.filter(
            owner=profile,
            follow_up_date__isnull=False
        )

        if due == "today":

            return queryset.filter(
                follow_up_date=today
            )

        elif due == "overdue":

            return queryset.filter(
                follow_up_date__lt=today
            )

        elif due == "week":

            next_week = today + timedelta(days=7)

            return queryset.filter(
                follow_up_date__gte=today,
                follow_up_date__lte=next_week
            )

        raise ValidationError(
            {
                "due": "Provide a valid value: today, overdue, or week."
            }
        )
