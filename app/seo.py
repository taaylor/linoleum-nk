from __future__ import annotations

from datetime import datetime
from xml.sax.saxutils import escape

from django.http import HttpRequest, HttpResponse

from app.enums import StatusEnum
from app.models import Categories, Collection, Product


def robots_txt(request: HttpRequest) -> HttpResponse:
    sitemap_url = request.build_absolute_uri("/sitemap.xml")
    body = "\n".join(
        [
            "User-agent: *",
            "Allow: /",
            "Disallow: /admin-panel/",
            "Disallow: /api/",
            "",
            f"Sitemap: {sitemap_url}",
            "",
        ]
    )
    return HttpResponse(body, content_type="text/plain; charset=utf-8")


def sitemap_xml(request: HttpRequest) -> HttpResponse:
    base_url = request.build_absolute_uri("/").rstrip("/")

    urls: list[str] = [
        _url_entry(f"{base_url}/", priority="1.0", changefreq="daily"),
    ]

    for collection in Collection.objects.filter(status=StatusEnum.VISIBLE).only(
        "id", "updated_at"
    ):
        urls.append(
            _url_entry(
                f"{base_url}/catalog/{collection.id}/",
                lastmod=collection.updated_at,
                priority="0.8",
                changefreq="weekly",
            )
        )

    visible_category_ids = Categories.objects.filter(
        status=StatusEnum.VISIBLE,
        collection__status=StatusEnum.VISIBLE,
    ).values_list("id", flat=True)

    for product in Product.objects.filter(
        status=StatusEnum.VISIBLE,
        category_id__in=visible_category_ids,
        category__collection__status=StatusEnum.VISIBLE,
    ).only("id", "updated_at"):
        urls.append(
            _url_entry(
                f"{base_url}/product/{product.id}/",
                lastmod=product.updated_at,
                priority="0.7",
                changefreq="weekly",
            )
        )

    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{''.join(urls)}"
        "</urlset>\n"
    )
    return HttpResponse(xml, content_type="application/xml; charset=utf-8")


def _url_entry(
    loc: str,
    *,
    priority: str,
    changefreq: str,
    lastmod: datetime | None = None,
) -> str:
    parts = ["  <url>"]
    parts.append(f"    <loc>{escape(loc)}</loc>")
    if lastmod is not None:
        parts.append(f"    <lastmod>{lastmod.date().isoformat()}</lastmod>")
    parts.append(f"    <changefreq>{escape(changefreq)}</changefreq>")
    parts.append(f"    <priority>{escape(priority)}</priority>")
    parts.append("  </url>\n")
    return "\n".join(parts)
