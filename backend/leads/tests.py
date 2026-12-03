import csv
import io

from datetime import date, time, timedelta

from django.core.files.uploadedfile import SimpleUploadedFile
from django.template import response
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from api.clerk_auth import ClerkUser
from api.models import UserProfile

from .models import Callback, Lead, LeadActivity


class LeadApiTests(TestCase):

    def setUp(self):
        self.profile = UserProfile.objects.create(
            clerk_id="clerk-lead-user-1",
            email="lead-user@example.com",
        )
        self.client = APIClient()
        self.client.force_authenticate(
            user=ClerkUser(
                id=self.profile.clerk_id,
                payload={"sub": self.profile.clerk_id},
            )
        )
        self.url = "/api/v1/leads/"
        self.followups_url = "/api/v1/follow-ups/"
        self.today = timezone.localdate()
        self.payload = {
            "name": "Arun Kumar",
            "email": "arun@example.com",
            "phone": "9876543210",
            "company": "ABC Technologies",
            "source": "Website",
            "city": "Chennai",
            "budget": 500000,
            "tags": ["Interested", "Software"],
            "note": "Interested in the premium package.",
            "follow_up_date": self.today.isoformat(),
        }

    def create_lead(
        self,
        *,
        lead_code,
        owner=None,
        name="Test Lead",
        email="",
        source="",
        category="Cold",
        status="New",
        follow_up_date=None,
    ):
        return Lead.objects.create(
            lead_code=lead_code,
            owner=owner or self.profile,
            name=name,
            email=email,
            source=source,
            category=category,
            status=status,
            follow_up_date=follow_up_date,
        )

    def test_create_lead_returns_generated_id_and_score(self):
        response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.data["id"], "LEAD-0001")
        self.assertEqual(response.data["score"], 70)
        self.assertEqual(response.data["category"], "Hot")
        self.assertEqual(
            Lead.objects.get().owner_id,
            self.profile.pk,
        )

        activity = LeadActivity.objects.get(
            lead__lead_code=response.data["id"]
        )
        self.assertEqual(
            LeadActivity.objects.filter(lead=activity.lead).count(),
            1,
        )
        self.assertEqual(activity.type, LeadActivity.Type.LEAD_CREATED)
        self.assertEqual(activity.message, "Lead created")

    def test_duplicate_email_returns_409(self):
        first_response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )
        self.assertEqual(first_response.status_code, 201, first_response.content)

        duplicate_payload = {
            **self.payload,
            "email": self.payload["email"].upper(),
        }
        response = self.client.post(
            self.url,
            duplicate_payload,
            format="json",
        )

        self.assertEqual(response.status_code, 409)
        self.assertEqual(Lead.objects.count(), 1)

    def test_invalid_phone_returns_400(self):
        payload = {**self.payload, "phone": "12345"}

        response = self.client.post(self.url, payload, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Lead.objects.count(), 0)

    def test_list_returns_only_current_users_leads(self):
        own_lead = self.create_lead(lead_code="LEAD-0001")
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-lead-user-2",
            email="other-lead-user@example.com",
        )
        self.create_lead(
            lead_code="LEAD-0002",
            owner=other_profile,
            name="Other User Lead",
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            [lead["id"] for lead in response.data["results"]],
            [own_lead.lead_code],
        )

    def test_cannot_retrieve_another_users_lead(self):
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-lead-user-2",
            email="other-lead-user@example.com",
        )
        other_lead = self.create_lead(
            lead_code="LEAD-0002",
            owner=other_profile,
            name="Other User Lead",
        )

        response = self.client.get(f"{self.url}{other_lead.lead_code}/")

        self.assertEqual(response.status_code, 404)

    def test_cannot_view_another_users_lead_activity(self):
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-lead-user-2",
            email="other-lead-user@example.com",
        )
        other_lead = self.create_lead(
            lead_code="LEAD-0002",
            owner=other_profile,
        )

        response = self.client.get(
            f"{self.url}{other_lead.lead_code}/activity/"
        )

        self.assertEqual(response.status_code, 404)

    def test_status_can_move_from_new_to_contacted(self):
        lead = self.create_lead(lead_code="LEAD-0001")

        response = self.client.post(
            f"{self.url}{lead.lead_code}/status/",
            {"status": "Contacted"},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.content)
        lead.refresh_from_db()
        self.assertEqual(lead.status, "Contacted")
        self.assertEqual(response.data["status"], "Contacted")

        activity = LeadActivity.objects.get(
            lead=lead,
            type=LeadActivity.Type.STATUS_CHANGED,
        )
        self.assertEqual(
            activity.meta,
            {"from": "New", "to": "Contacted"},
        )

    def test_invalid_new_to_won_transition_returns_next_options(self):
        lead = self.create_lead(lead_code="LEAD-0001")

        response = self.client.post(
            f"{self.url}{lead.lead_code}/status/",
            {"status": "Won"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["next_options"], ["Contacted"])
        lead.refresh_from_db()
        self.assertEqual(lead.status, "New")

    def test_stats_match_only_current_users_leads(self):
        self.create_lead(
            lead_code="LEAD-0001",
            category="Hot",
            status="Won",
            source="Referral",
        )
        self.create_lead(
            lead_code="LEAD-0002",
            category="Warm",
            status="Qualified",
            source="Website",
        )
        self.create_lead(lead_code="LEAD-0003", category="Cold")
        other_profile = UserProfile.objects.create(
            clerk_id="clerk-lead-user-2",
            email="other-lead-user@example.com",
        )
        self.create_lead(
            lead_code="LEAD-0004",
            owner=other_profile,
            category="Hot",
            status="Won",
            source="Referral",
        )

        response = self.client.get(f"{self.url}stats/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {
            "total": 3,
            "hot": 1,
            "warm": 1,
            "cold": 1,
            "converted": 1,
            "conversion_rate": 33.33,
            "by_source": {
                "Referral": 1,
                "Unknown": 1,
                "Website": 1,
            },
        })

    def test_followups_today_filter(self):
        due_today = self.create_lead(
            lead_code="LEAD-0001",
            follow_up_date=self.today,
        )
        self.create_lead(
            lead_code="LEAD-0002",
            follow_up_date=self.today - timedelta(days=1),
        )

        response = self.client.get(self.followups_url, {"due": "today"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            [lead["id"] for lead in response.data["results"]],
            [due_today.lead_code],
        )

    def test_followups_overdue_filter(self):
        overdue = self.create_lead(
            lead_code="LEAD-0001",
            follow_up_date=self.today - timedelta(days=1),
        )
        self.create_lead(
            lead_code="LEAD-0002",
            follow_up_date=self.today,
        )

        response = self.client.get(self.followups_url, {"due": "overdue"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            [lead["id"] for lead in response.data["results"]],
            [overdue.lead_code],
        )

    def test_followups_upcoming_filter_includes_three_days_not_ten_days(self):
        due_in_three_days = self.create_lead(
            lead_code="LEAD-0001",
            follow_up_date=self.today + timedelta(days=3),
        )
        self.create_lead(
            lead_code="LEAD-0002",
            follow_up_date=self.today + timedelta(days=10),
        )

        response = self.client.get(
            self.followups_url,
            {"due": "upcoming"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            [lead["id"] for lead in response.data["results"]],
            [due_in_three_days.lead_code],
        )

    def test_invalid_followup_filter_returns_400(self):
        response = self.client.get(self.followups_url, {"due": "month"})

        self.assertEqual(response.status_code, 400)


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

        activity = LeadActivity.objects.get(
            lead=self.lead,
            type=LeadActivity.Type.CALLBACK_ADDED,
        )
        self.assertEqual(
            activity.message,
            "Callback scheduled for 25 Nov 2026",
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
        own_callback = Callback.objects.create(
            lead=self.lead,
            name="Ravi Kumar",
            email="ravi@example.com",
            phone_number="9000000001",
            callback_date=date.today(),
            callback_time=time(10, 0),
        )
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
        self.assertEqual(
            [item["callback_id"] for item in response.data],
            [own_callback.callback_id],
        )

    def test_callbacks_require_authentication(self):
        response = APIClient().get(self.url)

        self.assertEqual(response.status_code, 401)


class CallbackLeadCodeTests(TestCase):
    """Frontend sends the lead code and only the conversation fields."""

    def setUp(self):
        self.profile = UserProfile.objects.create(
            clerk_id="clerk-user-2",
            email="u2@example.com",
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
            lead=self.lead,
            name="Sita Devi",
            email="sita@example.com",
            phone_number="9876543210",
            callback_date=date(2026, 11, 27),
            callback_time=time(9, 0),
            callback_status="Deal Completed",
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
        client = APIClient()
        client.force_authenticate(
            user=ClerkUser(
                id="clerk-test-user",
                payload={"sub": "clerk-test-user"},
            )
        )

        response = client.post(
            "/api/v1/callbacks/",
            {"lead_id": "LEAD-9999", "callback_date": "2026-11-27"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)


class NextLeadCodeTests(TestCase):

    def test_ignores_non_numeric_lead_codes(self):
        from .services import next_lead_code

        profile = UserProfile.objects.create(
            clerk_id="clerk-code",
            email="c@example.com",
        )
        Lead.objects.create(
            lead_code="LEAD-3B005206",
            owner=profile,
            name="Old Seed",
        )
        Lead.objects.create(
            lead_code="LEAD-0007",
            owner=profile,
            name="Numbered",
        )

        self.assertEqual(next_lead_code(), "LEAD-0008")

    def test_activity_is_newest_first_and_paginated(self):
        profile = UserProfile.objects.create(
            clerk_id="clerk-activity",
            email="activity@example.com",
        )
        lead = Lead.objects.create(
            lead_code="LEAD-0001",
            owner=profile,
            name="Activity Lead",
        )
        older = LeadActivity.objects.create(
            lead=lead,
            type=LeadActivity.Type.LEAD_CREATED,
            message="Older activity",
        )
        newer = LeadActivity.objects.create(
            lead=lead,
            type=LeadActivity.Type.LEAD_UPDATED,
            message="Newer activity",
        )

        LeadActivity.objects.filter(pk=older.pk).update(
            created_at=timezone.now() - timedelta(days=1)
        )

        client = APIClient()
        client.force_authenticate(
            user=ClerkUser(id=profile.clerk_id, payload={})
        )
        response = client.get(
            f"/api/v1/leads/{lead.lead_code}/activity/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 2)
        self.assertIn("next", response.data)
        self.assertIn("previous", response.data)
        self.assertIn("results", response.data)
        self.assertEqual(
            [item["id"] for item in response.data["results"]],
            [newer.id, older.id],
        )


class LeadCreateAutoProfileTests(TestCase):
    """Creating a lead auto-creates the api.UserProfile when it is missing."""

    def test_create_lead_creates_profile_when_missing(self):
        client = APIClient()
        client.force_authenticate(
            user=ClerkUser(
                id="clerk-new-user",
                payload={
                    "sub": "clerk-new-user",
                    "email": "new@example.com",
                },
            )
        )
        payload = {
            "name": "New Lead",
            "email": "lead@example.com",
            "phone": "9000000000",
            "source": "Website",
        }
        response = client.post("/api/v1/leads/", payload, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        profile = UserProfile.objects.get(clerk_id="clerk-new-user")
        self.assertEqual(profile.email, "new@example.com")


class LeadCsvImportExportTests(TestCase):

    def setUp(self):
        self.profile = UserProfile.objects.create(
            clerk_id="clerk-csv-user",
            email="csv-user@example.com",
        )
        self.client = APIClient()
        self.client.force_authenticate(
            user=ClerkUser(
                id=self.profile.clerk_id,
                payload={"sub": self.profile.clerk_id},
            )
        )
        self.url = "/api/v1/leads/"

    def make_csv_upload(self, filename, content):
        return SimpleUploadedFile(
            filename,
            content.encode("utf-8"),
            content_type="text/csv",
        )

    def test_import_csv_creates_leads(self):
        csv_content = (
            "name,email,phone,company,source,city,budget\n"
            "Ravi Kumar,ravi@example.com,9876543210,ABC,Website,Chennai,500000\n"
        )

        upload = self.make_csv_upload("leads.csv", csv_content)

        response = self.client.post(
            f"{self.url}import/",
            {"file": upload},
            format="multipart",
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.data["created"], 1)
        self.assertEqual(response.data["skipped"], 0)

        lead = Lead.objects.get(email="ravi@example.com")
        self.assertEqual(lead.owner, self.profile)
        self.assertEqual(lead.name, "Ravi Kumar")

    def test_import_csv_skips_duplicate_email(self):
        Lead.objects.create(
            lead_code="LEAD-0090",
            owner=self.profile,
            name="Existing Lead",
            email="ravi@example.com",
        )

        csv_content = (
            "name,email,phone,company,source,city,budget\n"
            "Ravi Kumar,ravi@example.com,9876543210,ABC,Website,Chennai,500000\n"
        )

        upload = self.make_csv_upload("leads.csv", csv_content)

        response = self.client.post(
            f"{self.url}import/",
            {"file": upload},
            format="multipart",
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.data["created"], 0)
        self.assertEqual(response.data["skipped"], 1)
        self.assertEqual(Lead.objects.count(), 1)

    def test_import_csv_skips_invalid_phone(self):
        csv_content = (
            "name,email,phone,company,source,city,budget\n"
            "Invalid Lead,invalid@example.com,12345,ABC,Website,Chennai,500000\n"
        )

        upload = self.make_csv_upload("leads.csv", csv_content)

        response = self.client.post(
            f"{self.url}import/",
            {"file": upload},
            format="multipart",
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.data["created"], 0)
        self.assertEqual(response.data["skipped"], 1)
        self.assertFalse(
            Lead.objects.filter(email="invalid@example.com").exists()
        )

    def test_import_rejects_non_csv_file(self):
        upload = self.make_csv_upload(
            "leads.txt",
            "name,email\nRavi,ravi@example.com",
        )

        response = self.client.post(
            f"{self.url}import/",
            {"file": upload},
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)

    def test_export_csv_contains_only_current_users_leads(self):
        own_lead = Lead.objects.create(
            lead_code="LEAD-0091",
            owner=self.profile,
            name="My Lead",
            email="mine@example.com",
            phone="9876543210",
            company="My Company",
            source="Website",
            city="Chennai",
            budget=500000,
            tags=["Interested", "Software"],
        )

        other_profile = UserProfile.objects.create(
            clerk_id="clerk-csv-other",
            email="other@example.com",
        )
        Lead.objects.create(
            lead_code="LEAD-0092",
            owner=other_profile,
            name="Other Lead",
            email="other-lead@example.com",
        )

        response = self.client.get(f"{self.url}export/")

        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response["Content-Type"])

        content = response.content.decode("utf-8")
        rows = list(csv.DictReader(io.StringIO(content)))

        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["name"], own_lead.name)
        self.assertEqual(rows[0]["email"], own_lead.email)
        self.assertNotIn("other-lead@example.com", content)
        self.assertIn("id", rows[0])
        self.assertIn("tags", rows[0])
    def test_unknown_lead_code_rejected(self):
        client = APIClient()
        client.force_authenticate(
            user=ClerkUser(
                id="clerk-test-user",
                payload={"sub": "clerk-test-user"},
            )
        )

        response = client.post(
            "/api/v1/callbacks/",
            {"lead_id": "LEAD-9999", "callback_date": "2026-11-27"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
