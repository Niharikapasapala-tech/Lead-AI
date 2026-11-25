from django.test import TestCase
from rest_framework.test import APIClient

from api.clerk_auth import ClerkUser
from api.models import UserProfile
from leads.models import Lead

from .models import LeadClosing


class LeadClosingApiTests(TestCase):

    def setUp(self):
        self.profile = UserProfile.objects.create(
            clerk_id="clerk-closing-test-user",
            email="closing-test@example.com",
        )
        self.lead = Lead.objects.create(
            lead_code="LEAD-CLOSE1",
            owner=self.profile,
            name="Closing Test Lead",
            email="closing-lead@example.com",
        )
        self.client = APIClient()
        self.client.force_authenticate(
            user=ClerkUser(
                id=self.profile.clerk_id,
                payload={"sub": self.profile.clerk_id},
            )
        )
        self.url = "/api/closings/"
        self.payload = {
            "lead_id": self.lead.lead_code,
            "product": "Premium Plan",
            "order_size": "10 seats",
            "description": "Annual subscription",
            "billing_amount": "1200.00",
            "billing_status": "Pending",
            "deal_status": "In Progress",
        }

    def create_closing(self, *, lead=None, product="Premium Plan"):
        return LeadClosing.objects.create(
            lead=lead or self.lead,
            product=product,
            order_size="10 seats",
            billing_amount="1200.00",
        )

    def test_create_closing_returns_created_record(self):
        response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.data["lead_id"], self.lead.lead_code)
        self.assertEqual(response.data["product"], "Premium Plan")
        self.assertEqual(LeadClosing.objects.count(), 1)

    def test_list_only_returns_current_users_closings(self):
        own_closing = self.create_closing()
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-other-closing-user",
            email="other-closing@example.com",
        )
        other_lead = Lead.objects.create(
            lead_code="LEAD-CLOSE2",
            owner=other_profile,
            name="Other Closing Lead",
        )
        self.create_closing(lead=other_lead)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["closing_id"] for item in response.data],
            [str(own_closing.closing_id)],
        )

    def test_update_closing(self):
        closing = self.create_closing()

        response = self.client.patch(
            f"{self.url}{closing.closing_id}/",
            {"product": "Enterprise Plan"},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.content)
        closing.refresh_from_db()
        self.assertEqual(closing.product, "Enterprise Plan")

    def test_delete_closing(self):
        closing = self.create_closing()

        response = self.client.delete(f"{self.url}{closing.closing_id}/")

        self.assertEqual(response.status_code, 204)
        self.assertFalse(
            LeadClosing.objects.filter(pk=closing.pk).exists()
        )

    def test_second_closing_for_same_lead_returns_409(self):
        first_response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )
        self.assertEqual(first_response.status_code, 201, first_response.content)

        second_response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(second_response.status_code, 409)
        self.assertEqual(LeadClosing.objects.count(), 1)

    def test_cannot_create_closing_for_another_users_lead(self):
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-other-lead-owner",
            email="other-lead-owner@example.com",
        )
        other_lead = Lead.objects.create(
            lead_code="LEAD-CLOSE3",
            owner=other_profile,
            name="Other User Lead",
        )
        payload = {**self.payload, "lead_id": other_lead.lead_code}

        response = self.client.post(self.url, payload, format="json")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(LeadClosing.objects.count(), 0)

    def test_cannot_retrieve_another_users_closing(self):
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-other-closing-owner",
            email="other-closing-owner@example.com",
        )
        other_lead = Lead.objects.create(
            lead_code="LEAD-CLOSE4",
            owner=other_profile,
            name="Other User Lead",
        )
        closing = self.create_closing(lead=other_lead)

        response = self.client.get(f"{self.url}{closing.closing_id}/")

        self.assertEqual(response.status_code, 404)

    def test_closing_api_requires_authentication(self):
        response = APIClient().get(self.url)

        self.assertEqual(response.status_code, 401)
