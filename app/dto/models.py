from collections.abc import Sequence
from dataclasses import dataclass
from typing import TYPE_CHECKING, Self

if TYPE_CHECKING:
    from app.models import Media


@dataclass(slots=True, frozen=True)
class MediaDTO:
    id: int
    title: str
    url: str | None
    content_type: str
    size: int

    @classmethod
    def from_model(cls, media: "Media | None") -> Self | None:
        if media is None:
            return None
        return cls(
            id=media.id,
            title=media.title,
            url=media.media.url if media.media else None,
            content_type=media.content_type,
            size=media.size,
        )


@dataclass(slots=True, frozen=True)
class CollectionDTO:
    id: int
    title: str
    short_description: str | None
    description: str | None
    tags: Sequence[str] | None
    media: MediaDTO | None


@dataclass(slots=True, frozen=True)
class CategoryDTO:
    id: int
    title: str
    description: str | None
    tags: Sequence[str] | None
    media: MediaDTO | None


@dataclass(slots=True, frozen=True)
class ProductSummaryDTO:
    id: int
    title: str
    description: str | None
    media: MediaDTO | None
    price: str
    metric_unit: str
    is_availability: bool


@dataclass(slots=True, frozen=True)
class ProductDetailDTO:
    id: int
    title: str
    description: str | None
    media: MediaDTO | None
    price: str
    metric_unit: str
    is_availability: bool
    tags: Sequence[str] | None
    category_id: int
    category_title: str
    collection_id: int


@dataclass(slots=True, frozen=True)
class ProductListDTO:
    items: Sequence[ProductSummaryDTO]
    page: int
    page_size: int
    total: int
    total_pages: int


@dataclass(slots=True, frozen=True)
class CategoryWithProductsDTO:
    id: int
    title: str
    description: str | None
    tags: Sequence[str] | None
    media: MediaDTO | None
    products: Sequence[ProductSummaryDTO]


@dataclass(slots=True, frozen=True)
class CollectionDetailDTO:
    id: int
    title: str
    description: str | None
    tags: Sequence[str] | None
    media: MediaDTO | None
    categories: Sequence[CategoryDTO]
