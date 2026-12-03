from django.test import TestCase
from rest_framework.test import APIClient

from api.clerk_auth import ClerkUser
from api.models import UserProfile
from leads.models import Lead, LeadActivity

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

    def create_closing(
        self,
        *,
        lead=None,
        product="Premium Plan",
        billing_amount="1200.00",
        billing_status="Pending",
        deal_status="In Progress",
    ):
        return LeadClosing.objects.create(
            lead=lead or self.lead,
            product=product,
            order_size="10 seats",
            billing_amount=billing_amount,
            billing_status=billing_status,
            deal_status=deal_status,
        )

    def create_another_lead(self, lead_code, name):
        return Lead.objects.create(
            lead_code=lead_code,
            owner=self.profile,
            name=name,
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

        response = self.client.delete(
            f"{self.url}{closing.closing_id}/"
        )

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

        self.assertEqual(response.status_code, 400)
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

        response = self.client.get(
            f"{self.url}{closing.closing_id}/"
        )

        self.assertEqual(response.status_code, 404)

    def test_closing_api_requires_authentication(self):
        response = APIClient().get(self.url)
        self.assertEqual(response.status_code, 401)

    # PACKAGE 5 TESTS

    def test_closing_summary_returns_correct_amounts_and_counts(self):
        self.create_closing(
            billing_amount="1200.00",
            billing_status="Pending",
            deal_status="In Progress",
        )

        lead2 = self.create_another_lead(
            "LEAD-SUMMARY2", "Summary Lead 2"
        )
        self.create_closing(
            lead=lead2,
            billing_amount="2500.00",
            billing_status="Paid",
            deal_status="Won",
        )

        lead3 = self.create_another_lead(
            "LEAD-SUMMARY3", "Summary Lead 3"
        )
        self.create_closing(
            lead=lead3,
            billing_amount="300.00",
            billing_status="Partially Paid",
            deal_status="Lost",
        )

        response = self.client.get(
            f"{self.url}summary/"
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.data["count"], 3)
        self.assertEqual(response.data["total_billed"], "4000.00")
        self.assertEqual(response.data["paid"], "2500.00")
        self.assertEqual(response.data["pending"], "1200.00")
        self.assertEqual(response.data["partially_paid"], "300.00")
        self.assertEqual(response.data["overdue"], "0.00")
        self.assertEqual(
            response.data["by_deal_status"],
            {
                "In Progress": 1,
                "Won": 1,
                "Lost": 1,
            },
        )

    # NEW TEST: Two Won closings must return Won = 2

    def test_summary_counts_multiple_won_closings(self):
        self.create_closing(
            deal_status="Won",
            billing_status="Paid",
        )

        lead2 = self.create_another_lead(
            "LEAD-TWO-WON",
            "Second Won Lead",
        )

        self.create_closing(
            lead=lead2,
            deal_status="Won",
            billing_status="Paid",
        )

        response = self.client.get(
            f"{self.url}summary/"
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.data["count"], 2)
        self.assertEqual(
            response.data["by_deal_status"]["Won"],
            2,
        )

    def test_summary_does_not_include_other_users_closings(self):
        self.create_closing(
            billing_amount="1200.00",
            billing_status="Paid",
        )

        other_profile = UserProfile.objects.create(
            clerk_id="clerk-summary-other",
            email="summary-other@example.com",
        )
        other_lead = Lead.objects.create(
            lead_code="LEAD-SUMMARY-OTHER",
            owner=other_profile,
            name="Other User Summary Lead",
        )
        LeadClosing.objects.create(
            lead=other_lead,
            product="Other Product",
            billing_amount="9999.00",
            billing_status="Paid",
        )

        response = self.client.get(
            f"{self.url}summary/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["total_billed"], "1200.00")
        self.assertEqual(response.data["paid"], "1200.00")

    def test_won_closing_updates_lead_status_and_creates_activity(self):
        closing = self.create_closing()

        response = self.client.patch(
            f"{self.url}{closing.closing_id}/",
            {"deal_status": "Won"},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.content)

        self.lead.refresh_from_db()
        self.assertEqual(self.lead.status, "Won")

        activity = LeadActivity.objects.filter(
            lead=self.lead,
            type="closing_updated",
        ).latest("created_at")

        self.assertEqual(activity.meta["from"], "In Progress")
        self.assertEqual(activity.meta["to"], "Won")

    def test_lost_closing_updates_lead_status_and_creates_activity(self):
        closing = self.create_closing()

        response = self.client.patch(
            f"{self.url}{closing.closing_id}/",
            {"deal_status": "Lost"},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.content)

        self.lead.refresh_from_db()
        self.assertEqual(self.lead.status, "Lost")

        activity = LeadActivity.objects.filter(
            lead=self.lead,
            type="closing_updated",
        ).latest("created_at")

        self.assertEqual(activity.meta["from"], "In Progress")
        self.assertEqual(activity.meta["to"], "Lost")

    def test_deal_status_filter(self):
        self.create_closing(deal_status="In Progress")

        lead2 = self.create_another_lead(
            "LEAD-FILTER-WON", "Won Filter Lead"
        )
        won_closing = self.create_closing(
            lead=lead2,
            deal_status="Won",
        )

        response = self.client.get(
            self.url,
            {"deal_status": "Won"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(
            response.data[0]["closing_id"],
            str(won_closing.closing_id),
        )

    def test_billing_status_filter(self):
        self.create_closing(billing_status="Pending")

        lead2 = self.create_another_lead(
            "LEAD-FILTER-PAID", "Paid Filter Lead"
        )
        paid_closing = self.create_closing(
            lead=lead2,
            billing_status="Paid",
        )

        response = self.client.get(
            self.url,
            {"billing_status": "Paid"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(
            response.data[0]["closing_id"],
            str(paid_closing.closing_id),
        )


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
                payload={},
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
        self.owner = UserProfile.objects.create(
            clerk_id="clerk-owner",
            email="o@example.com",
        )
        self.other = UserProfile.objects.create(
            clerk_id="clerk-other",
            email="x@example.com",
        )
        self.lead = Lead.objects.create(
            lead_code="LEAD-0100",
            owner=self.owner,
            name="Owner Lead",
        )
        self.closing = LeadClosing.objects.create(
            lead=self.lead,
            product="CRM",
        )

    def _client_for(self, clerk_id):
        client = APIClient()
        client.force_authenticate(
            user=ClerkUser(id=clerk_id, payload={})
        )
        return client

    def test_requires_authentication(self):
        response = APIClient().get("/api/closings/")
        self.assertEqual(response.status_code, 401)

    def test_versioned_path_works(self):
        response = self._client_for("clerk-owner").get(
            "/api/v1/closings/"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 1)

    def test_other_user_cannot_list_or_read(self):
        client = self._client_for("clerk-other")

        self.assertEqual(client.get("/api/closings/").json(), [])
        self.assertEqual(
            client.get(
                f"/api/closings/{self.closing.closing_id}/"
            ).status_code,
            404,
        )

    def test_other_user_cannot_create_for_foreign_lead(self):
        LeadClosing.objects.all().delete()

        response = self._client_for("clerk-other").post(
            "/api/closings/",
            {
                "lead_id": self.lead.lead_code,
                "product": "Hack",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(LeadClosing.objects.count(), 0)

    def test_closing_on_foreign_lead_is_not_revealed_as_conflict(self):
        response = self._client_for("clerk-other").post(
            "/api/closings/",
            {
                "lead_id": self.lead.lead_code,
                "product": "Hack",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)