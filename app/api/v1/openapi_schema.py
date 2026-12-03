from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiResponse,
    inline_serializer,
)
from rest_framework import serializers

type OpenApiSchema = dict[int, OpenApiResponse]
type SpectacularEndpoint = tuple[str, str, str, object]


fetch_list_collections_schema: OpenApiSchema = {
    200: OpenApiResponse(
        response=inline_serializer(
            name="CollectionListResponse",
            fields={
                "items": serializers.ListSerializer(
                    child=inline_serializer(
                        name="CollectionItem",
                        fields={
                            "id": serializers.IntegerField(),
                            "title": serializers.CharField(),
                            "short_description": serializers.CharField(allow_null=True),
                            "description": serializers.CharField(allow_null=True),
                            "tags": serializers.ListField(
                                child=serializers.CharField(),
                                allow_null=True,
                            ),
                            "media": inline_serializer(
                                name="CollectionMedia",
                                fields={
                                    "id": serializers.IntegerField(),
                                    "title": serializers.CharField(),
                                    "url": serializers.CharField(allow_null=True),
                                    "content_type": serializers.CharField(),
                                    "size": serializers.IntegerField(),
                                },
                                allow_null=True,
                            ),
                        },
                    ),
                )
            },
        ),
        description="Collections with nested media payload.",
    ),
}

fetch_collection_by_id_schema: OpenApiSchema = {
    200: OpenApiResponse(
        response=inline_serializer(
            name="CollectionDetailResponse",
            fields={
                "id": serializers.IntegerField(),
                "title": serializers.CharField(),
                "description": serializers.CharField(allow_null=True),
                "tags": serializers.ListField(
                    child=serializers.CharField(),
                    allow_null=True,
                ),
                "media": inline_serializer(
                    name="CollectionDetailMedia",
                    fields={
                        "id": serializers.IntegerField(),
                        "title": serializers.CharField(),
                        "url": serializers.CharField(allow_null=True),
                        "content_type": serializers.CharField(),
                        "size": serializers.IntegerField(),
                    },
                    allow_null=True,
                ),
                "categories": serializers.ListSerializer(
                    child=inline_serializer(
                        name="CollectionDetailCategory",
                        fields={
                            "id": serializers.IntegerField(),
                            "title": serializers.CharField(),
                            "description": serializers.CharField(allow_null=True),
                            "tags": serializers.ListField(
                                child=serializers.CharField(),
                                allow_null=True,
                            ),
                            "media": inline_serializer(
                                name="CollectionDetailCategoryMedia",
                                fields={
                                    "id": serializers.IntegerField(),
                                    "title": serializers.CharField(),
                                    "url": serializers.CharField(allow_null=True),
                                    "content_type": serializers.CharField(),
                                    "size": serializers.IntegerField(),
                                },
                                allow_null=True,
                            ),
                        },
                    )
                ),
            },
        ),
        description="Single collection with nested categories and their media.",
    ),
    404: OpenApiResponse(
        response=inline_serializer(
            name="CollectionNotFoundResponse",
            fields={"detail": serializers.CharField()},
        ),
        description="Collection not found.",
    ),
}

fetch_categories_by_collection_schema: OpenApiSchema = {
    200: OpenApiResponse(
        response=inline_serializer(
            name="CategoryListByCollectionResponse",
            fields={
                "items": serializers.ListSerializer(
                    child=inline_serializer(
                        name="CategoryByCollectionItem",
                        fields={
                            "id": serializers.IntegerField(),
                            "title": serializers.CharField(),
                            "description": serializers.CharField(allow_null=True),
                            "tags": serializers.ListField(
                                child=serializers.CharField(),
                                allow_null=True,
                            ),
                            "media": inline_serializer(
                                name="CategoryByCollectionMedia",
                                fields={
                                    "id": serializers.IntegerField(),
                                    "title": serializers.CharField(),
                                    "url": serializers.CharField(allow_null=True),
                                    "content_type": serializers.CharField(),
                                    "size": serializers.IntegerField(),
                                },
                                allow_null=True,
                            ),
                        },
                    )
                )
            },
        ),
        description="Categories list by collection id.",
    ),
    404: OpenApiResponse(
        response=inline_serializer(
            name="CollectionNotFoundForCategoryResponse",
            fields={"detail": serializers.CharField()},
        ),
        description="Collection not found.",
    ),
}

