import time
from types import SimpleNamespace
from unittest.mock import patch

import jwt
from clerk_backend_api.security.types import AuthErrorReason
from cryptography.hazmat.primitives.asymmetric import rsa
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient


class EndpointTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

        self.test_user = SimpleNamespace(
            id="user_test123",
            pk="user_test123",
            email="test@example.com",
            username="Test User",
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

    def test_health(self):
        client = APIClient()
        res = client.get("/api/v1/health/")

        self.assertEqual(res.status_code, 200)
        self.assertEqual(
            res.json(),
            {
                "success": True,
                "message": "Lead Pilot backend is running",
                "data": {
                    "application": "Lead Pilot Backend",
                    "status": "healthy",
                },
            },
        )

    def test_me_returns_authenticated_user(self):
        res = self.client.get("/api/v1/me/")

        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["success"])
        self.assertEqual(body["data"]["id"], "user_test123")
        self.assertEqual(body["data"]["email"], "test@example.com")
        self.assertEqual(body["data"]["name"], "Test User")

    def test_me_without_authentication_returns_401(self):
        client = APIClient()
        res = client.get("/api/v1/me/")

        self.assertEqual(res.status_code, 401)

    def test_me_post_is_not_allowed(self):
        res = self.client.post("/api/v1/me/", {}, format="json")
        self.assertEqual(res.status_code, 405)

    def test_schema_lists_core_endpoints(self):
        client = APIClient()
        res = client.get("/api/schema/", HTTP_ACCEPT="application/json")

        self.assertEqual(res.status_code, 200)
        paths = res.json()["paths"]

        for expected_path in ("/api/v1/health/", "/api/v1/me/", "/api/v1/leads/"):
            self.assertIn(expected_path, paths)


@override_settings(CLERK_JWKS_URL="", CLERK_SECRET_KEY="sk_test_dummy")
class ClerkAuthenticationTests(TestCase):
    """
    End-to-end checks of api.clerk_auth.ClerkAuthentication using the SDK
    fallback path with local RSA keys and mocked authenticate_request.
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

    @patch("clerk_backend_api.authenticate_request")
    def test_valid_token_returns_user(self, mock_authenticate):
        token = self.generate_token()
        mock_authenticate.return_value = self.signed_in_state(token)
        self.authenticate_with(token)

        res = self.client.get("/api/v1/me/")

        self.assertEqual(res.status_code, 200, res.content)
        body = res.json()
        self.assertTrue(body["success"])
        self.assertEqual(body["data"]["id"], self.user_id)
        mock_authenticate.assert_called_once()

    @patch("clerk_backend_api.authenticate_request")
    def test_valid_token_can_call_throttled_endpoint(self, mock_authenticate):
        token = self.generate_token()
        mock_authenticate.return_value = self.signed_in_state(token)
        self.authenticate_with(token)

        res = self.client.get("/api/v1/leads/")
        self.assertEqual(res.status_code, 200, res.content)

    @patch("clerk_backend_api.authenticate_request")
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

    @patch("clerk_backend_api.authenticate_request")
    def test_missing_token_returns_401(self, mock_authenticate):
        mock_authenticate.return_value = self.signed_out_state(
            AuthErrorReason.SESSION_TOKEN_MISSING
        )

        res = self.client.get("/api/v1/me/")
        self.assertEqual(res.status_code, 401)

    @patch("clerk_backend_api.authenticate_request")
    def test_health_stays_public(self, mock_authenticate):
        mock_authenticate.return_value = self.signed_out_state(
            AuthErrorReason.SESSION_TOKEN_MISSING
        )

        res = self.client.get("/api/v1/health/")
        self.assertEqual(res.status_code, 200)