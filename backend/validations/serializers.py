from rest_framework import serializers
from leads.models import Lead
from .models import LeadValidation

class LeadValidationSerializer(serializers.ModelSerializer):

    lead_id = serializers.SlugRelatedField(
    slug_field="lead_code",
    queryset=Lead.objects.all(),
    source="lead"
)

    name = serializers.CharField(source="lead.name", read_only=True)

    company_name = serializers.CharField(
        source="lead.company",
        read_only=True
    )

    email = serializers.EmailField(source="lead.email", read_only=True)

    phone_number = serializers.CharField(
        source="lead.phone",
        read_only=True
    )

    class Meta:
        model = LeadValidation
        fields = [
            "id",
            "lead_id",
            "name",
            "company_name",
            "email",
            "phone_number",
            "website",
            "location",
            "industry",
            "validation_status",
            "validation_remarks",
            "validated_by",
            "validated_at",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "name",
            "company_name",
            "email",
            "phone_number",
            "validated_at",
            "created_at",
            "updated_at",
        ]