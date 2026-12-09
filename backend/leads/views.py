
import csv
import logging
from datetime import timedelta

from django.db.models import Count
from django.http import HttpResponse
from django.utils import timezone

from rest_framework import status as http_status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, AuthenticationFailed
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .activity import log_activity
from .importer import import_leads
from .models import Lead, LeadActivity
from .serializers import (
    CallbackSerializer,
    LeadActivitySerializer,
    LeadSerializer,
)
from .serializers import CallbackSerializer, LeadActivitySerializer, LeadSerializer
from datetime import date, timedelta
from rest_framework.exceptions import APIException, AuthenticationFailed, ValidationError
from closings.serializers import LeadClosingSerializer
from .serializers import CallbackTransferSerializer
from .services import transfer_callback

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

logger = logging.getLogger(__name__)


# Pagination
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


class ActivityPagination(PageNumberPagination):
    page_size = 20


# Duplicate email exception
class DuplicateLeadEmail(APIException):

    status_code = http_status.HTTP_409_CONFLICT
    default_detail = "A lead with this email already exists."
    default_code = "duplicate_email"


# Allowed status transitions
STATUS_TRANSITIONS = {
    "New": ["Contacted"],
    "Contacted": ["Qualified", "Lost"],
    "Qualified": ["Won", "Lost"],
    "Won": [],
    "Lost": [],
}


