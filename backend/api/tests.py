import time
from .models import UserProfile
from types import SimpleNamespace
from unittest.mock import patch
from .models import UserProfile

import jwt
from clerk_backend_api.security.types import AuthErrorReason
from cryptography.hazmat.primitives.asymmetric import rsa
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from .endpoints import ENDPOINTS


class EndpointTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

        self.test_user = SimpleNamespace(
            id="user_test123",
            pk="user_test123",  # Required by DRF UserRateThrottle
            payload={
                "sub": "user_test123",
                "email": "test@example.com",
                "full_name": "Test User",
            },
            is_authenticated=True,
            is_anonymous=False,
            is_active=True,
        )

        self.client.force_authenticate(user=self.test_user)

    def post(self, path, body):
        return self.client.post(f"/api/v1/{path}/", body, format="json")

    def test_every_example_returns_200(self):
        # Each endpoint's Swagger example must actually work.
        for spec in ENDPOINTS:
            with self.subTest(endpoint=spec.path):
                res = self.post(spec.path, spec.example)
                self.assertEqual(res.status_code, 200, res.content)

    def test_health(self):
        # Health endpoint must be accessible without authentication.
        client = APIClient()
        res = client.get("/api/v1/health/")

        self.assertEqual(res.status_code, 200)
        self.assertEqual(
            res.json(),
            {"status": "ok", "endpoints": len(ENDPOINTS)}
        )

    def test_known_results(self):
        cases = [
            ("ai/intent", {"message": "Can I get a quote?"}, {"intent": "High"}),
            ("ai/clean-reply", {"text": "  AI: Call Ravi.  "}, {"reply": "Call Ravi."}),
            ("scoring/category", {"score": 40}, {"category": "Warm"}),
            ("scoring/call-time", {"hour": 13}, {"good_time": False}),
            ("scoring/follow-up-date", {"category": "Hot", "start_date": "2026-11-17"}, {"follow_up_date": "2026-11-18"}),
            ("scoring/lead-age", {"created": "2026-10-20", "today": "2026-11-13"}, {"days": 24, "label": "Recent"}),
            ("data/phone-check", {"phone": "+91-90000-00001"}, {"cleaned": "9000000001", "valid": True}),
            ("data/city", {"city": "bombay"}, {"city": "Mumbai"}),
            ("data/budget", {"amount": 25000000}, {"formatted": "Rs. 2.5 Cr"}),
            ("data/next-lead-id", {"ids": []}, {"next_id": "LEAD-0001"}),
            ("data/csv-row", {"row": "only,two"}, {"valid": False, "lead": None}),
            ("reports/conversion-rate", {"converted": 0, "total": 0}, {"rate": 0.0}),
            ("leads/assign", {"leads": ["A", "B", "C"], "reps": ["X", "Y"]}, {"assignments": {"X": ["A", "C"], "Y": ["B"]}}),
        ]

        for path, body, expected in cases:
            with self.subTest(endpoint=path):
                res = self.post(path, body)
                self.assertEqual(res.status_code, 200, res.content)
                self.assertEqual(res.json(), expected)

    def test_bad_input_is_rejected_with_400(self):
        cases = [
            ("scoring/category", {"score": 101}),
            ("scoring/call-time", {"hour": "noon"}),
            ("scoring/status-move", {"current": "Unknown", "new": "Won"}),
            ("data/next-lead-id", {"ids": ["NOT-AN-ID"]}),
            ("reports/conversion-rate", {"converted": 5, "total": 2}),
            ("reports/sources", {"sources": []}),
            ("leads/assign", {"leads": ["A"], "reps": []}),
            ("leads/priority", {"leads": []}),
            ("scoring/lead-age", {"created": "2999-01-01", "today": "2026-01-01"}),
            ("ai/intent", {}),
            ("ai/intent", {"message": "x" * 5000}),
        ]

        for path, body in cases:
            with self.subTest(endpoint=path, body=str(body)[:60]):
                res = self.post(path, body)
                self.assertEqual(res.status_code, 400, res.content)

    def test_get_is_not_allowed(self):
        res = self.client.get("/api/v1/ai/intent/")
        self.assertEqual(res.status_code, 405)

    
    def test_me_returns_authenticated_user(self):
        res = self.client.get("/api/v1/me/")

        self.assertEqual(res.status_code, 200)

        data = res.json()

        self.assertEqual(data["clerk_id"], "user_test123")
        self.assertEqual(data["email"], "test@example.com")
        self.assertEqual(data["full_name"], "Test User")
        self.assertIsNone(data["phone"])

        self.assertIn("id", data)
        self.assertIn("created_at", data)


    def test_me_without_authentication_returns_401(self):
        client = APIClient()
        res = client.get("/api/v1/me/")

        self.assertEqual(res.status_code, 401)

    def test_schema_lists_every_endpoint(self):
        # Schema must be publicly accessible.
        client = APIClient()
        res = client.get(
            "/api/schema/",
            HTTP_ACCEPT="application/json"
        )

        self.assertEqual(res.status_code, 200)
        paths = res.json()["paths"]

        for spec in ENDPOINTS:
            self.assertIn(f"/api/v1/{spec.path}/", paths)

    
    def test_me_creates_profile_only_once(self):
        # First request: should create the profile
        first_response = self.client.get("/api/v1/me/")

        self.assertEqual(first_response.status_code, 200)

        first_data = first_response.json()

        self.assertEqual(
            UserProfile.objects.filter(
                clerk_id="user_test123"
            ).count(),
            1,
        )

        # Second request: should return the existing profile
        second_response = self.client.get("/api/v1/me/")

        self.assertEqual(second_response.status_code, 200)

        second_data = second_response.json()

        self.assertEqual(first_data["id"], second_data["id"])

        self.assertEqual(
            UserProfile.objects.filter(
                clerk_id="user_test123"
            ).count(),
            1,
        )

    
    def create_test_profile(self):
        return UserProfile.objects.create(
            clerk_id="user_test123",
            email="test@example.com",
            full_name="Test User",
        )


    def test_me_patch_updates_full_name(self):
        profile = self.create_test_profile()

        res = self.client.patch(
            "/api/v1/me/",
            {"full_name": "Updated User"},
            format="json",
        )

        self.assertEqual(res.status_code, 200, res.content)

        profile.refresh_from_db()

        self.assertEqual(profile.full_name, "Updated User")
        self.assertEqual(res.json()["full_name"], "Updated User")


    def test_me_patch_updates_phone(self):
        profile = self.create_test_profile()

        res = self.client.patch(
            "/api/v1/me/",
            {"phone": "9876543210"},
            format="json",
        )

        self.assertEqual(res.status_code, 200, res.content)

        profile.refresh_from_db()

        self.assertEqual(profile.phone, "9876543210")


    def test_me_patch_rejects_invalid_phone(self):
        self.create_test_profile()

        res = self.client.patch(
            "/api/v1/me/",
            {"phone": "12345"},
            format="json",
        )

        self.assertEqual(res.status_code, 400)
        self.assertEqual(
            res.json()["error"],
            "Phone number must contain 10 digits",
        )
        self.assertEqual(res.json()["field"], "phone")


    def test_me_patch_rejects_email_update(self):
        self.create_test_profile()

        res = self.client.patch(
            "/api/v1/me/",
            {"email": "new@example.com"},
            format="json",
        )

        self.assertEqual(res.status_code, 400)

        self.assertEqual(
            res.json()["field"],
            "email",
        )




