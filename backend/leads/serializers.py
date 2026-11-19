
from rest_framework import serializers

from .models import Lead


class LeadSerializer(serializers.ModelSerializer):

    owner = serializers.UUIDField(
        source="owner.id",
        read_only=True
    )

    class Meta:
        model = Lead

        fields = [
            "id",
            "lead_code",
            "owner",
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
            "id",
            "owner",
            "created_at",
            "updated_at",
        ]

    def validate_score(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError(
                "Score must be between 0 and 100."
            )
        return value
