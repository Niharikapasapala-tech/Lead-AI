
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from .models import LeadClosing
from .serializers import LeadClosingSerializer


class LeadClosingViewSet(viewsets.ModelViewSet):

    queryset = LeadClosing.objects.all()
    serializer_class = LeadClosingSerializer
    lookup_field = "closing_id"

    def create(self, request, *args, **kwargs):
        lead_id = request.data.get("lead_id")

        if LeadClosing.objects.filter(
            lead__lead_code=lead_id
        ).exists():
            return Response(
                {
                    "detail": "A closing already exists for this lead."
                },
                status=status.HTTP_409_CONFLICT
            )


    serializer_class = LeadClosingSerializer

    lookup_field = "closing_id"

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        closing = serializer.save()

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
        closing = serializer.save()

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
        closing = serializer.save()

        return Response(
            self.get_serializer(closing).data,
            status=status.HTTP_200_OK
        )