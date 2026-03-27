from django.urls import path

from app.api.v1.collection import collection_detail, collection_list

urlpatterns = [
    path("collections/", collection_list, name="collection-list"),
    path(
        "collections/<int:collection_id>/", collection_detail, name="collection-detail"
    ),
]
