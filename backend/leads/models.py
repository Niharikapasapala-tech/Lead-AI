
from django.db import models


class Lead(models.Model):

    class Status(models.TextChoices):
        NEW = "New", "New"
        CONTACTED = "Contacted", "Contacted"
        QUALIFIED = "Qualified", "Qualified"
        WON = "Won", "Won"
        LOST = "Lost", "Lost"

    class Category(models.TextChoices):
        HOT = "Hot", "Hot"
        WARM = "Warm", "Warm"
        COLD = "Cold", "Cold"

    lead_code = models.CharField(
        max_length=14,
        unique=True,
        editable=False,
    )

    owner = models.ForeignKey(
        "api.UserProfile",
        on_delete=models.CASCADE,
        related_name="leads",
    )

    name = models.CharField(max_length=200)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=15, blank=True)
    company = models.CharField(max_length=200, blank=True)
    source = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True)

    budget = models.PositiveBigIntegerField(
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NEW,
    )

    score = models.PositiveSmallIntegerField(default=0)

    category = models.CharField(
        max_length=10,
        choices=Category.choices,
        default=Category.COLD,
    )

    tags = models.JSONField(default=list, blank=True)
    note = models.TextField(blank=True)

    follow_up_date = models.DateField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["owner", "status"]),
            models.Index(fields=["owner", "category"]),
            models.Index(fields=["owner", "follow_up_date"]),
        ]

    def __str__(self):
        return f"{self.lead_code} - {self.name}"


class Callback(models.Model):
    callback_id = models.BigAutoField(primary_key=True)

    lead = models.ForeignKey(
        Lead,
        on_delete=models.CASCADE,
        related_name="callbacks",
    )
    name = models.CharField(max_length=100)
    company_name = models.CharField(max_length=200, null=True, blank=True)
    email = models.EmailField()
    phone_number = models.CharField(max_length=20)
    callback_date = models.DateField()
    callback_time = models.TimeField()
    callback_reason = models.TextField(null=True, blank=True)
    callback_status = models.CharField(
        max_length=50,
        default="Scheduled",
        null=True,
        blank=True,
    )
    description = models.TextField(null=True, blank=True)
    assigned_to = models.CharField(max_length=255, null=True, blank=True)
    # Set when the customer is handed over to the Closing stage.
    transferred_to_closing = models.BooleanField(default=False)
    transferred_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class LeadActivity(models.Model):
    class Type(models.TextChoices):
        LEAD_CREATED = "lead_created"
        LEAD_UPDATED = "lead_updated"
        STATUS_CHANGED = "status_changed"
        CALLBACK_ADDED = "callback_added"
        TRANSFERRED = "transferred_to_closing"
        CLOSING_UPDATED = "closing_updated"

    lead = models.ForeignKey(
        Lead,
        on_delete=models.CASCADE,
        related_name="activities",
    )
    type = models.CharField(max_length=40, choices=Type.choices)
    message = models.CharField(max_length=300)
    meta = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.lead.lead_code} - {self.type}"
