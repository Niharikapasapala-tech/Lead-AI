
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import Closing
from .serializers import ClosingSerializer


class ClosingViewSet(viewsets.ModelViewSet):

    serializer_class = ClosingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Closing.objects.filter(
            lead__owner__clerk_id=self.request.user.id
        ).select_related("lead")

        status = self.request.query_params.get("status")

        if status:
            queryset = queryset.filter(status=status)

        return queryset
