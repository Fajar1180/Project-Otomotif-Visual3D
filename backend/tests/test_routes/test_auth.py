"""Integration tests for auth register/login."""
import pytest
from httpx import ASGITransport, AsyncClient

from app.auth import decode_access_token
from app.main import app


class MockGoogleResp:
    def __init__(self, payload=None):
        self.status_code = 200
        self._payload = payload or {
            "sub": "google-123",
            "email": "google@example.com",
            "name": "Google User",
            "picture": "https://example.com/photo.jpg",
        }

    def json(self):
        return self._payload


class MockGoogleClient:
    def __init__(self, *args, **kwargs):
        self.resp = MockGoogleResp()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def get(self, url, params=None):
        return self.resp


def _auth_header(token: str):
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_profile_update_and_me(test_db_async):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        reg = await client.post(
            "/api/v1/auth/register",
            json={"email": "profile@example.com", "password": "rahasia123", "full_name": "Awal"},
        )
        assert reg.status_code == 201
        token = reg.json()["access_token"]
        hdr = _auth_header(token)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        upd = await client.put(
            "/api/v1/auth/profile",
            json={"full_name": "Akhir", "favorite_vehicle": "Honda Beat", "location": "Jakarta"},
            headers=hdr,
        )
    assert upd.status_code == 200, upd.text
    assert upd.json()["full_name"] == "Akhir"
    assert upd.json()["favorite_vehicle"] == "Honda Beat"
    assert upd.json()["location"] == "Jakarta"

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        me = await client.get("/api/v1/auth/me", headers=hdr)
    assert me.status_code == 200
    assert me.json()["full_name"] == "Akhir"

    # Unauthorized without token
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        no_auth = await client.get("/api/v1/auth/me")
    assert no_auth.status_code in (401, 403)


@pytest.mark.asyncio
async def test_profile_update_invalid_input(test_db_async):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        reg = await client.post(
            "/api/v1/auth/register",
            json={"email": "badprofile@example.com", "password": "rahasia123"},
        )
    assert reg.status_code == 201
    hdr = _auth_header(reg.json()["access_token"])

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        bad = await client.put(
            "/api/v1/auth/profile",
            json={"location": "x" * 300},  # exceeds 200 chars
            headers=hdr,
        )
    assert bad.status_code == 422


@pytest.mark.asyncio
async def test_google_oauth_mock(test_db_async, monkeypatch):
    monkeypatch.setattr("app.routes.auth.httpx.Client", MockGoogleClient)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/auth/google",
            json={"id_token": "fake.google.id_token"},
        )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["access_token"]
    assert body["user"]["email"] == "google@example.com"
    assert body["user"]["full_name"] == "Google User"

    # Verify token claims
    from app.auth import decode_access_token
    assert decode_access_token(body["access_token"])["sub"] == body["user"]["id"]

    # Second call with same email should not create duplicate
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        again = await client.post(
            "/api/v1/auth/google",
            json={"id_token": "fake.google.id_token"},
        )
    assert again.status_code == 200
    assert again.json()["user"]["id"] == body["user"]["id"]


@pytest.mark.asyncio
async def test_google_oauth_invalid_token(test_db_async, monkeypatch):
    class BadClient:
        def __enter__(self):
            return self
        def __exit__(self, *args):
            pass
        def get(self, url, params=None):
            class R:
                status_code = 400
                def json(self):
                    return {"error": "invalid_token"}
            return R()
    monkeypatch.setattr("app.routes.auth.httpx.Client", BadClient)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post("/api/v1/auth/google", json={"id_token": "bad"})
    assert resp.status_code == 401
    assert resp.json()["error"] == "UNAUTHORIZED"
