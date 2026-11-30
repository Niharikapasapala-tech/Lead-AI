from django.test import TestCase
from rest_framework.test import APIClient

from api.clerk_auth import ClerkUser
from api.models import UserProfile
from leads.models import Lead

from .models import LeadClosing


class ClosingApiTests(TestCase):

    def setUp(self):
        self.profile = UserProfile.objects.create(
            clerk_id="clerk-closing-test",
            email="closing@example.com",
        )

        self.lead = Lead.objects.create(
            lead_code="LEAD-0004",
            owner=self.profile,
            name="Ravi Kumar",
        )

        self.client = APIClient()
        self.client.force_authenticate(
            user=ClerkUser(
                id=self.profile.clerk_id,
                payload={}
            )
        )

        self.url = "/api/closings/"

        self.payload = {
            "lead_id": self.lead.lead_code,
            "product": "CRM Software",
            "order_size": "10 Units",
            "description": "Closing test",
            "billing_amount": "2500.00",
            "billing_status": "Pending",
            "deal_status": "In Progress",
        }

    def test_get_closings(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)

    def test_create_closing(self):
        response = self.client.post(
            self.url, self.payload, format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(LeadClosing.objects.count(), 1)

    def test_patch_closing(self):
        closing = LeadClosing.objects.create(
            lead=self.lead,
            product="CRM Software",
            billing_amount="2500.00",
        )

        response = self.client.patch(
            f"{self.url}{closing.closing_id}/",
            {"deal_status": "Won"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        closing.refresh_from_db()
        self.assertEqual(closing.deal_status, "Won")

    def test_put_closing(self):
        closing = LeadClosing.objects.create(
            lead=self.lead,
            product="Old Product",
            billing_amount="1000.00",
        )

        response = self.client.put(
            f"{self.url}{closing.closing_id}/",
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        closing.refresh_from_db()
        self.assertEqual(closing.product, "CRM Software")

    def test_delete_closing(self):
        closing = LeadClosing.objects.create(
            lead=self.lead,
            product="CRM Software",
            billing_amount="2500.00",
        )

        response = self.client.delete(
            f"{self.url}{closing.closing_id}/"
        )

        self.assertEqual(response.status_code, 204)
        self.assertFalse(
            LeadClosing.objects.filter(
                closing_id=closing.closing_id
            ).exists()
        )

    def test_reject_negative_billing_amount(self):
        self.payload["billing_amount"] = "-500.00"

        response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(LeadClosing.objects.count(), 0)

    def test_reject_duplicate_closing(self):
        LeadClosing.objects.create(
            lead=self.lead,
            product="CRM Software",
            billing_amount="2500.00",
        )

        response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 409)
        self.assertEqual(LeadClosing.objects.count(), 1)


class ClosingAccessTests(TestCase):
    """Auth + ownership rules: no token -> 401, other users' data is invisible."""

    def setUp(self):
        self.owner = UserProfile.objects.create(clerk_id="clerk-owner", email="o@example.com")
        self.other = UserProfile.objects.create(clerk_id="clerk-other", email="x@example.com")
        self.lead = Lead.objects.create(lead_code="LEAD-0100", owner=self.owner, name="Owner Lead")
        self.closing = LeadClosing.objects.create(lead=self.lead, product="CRM")

    def _client_for(self, clerk_id):
        client = APIClient()
        client.force_authenticate(user=ClerkUser(id=clerk_id, payload={}))
        return client

    def test_requires_authentication(self):
        response = APIClient().get("/api/closings/")
        self.assertEqual(response.status_code, 401)

    def test_versioned_path_works(self):
        response = self._client_for("clerk-owner").get("/api/v1/closings/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 1)

    def test_other_user_cannot_list_or_read(self):
        client = self._client_for("clerk-other")
        self.assertEqual(client.get("/api/closings/").json(), [])
        self.assertEqual(
            client.get(f"/api/closings/{self.closing.closing_id}/").status_code, 404
        )

    def test_other_user_cannot_create_for_foreign_lead(self):
        LeadClosing.objects.all().delete()
        response = self._client_for("clerk-other").post(
            "/api/closings/",
            {"lead_id": self.lead.lead_code, "product": "Hack"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(LeadClosing.objects.count(), 0)

    def test_closing_on_foreign_lead_is_not_revealed_as_conflict(self):
        # LEAD-0100 already has a closing, but it belongs to "clerk-owner".
        response = self._client_for("clerk-other").post(
            "/api/closings/",
            {"lead_id": self.lead.lead_code, "product": "Hack"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

