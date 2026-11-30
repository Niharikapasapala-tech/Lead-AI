
from types import SimpleNamespace

from django.test import TestCase
from rest_framework.test import APIClient

from api.models import UserProfile
from leads.models import Lead
from .models import ContactMethod, ContactProgress


class ContactTests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.test_user = SimpleNamespace(
            id="user_test123",
            pk="user_test123",
            payload={
                "email": "test@example.com",
                "full_name": "Test User",
            },
            is_authenticated=True,
            is_anonymous=False,
            is_active=True,
        )

        self.client.force_authenticate(user=self.test_user)

        self.profile = UserProfile.objects.create(
            clerk_id="user_test123",
            email="test@example.com",
            full_name="Test User",
        )

        self.other_profile = UserProfile.objects.create(
            clerk_id="user_test456",
            email="other@example.com",
            full_name="Other User",
        )

        self.lead1 = Lead.objects.create(
            lead_code="LEAD-0001",
            owner=self.profile,
            name="Ravi",
            email="ravi@example.com",
        )

        self.lead2 = Lead.objects.create(
            lead_code="LEAD-0002",
            owner=self.profile,
            name="Sita",
            email="sita@example.com",
        )

        self.other_lead = Lead.objects.create(
            lead_code="LEAD-0003",
            owner=self.other_profile,
            name="John",
            email="john@example.com",
        )

    # 1. Create contact method
    def test_create_method_returns_201_and_lead_code(self):

        res = self.client.post(
            "/api/leads/LEAD-0001/contact-methods/",
            {
                "type": "email",
                "value": "ravi@example.com",
            },
            format="json",
        )

        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data["lead_id"], "LEAD-0001")

    # 2. List methods oldest first
    def test_list_methods_returns_only_that_leads_methods_oldest_first(self):

        method_a = ContactMethod.objects.create(
            lead=self.lead1,
            type="email",
            value="first@example.com",
        )

        method_b = ContactMethod.objects.create(
            lead=self.lead1,
            type="phone",
            value="9876543210",
        )

        ContactMethod.objects.create(
            lead=self.lead2,
            type="email",
            value="sita@example.com",
        )

        res = self.client.get(
            "/api/leads/LEAD-0001/contact-methods/"
        )

        self.assertEqual(res.status_code, 200)

        self.assertEqual(
            [item["id"] for item in res.data],
            [method_a.id, method_b.id],
        )

    # 3. Invalid email
    def test_create_method_with_bad_email_returns_400(self):

        res = self.client.post(
            "/api/leads/LEAD-0001/contact-methods/",
            {
                "type": "email",
                "value": "invalid-email",
            },
            format="json",
        )

        self.assertEqual(res.status_code, 400)
        self.assertIn("value", res.data)

    # 4. Prefer method B
    def test_prefer_method_b_makes_method_a_false(self):

        method_a = ContactMethod.objects.create(
            lead=self.lead1,
            type="email",
            value="a@example.com",
            is_preferred=True,
        )

        method_b = ContactMethod.objects.create(
            lead=self.lead1,
            type="phone",
            value="9876543210",
        )

        res = self.client.post(
            f"/api/contact-methods/{method_b.id}/prefer/"
        )

        self.assertEqual(res.status_code, 200)

        method_a.refresh_from_db()
        method_b.refresh_from_db()

        self.assertFalse(method_a.is_preferred)
        self.assertTrue(method_b.is_preferred)

    # 5. Delete method
    def test_delete_method_returns_204(self):

        method = ContactMethod.objects.create(
            lead=self.lead1,
            type="email",
            value="ravi@example.com",
        )

        res = self.client.delete(
            f"/api/contact-methods/{method.id}/"
        )

        self.assertEqual(res.status_code, 204)

    # 6. GET deleted method
    def test_get_deleted_method_returns_404(self):

        method = ContactMethod.objects.create(
            lead=self.lead1,
            type="email",
            value="ravi@example.com",
        )

        self.client.delete(
            f"/api/contact-methods/{method.id}/"
        )

        res = self.client.get(
            f"/api/contact-methods/{method.id}/"
        )

        self.assertEqual(res.status_code, 404)

    # 7. Other user's lead
    def test_other_users_lead_returns_404(self):

        res = self.client.get(
            "/api/leads/LEAD-0003/contact-methods/"
        )

        self.assertEqual(res.status_code, 404)

    # 8. Other user's method
    def test_other_users_method_returns_404(self):

        method = ContactMethod.objects.create(
            lead=self.other_lead,
            type="email",
            value="john@example.com",
        )

        res = self.client.get(
            f"/api/contact-methods/{method.id}/"
        )

        self.assertEqual(res.status_code, 404)

    # 9. Missing token
    def test_missing_token_returns_401(self):

        client = APIClient()

        res = client.get(
            "/api/leads/LEAD-0001/contact-methods/"
        )

        self.assertEqual(res.status_code, 401)

    # 10. Progress GET
    def test_progress_get_returns_not_contacted(self):

        res = self.client.get(
            "/api/leads/LEAD-0001/contact-progress/"
        )

        self.assertEqual(res.status_code, 200)

        self.assertEqual(
            res.data["contact_status"],
            "not_contacted",
        )

    # 11. Invalid progress status
    def test_progress_patch_with_wrong_status_returns_400(self):

        res = self.client.patch(
            "/api/leads/LEAD-0001/contact-progress/",
            {
                "contact_status": "wrong",
            },
            format="json",
        )

        self.assertEqual(res.status_code, 400)

    # 12. Complete twice
    def test_complete_twice_does_not_change_completed_at(self):

        url = (
            "/api/leads/LEAD-0001/"
            "contact-progress/complete/"
        )

        first_res = self.client.post(
            url,
            {},
            format="json",
        )

        self.assertEqual(first_res.status_code, 200)

        progress = ContactProgress.objects.get(
            lead=self.lead1
        )

        first_completed_at = progress.completed_at

        self.assertIsNotNone(first_completed_at)

        second_res = self.client.post(
            url,
            {},
            format="json",
        )

        self.assertEqual(second_res.status_code, 200)

        progress.refresh_from_db()

        self.assertEqual(
            progress.completed_at,
            first_completed_at,
        )
