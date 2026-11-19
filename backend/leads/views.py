
from datetime import timedelta

from django.db.models import Count
from django.utils import timezone

from rest_framework import status as http_status, viewsets
from rest_framework.decorators import action
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Lead
from .serializers import LeadSerializer
from .services import (
    next_lead_code,
    score_and_category,
    can_move,
)


# --------------------------------------------------
# Pagination
# --------------------------------------------------

class LeadPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 50


# --------------------------------------------------
# Leads API
# --------------------------------------------------

class LeadViewSet(viewsets.ModelViewSet):

    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated]

    lookup_field = "lead_code"
    lookup_url_kwarg = "id"

    pagination_class = LeadPagination

    filter_backends = [
        SearchFilter,
        OrderingFilter,
    ]

    search_fields = [
        "name",
        "email",
        "phone",
        "company",
        "city",
        "source",
    ]

    ordering_fields = [
        "name",
        "created_at",
        "updated_at",
        "budget",
        "score",
        "follow_up_date",
    ]

    ordering = ["-created_at"]

    # ----------------------------------------------
    # Get only the logged-in user's leads
    # ----------------------------------------------

    def get_queryset(self):

        qs = Lead.objects.filter(
            owner__clerk_id=self.request.user.id
        )

        status_filter = self.request.query_params.get("status")
        category_filter = self.request.query_params.get("category")
        source_filter = self.request.query_params.get("source")
        city_filter = self.request.query_params.get("city")

        if status_filter:
            qs = qs.filter(status=status_filter)

        if category_filter:
            qs = qs.filter(category=category_filter)

        if source_filter:
            qs = qs.filter(source__iexact=source_filter)

        if city_filter:
            qs = qs.filter(city__iexact=city_filter)

        return qs

    # ----------------------------------------------
    # Create lead
    # ----------------------------------------------

    def perform_create(self, serializer):

        data = serializer.validated_data

        score, category = score_and_category(data)

        serializer.save(
            owner_id=self.get_owner_id(),
            lead_code=next_lead_code(),
            score=score,
            category=category,
        )

    def get_owner_id(self):
        """
        Resolve the existing UserProfile using the Clerk ID.
        """

        from api.models import UserProfile

        profile = UserProfile.objects.get(
            clerk_id=self.request.user.id
        )

        return profile.pk

    # ----------------------------------------------
    # Update lead and recalculate score/category
    # ----------------------------------------------

    def perform_update(self, serializer):

        lead = serializer.save()

        lead_data = {
            "name": lead.name,
            "email": lead.email,
            "phone": lead.phone,
            "company": lead.company,
            "source": lead.source,
            "city": lead.city,
            "budget": lead.budget,
        }

        score, category = score_and_category(lead_data)

        lead.score = score
        lead.category = category

        lead.save(
            update_fields=[
                "score",
                "category",
                "updated_at",
            ]
        )

    # ----------------------------------------------
    # Change lead status
    # POST /api/v1/leads/{id}/status/
    # ----------------------------------------------

    @action(detail=True, methods=["post"])
    def status(self, request, id=None):

        lead = self.get_object()

        new_status = request.data.get("status")

        if not new_status:
            return Response(
                {"detail": "Status is required."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        if not can_move(lead.status, new_status):

            return Response(
                {
                    "detail": (
                        f"Cannot move from {lead.status} "
                        f"to {new_status}."
                    )
                },
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        lead.status = new_status

        lead.save(
            update_fields=[
                "status",
                "updated_at",
            ]
        )

        return Response(
            LeadSerializer(lead).data,
            status=http_status.HTTP_200_OK,
        )

    # ----------------------------------------------
    # Lead statistics
    # GET /api/v1/leads/stats/
    # ----------------------------------------------

    @action(detail=False, methods=["get"])
    def stats(self, request):

        qs = self.get_queryset()

        total = qs.count()

        hot = qs.filter(category="Hot").count()
        warm = qs.filter(category="Warm").count()
        cold = qs.filter(category="Cold").count()

        converted = qs.filter(status="Won").count()

        conversion_rate = (
            round((converted / total) * 100, 2)
            if total > 0
            else 0
        )

        by_source = list(
            qs.values("source")
            .annotate(count=Count("id"))
            .order_by("source")
        )

        return Response({
            "total": total,
            "hot": hot,
            "warm": warm,
            "cold": cold,
            "converted": converted,
            "conversion_rate": conversion_rate,
            "by_source": by_source,
        })


# --------------------------------------------------
# Follow-ups API
# GET /api/v1/follow-ups/?due=today
# --------------------------------------------------

class FollowUpView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        today = timezone.localdate()

        due = request.query_params.get("due", "today")

        qs = Lead.objects.filter(
            owner__clerk_id=request.user.id,
            follow_up_date__isnull=False,
        ).exclude(
            status__in=["Won", "Lost"]
        )

        if due == "today":

            qs = qs.filter(
                follow_up_date=today
            )

        elif due == "overdue":

            qs = qs.filter(
                follow_up_date__lt=today
            )

        elif due == "week":

            qs = qs.filter(
                follow_up_date__gte=today,
                follow_up_date__lte=today + timedelta(days=7),
            )

        else:

            return Response(
                {
                    "detail": (
                        "Invalid due filter. "
                        "Use today, overdue or week."
                    )
                },
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        qs = qs.order_by("follow_up_date")

        serializer = LeadSerializer(
            qs,
            many=True,
        )

        return Response({
            "count": qs.count(),
            "results": serializer.data,
        })
