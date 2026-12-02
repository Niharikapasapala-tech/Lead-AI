from django.contrib import admin
from django.contrib import admin

from .models import LeadActivity


@admin.register(LeadActivity)
class LeadActivityAdmin(admin.ModelAdmin):
    list_display = ("lead", "type", "created_at")

# Register your models here.
