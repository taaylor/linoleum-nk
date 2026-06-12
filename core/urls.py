from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from django.views.decorators.cache import cache_control
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularJSONAPIView,
    SpectacularSwaggerView,
)

from app.seo import robots_txt, sitemap_xml

urlpatterns = [
    path("admin-panel/", admin.site.urls),
    path("api/v1/", include("app.api.v1.urls")),
    path("robots.txt", cache_control(max_age=86400)(robots_txt)),
    path("sitemap.xml", cache_control(max_age=86400)(sitemap_xml)),
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/schema.json", SpectacularJSONAPIView.as_view(), name="api-schema-json"),
    path(
        "api/swagger/",
        SpectacularSwaggerView.as_view(url_name="api-schema"),
        name="api-swagger",
    ),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