# Leads API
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
    ]

    ordering_fields = [
        "score",
        "name",
        "created_at",
    ]

    ordering = ["-created_at"]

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

    # Get only the logged-in user's leads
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

    def perform_create(self, serializer):

        owner = self.get_owner_profile()
        data = serializer.validated_data

        email = data.get("email")

        if email and Lead.objects.filter(
            owner=owner,
            email__iexact=email,
        ).exists():

            raise DuplicateLeadEmail()

        score, category = score_and_category(data)

        lead = serializer.save(
            owner=owner,
            lead_code=next_lead_code(),
            score=score,
            category=category,
        )

        log_activity(
            lead,
            LeadActivity.Type.LEAD_CREATED,
            "Lead created",
        )

    def perform_update(self, serializer):

        instance = serializer.instance

        changed_fields = sorted(
            field
            for field, value in serializer.validated_data.items()
            if getattr(instance, field) != value
        )

        lead = serializer.save()

        fields_to_recalculate = {"email", "phone", "budget", "source"}

        if fields_to_recalculate.intersection(changed_fields):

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

            lead.save(update_fields=["score", "category", "updated_at"])

        if changed_fields:
            log_activity(
                lead,
                LeadActivity.Type.LEAD_UPDATED,
                f"Updated: {', '.join(changed_fields)}",
            )

    # CSV Import API
    @action(
        detail=False,
        methods=["post"],
        url_path="import",
        parser_classes=[MultiPartParser],
    )
    def import_csv(self, request):

        file = request.FILES.get("file")

        if not file:
            return Response(
                {"detail": "CSV file is required."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        try:
            owner = self.get_owner_profile()

            result = import_leads(
                file,
                owner,
                self.perform_create,
            )

            return Response(
                result,
                status=http_status.HTTP_200_OK,
            )

        except (ValueError, UnicodeDecodeError) as exc:
            return Response(
                {"detail": str(exc)},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

    # CSV Export API
    @action(
        detail=False,
        methods=["get"],
        url_path="export",
    )
    def export(self, request):

        qs = self.filter_queryset(self.get_queryset())

        response = HttpResponse(content_type="text/csv")

        response["Content-Disposition"] = (
            'attachment; filename="leads.csv"'
        )

        writer = csv.writer(response)

        columns = [
            "id",
            "name",
            "email",
            "phone",
            "company",
            "source",
            "city",
            "budget",
            "status",
            "score",
            "category",
            "tags",
            "follow_up_date",
            "created_at",
        ]

        writer.writerow(columns)

        for lead in qs:

            tags = getattr(lead, "tags", "")

            if hasattr(tags, "all"):
                tags = ",".join(str(tag) for tag in tags.all())

            elif isinstance(tags, (list, tuple, set)):
                tags = ",".join(str(tag) for tag in tags)

            writer.writerow([
                lead.pk,
                lead.name,
                lead.email,
                lead.phone,
                lead.company,
                lead.source,
                lead.city,
                lead.budget,
                lead.status,
                lead.score,
                lead.category,
                tags or "",
                lead.follow_up_date,
                lead.created_at,
            ])

        return response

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

        previous_status = lead.status
        lead.status = new_status

        lead.save(
            update_fields=[
                "status",
                "updated_at",
            ]
        )

        log_activity(
            lead,
            LeadActivity.Type.STATUS_CHANGED,
            f"Status changed from {previous_status} to {new_status}",
            **{"from": previous_status, "to": new_status},
        )

        return Response(
            LeadSerializer(lead).data,
            status=http_status.HTTP_200_OK,
        )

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

        source_counts = (
            qs.values("source")
            .annotate(count=Count("id"))
            .order_by("source")
        )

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

    @action(detail=False, methods=["get"], url_path="pipeline")
    def pipeline(self, request):
        qs = self.get_queryset()
        counts = dict(
            qs.values("status").annotate(n=Count("id")).values_list("status", "n")
        )
        stages = [
            {"status": value, "label": label, "count": counts.get(value, 0)}
            for value, label in Lead.Status.choices
        ]
        return Response({"stages": stages, "total": sum(counts.values())})

    @action(detail=True, methods=["get"])
    def activity(self, request, id=None):

        lead = self.get_object()
        queryset = lead.activities.all()

        paginator = ActivityPagination()

        page = paginator.paginate_queryset(
            queryset,
            request,
            view=self,
        )

        data = LeadActivitySerializer(page, many=True).data

        return paginator.get_paginated_response(data)


# Follow-ups API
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
            qs = qs.filter(follow_up_date=today)

        elif due == "overdue":
            qs = qs.filter(follow_up_date__lt=today)

        elif due == "upcoming":
            qs = qs.filter(
                follow_up_date__gte=today,
                follow_up_date__lte=today + timedelta(days=7),
            )

        else:
            return Response(
                {
                    "detail": (
                        "Invalid due filter. "
                        "Use today, overdue or upcoming."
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


# Callback APIs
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

    def get(self, request):
        def parse_date(name):
            value = request.query_params.get(name)
            if not value:
                return None
            try:
                return date.fromisoformat(value)
            except ValueError as exc:
                raise ValidationError({
                    name: "Enter a valid date in YYYY-MM-DD format."
                }) from exc

        date_from = parse_date("date_from")
        date_to = parse_date("date_to")

        if date_from and date_to and date_from > date_to:
            raise ValidationError({
                "date_to": "Must be on or after date_from."
            })

        callbacks = list_callbacks_for_user(
            request.user.id,
            lead_id=request.query_params.get("lead_id"),
            status=request.query_params.get("status"),
            date_from=date_from,
            date_to=date_to,
        )
        serializer = CallbackSerializer(callbacks, many=True)
        return Response(serializer.data)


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

    def get(self, request, callback_id):
        callback = get_callback_for_user(
            callback_id=callback_id,
            user_id=request.user.id,
        )
        return Response(CallbackSerializer(callback).data)

class CallbackTransferView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, callback_id):
        callback = get_callback_for_user(
            callback_id=callback_id,
            user_id=request.user.id,
        )

        request_serializer = CallbackTransferSerializer(data=request.data)
        request_serializer.is_valid(raise_exception=True)

        callback, closing = transfer_callback(
            callback=callback,
            product=request_serializer.validated_data["product"],
        )

        return Response(
            {
                "callback": CallbackSerializer(callback).data,
                "closing": LeadClosingSerializer(closing).data,
            },
            status=http_status.HTTP_200_OK,
        )
