import logging
from dataclasses import dataclass

import jwt
from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

logger = logging.getLogger(__name__)

_jwks_client = None


@dataclass
class ClerkUser:
    id: str
    payload: dict

    is_authenticated: bool = True
    is_anonymous: bool = False
    is_active: bool = True

    @property
    def pk(self):
        # DRF's UserRateThrottle keys on request.user.pk
        return self.id

    def __str__(self):
        return self.id


def _get_jwks_client():
    """Cached client for the Clerk instance's public keys (CLERK_JWKS_URL)."""
    global _jwks_client
    if _jwks_client is None:
        _jwks_client = jwt.PyJWKClient(settings.CLERK_JWKS_URL, cache_keys=True)
    return _jwks_client


def _extract_token(request):
    header = request.META.get("HTTP_AUTHORIZATION", "")
    if header.lower().startswith("bearer "):
        return header[7:].strip()
    # Clerk also stores the session token in the __session cookie.
    return request.COOKIES.get("__session") or None


def _verify_with_jwks(token):
    """Verify signature, expiry and issuer against the Clerk instance's JWKS.

    Needs only CLERK_JWKS_URL (+ CLERK_ISSUER). The secret key is not involved,
    so a mismatched/old CLERK_SECRET_KEY can no longer cause 'invalid signature'.
    """
    try:
        signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
        options = {"require": ["exp", "sub"], "verify_aud": False}
        kwargs = {"issuer": settings.CLERK_ISSUER} if settings.CLERK_ISSUER else {}
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            leeway=10,
            options=options,
            **kwargs,
        )
    except jwt.ExpiredSignatureError:
        raise AuthenticationFailed("TOKEN_EXPIRED")
    except jwt.InvalidIssuerError:
        # Token minted by another Clerk instance than CLERK_ISSUER.
        logger.warning("Clerk token issuer does not match CLERK_ISSUER")
        raise AuthenticationFailed("TOKEN_INVALID_ISSUER")
    except jwt.PyJWKClientError as exc:
        # Unknown key id (token from a different instance) or JWKS unreachable.
        logger.warning("Clerk JWKS lookup failed: %s", exc)
        raise AuthenticationFailed("JWK_FAILED_TO_RESOLVE")
    except jwt.InvalidTokenError as exc:
        logger.warning("Clerk token rejected: %s", exc)
        raise AuthenticationFailed("TOKEN_INVALID")


def _authenticate_with_sdk(request):
    """Original Clerk SDK path, used only when CLERK_JWKS_URL is not set."""
    from clerk_backend_api import AuthenticateRequestOptions, authenticate_request
    from clerk_backend_api.security.types import AuthErrorReason

    state = authenticate_request(
        request,
        AuthenticateRequestOptions(
            secret_key=settings.CLERK_SECRET_KEY,
            jwt_key=settings.CLERK_JWT_KEY,
            accepts_token=["session_token"],
        ),
    )
    if state.is_signed_in:
        return state.payload
    if state.reason == AuthErrorReason.SESSION_TOKEN_MISSING:
        return None
    logger.warning(
        "Clerk SDK authentication failed: reason=%s message=%s",
        state.reason.name if state.reason else None,
        getattr(state, "message", None),
    )
    raise AuthenticationFailed(state.reason.name if state.reason else "Unauthorized")


class ClerkAuthentication(BaseAuthentication):

    def authenticate(self, request):
        if getattr(settings, "CLERK_JWKS_URL", ""):
            token = _extract_token(request)
            if not token:
                return None
            payload = _verify_with_jwks(token)
        else:
            payload = _authenticate_with_sdk(request)
            if payload is None:
                return None

        return ClerkUser(id=payload["sub"], payload=payload), payload

    def authenticate_header(self, request):
        return "Bearer"


# Tell drf-spectacular that this API uses a Clerk Bearer token, so Swagger UI
# shows an "Authorize" button and "Try it out" can send the token.
try:
    from drf_spectacular.extensions import OpenApiAuthenticationExtension

    class ClerkAuthenticationScheme(OpenApiAuthenticationExtension):
        target_class = "api.clerk_auth.ClerkAuthentication"
        name = "clerkBearerAuth"

        def get_security_definition(self, auto_schema):
            return {
                "type": "http",
                "scheme": "bearer",
                "bearerFormat": "JWT",
                "description": "Clerk session token (Authorization: Bearer <token>).",
            }
except ImportError:  # drf-spectacular not installed
    pass
