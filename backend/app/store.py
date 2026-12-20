from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod
from collections import OrderedDict
from app.config import Settings
from app.schemas import InternalCase


class SessionStore(ABC):
    @property
    @abstractmethod
    def backend_name(self) -> str: ...

    @abstractmethod
    async def save(self, case: InternalCase) -> None: ...

    @abstractmethod
    async def get(self, case_id: str) -> InternalCase | None: ...


class InMemorySessionStore(SessionStore):
    def __init__(self, max_cases: int = 128) -> None:
        self._max_cases = max_cases
        self._cases: OrderedDict[str, InternalCase] = OrderedDict()
        self._lock = asyncio.Lock()

    @property
    def backend_name(self) -> str:
        return "memory"

    async def save(self, case: InternalCase) -> None:
        async with self._lock:
            self._cases[case.case_id] = case
            self._cases.move_to_end(case.case_id)
            while len(self._cases) > self._max_cases:
                self._cases.popitem(last=False)

    async def get(self, case_id: str) -> InternalCase | None:
        async with self._lock:
            case = self._cases.get(case_id)
            if case is not None:
                self._cases.move_to_end(case_id)
            return case


class FirestoreSessionStore(SessionStore):
    def __init__(self, collection_name: str) -> None:
        from google.cloud import firestore  # lazy optional dependency

        self._client = firestore.Client()
        self._collection = self._client.collection(collection_name)

    @property
    def backend_name(self) -> str:
        return "firestore"

    async def save(self, case: InternalCase) -> None:
        payload = case.model_dump()
        await asyncio.to_thread(self._collection.document(case.case_id).set, payload)

    async def get(self, case_id: str) -> InternalCase | None:
        doc = await asyncio.to_thread(self._collection.document(case_id).get)
        if not doc.exists:
            return None
        return InternalCase.model_validate(doc.to_dict())


def create_session_store(settings: Settings) -> SessionStore:
    if settings.use_firestore:
        return FirestoreSessionStore(settings.firestore_collection)
    return InMemorySessionStore()
