
from django.urls import path

from .views import (
    LeadContactMethodsView,
    ContactMethodDetailView,
    ContactMethodPreferView,
)

from .progress_views import (
    ContactProgressView,
    ContactProgressCompleteView,
)


urlpatterns = [

    # List and create contact methods for a lead
    path(
        "leads/<str:lead_id>/contact-methods/",
        LeadContactMethodsView.as_view(),
        name="lead-contact-methods",
    ),

    # Retrieve, update and delete a contact method
    path(
        "contact-methods/<int:pk>/",
        ContactMethodDetailView.as_view(),
        name="contact-method-detail",
    ),

    # Set a contact method as preferred
    path(
        "contact-methods/<int:pk>/prefer/",
        ContactMethodPreferView.as_view(),
        name="contact-method-prefer",
    ),

    # Get and update contact progress
    path(
        "leads/<str:lead_id>/contact-progress/",
        ContactProgressView.as_view(),
        name="contact-progress",
    ),

    # Mark contact progress as completed
    path(
        "leads/<str:lead_id>/contact-progress/complete/",
        ContactProgressCompleteView.as_view(),
        name="contact-progress-complete",
    ),

]
