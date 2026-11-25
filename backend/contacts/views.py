from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import LeadContact
from .serializers import LeadContactSerializer


class LeadContactViewSet(viewsets.ModelViewSet):

    serializer_class = LeadContactSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return LeadContact.objects.all()

    def perform_create(self, serializer):
        serializer.save()