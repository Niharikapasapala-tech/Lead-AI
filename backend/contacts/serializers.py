
from django.core.validators import validate_email

from rest_framework import serializers

from .models import ContactMethod, ContactProgress


class ContactMethodSerializer(serializers.ModelSerializer):

    lead_id = serializers.CharField(
        source="lead.lead_code",
        read_only=True
    )

    class Meta:
        model = ContactMethod

        fields = [
            "id",
            "lead_id",
            "type",
            "value",
            "note",
            "is_preferred",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "lead_id",
            "created_at",
            "updated_at",
        ]

    def validate_type(self, value):
        valid_types = [
            choice[0]
            for choice in ContactMethod.Type.choices
        ]

        if value not in valid_types:
            raise serializers.ValidationError(
                "Invalid contact method type."
            )

        return value

    def validate_value(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Contact value cannot be empty."
            )

        return value

    def validate(self, attrs):

        method_type = attrs.get(
            "type",
            getattr(self.instance, "type", None)
        )

        value = attrs.get(
            "value",
            getattr(self.instance, "value", "")
        )

        if method_type == ContactMethod.Type.EMAIL:

            try:
                validate_email(value)

            except Exception:
                raise serializers.ValidationError({
                    "value": "Enter a valid email address."
                })

        return attrs


class ContactProgressSerializer(serializers.ModelSerializer):

    class Meta:
        model = ContactProgress

        fields = [
            "id",
            "lead",
            "contact_status",
            "approach_notes",
            "last_contacted_at",
            "next_follow_up_at",
            "completed_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "lead",
            "updated_at",
        ]
