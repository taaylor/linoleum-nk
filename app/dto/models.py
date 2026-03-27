from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(slots=True, frozen=True)
class MediaDTO:
    id: int
    title: str
    url: str | None
    content_type: str
    size: int


@dataclass(slots=True, frozen=True)
class CollectionDTO:
    id: int
    title: str
    description: str | None
    tags: Sequence[str] | None
    status: str
    media: MediaDTO | None


@dataclass(slots=True, frozen=True)
class CategoryDTO:
    id: int
    title: str
    description: str | None
    tags: Sequence[str] | None
    status: str
    media: MediaDTO | None


@dataclass(slots=True, frozen=True)
class CollectionDetailDTO:
    id: int
    title: str
    description: str | None
    tags: Sequence[str] | None
    status: str
    media: MediaDTO | None
    categories: Sequence[CategoryDTO]
