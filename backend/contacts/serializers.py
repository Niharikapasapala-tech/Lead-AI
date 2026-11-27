
from rest_framework import serializers
from leads.models import Lead
from .models import LeadContact, ContactMethod, ContactProgress


class OwnedLeadField(serializers.SlugRelatedField):
    """Only allow selecting leads owned by the logged-in user."""

    def get_queryset(self):
        queryset = super().get_queryset()
        request = self.context.get("request")

        if request and request.user.is_authenticated:
            return queryset.filter(owner__clerk_id=request.user.id)

        return queryset.none()


class LeadContactSerializer(serializers.ModelSerializer):

    lead_id = OwnedLeadField(
        slug_field="lead_code",
        queryset=Lead.objects.all(),
        source="lead"
    )

    name = serializers.CharField(source="lead.name", read_only=True)
    company_name = serializers.CharField(source="lead.company", read_only=True)
    email = serializers.EmailField(source="lead.email", read_only=True)
    phone_number = serializers.CharField(source="lead.phone", read_only=True)

    class Meta:
        model = LeadContact
        fields = [
            "id", "lead_id", "name", "company_name",
            "contact_person", "email", "phone_number",
            "designation", "contact_status",
            "communication_channel", "last_contacted_date",
            "remarks", "next_followup_date",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "name", "company_name", "email",
            "phone_number", "created_at", "updated_at",
        ]


class ContactMethodSerializer(serializers.ModelSerializer):

    lead_id = OwnedLeadField(
        slug_field="lead_code",
        queryset=Lead.objects.all(),
        source="lead"
    )

    name = serializers.CharField(source="lead.name", read_only=True)
    company_name = serializers.CharField(source="lead.company", read_only=True)

    class Meta:
        model = ContactMethod
        fields = [
            "id", "lead_id", "name", "company_name",
            "contact_type", "contact_value", "is_preferred",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "name", "company_name", "created_at", "updated_at",
        ]


class ContactProgressSerializer(serializers.ModelSerializer):

    lead_id = OwnedLeadField(
        slug_field="lead_code",
        queryset=Lead.objects.all(),
        source="lead"
    )

    name = serializers.CharField(source="lead.name", read_only=True)
    company_name = serializers.CharField(source="lead.company", read_only=True)

    class Meta:
        model = ContactProgress
        fields = [
            "id", "lead_id", "name", "company_name",
            "status", "completed_at", "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "name", "company_name",
            "completed_at", "created_at", "updated_at",
        ]
