
from rest_framework import serializers

from .models import Callback, Lead


class LeadSerializer(serializers.ModelSerializer):

    id = serializers.CharField(
        source="lead_code",
        read_only=True,
    )

    class Meta:
        model = Lead

        fields = [
            "id",
            "name",
            "email",
            "phone",
            "company",
            "source",
            "city",
            "budget",
            "status",
            "score",
            "category",
            "tags",
            "note",
            "follow_up_date",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "status",
            "score",
            "category",
            "created_at",
            "updated_at",
        ]

    def validate_phone(self, value):

        digits = (
            value.replace(" ", "")
            .replace("-", "")
        )

        if digits.startswith("+91"):
            digits = digits[3:]

        if digits.startswith("91") and len(digits) == 12:
            digits = digits[2:]

        if value and (
            not digits.isdigit()
            or len(digits) != 10
        ):
            raise serializers.ValidationError(
                "Phone must be 10 digits."
            )

        return digits

    def validate_tags(self, value):

        if not isinstance(value, list):
            raise serializers.ValidationError(
                "Tags must be a list."
            )

        if len(value) > 10:
            raise serializers.ValidationError(
                "Maximum 10 tags allowed."
            )

        for tag in value:
            if not isinstance(tag, str) or len(tag) > 30:
                raise serializers.ValidationError(
                    "Each tag must be a string with maximum 30 characters."
                )

        return value

    def validate_note(self, value):

        if len(value) > 2000:
            raise serializers.ValidationError(
                "Note cannot exceed 2000 characters."
            )

        return value


class CallbackSerializer(serializers.ModelSerializer):
    lead_id = serializers.PrimaryKeyRelatedField(
        source="lead",
        queryset=Lead.objects.all(),
    )
    name = serializers.CharField(min_length=2, max_length=100)
    phone_number = serializers.RegexField(
        regex=r"^[0-9+\-\s()]+$",
        min_length=7,
        max_length=20,
    )

    class Meta:
        model = Callback
        fields = [
            "callback_id",
            "lead_id",
            "name",
            "company_name",
            "email",
            "phone_number",
            "callback_date",
            "callback_time",
            "callback_reason",
            "callback_status",
            "description",
            "assigned_to",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "callback_id",
            "created_at",
            "updated_at",
        ]

