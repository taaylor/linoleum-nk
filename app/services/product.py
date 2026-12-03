from math import ceil

from django.db.models import QuerySet
from rest_framework.exceptions import NotFound, ValidationError

from app.dto.models import (
    MediaDTO,
    ProductDetailDTO,
    ProductListDTO,
    ProductSummaryDTO,
)
from app.enums import StatusEnum
from app.models import Categories, Product


def _parse_positive_int(
    value: str | None,
    field_name: str,
    default: int,
) -> int:
    if value is None:
        return default
    try:
        parsed = int(value)
    except ValueError as exc:
        raise ValidationError({field_name: "Must be integer."}) from exc
    if parsed < 1:
        raise ValidationError({field_name: "Must be >= 1."})
    return parsed


def fetch_products_by_category_id(
    category_id: int,
    sort: str | None = None,
    page_raw: str | None = None,
    page_size_raw: str | None = None,
) -> ProductListDTO:
    page = _parse_positive_int(
        value=page_raw,
        field_name="page",
        default=1,
    )
    page_size = _parse_positive_int(
        value=page_size_raw,
        field_name="page_size",
        default=20,
    )

    category_exists = Categories.objects.filter(
        id=category_id,
        status=StatusEnum.VISIBLE,
    ).exists()

    if not category_exists:
        raise NotFound("Category not found.")

    products: QuerySet[Product] = Product.objects.select_related(
        "media", "price"
    ).filter(
        category_id=category_id,
        status=StatusEnum.VISIBLE,
    )

    if sort == "price_desc":
        products = products.order_by("-price__price")
    elif sort == "price_asc":
        products = products.order_by("price__price")
    else:
        products = products.order_by("-id")

    total = products.count()
    offset = (page - 1) * page_size
    page_products = products[offset : offset + page_size]

    items = [
        ProductSummaryDTO(
            id=product.id,
            title=product.title,
            description=product.description,
            media=MediaDTO.from_model(product.media),
            price=str(product.price.price),
            metric_unit=product.metric_unit,
            is_availability=product.is_availability,
        )
        for product in page_products
    ]

    return ProductListDTO(
        items=items,
        page=page,
        page_size=page_size,
        total=total,
        total_pages=ceil(total / page_size) if total else 0,
    )


def fetch_product_by_id(product_id: int) -> ProductDetailDTO:
    product = (
        Product.objects.select_related(
            "media", "price", "category", "category__collection"
        )
        .filter(
            id=product_id,
            status=StatusEnum.VISIBLE,
            category__status=StatusEnum.VISIBLE,
            category__collection__status=StatusEnum.VISIBLE,
        )
        .first()
    )
    if product is None:
        raise NotFound("Product not found.")

    return ProductDetailDTO(
        id=product.id,
        title=product.title,
        description=product.description,
        media=MediaDTO.from_model(product.media),
        price=str(product.price.price),
        metric_unit=product.metric_unit,
        is_availability=product.is_availability,
        tags=product.tags,
        category_id=product.category_id,
        category_title=product.category.title,
        collection_id=product.category.collection_id,
    )


def search_products(
    query: str,
    limit: int = 10,
) -> list[ProductSummaryDTO]:
    normalized = query.strip()
    if not normalized:
        return []

    products = (
        Product.objects.select_related(
            "media", "price", "category", "category__collection"
        )
        .filter(
            title__icontains=normalized,
            status=StatusEnum.VISIBLE,
            category__status=StatusEnum.VISIBLE,
            category__collection__status=StatusEnum.VISIBLE,
        )
        .order_by("title", "-id")[:limit]
    )

    return [
        ProductSummaryDTO(
            id=product.id,
            title=product.title,
            description=product.description,
            media=MediaDTO.from_model(product.media),
            price=str(product.price.price),
            metric_unit=product.metric_unit,
            is_availability=product.is_availability,
        )
        for product in products
    ]
