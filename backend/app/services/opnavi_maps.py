"""Opnavi Maps Platform Web Service integration.

Provides location services, nearby place search (workshops), place details,
and turn-by-turn routing via Opnavi Maps Platform (AMAP) Web Service API.

Base URL: https://sg-restapi.opnavi.com/v3 (configurable via OPNAVI_BASE_URL)
Authentication: API key via `key` query parameter.
"""

from __future__ import annotations

import httpx
import math
import os
from typing import Any

from config import settings


class OpnaviMapsError(Exception):
    """Raised when Opnavi Maps API returns an error."""

    def __init__(self, message: str, status_code: int | None = None, response: dict | None = None):
        super().__init__(message)
        self.status_code = status_code
        self.response = response


class OpnaviMapsService:
    """Client for Opnavi Maps Platform Web Service API."""

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        timeout: float = 10.0,
    ):
        self.api_key = api_key or settings.OPNAVI_API_KEY
        self.base_url = (base_url or settings.OPNAVI_BASE_URL).rstrip("/")
        self.timeout = timeout

        if not self.api_key:
            raise OpnaviMapsError("OPNAVI_API_KEY is not configured")

        # Shared httpx client for connection pooling
        self._client = httpx.AsyncClient(timeout=self.timeout)

    async def close(self):
        await self._client.aclose()

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------
    def _build_url(self, endpoint: str) -> str:
        return f"{self.base_url}{endpoint}"

    async def _get(self, endpoint: str, params: dict[str, Any]) -> dict:
        params["key"] = self.api_key
        url = self._build_url(endpoint)
        try:
            resp = await self._client.get(url, params=params)
            data = resp.json()
        except httpx.RequestError as e:
            raise OpnaviMapsError(f"Request failed: {e}", status_code=0) from e

        if resp.status_code != 200:
            raise OpnaviMapsError(
                f"API error: {data.get('info', 'Unknown error')}",
                status_code=resp.status_code,
                response=data,
            )

        # Opnavi/AMAP uses `status` field: 1 = success, 0 = error
        if data.get("status") == "0" or data.get("status") == 0:
            raise OpnaviMapsError(
                f"API error: {data.get('info', 'Unknown error')}",
                status_code=resp.status_code,
                response=data,
            )

        return data

    # ------------------------------------------------------------------
    # Places / Nearby Search (for finding workshops)
    # ------------------------------------------------------------------
    async def search_nearby_workshops(
        self,
        lat: float,
        lng: float,
        radius_km: float = 25.0,
        types: str = "car_repair|car_dealer",
        page_size: int = 20,
    ) -> list[dict]:
        """Search for workshops near a location using Nearby Search API.

        Args:
            lat: Latitude of center point
            lng: Longitude of center point
            radius_km: Search radius in kilometers (max 50km for Opnavi)
            types: Place types to filter (pipe-separated)
            page_size: Number of results per page (max 20)

        Returns:
            List of workshop dicts with name, address, location, rating, etc.
        """
        # Opnavi nearby search: /v3/place/around
        # radius is in meters, max 50000
        radius_m = min(int(radius_km * 1000), 50000)

        params = {
            "location": f"{lat},{lng}",
            "radius": radius_m,
            "types": types,
            "page_size": min(page_size, 20),
            "extensions": "all",  # Include detailed info like rating, phone, etc.
        }

        data = await self._get("/place/around", params)

        pois = data.get("pois", [])
        workshops = []

        for poi in pois:
            # Calculate distance using haversine (API may not return exact distance)
            poi_lat = float(poi.get("latitude", 0))
            poi_lng = float(poi.get("longitude", 0))
            distance_km = self._haversine_km(lat, lng, poi_lat, poi_lng)

            workshop = {
                "id": poi.get("id", ""),
                "name": poi.get("name", "Unknown Workshop"),
                "address": poi.get("address", ""),
                "latitude": poi_lat,
                "longitude": poi_lng,
                "phone": poi.get("tel", ""),
                "rating": float(poi.get("rating", 0)) if poi.get("rating") else None,
                "distance_km": round(distance_km, 2),
                "types": poi.get("type", "").split(";") if poi.get("type") else [],
                "website": poi.get("website", ""),
                "opnavi_id": poi.get("id", ""),
            }
            workshops.append(workshop)

        # Sort by distance
        workshops.sort(key=lambda w: w["distance_km"])
        return workshops

    async def search_workshops_by_keyword(
        self,
        keyword: str,
        lat: float,
        lng: float,
        radius_km: float = 25.0,
        page_size: int = 20,
    ) -> list[dict]:
        """Search for workshops by keyword near a location using Text Search API.

        Args:
            keyword: Search keyword (e.g., "bengkel", "workshop", "bengkel mobil")
            lat: Latitude of center point
            lng: Longitude of center point
            radius_km: Search radius in kilometers
            page_size: Number of results per page

        Returns:
            List of workshop dicts
        """
        radius_m = min(int(radius_km * 1000), 50000)

        params = {
            "keywords": keyword,
            "location": f"{lat},{lng}",
            "radius": radius_m,
            "page_size": min(page_size, 20),
            "extensions": "all",
        }

        data = await self._get("/place/text", params)

        pois = data.get("pois", [])
        workshops = []

        for poi in pois:
            poi_lat = float(poi.get("latitude", 0))
            poi_lng = float(poi.get("longitude", 0))
            distance_km = self._haversine_km(lat, lng, poi_lat, poi_lng)

            workshop = {
                "id": poi.get("id", ""),
                "name": poi.get("name", "Unknown Workshop"),
                "address": poi.get("address", ""),
                "latitude": poi_lat,
                "longitude": poi_lng,
                "phone": poi.get("tel", ""),
                "rating": float(poi.get("rating", 0)) if poi.get("rating") else None,
                "distance_km": round(distance_km, 2),
                "types": poi.get("type", "").split(";") if poi.get("type") else [],
                "website": poi.get("website", ""),
                "opnavi_id": poi.get("id", ""),
            }
            workshops.append(workshop)

        workshops.sort(key=lambda w: w["distance_km"])
        return workshops

    async def get_place_details(self, place_id: str) -> dict:
        """Get detailed information for a specific place by ID.

        Args:
            place_id: Opnavi place ID

        Returns:
            Detailed place information
        """
        params = {
            "id": place_id,
            "extensions": "all",
        }

        data = await self._get("/place/detail", params)

        pois = data.get("pois", [])
        if not pois:
            raise OpnaviMapsError(f"Place not found: {place_id}")

        poi = pois[0]
        return {
            "id": poi.get("id", ""),
            "name": poi.get("name", ""),
            "address": poi.get("address", ""),
            "latitude": float(poi.get("latitude", 0)),
            "longitude": float(poi.get("longitude", 0)),
            "phone": poi.get("tel", ""),
            "rating": float(poi.get("rating", 0)) if poi.get("rating") else None,
            "types": poi.get("type", "").split(";") if poi.get("type") else [],
            "website": poi.get("website", ""),
            "business_hours": poi.get("business_hours", ""),
            "photos": poi.get("photos", []),
            "opnavi_id": poi.get("id", ""),
        }

    # ------------------------------------------------------------------
    # Routing / Turn-by-turn navigation
    # ------------------------------------------------------------------
    async def get_driving_route(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        strategy: int = 0,
    ) -> dict:
        """Get turn-by-turn driving directions from origin to destination.

        Args:
            origin_lat: Origin latitude
            origin_lng: Origin longitude
            dest_lat: Destination latitude
            dest_lng: Destination longitude
            strategy: Routing strategy (0=speed priority, 1=cost priority, etc.)

        Returns:
            Route information with steps, distance, duration, and polyline
        """
        params = {
            "origin": f"{origin_lat},{origin_lng}",
            "destination": f"{dest_lat},{dest_lng}",
            "strategy": strategy,
            "extensions": "all",
        }

        data = await self._get("/direction/driving", params)

        route = data.get("route", {})
        paths = route.get("paths", [])
        if not paths:
            raise OpnaviMapsError("No route found")

        path = paths[0]  # First (best) path
        steps = path.get("steps", [])

        # Parse turn-by-turn steps
        parsed_steps = []
        for idx, step in enumerate(steps, 1):
            parsed_steps.append({
                "step": idx,
                "instruction": step.get("instruction", ""),
                "distance": float(step.get("distance", 0)),  # meters
                "duration": float(step.get("duration", 0)),  # seconds
                "polyline": step.get("polyline", ""),
                "road": step.get("road", ""),
                "action": step.get("action", ""),
                "assistant_action": step.get("assistant_action", ""),
            })

        return {
            "origin": {"lat": origin_lat, "lng": origin_lng},
            "destination": {"lat": dest_lat, "lng": dest_lng},
            "distance": float(path.get("distance", 0)),  # meters
            "duration": float(path.get("duration", 0)),  # seconds
            "steps": parsed_steps,
            "polyline": path.get("polyline", ""),
            "tolls": float(path.get("tolls", 0)),
            "toll_distance": float(path.get("toll_distance", 0)),
        }

    # ------------------------------------------------------------------
    # Geocoding / Reverse Geocoding
    # ------------------------------------------------------------------
    async def geocode(self, address: str) -> dict:
        """Convert address to coordinates.

        Args:
            address: Human-readable address

        Returns:
            Coordinates and formatted address
        """
        params = {
            "address": address,
        }

        data = await self._get("/geocode/geo", params)

        geocodes = data.get("geocodes", [])
        if not geocodes:
            raise OpnaviMapsError(f"Address not found: {address}")

        gc = geocodes[0]
        return {
            "formatted_address": gc.get("formatted_address", address),
            "latitude": float(gc.get("location", "0,0").split(",")[1]),
            "longitude": float(gc.get("location", "0,0").split(",")[0]),
            "level": gc.get("level", ""),
            "confidence": gc.get("confidence", ""),
        }

    async def reverse_geocode(self, lat: float, lng: float) -> dict:
        """Convert coordinates to address.

        Args:
            lat: Latitude
            lng: Longitude

        Returns:
            Formatted address and components
        """
        params = {
            "location": f"{lng},{lat}",  # Opnavi uses lng,lat order
            "extensions": "all",
        }

        data = await self._get("/geocode/regeo", params)

        regeocode = data.get("regeocode", {})
        address_component = regeocode.get("addressComponent", {})

        return {
            "formatted_address": regeocode.get("formatted_address", ""),
            "latitude": lat,
            "longitude": lng,
            "country": address_component.get("country", ""),
            "province": address_component.get("province", ""),
            "city": address_component.get("city", ""),
            "district": address_component.get("district", ""),
            "street": address_component.get("streetNumber", {}).get("street", ""),
            "number": address_component.get("streetNumber", {}).get("number", ""),
        }

    # ------------------------------------------------------------------
    # Utility
    # ------------------------------------------------------------------
    @staticmethod
    def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate distance between two points using haversine formula."""
        r = 6371.0  # Earth radius in km
        p1, p2 = math.radians(lat1), math.radians(lat2)
        dp, dl = p2 - p1, math.radians(lon2 - lon1)
        a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
        return 2 * r * math.asin(math.sqrt(a))


# Singleton instance (initialized on first use)
_opnavi_service: OpnaviMapsService | None = None


def get_opnavi_service() -> OpnaviMapsService:
    """Get or create Opnavi Maps Service singleton."""
    global _opnavi_service
    if _opnavi_service is None:
        _opnavi_service = OpnaviMapsService()
    return _opnavi_service


async def close_opnavi_service():
    """Close the Opnavi service client."""
    global _opnavi_service
    if _opnavi_service is not None:
        await _opnavi_service.close()
        _opnavi_service = None