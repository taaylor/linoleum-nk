from collections.abc import Iterator

from rest_framework.exceptions import NotFound

from app.dto.models import (
    CategoryDTO,
    MediaDTO,
)
from app.enums import StatusEnum
from app.models import Categories, Collection


def fetch_categories_by_collection_id(
    collection_id: int,
) -> Iterator[CategoryDTO]:
    if not Collection.objects.filter(
        id=collection_id,
        status=StatusEnum.VISIBLE,
    ).exists():
        raise NotFound("Collection not found.")

    categories = (
        Categories.objects.select_related("media")
        .filter(
            collection_id=collection_id,
            status=StatusEnum.VISIBLE,
        )
        .order_by("-id")
    )

    yield from (
        CategoryDTO(
            id=category.id,
            title=category.title,
            description=category.description,
            tags=category.tags,
            media=MediaDTO.from_model(category.media),
        )
        for category in categories
    )
