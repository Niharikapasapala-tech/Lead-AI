
import datetime

from rest_framework import serializers

from .models import Callback, Lead

from .models import Callback, Lead, LeadActivity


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


class LeadRefField(serializers.PrimaryKeyRelatedField):
    """Accepts a lead's numeric pk (original contract) or its lead code (LEAD-0001)."""

    def to_internal_value(self, data):
        if isinstance(data, str) and data and not data.isdigit():
            try:
                return self.get_queryset().get(lead_code=data)
            except Lead.DoesNotExist:
                self.fail("does_not_exist", pk_value=data)
        return super().to_internal_value(data)


class CallbackSerializer(serializers.ModelSerializer):
    lead_id = LeadRefField(
        source="lead",
        queryset=Lead.objects.all(),
    )
    lead_code = serializers.CharField(source="lead.lead_code", read_only=True)
    # name / email / phone_number / callback_time are copied from the lead (or
    # defaulted) when the client does not send them.
    name = serializers.CharField(min_length=2, max_length=100, required=False)
    email = serializers.EmailField(required=False, allow_blank=True)
    callback_time = serializers.TimeField(required=False)
    phone_number = serializers.RegexField(
        regex=r"^[0-9+\-\s()]+$",
        min_length=7,
        max_length=20,
        required=False,
    )

    callback_status = serializers.ChoiceField(
    choices=["Scheduled", "Continuing", "Completed", "Not Interested"],
    required=False,
)

    class Meta:
        model = Callback
        fields = [
            "callback_id",
            "lead_id",
            "lead_code",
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
            "transferred_to_closing",
            "transferred_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "callback_id",
            "created_at",
            "updated_at",
        ]


    def validate(self, attrs):
        if self.instance is None:
            lead = attrs["lead"]
            attrs.setdefault("name", lead.name if len(lead.name) >= 2 else "Customer")
            attrs.setdefault("email", lead.email)
            attrs.setdefault("phone_number", lead.phone or "0000000")
            attrs.setdefault("company_name", lead.company or None)
            attrs.setdefault("callback_time", datetime.time(9, 0))
        return attrs

class CallbackTransferSerializer(serializers.Serializer):
    product = serializers.CharField(max_length=200, trim_whitespace=True)


class LeadActivitySerializer(serializers.ModelSerializer):
 class Meta:
        model = LeadActivity
        fields = ["id", "type", "message", "meta", "created_at"]
