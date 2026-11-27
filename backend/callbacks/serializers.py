
from rest_framework import serializers
from leads.models import Lead
from .models import Callback


class CallbackSerializer(serializers.ModelSerializer):

    lead_id = serializers.SlugRelatedField(
        slug_field="lead_code",
        queryset=Lead.objects.all(),
        source="lead",
    )

    lead_name = serializers.CharField(
        source="lead.name",
        read_only=True,
    )

    class Meta:
        model = Callback

        fields = [
            "id",
            "lead_id",
            "lead_name",
            "callback_date",
            "callback_time",
            "notes",
            "status",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "lead_name",
            "created_at",
            "updated_at",
        ]

    def validate_lead_id(self, lead):
        request = self.context.get("request")

        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError(
                "Authentication is required."
            )

        if lead.owner.clerk_id != request.user.id:
            raise serializers.ValidationError(
                "You cannot create callbacks for another user's lead."
            )

        return lead
