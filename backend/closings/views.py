from decimal import Decimal

from django.db.models import Count, Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from leads.activity import log_activity

from .models import LeadClosing
from .serializers import LeadClosingSerializer


class DuplicateLeadClosing(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "A closing already exists for this lead."
    default_code = "duplicate_closing"


class LeadClosingViewSet(viewsets.ModelViewSet):

    """Closing API. Every query is limited to the signed-in user's own leads."""

    queryset = LeadClosing.objects.all()
    serializer_class = LeadClosingSerializer
    lookup_field = "closing_id"
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = LeadClosing.objects.select_related("lead").filter(
            lead__owner__clerk_id=self.request.user.id
        )

        lead_id = self.request.query_params.get("lead_id")
        if lead_id:
            qs = qs.filter(lead__lead_code=lead_id)

        deal_status = self.request.query_params.get("deal_status")
        if deal_status:
            qs = qs.filter(deal_status=deal_status)

        billing_status = self.request.query_params.get("billing_status")
        if billing_status:
            qs = qs.filter(billing_status=billing_status)

        return qs.order_by("-created_at")

    @action(detail=False, methods=["get"])
    def summary(self, request):
        qs = self.get_queryset()

        def money(filtered_qs):
            amount = filtered_qs.aggregate(total=Sum("billing_amount"))["total"]
            return f"{(amount or Decimal('0.00')):.2f}"

        by_deal = {
            item["deal_status"]: item["count"]
           for item in qs.order_by().values("deal_status").annotate(count=Count("id")) 
        }

        return Response({
            "count": qs.count(),
            "total_billed": money(qs),
            "paid": money(qs.filter(billing_status="Paid")),
            "pending": money(qs.filter(billing_status="Pending")),
            "partially_paid": money(qs.filter(billing_status="Partially Paid")),
            "overdue": money(qs.filter(billing_status="Overdue")),
            "by_deal_status": {
                value: by_deal.get(value, 0)
                for value in ["In Progress", "Won", "Lost"]
            },
        })

    def perform_create(self, serializer):
        lead = serializer.validated_data["lead"]

        if lead.owner.clerk_id != self.request.user.id:
            raise NotFound("Lead not found.")

        if LeadClosing.objects.filter(lead=lead).exists():
            raise DuplicateLeadClosing()

        serializer.save()

    def perform_update(self, serializer):
        instance = serializer.instance
        old_status = instance.deal_status

        lead = serializer.validated_data.get("lead", instance.lead)

        if lead.owner.clerk_id != self.request.user.id:
            raise NotFound("Lead not found.")

        if LeadClosing.objects.filter(lead=lead).exclude(pk=instance.pk).exists():
            raise DuplicateLeadClosing()

        closing = serializer.save()
        new_status = closing.deal_status

        if old_status != new_status and new_status in ["Won", "Lost"]:
            lead = closing.lead
            lead.status = new_status
            lead.save(update_fields=["status"])

            log_activity(
                lead,
                "closing_updated",
                f"Closing status changed from {old_status} to {new_status}.",
                **{
                    "from": old_status,
                    "to": new_status,
                }
            )

    def create(self, request, *args, **kwargs):
        lead_id = request.data.get("lead_id")

        if LeadClosing.objects.filter(
            lead__lead_code=lead_id,
            lead__owner__clerk_id=request.user.id,
        ).exists():
            return Response(
                {"detail": "A closing already exists for this lead."},
                status=status.HTTP_409_CONFLICT,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        closing = serializer.instance

        return Response(
            self.get_serializer(closing).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        closing = serializer.instance

        return Response(
            self.get_serializer(closing).data,
            status=status.HTTP_200_OK,
        )

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(
            instance,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        closing = serializer.instance

        return Response(
            self.get_serializer(closing).data,
            status=status.HTTP_200_OK,
        )