class ClerkAuthenticationTests(TestCase):
    """
    End-to-end checks of api.clerk_auth.ClerkAuthentication.

    RSA keys and JWTs are generated locally and authenticate_request is
    mocked, so these tests never call Clerk.
    """

    @classmethod
    def setUpTestData(cls):
        cls.private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cls.public_key = cls.private_key.public_key()

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.user_id = "user_test_123"

    def generate_token(self, expiry=None, private_key=None):
        now = int(time.time())
        payload = {
            "sub": self.user_id,
            "email": "clerk@example.com",
            "full_name": "Clerk Test User",
            "iat": now,
            "exp": expiry if expiry is not None else now + 300,
        }
        return jwt.encode(payload, private_key or self.private_key, algorithm="RS256")

    def signed_in_state(self, token):
        payload = jwt.decode(
            token, self.public_key, algorithms=["RS256"], options={"verify_exp": False}
        )
        return SimpleNamespace(is_signed_in=True, reason=None, payload=payload)

    def signed_out_state(self, reason):
        return SimpleNamespace(is_signed_in=False, reason=reason, payload={})

    def authenticate_with(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    
    @patch("api.clerk_auth.authenticate_request")
    def test_valid_token_returns_user(self, mock_authenticate):
        token = self.generate_token()
        mock_authenticate.return_value = self.signed_in_state(token)
        self.authenticate_with(token)

        res = self.client.get("/api/v1/me/")

        self.assertEqual(res.status_code, 200, res.content)

        data = res.json()

        self.assertEqual(data["clerk_id"], self.user_id)
        self.assertEqual(data["email"], "clerk@example.com")
        self.assertEqual(data["full_name"], "Clerk Test User")
        self.assertIsNone(data["phone"])

        self.assertIn("id", data)
        self.assertIn("created_at", data)

        mock_authenticate.assert_called_once()

    @patch("api.clerk_auth.authenticate_request")
    def test_valid_token_can_call_throttled_task_endpoint(self, mock_authenticate):
        # UserRateThrottle needs request.user.pk on the real ClerkUser.
        if not ENDPOINTS:
            self.skipTest("No task endpoints are registered.")
        token = self.generate_token()
        mock_authenticate.return_value = self.signed_in_state(token)
        self.authenticate_with(token)
        spec = ENDPOINTS[0]

        res = self.client.post(f"/api/v1/{spec.path}/", spec.example, format="json")

        self.assertEqual(res.status_code, 200, res.content)

    @patch("api.clerk_auth.authenticate_request")
    def test_rejected_tokens_return_401(self, mock_authenticate):
        other_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cases = {
            "expired": (self.generate_token(expiry=int(time.time()) - 60), "TOKEN_EXPIRED"),
            "bad signature": (self.generate_token(private_key=other_key), "TOKEN_INVALID"),
        }
        for label, (token, reason) in cases.items():
            with self.subTest(label):
                mock_authenticate.return_value = self.signed_out_state(
                    SimpleNamespace(name=reason)
                )
                self.authenticate_with(token)

                res = self.client.get("/api/v1/me/")

                self.assertEqual(res.status_code, 401)

    @patch("api.clerk_auth.authenticate_request")
    def test_missing_token_returns_401(self, mock_authenticate):
        mock_authenticate.return_value = self.signed_out_state(
            AuthErrorReason.SESSION_TOKEN_MISSING
        )

        res = self.client.get("/api/v1/me/")

        self.assertEqual(res.status_code, 401)

    @patch("api.clerk_auth.authenticate_request")
    def test_health_stays_public(self, mock_authenticate):
        mock_authenticate.return_value = self.signed_out_state(
            AuthErrorReason.SESSION_TOKEN_MISSING
        )

        res = self.client.get("/api/v1/health/")

        self.assertEqual(res.status_code, 200)
