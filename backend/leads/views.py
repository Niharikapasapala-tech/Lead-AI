

from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import NotFound

from api.models import UserProfile
from .models import Lead
from .serializers import LeadSerializer


class LeadViewSet(viewsets.ModelViewSet):

    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated]

    def get_profile(self):
        """
        Find the database profile belonging to
        the currently authenticated Clerk user.
        """

        clerk_user_id = self.request.user.id

        try:
            return UserProfile.objects.get(
                clerk_id=clerk_user_id
            )
        except UserProfile.DoesNotExist:
            raise NotFound(
                "User profile not found. Please complete your profile first."
            )

    def get_queryset(self):
        """
        Return only leads owned by the logged-in user.
        """

        profile = self.get_profile()

        return Lead.objects.filter(
            owner=profile
        )

    def perform_create(self, serializer):
        """
        Automatically assign the logged-in user's profile.
        """

        profile = self.get_profile()

        serializer.save(owner=profile)
