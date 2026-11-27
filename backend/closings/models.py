
from django.db import models


class Closing(models.Model):

    class Status(models.TextChoices):
        AWAITING_TRANSFER = "awaiting_transfer", "Awaiting Transfer"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    lead = models.OneToOneField(
        "leads.Lead",
        on_delete=models.CASCADE,
        related_name="closing",
    )

    deal_amount = models.PositiveBigIntegerField(
        null=True,
        blank=True,
    )

    closing_date = models.DateField(
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.AWAITING_TRANSFER,
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.lead.lead_code} - {self.status}"
