
from django.urls import path, include

urlpatterns = [

    # Leads API
    path("", include("leads.urls")),

    # Contacts API
    path("", include("contacts.urls")),

    # Validations API
    path("", include("validations.urls")),

    # Closings API
    path("", include("closings.urls")),

    # Chatbot API
    path("chatbot/", include("chatbot.urls")),

]
