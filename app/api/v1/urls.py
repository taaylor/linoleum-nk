from django.urls import path

from app.api.v1.category import category_list_by_collection
from app.api.v1.collection import collection_detail, collection_list
from app.api.v1.product import product_detail, product_list_by_category, product_search

urlpatterns = [
    path("collections/", collection_list, name="collection-list"),
    path(
        "collections/<int:collection_id>/", collection_detail, name="collection-detail"
    ),
    path(
        "collections/<int:collection_id>/categories/",
        category_list_by_collection,
        name="category-list-by-collection",
    ),
    path(
        "categories/<int:category_id>/products/",
        product_list_by_category,
        name="product-list-by-category",
    ),
    path("products/search/", product_search, name="product-search"),
    path("products/<int:product_id>/", product_detail, name="product-detail"),
]
