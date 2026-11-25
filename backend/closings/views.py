from rest_framework import viewsets, status
from rest_framework.exceptions import APIException, NotFound
from rest_framework.response import Response

from .models import LeadClosing
from .serializers import LeadClosingSerializer


class DuplicateLeadClosing(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "A closing already exists for this lead."
    default_code = "duplicate_closing"


class LeadClosingViewSet(viewsets.ModelViewSet):

    queryset = LeadClosing.objects.all()

    serializer_class = LeadClosingSerializer

    lookup_field = "closing_id"

    def get_queryset(self):
        return LeadClosing.objects.filter(
            lead__owner__clerk_id=self.request.user.id
        )

    def perform_create(self, serializer):
        lead = serializer.validated_data["lead"]
        if lead.owner.clerk_id != self.request.user.id:
            raise NotFound("Lead not found.")
        if LeadClosing.objects.filter(lead=lead).exists():
            raise DuplicateLeadClosing()
        serializer.save()

    def perform_update(self, serializer):
        instance = serializer.instance
        lead = serializer.validated_data.get("lead", instance.lead)
        if lead.owner.clerk_id != self.request.user.id:
            raise NotFound("Lead not found.")
        if LeadClosing.objects.filter(lead=lead).exclude(pk=instance.pk).exists():
            raise DuplicateLeadClosing()
        serializer.save()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        closing = serializer.instance

        return Response(
            self.get_serializer(closing).data,
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        instance = self.get_object()

        serializer = self.get_serializer(
            instance,
            data=request.data
        )

        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        closing = serializer.instance

        return Response(
            self.get_serializer(closing).data,
            status=status.HTTP_200_OK
        )

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()

        serializer = self.get_serializer(
            instance,
            data=request.data,
            partial=True
        )

        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        closing = serializer.instance

        return Response(
            self.get_serializer(closing).data,
            status=status.HTTP_200_OK
        )