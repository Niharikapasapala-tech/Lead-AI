from datetime import date, time

from django.test import TestCase
from rest_framework.test import APIClient

from api.clerk_auth import ClerkUser
from api.models import UserProfile

from .models import Callback, Lead


class CallbackApiTests(TestCase):

    def setUp(self):
        self.profile = UserProfile.objects.create(
            clerk_id="clerk-user-1",
            email="user@example.com",
        )
        self.lead = Lead.objects.create(
            lead_code="LEAD-0001",
            owner=self.profile,
            name="Ravi Kumar",
        )
        self.client = APIClient()
        self.client.force_authenticate(
            user=ClerkUser(id=self.profile.clerk_id, payload={})
        )
        self.url = "/api/v1/callbacks/"
        self.payload = {
            "lead_id": self.lead.pk,
            "name": "Ravi Kumar",
            "email": "ravi@example.com",
            "phone_number": "9000000001",
            "callback_date": "2026-11-25",
            "callback_time": "14:30:00",
        }

    def test_create_callback(self):
        response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Callback.objects.count(), 1)
        self.assertEqual(
            response.data["callback_id"],
            Callback.objects.get().callback_id,
        )

    def test_patch_callback(self):
        callback = Callback.objects.create(
            lead=self.lead,
            name="Ravi Kumar",
            email="ravi@example.com",
            phone_number="9000000001",
            callback_date=date.today(),
            callback_time=time(14, 30),
        )

        response = self.client.patch(
            f"{self.url}{callback.callback_id}/",
            {"callback_status": "Completed", "description": "Called"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        callback.refresh_from_db()
        self.assertEqual(callback.callback_status, "Completed")
        self.assertEqual(callback.description, "Called")

    def test_delete_callback(self):
        callback = Callback.objects.create(
            lead=self.lead,
            name="Ravi Kumar",
            email="ravi@example.com",
            phone_number="9000000001",
            callback_date=date.today(),
            callback_time=time(14, 30),
        )

        response = self.client.delete(
            f"{self.url}{callback.callback_id}/"
        )

        self.assertEqual(response.status_code, 204)
        self.assertFalse(
            Callback.objects.filter(callback_id=callback.callback_id).exists()
        )

    def test_cannot_patch_another_users_callback(self):
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-user-2",
            email="other@example.com",
        )
        other_lead = Lead.objects.create(
            lead_code="LEAD-0002",
            owner=other_profile,
            name="Other Lead",
        )
        callback = Callback.objects.create(
            lead=other_lead,
            name="Other Lead",
            email="other@example.com",
            phone_number="9000000002",
            callback_date=date.today(),
            callback_time=time(10, 0),
        )

        response = self.client.patch(
            f"{self.url}{callback.callback_id}/",
            {"description": "Should not be changed"},
            format="json",
        )

        self.assertEqual(response.status_code, 404)
        callback.refresh_from_db()
        self.assertIsNone(callback.description)

    def test_reject_invalid_phone_number(self):
        self.payload["phone_number"] = "not-a-phone"

        response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Callback.objects.count(), 0)

    def test_cannot_create_callback_for_another_users_lead(self):
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-user-2",
            email="other@example.com",
        )
        other_lead = Lead.objects.create(
            lead_code="LEAD-0002",
            owner=other_profile,
            name="Other Lead",
        )
        self.payload["lead_id"] = other_lead.pk

        response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Callback.objects.count(), 0)

    def test_list_only_callbacks_for_current_users_leads(self):
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-user-2",
            email="other@example.com",
        )
        other_lead = Lead.objects.create(
            lead_code="LEAD-0002",
            owner=other_profile,
            name="Other Lead",
        )
        Callback.objects.create(
            lead=other_lead,
            name="Other Lead",
            email="other@example.com",
            phone_number="9000000002",
            callback_date=date.today(),
            callback_time=time(10, 0),
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])


class CallbackLeadCodeTests(TestCase):
    """Frontend sends the lead code (LEAD-0001) and only the conversation fields."""

    def setUp(self):
        self.profile = UserProfile.objects.create(
            clerk_id="clerk-user-2", email="u2@example.com"
        )
        self.lead = Lead.objects.create(
            lead_code="LEAD-0050",
            owner=self.profile,
            name="Sita Devi",
            email="sita@example.com",
            phone="9876543210",
        )
        self.client = APIClient()
        self.client.force_authenticate(
            user=ClerkUser(id=self.profile.clerk_id, payload={})
        )

    def test_create_with_lead_code_fills_contact_details(self):
        response = self.client.post(
            "/api/v1/callbacks/",
            {
                "lead_id": "LEAD-0050",
                "callback_date": "2026-11-27",
                "callback_reason": "First Contact",
                "callback_status": "Continuing",
                "description": "Asked for a demo",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        body = response.json()
        self.assertEqual(body["lead_code"], "LEAD-0050")
        self.assertEqual(body["name"], "Sita Devi")
        self.assertEqual(body["email"], "sita@example.com")
        self.assertFalse(body["transferred_to_closing"])

    def test_mark_transferred_to_closing(self):
        callback = Callback.objects.create(
            lead=self.lead, name="Sita Devi", email="sita@example.com",
            phone_number="9876543210", callback_date=date(2026, 11, 27),
            callback_time=time(9, 0), callback_status="Deal Completed",
        )
        response = self.client.patch(
            f"/api/v1/callbacks/{callback.callback_id}/",
            {"transferred_to_closing": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        callback.refresh_from_db()
        self.assertTrue(callback.transferred_to_closing)

    def test_unknown_lead_code_rejected(self):
        response = self.client.post(
            "/api/v1/callbacks/",
            {"lead_id": "LEAD-9999", "callback_date": "2026-11-27"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)


class NextLeadCodeTests(TestCase):

    def test_ignores_non_numeric_lead_codes(self):
        from .services import next_lead_code

        profile = UserProfile.objects.create(clerk_id="clerk-code", email="c@example.com")
        Lead.objects.create(lead_code="LEAD-3B005206", owner=profile, name="Old Seed")
        Lead.objects.create(lead_code="LEAD-0007", owner=profile, name="Numbered")

        self.assertEqual(next_lead_code(), "LEAD-0008")
