
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import Callback
from .serializers import CallbackSerializer


class CallbackViewSet(viewsets.ModelViewSet):

    serializer_class = CallbackSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Callback.objects.filter(
            lead__owner__clerk_id=self.request.user.id
        ).select_related("lead")

        lead_id = self.request.query_params.get("lead_id")

        if lead_id:
            queryset = queryset.filter(
                lead__lead_code=lead_id
            )

        return queryset
