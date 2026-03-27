from dataclasses import asdict

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from app.api.v1.openapi_schema import (
    fetch_product_by_id_schema,
    fetch_products_by_category_parameters,
    fetch_products_by_category_schema,
    search_products_parameters,
    search_products_schema,
)
from app.services.product import (
    fetch_product_by_id,
    fetch_products_by_category_id,
    search_products,
)


@extend_schema(
    operation_id="fetch_products_by_category",
    summary="Get products list by category id",
    parameters=fetch_products_by_category_parameters,
    responses=fetch_products_by_category_schema,
)
@api_view(["GET"])
def product_list_by_category(request: Request, category_id: int) -> Response:
    sort = request.query_params.get("sort")
    page = request.query_params.get("page")
    page_size = request.query_params.get("page_size")
    products_payload = fetch_products_by_category_id(
        category_id=category_id,
        sort=sort,
        page_raw=page,
        page_size_raw=page_size,
    )
    return Response(asdict(products_payload), status=status.HTTP_200_OK)


@extend_schema(
    operation_id="fetch_product_by_id",
    summary="Get product by id",
    responses=fetch_product_by_id_schema,
)
@api_view(["GET"])
def product_detail(_: Request, product_id: int) -> Response:
    item = fetch_product_by_id(product_id)
    return Response(asdict(item), status=status.HTTP_200_OK)


@extend_schema(
    operation_id="search_products",
    summary="Search products by title",
    parameters=search_products_parameters,
    responses=search_products_schema,
)
@api_view(["GET"])
def product_search(request: Request) -> Response:
    query = request.query_params.get("query", "")
    limit_raw = request.query_params.get("limit")
    try:
        limit = int(limit_raw) if limit_raw is not None else 10
    except ValueError:
        limit = 10
    limit = min(max(limit, 1), 30)

    items = search_products(query=query, limit=limit)
    return Response(
        {"items": [asdict(item) for item in items]}, status=status.HTTP_200_OK
    )
