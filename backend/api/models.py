
import uuid

from django.db import models


class UserProfile(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    clerk_id = models.CharField(
        max_length=255,
        unique=True,
    )

    email = models.EmailField(max_length=255)

    full_name = models.CharField(
        max_length=255,
        blank=True,
    )

    phone = models.CharField(
        max_length=10,
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "users"

    def __str__(self):
        return self.email
