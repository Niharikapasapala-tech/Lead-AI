from django.db import models
from leads.models import Lead


class LeadValidation(models.Model):

    class ValidationStatus(models.TextChoices):
        PENDING = "Pending", "Pending"
        VALID = "Valid", "Valid"
        INVALID = "Invalid", "Invalid"

    lead = models.ForeignKey(
        Lead,
        on_delete=models.CASCADE,
        related_name="validations"
    )

    website = models.URLField(blank=True)
    location = models.CharField(max_length=200, blank=True)
    industry = models.CharField(max_length=100, blank=True)

    validation_status = models.CharField(
        max_length=20,
        choices=ValidationStatus.choices,
        default=ValidationStatus.PENDING
    )

    validation_remarks = models.TextField(blank=True)
    validated_by = models.CharField(max_length=150, blank=True)
    validated_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Validation - {self.lead.name}"