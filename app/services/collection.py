from collections.abc import Iterator

from app.dto.models import CategoryDTO, CollectionDetailDTO, CollectionDTO, MediaDTO
from app.enums import StatusEnum
from app.models import Categories, Collection, Media


def _build_media_dto(media: Media | None) -> MediaDTO | None:
    if media is None:
        return None
    return MediaDTO(
        id=media.id,
        title=media.title,
        url=media.media.url if media.media else None,
        content_type=media.content_type,
        size=media.size,
    )


def fetch_list_collections() -> Iterator[CollectionDTO]:
    collections = (
        Collection.objects.select_related("media")
        .filter(status=StatusEnum.VISIBLE)
        .order_by("-id")
    )

    for collection in collections:
        yield CollectionDTO(
            id=collection.id,
            title=collection.title,
            description=collection.description,
            tags=collection.tags,
            status=collection.status,
            media=_build_media_dto(collection.media),
        )


def fetch_collection_by_id(collection_id: int) -> CollectionDetailDTO | None:
    collection = (
        Collection.objects.select_related("media")
        .filter(id=collection_id, status=StatusEnum.VISIBLE)
        .first()
    )
    if collection is None:
        return None

    categories = Categories.objects.select_related("media").filter(
        collection_id=collection.id
    )

    categories_payload = [
        CategoryDTO(
            id=category.id,
            title=category.title,
            description=category.description,
            tags=category.tags,
            status=category.status,
            media=_build_media_dto(category.media),
        )
        for category in categories
    ]

    return CollectionDetailDTO(
        id=collection.id,
        title=collection.title,
        description=collection.description,
        tags=collection.tags,
        status=collection.status,
        media=_build_media_dto(collection.media),
        categories=categories_payload,
    )