fetch_products_by_category_schema: OpenApiSchema = {
    200: OpenApiResponse(
        response=inline_serializer(
            name="ProductListByCategoryResponse",
            fields={
                "page": serializers.IntegerField(),
                "page_size": serializers.IntegerField(),
                "total": serializers.IntegerField(),
                "total_pages": serializers.IntegerField(),
                "items": serializers.ListSerializer(
                    child=inline_serializer(
                        name="ProductByCategoryItem",
                        fields={
                            "id": serializers.IntegerField(),
                            "title": serializers.CharField(),
                            "description": serializers.CharField(allow_null=True),
                            "media": inline_serializer(
                                name="ProductByCategoryMedia",
                                fields={
                                    "id": serializers.IntegerField(),
                                    "title": serializers.CharField(),
                                    "url": serializers.CharField(allow_null=True),
                                    "content_type": serializers.CharField(),
                                    "size": serializers.IntegerField(),
                                },
                                allow_null=True,
                            ),
                            "price": serializers.CharField(),
                            "metric_unit": serializers.CharField(),
                            "is_availability": serializers.BooleanField(),
                        },
                    )
                ),
            },
        ),
        description="Products list by category id.",
    ),
    404: OpenApiResponse(
        response=inline_serializer(
            name="CategoryNotFoundForProductResponse",
            fields={"detail": serializers.CharField()},
        ),
        description="Category not found.",
    ),
}

fetch_product_by_id_schema: OpenApiSchema = {
    200: OpenApiResponse(
        response=inline_serializer(
            name="ProductDetailResponse",
            fields={
                "id": serializers.IntegerField(),
                "title": serializers.CharField(),
                "description": serializers.CharField(allow_null=True),
                "media": inline_serializer(
                    name="ProductDetailMedia",
                    fields={
                        "id": serializers.IntegerField(),
                        "title": serializers.CharField(),
                        "url": serializers.CharField(allow_null=True),
                        "content_type": serializers.CharField(),
                        "size": serializers.IntegerField(),
                    },
                    allow_null=True,
                ),
                "price": serializers.CharField(),
                "metric_unit": serializers.CharField(),
                "is_availability": serializers.BooleanField(),
                "tags": serializers.ListField(
                    child=serializers.CharField(),
                    allow_null=True,
                ),
                "category_id": serializers.IntegerField(),
                "category_title": serializers.CharField(),
                "collection_id": serializers.IntegerField(),
            },
        ),
        description="Product detail payload.",
    ),
    404: OpenApiResponse(
        response=inline_serializer(
            name="ProductNotFoundResponse",
            fields={"detail": serializers.CharField()},
        ),
        description="Product not found.",
    ),
}

search_products_schema: OpenApiSchema = {
    200: OpenApiResponse(
        response=inline_serializer(
            name="ProductSearchResponse",
            fields={
                "items": serializers.ListSerializer(
                    child=inline_serializer(
                        name="ProductSearchItem",
                        fields={
                            "id": serializers.IntegerField(),
                            "title": serializers.CharField(),
                            "description": serializers.CharField(allow_null=True),
                            "media": inline_serializer(
                                name="ProductSearchMedia",
                                fields={
                                    "id": serializers.IntegerField(),
                                    "title": serializers.CharField(),
                                    "url": serializers.CharField(allow_null=True),
                                    "content_type": serializers.CharField(),
                                    "size": serializers.IntegerField(),
                                },
                                allow_null=True,
                            ),
                            "price": serializers.CharField(),
                            "metric_unit": serializers.CharField(),
                            "is_availability": serializers.BooleanField(),
                        },
                    )
                )
            },
        ),
        description="Products search result.",
    )
}

fetch_products_by_category_parameters = [
    OpenApiParameter(
        name="sort",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        enum=["price_asc", "price_desc"],
        description='Sort mode: "price_asc" (low to high) or "price_desc" (high to low).',
    ),
    OpenApiParameter(
        name="page",
        type=int,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Page number (>= 1). Default: 1.",
    ),
    OpenApiParameter(
        name="page_size",
        type=int,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Items per page (>= 1). Default: 20.",
    ),
]

search_products_parameters = [
    OpenApiParameter(
        name="query",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Search text by product title.",
    ),
    OpenApiParameter(
        name="limit",
        type=int,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Max result items (1..30). Default: 10.",
    ),
]


def exclude_schema_endpoints(
    endpoints: list[SpectacularEndpoint],
) -> list[SpectacularEndpoint]:
    excluded_prefixes = ("/api/schema",)
    return [
        endpoint
        for endpoint in endpoints
        if not endpoint[0].startswith(excluded_prefixes)
    ]


def remove_schema_paths_from_result(
    result: dict[str, object],
    generator: object,
    request: object,
    public: bool,
) -> dict[str, object]:
    _ = generator, request, public
    paths = result.get("paths")
    if isinstance(paths, dict):
        for key in list(paths.keys()):
            if str(key).startswith("/api/schema"):
                paths.pop(key, None)
    return result
