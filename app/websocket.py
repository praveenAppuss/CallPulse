"""WebSocket ConnectionManager for broadcasting real-time call events."""

import asyncio
import logging
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages active WebSocket connections with safe broadcast and cleanup."""

    def __init__(self) -> None:
        self._connections: set[WebSocket] = set()
        self._lock = asyncio.Lock()

    @property
    def active_count(self) -> int:
        """Number of currently connected WebSocket clients."""
        return len(self._connections)

    async def connect(self, websocket: WebSocket) -> None:
        """Accept and register a new WebSocket connection."""
        await websocket.accept()
        async with self._lock:
            self._connections.add(websocket)
        logger.info("WebSocket connected. Active clients: %d", self.active_count)

    async def disconnect(self, websocket: WebSocket) -> None:
        """Remove a WebSocket connection if present."""
        async with self._lock:
            self._connections.discard(websocket)
        logger.info("WebSocket disconnected. Active clients: %d", self.active_count)

    async def send_personal_json(self, websocket: WebSocket, payload: dict[str, Any]) -> None:
        """Send a JSON payload to a single client, cleaning up on failure."""
        try:
            await websocket.send_json(payload)
        except Exception:
            await self.disconnect(websocket)

    async def broadcast(self, payload: dict[str, Any]) -> int:
        """Broadcast a JSON payload to all active clients and remove stale sockets.

        Returns the number of clients that successfully received the message.
        """
        async with self._lock:
            clients = list(self._connections)

        if not clients:
            return 0

        dead_clients: list[WebSocket] = []
        sent_count = 0

        for client in clients:
            try:
                await client.send_json(payload)
                sent_count += 1
            except Exception:
                dead_clients.append(client)

        if dead_clients:
            async with self._lock:
                for client in dead_clients:
                    self._connections.discard(client)
            logger.info("Cleaned up %d stale WebSocket connection(s).", len(dead_clients))

        return sent_count


manager = ConnectionManager()
