from collections.abc import Iterator

from rest_framework.exceptions import NotFound

from app.dto.models import CategoryDTO, CollectionDetailDTO, CollectionDTO, MediaDTO
from app.enums import StatusEnum
from app.models import Categories, Collection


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
            short_description=collection.short_description,
            description=collection.description,
            tags=collection.tags,
            media=MediaDTO.from_model(collection.media),
        )


def fetch_collection_by_id(collection_id: int) -> CollectionDetailDTO:
    collection = (
        Collection.objects.select_related("media")
        .filter(id=collection_id, status=StatusEnum.VISIBLE)
        .first()
    )
    if collection is None:
        raise NotFound("Collection not found.")

    categories = Categories.objects.select_related("media").filter(
        collection_id=collection.id,
        status=StatusEnum.VISIBLE,
    )

    categories_payload = [
        CategoryDTO(
            id=category.id,
            title=category.title,
            description=category.description,
            tags=category.tags,
            media=MediaDTO.from_model(category.media),
        )
        for category in categories
    ]

    return CollectionDetailDTO(
        id=collection.id,
        title=collection.title,
        description=collection.description,
        tags=collection.tags,
        media=MediaDTO.from_model(collection.media),
        categories=categories_payload,
    )
