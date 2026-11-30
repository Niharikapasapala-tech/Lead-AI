
from datetime import timedelta
import logging

from django.db.models import Count
from django.utils import timezone

from rest_framework import status as http_status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, AuthenticationFailed
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)

from .models import Lead
from .serializers import CallbackSerializer, LeadSerializer
from .services import (
    next_lead_code,
    score_and_category,
    can_move,
    create_callback,
    delete_callback,
    get_callback_for_user,
    list_callbacks_for_user,
    update_callback,
)


# --------------------------------------------------
# Pagination
# --------------------------------------------------

class LeadPagination(PageNumberPagination):

    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 50

    def get_page_size(self, request):

        page_size = request.query_params.get("page_size")

        if page_size is None:
            return self.page_size

        try:
            page_size = int(page_size)
        except (ValueError, TypeError):
            return self.page_size

        if page_size in [10, 25, 50]:
            return page_size

        return self.page_size


# --------------------------------------------------
# Duplicate email exception
# --------------------------------------------------

class DuplicateLeadEmail(APIException):

    status_code = http_status.HTTP_409_CONFLICT
    default_detail = "A lead with this email already exists."
    default_code = "duplicate_email"


# --------------------------------------------------
# Allowed status transitions
# --------------------------------------------------

STATUS_TRANSITIONS = {
    "New": ["Contacted"],
    "Contacted": ["Qualified", "Lost"],
    "Qualified": ["Won", "Lost"],
    "Won": [],
    "Lost": [],
}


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

    # Search fields from the API guide
    search_fields = [
        "name",
        "email",
        "phone",
        "company",
    ]

    # Only allowed ordering fields from the guide
    ordering_fields = [
        "score",
        "name",
        "created_at",
    ]

    ordering = ["-created_at"]

    # ----------------------------------------------
    # Get existing UserProfile
    # ----------------------------------------------

    def get_owner_profile(self):

        from api.models import UserProfile

        claims = getattr(self.request.user, "payload", {}) or {}
        clerk_id = claims.get("sub") or self.request.user.id

        profile = UserProfile.objects.filter(clerk_id=clerk_id).first()
        if profile:
            return profile

        email = claims.get("email")
        if not email:
            raise AuthenticationFailed(
                "Email not found in Clerk token. "
                "Configure Clerk session claims."
            )

        profile, created = UserProfile.objects.get_or_create(
            clerk_id=clerk_id,
            defaults={
                "email": email,
                "full_name": claims.get("full_name") or "",
            },
        )

        if created:
            logger.info("Created profile for Clerk user: %s", clerk_id)

        return profile

    # ----------------------------------------------
    # Get only the logged-in user's leads
    # ----------------------------------------------

    def get_queryset(self):

        qs = Lead.objects.filter(
            owner__clerk_id=self.request.user.id
        )

        category = self.request.query_params.get("category")
        status_filter = self.request.query_params.get("status")

        if category:
            qs = qs.filter(category=category)

        if status_filter:
            qs = qs.filter(status=status_filter)

        return qs

    # ----------------------------------------------
    # Create lead
    # POST /api/v1/leads/
    # ----------------------------------------------

    def perform_create(self, serializer):

        owner = self.get_owner_profile()
        data = serializer.validated_data

        email = data.get("email")

        # Check duplicate email for this user
        if email and Lead.objects.filter(
            owner=owner,
            email__iexact=email,
        ).exists():

            raise DuplicateLeadEmail()

        score, category = score_and_category(data)

        serializer.save(
            owner=owner,
            lead_code=next_lead_code(),
            score=score,
            category=category,
        )

    # ----------------------------------------------
    # Update lead
    # PATCH /api/v1/leads/{id}/
    # ----------------------------------------------

    def perform_update(self, serializer):

        changed_fields = set(serializer.validated_data.keys())

        lead = serializer.save()

        # Recalculate only when relevant fields change
        fields_to_recalculate = {
            "email",
            "phone",
            "budget",
            "source",
        }

        if changed_fields.intersection(fields_to_recalculate):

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
                    ),
                    "next_options": STATUS_TRANSITIONS.get(
                        lead.status, []
                    ),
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

        # Aggregate in the database
        source_counts = (
            qs.values("source")
            .annotate(count=Count("id"))
            .order_by("source")
        )

        # Guide requires a JSON object, not a list
        by_source = {
            item["source"] or "Unknown": item["count"]
            for item in source_counts
        }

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


class CallbackListCreateView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):
        callbacks = list_callbacks_for_user(request.user.id)
        serializer = CallbackSerializer(callbacks, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = CallbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        callback = create_callback(
            validated_data=serializer.validated_data,
            user_id=request.user.id,
        )

        return Response(
            CallbackSerializer(callback).data,
            status=http_status.HTTP_201_CREATED,
        )


class CallbackDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def patch(self, request, callback_id):
        callback = get_callback_for_user(
            callback_id=callback_id,
            user_id=request.user.id,
        )
        serializer = CallbackSerializer(
            callback,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)

        callback = update_callback(
            callback=callback,
            validated_data=serializer.validated_data,
            user_id=request.user.id,
        )

        return Response(CallbackSerializer(callback).data)

    def delete(self, request, callback_id):
        callback = get_callback_for_user(
            callback_id=callback_id,
            user_id=request.user.id,
        )
        delete_callback(callback)
        return Response(status=http_status.HTTP_204_NO_CONTENT)
