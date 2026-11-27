
from django.db import transaction
from django.shortcuts import get_object_or_404

from drf_spectacular.utils import extend_schema

from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from leads.models import Lead

from .models import ContactMethod
from .serializers import ContactMethodSerializer


def get_user_lead(request, lead_id):
    return get_object_or_404(
        Lead,
        lead_code=lead_id,
        owner__clerk_id=request.user.id,
    )


@extend_schema(tags=["Contact"])
class LeadContactMethodsView(generics.ListCreateAPIView):

    serializer_class = ContactMethodSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        lead = get_user_lead(
            self.request,
            self.kwargs["lead_id"]
        )

        return ContactMethod.objects.filter(lead=lead)

    def perform_create(self, serializer):
        lead = get_user_lead(
            self.request,
            self.kwargs["lead_id"]
        )

        serializer.save(lead=lead)


@extend_schema(tags=["Contact"])
class ContactMethodDetailView(
    generics.RetrieveUpdateDestroyAPIView
):

    serializer_class = ContactMethodSerializer
    permission_classes = [IsAuthenticated]

    http_method_names = [
        "get",
        "patch",
        "delete",
        "head",
        "options"
    ]

    def get_queryset(self):
        return ContactMethod.objects.filter(
            lead__owner__clerk_id=self.request.user.id
        )


@extend_schema(tags=["Contact"])
class ContactMethodPreferView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):

        method = get_object_or_404(
            ContactMethod.objects.filter(
                lead__owner__clerk_id=request.user.id
            ),
            pk=pk,
        )

        with transaction.atomic():

            ContactMethod.objects.filter(
                lead_id=method.lead_id
            ).update(
                is_preferred=False
            )

            ContactMethod.objects.filter(
                pk=method.pk
            ).update(
                is_preferred=True
            )

        method.refresh_from_db()

        return Response(
            ContactMethodSerializer(method).data,
            status=status.HTTP_200_OK,
        )
