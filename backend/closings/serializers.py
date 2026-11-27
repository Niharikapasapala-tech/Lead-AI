from rest_framework import serializers
from leads.models import Lead
from api.models import UserProfile

from .models import LeadClosing


class LeadClosingSerializer(serializers.ModelSerializer):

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

    assigned_to = serializers.PrimaryKeyRelatedField(
        queryset=UserProfile.objects.all(),
        required=False,
        allow_null=True
    )

    class Meta:
        model = LeadClosing

        fields = [
            "closing_id",
            "lead_id",
            "name",
            "company_name",
            "email",
            "phone_number",
            "product",
            "order_size",
            "description",
            "billing_amount",
            "billing_status",
            "closing_date",
            "next_followup_date",
            "deal_status",
            "assigned_to",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "closing_id",
            "name",
            "company_name",
            "email",
            "phone_number",
            "created_at",
            "updated_at",
        ]

    def validate_billing_amount(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError(
                "Billing amount cannot be negative."
            )
        return value

    def validate_product(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Product is required."
            )

        return value
