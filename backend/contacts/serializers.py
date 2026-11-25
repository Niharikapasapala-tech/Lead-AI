from rest_framework import serializers
from leads.models import Lead
from .models import LeadContact


class LeadContactSerializer(serializers.ModelSerializer):

    lead_id = serializers.SlugRelatedField(
        slug_field="lead_code",
        queryset=Lead.objects.all(),
        source="lead"
    )

    name = serializers.CharField(
        source="lead.name",
        read_only=True
    )

    company_name = serializers.CharField(
        source="lead.company",
        read_only=True
    )

    email = serializers.EmailField(
        source="lead.email",
        read_only=True
    )

    phone_number = serializers.CharField(
        source="lead.phone",
        read_only=True
    )

    class Meta:
        model = LeadContact

        fields = [
            "id",
            "lead_id",
            "name",
            "company_name",
            "contact_person",
            "email",
            "phone_number",
            "designation",
            "contact_status",
            "communication_channel",
            "last_contacted_date",
            "remarks",
            "next_followup_date",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "name",
            "company_name",
            "email",
            "phone_number",
            "created_at",
            "updated_at",
        ]