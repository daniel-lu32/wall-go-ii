"""Who is on the other end of a request or socket.

Two kinds of token are accepted:

* Guest tokens this server signs itself (HS256 with SECRET_KEY). They are
  handed out by POST /api/guest, so the site works with no auth provider.
* Supabase access tokens, when SUPABASE_URL is set. New Supabase projects sign
  with asymmetric keys published at /auth/v1/.well-known/jwks.json; older ones
  use a shared HS256 secret (SUPABASE_JWT_SECRET). Anonymous Supabase users are
  treated as guests, and keep their id when they later link Google or email.
"""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from dataclasses import dataclass

import httpx
import jwt

from .settings import Settings

log = logging.getLogger("gg.auth")

GUEST_ISSUER = "genius-games"
GUEST_TTL = 400 * 86400
JWKS_TTL = 600


class AuthError(Exception):
    pass


@dataclass
class Identity:
    id: str
    guest: bool
    name: str | None = None
    email: str | None = None
    provider: str = "guest"


class Authenticator:
    def __init__(self, settings: Settings):
        self.settings = settings
        self._keys: dict[str, object] = {}
        self._keys_at = 0.0
        self._lock = asyncio.Lock()

    # ---- guest tokens -------------------------------------------------------
    def issue_guest(self) -> tuple[str, str]:
        uid = str(uuid.uuid4())
        now = int(time.time())
        token = jwt.encode(
            {"sub": uid, "iss": GUEST_ISSUER, "iat": now, "exp": now + GUEST_TTL},
            self.settings.secret_key,
            algorithm="HS256",
        )
        return uid, token

    # ---- verification -------------------------------------------------------
    async def verify(self, token: str) -> Identity:
        if not token or not isinstance(token, str) or len(token) > 8192:
            raise AuthError("missing token")
        try:
            header = jwt.get_unverified_header(token)
            claims = jwt.decode(token, options={"verify_signature": False})
        except jwt.PyJWTError as exc:
            raise AuthError("malformed token") from exc

        iss = claims.get("iss")
        alg = header.get("alg")
        try:
            if iss == GUEST_ISSUER:
                data = jwt.decode(
                    token, self.settings.secret_key, algorithms=["HS256"], issuer=GUEST_ISSUER
                )
                return Identity(id=str(uuid.UUID(data["sub"])), guest=True)

            supa = self.settings.supabase_url
            if supa and iss == f"{supa}/auth/v1":
                if alg == "HS256":
                    if not self.settings.supabase_jwt_secret:
                        raise AuthError("HS256 Supabase token but SUPABASE_JWT_SECRET is not set")
                    key: object = self.settings.supabase_jwt_secret
                elif alg in ("ES256", "RS256", "EdDSA"):
                    key = await self._supabase_key(header.get("kid"))
                else:
                    raise AuthError("unsupported algorithm")
                data = jwt.decode(
                    token, key, algorithms=[alg], audience="authenticated", issuer=iss, leeway=30
                )
                meta = data.get("user_metadata") or {}
                app_meta = data.get("app_metadata") or {}
                name = meta.get("full_name") or meta.get("name") or meta.get("user_name")
                return Identity(
                    id=str(uuid.UUID(data["sub"])),
                    guest=bool(data.get("is_anonymous")),
                    name=name,
                    email=data.get("email") or None,
                    provider=app_meta.get("provider") or "email",
                )
        except jwt.ExpiredSignatureError as exc:
            raise AuthError("token expired") from exc
        except (jwt.PyJWTError, KeyError, ValueError) as exc:
            raise AuthError("invalid token") from exc
        raise AuthError("unknown token issuer")

    async def _supabase_key(self, kid: str | None) -> object:
        now = time.time()
        if kid in self._keys and now - self._keys_at < JWKS_TTL:
            return self._keys[kid]
        async with self._lock:
            fresh = now - self._keys_at < 5  # someone just refreshed
            if not (fresh and kid in self._keys):
                await self._refresh_jwks()
        if kid not in self._keys:
            raise AuthError("unknown signing key")
        return self._keys[kid]

    async def _refresh_jwks(self) -> None:
        url = f"{self.settings.supabase_url}/auth/v1/.well-known/jwks.json"
        async with httpx.AsyncClient(timeout=5) as client:
            res = await client.get(url, headers={"apikey": self.settings.supabase_anon_key or ""})
            res.raise_for_status()
            body = res.json()
        keys: dict[str, object] = {}
        for jwk in body.get("keys", []):
            try:
                keys[jwk.get("kid")] = jwt.PyJWK(jwk).key
            except jwt.PyJWTError:
                log.warning("skipping unusable JWK %s", jwk.get("kid"))
        self._keys = keys
        self._keys_at = time.time()
