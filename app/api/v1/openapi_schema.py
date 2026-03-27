from drf_spectacular.utils import OpenApiResponse, inline_serializer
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
                            "description": serializers.CharField(allow_null=True),
                            "tags": serializers.ListField(
                                child=serializers.CharField(),
                                allow_null=True,
                            ),
                            "status": serializers.CharField(),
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
                "status": serializers.CharField(),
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
                            "status": serializers.CharField(),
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
