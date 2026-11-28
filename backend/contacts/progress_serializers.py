

from rest_framework import serializers

from .models import ContactProgress


class ContactProgressSerializer(serializers.ModelSerializer):

    lead_id = serializers.CharField(
        source="lead.lead_code",
        read_only=True
    )

    approach_notes = serializers.CharField(
        max_length=2000,
        required=False,
        allow_blank=True
    )

    class Meta:
        model = ContactProgress
        fields = [
            "lead_id",
            "contact_status",
            "approach_notes",
            "last_contacted_at",
            "next_follow_up_at",
            "completed_at",
            "updated_at",
        ]

        read_only_fields = [
            "lead_id",
            "completed_at",
            "updated_at",
        ]
