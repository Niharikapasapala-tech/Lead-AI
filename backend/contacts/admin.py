from django.contrib import admin
from .models import ContactMethod, ContactProgress


@admin.register(ContactMethod)
class ContactMethodAdmin(admin.ModelAdmin):
    list_display = (
        "lead",
        "type",
        "created_at",
        "updated_at",
    )


@admin.register(ContactProgress)
class ContactProgressAdmin(admin.ModelAdmin):
    list_display = (
        "lead",
        "contact_status",
        "updated_at",
    )