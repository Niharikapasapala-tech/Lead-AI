
from django.db import models


class Callback(models.Model):

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.CASCADE,
        related_name="callbacks",
    )

    callback_date = models.DateField()

    callback_time = models.TimeField(
        null=True,
        blank=True,
    )

    notes = models.TextField(blank=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["callback_date", "callback_time"]
        indexes = [
            models.Index(fields=["lead", "status"]),
            models.Index(fields=["callback_date", "status"]),
        ]

    def __str__(self):
        return f"{self.lead.lead_code} - {self.callback_date} - {self.status}"
