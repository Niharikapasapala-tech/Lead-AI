from django.db import models


class LeadContact(models.Model):

    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.CASCADE,
        related_name="contacts"
    )

    contact_person = models.CharField(
        max_length=200,
        blank=True
    )

    designation = models.CharField(
        max_length=100,
        blank=True
    )

    contact_status = models.CharField(
        max_length=50,
        blank=True
    )

    communication_channel = models.CharField(
        max_length=50,
        blank=True
    )

    last_contacted_date = models.DateField(
        null=True,
        blank=True
    )

    remarks = models.TextField(blank=True)

    next_followup_date = models.DateField(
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
        return f"Contact - {self.lead.name}"
    
class ContactMethod(models.Model):

    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.CASCADE,
        related_name="contact_methods"
    )

    contact_type = models.CharField(
        max_length=50
    )

    contact_value = models.CharField(
        max_length=255
    )

    is_preferred = models.BooleanField(
        default=False
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["lead"],
                condition=models.Q(is_preferred=True),
                name="unique_preferred_contact_per_lead"
            )
        ]

    def __str__(self):
        return f"{self.contact_type} - {self.lead.lead_code}"
    
class ContactProgress(models.Model):

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        IN_PROGRESS = "in_progress", "In Progress"
        COMPLETED = "completed", "Completed"

    lead = models.OneToOneField(
        "leads.Lead",
        on_delete=models.CASCADE,
        related_name="contact_progress"
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    completed_at = models.DateTimeField(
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
        return f"{self.lead.lead_code} - {self.status}"