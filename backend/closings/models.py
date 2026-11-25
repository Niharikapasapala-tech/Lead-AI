import uuid
from django.db import models


class LeadClosing(models.Model):

    class BillingStatus(models.TextChoices):
        PENDING = "Pending", "Pending"
        PAID = "Paid", "Paid"
        PARTIALLY_PAID = "Partially Paid", "Partially Paid"
        OVERDUE = "Overdue", "Overdue"

    class DealStatus(models.TextChoices):
        IN_PROGRESS = "In Progress", "In Progress"
        WON = "Won", "Won"
        LOST = "Lost", "Lost"

    closing_id = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )

    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.CASCADE,
        related_name="closings"
    )

    product = models.CharField(max_length=200)

    # Assumption: order_size is a descriptive value.
    # Change to a numeric field if it means quantity.
    order_size = models.CharField(max_length=100, blank=True)

    description = models.TextField(blank=True)

    billing_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True
    )

    billing_status = models.CharField(
        max_length=30,
        choices=BillingStatus.choices,
        default=BillingStatus.PENDING
    )

    closing_date = models.DateField(null=True, blank=True)
    next_followup_date = models.DateField(null=True, blank=True)

    deal_status = models.CharField(
        max_length=20,
        choices=DealStatus.choices,
        default=DealStatus.IN_PROGRESS
    )

    assigned_to = models.ForeignKey(
        "api.UserProfile",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_closings"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Closing - {self.lead.name} - {self.product}"
