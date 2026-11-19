
from rest_framework import serializers

from .models import UserProfile


class UserProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = UserProfile
        fields = [
            "id",
            "clerk_id",
            "email",
            "full_name",
            "phone",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "clerk_id",
            "email",
            "created_at",
        ]


class MeUpdateSerializer(serializers.Serializer):

    full_name = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255,
    )

    phone = serializers.CharField(
        required=False,
        allow_null=True,
        allow_blank=False,
        max_length=10,
    )

    def validate_phone(self, value):
        if not value.isdigit() or len(value) != 10:
            raise serializers.ValidationError(
                "Phone number must contain 10 digits"
            )
        return value

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError(
                "At least one field is required"
            )
        return attrs

    def to_internal_value(self, data):
        allowed_fields = {"full_name", "phone"}

        unknown_fields = set(data.keys()) - allowed_fields

        if unknown_fields:
            raise serializers.ValidationError({
                field: "This field is not allowed."
                for field in unknown_fields
            })

        return super().to_internal_value(data)


class ProfileErrorSerializer(serializers.Serializer):

    error = serializers.CharField()
    field = serializers.CharField(required=False)
