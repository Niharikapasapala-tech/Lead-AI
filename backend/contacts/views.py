
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import LeadContact, ContactMethod, ContactProgress
from .serializers import (
    LeadContactSerializer,
    ContactMethodSerializer,
    ContactProgressSerializer,
)


class LeadContactViewSet(viewsets.ModelViewSet):
    serializer_class = LeadContactSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return LeadContact.objects.filter(
            lead__owner__clerk_id=self.request.user.id
        ).select_related("lead")


class ContactMethodViewSet(viewsets.ModelViewSet):
    serializer_class = ContactMethodSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ContactMethod.objects.filter(
            lead__owner__clerk_id=self.request.user.id
        ).select_related("lead")


class ContactProgressViewSet(viewsets.ModelViewSet):
    serializer_class = ContactProgressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ContactProgress.objects.filter(
            lead__owner__clerk_id=self.request.user.id
        ).select_related("lead")
