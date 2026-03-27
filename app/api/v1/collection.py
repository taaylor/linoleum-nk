from dataclasses import asdict

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from app.api.v1.openapi_schema import (
    fetch_collection_by_id_schema,
    fetch_list_collections_schema,
)
from app.services.collection import fetch_collection_by_id, fetch_list_collections


@extend_schema(
    operation_id="fetch_list_collections",
    summary="Get collections list",
    responses=fetch_list_collections_schema,
)
@api_view(["GET"])
def collection_list(_: Request) -> Response:
    return Response(
        {
            "items": [asdict(collection) for collection in fetch_list_collections()],
        },
        status=status.HTTP_200_OK,
    )


@extend_schema(
    operation_id="fetch_collection_by_id",
    summary="Get collection by id with nested categories",
    responses=fetch_collection_by_id_schema,
)
@api_view(["GET"])
def collection_detail(_: Request, collection_id: int) -> Response:
    item = fetch_collection_by_id(collection_id)
    if item is None:
        return Response(
            {"detail": "Collection not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    return Response(asdict(item), status=status.HTTP_200_OK)
