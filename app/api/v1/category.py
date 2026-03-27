from dataclasses import asdict

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from app.api.v1.openapi_schema import fetch_categories_by_collection_schema
from app.services.category import fetch_categories_by_collection_id


@extend_schema(
    operation_id="fetch_categories_by_collection",
    summary="Get categories list by collection id",
    responses=fetch_categories_by_collection_schema,
)
@api_view(["GET"])
def category_list_by_collection(_: Request, collection_id: int) -> Response:
    categories = fetch_categories_by_collection_id(collection_id)
    return Response(
        {"items": [asdict(category) for category in categories]},
        status=status.HTTP_200_OK,
    )
