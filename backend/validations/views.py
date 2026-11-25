from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import LeadValidation
from .serializers import LeadValidationSerializer


class LeadValidationViewSet(viewsets.ModelViewSet):

    serializer_class = LeadValidationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return LeadValidation.objects.all()

    # CREATE API
    def perform_create(self, serializer):
        serializer.save()

    # UPDATE API
    def perform_update(self, serializer):
        serializer.save()