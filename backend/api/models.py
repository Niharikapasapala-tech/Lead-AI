
import uuid

from django.db import models


class ClerkUserProfile(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    clerk_id = models.CharField(
        max_length=255,
        unique=True
    )

    email = models.EmailField()

    full_name = models.CharField(
        max_length=255
    )

    phone = models.CharField(
        max_length=10,
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    def __str__(self):
        return self.clerk_id
