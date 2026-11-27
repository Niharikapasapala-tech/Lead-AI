from django.db import models
from .models import ContactMethod


class ContactMethod(models.Model):

    class Type(models.TextChoices):
        EMAIL = "email", "Email"
        PHONE = "phone", "Phone"
        LINKEDIN = "linkedin", "LinkedIn"
        INSTAGRAM = "instagram", "Instagram"
        OTHER = "other", "Other"

    lead = models.ForeignKey(
        "leads.Lead",
        on_delete=models.CASCADE,
        related_name="contact_methods"
    )

    type = models.CharField(max_length=20, choices=Type.choices)
    value = models.CharField(max_length=255)
    note = models.CharField(max_length=200, blank=True)
    is_preferred = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at"]

    def str(self):
        return f"{self.lead.lead_code} - {self.type}"


class ContactProgress(models.Model):

    class Status(models.TextChoices):
        NOT_CONTACTED = "not_contacted", "Not Contacted"
        IN_PROGRESS = "in_progress", "In Progress"
        CONTACTED = "contacted", "Contacted"
        REPLIED = "replied", "Replied"
        NO_RESPONSE = "no_response", "No Response"

    lead = models.OneToOneField(
        "leads.Lead",
        on_delete=models.CASCADE,
        related_name="contact_progress"
    )

    contact_status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NOT_CONTACTED
    )

    approach_notes = models.TextField(blank=True)
    last_contacted_at = models.DateField(null=True, blank=True)
    next_follow_up_at = models.DateField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def str(self):
        return f"{self.lead.lead_code} - {self.contact_status}"
