from __future__ import annotations

from typing import Any, cast

from django import forms
from django.contrib import admin
from django.db.models import QuerySet
from django.http import HttpRequest

from app.enums import ProductMetricUnitEnum, StatusEnum, TagEnum
from app.models import Categories, Collection, Media, Price, Product
from app.utils import enum_choices


class TagArrayFilter(admin.SimpleListFilter):
    title = "tag"
    parameter_name = "tag"

    def lookups(
        self,
        _: HttpRequest,
        __: admin.ModelAdmin[Any],
    ) -> list[tuple[str, str]]:
        return enum_choices(TagEnum)

    def queryset(
        self,
        _: HttpRequest,
        queryset: QuerySet[Collection] | QuerySet[Categories] | QuerySet[Product],
    ) -> QuerySet[Collection] | QuerySet[Categories] | QuerySet[Product]:
        if self.value():
            return queryset.filter(tags__contains=[self.value()])
        return queryset


@admin.action(description="Mark selected as visible")
def make_visible(
    _: admin.ModelAdmin[Any],
    __: HttpRequest,
    queryset: QuerySet[Collection] | QuerySet[Categories] | QuerySet[Product],
) -> None:
    queryset.update(status=StatusEnum.VISIBLE.value)


@admin.action(description="Mark selected as not visible")
def make_not_visible(
    _: admin.ModelAdmin[Any],
    __: HttpRequest,
    queryset: QuerySet[Collection] | QuerySet[Categories] | QuerySet[Product],
) -> None:
    queryset.update(status=StatusEnum.NOT_VISIBLE.value)


TAG_CHOICES = [(tag.value, tag.value) for tag in TagEnum]
METRIC_UNIT_CHOICES = [(unit.value, unit.value) for unit in ProductMetricUnitEnum]


class CollectionAdminForm(forms.ModelForm):
    tags = forms.MultipleChoiceField(
        choices=TAG_CHOICES,
        required=False,
        widget=forms.CheckboxSelectMultiple,
    )

    class Meta:
        model = Collection
        fields = "__all__"

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self.fields["tags"].initial = self.instance.tags or []

    def clean_tags(self) -> list[str]:
        return cast(list[str], self.cleaned_data.get("tags", []))


class CategoriesAdminForm(forms.ModelForm):
    tags = forms.MultipleChoiceField(
        choices=TAG_CHOICES,
        required=False,
        widget=forms.CheckboxSelectMultiple,
    )

    class Meta:
        model = Categories
        fields = "__all__"

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self.fields["tags"].initial = self.instance.tags or []

    def clean_tags(self) -> list[str]:
        return cast(list[str], self.cleaned_data.get("tags", []))


class ProductAdminForm(forms.ModelForm):
    tags = forms.MultipleChoiceField(
        choices=TAG_CHOICES,
        required=False,
        widget=forms.CheckboxSelectMultiple,
    )
    metric_unit = forms.ChoiceField(
        choices=METRIC_UNIT_CHOICES,
        required=True,
    )

    class Meta:
        model = Product
        fields = "__all__"

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self.fields["tags"].initial = self.instance.tags or []

    def clean_tags(self) -> list[str]:
        return cast(list[str], self.cleaned_data.get("tags", []))


@admin.register(Media)
class MediaAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "original_name", "content_type", "size")
    search_fields = ("id", "title", "original_name", "content_type", "media")
    readonly_fields = ("original_name", "content_type", "size")
    fields = ("title", "media", "original_name", "content_type", "size")
    ordering = ("-id",)


@admin.register(Price)
class PriceAdmin(admin.ModelAdmin):
    list_display = ("id", "price", "description", "created_at", "updated_at")
    search_fields = ("id", "description")
    list_filter = ("created_at", "updated_at")
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-created_at",)


class CategoriesInline(admin.TabularInline):
    model = Categories
    fk_name = "collection"
    extra = 0
    show_change_link = True
    autocomplete_fields = ("media",)
    fields = ("title", "status", "media", "created_at", "updated_at")
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-created_at",)


@admin.register(Collection)
class CollectionAdmin(admin.ModelAdmin):
    form = CollectionAdminForm
    list_display = ("id", "title", "status", "media", "created_at", "updated_at")
    search_fields = ("id", "title", "description")
    list_filter = ("status", TagArrayFilter, "created_at", "updated_at")
    autocomplete_fields = ("media",)
    list_select_related = ("media",)
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-created_at",)
    actions = (make_visible, make_not_visible)
    inlines = (CategoriesInline,)

    fieldsets = (
        (None, {"fields": ("title", "description", "status", "media")}),
        ("Tags", {"fields": ("tags",), "classes": ("collapse",)}),
        ("Timestamps", {"fields": ("created_at", "updated_at")}),
    )


class ProductInline(admin.TabularInline):
    model = Product
    fk_name = "category"
    extra = 0
    show_change_link = True
    autocomplete_fields = ("price", "media")
    fields = (
        "title",
        "status",
        "metric_unit",
        "price",
        "media",
        "created_at",
        "updated_at",
    )
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-created_at",)


@admin.register(Categories)
class CategoriesAdmin(admin.ModelAdmin):
    form = CategoriesAdminForm
    list_display = (
        "id",
        "title",
        "status",
        "collection",
        "media",
        "created_at",
        "updated_at",
    )
    search_fields = ("id", "title", "description", "collection__title")
    list_filter = ("status", TagArrayFilter, "collection", "created_at", "updated_at")
    autocomplete_fields = ("collection", "media")
    list_select_related = ("collection", "media")
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-created_at",)
    actions = (make_visible, make_not_visible)
    inlines = (ProductInline,)

    fieldsets = (
        (None, {"fields": ("title", "description", "status", "collection", "media")}),
        ("Tags", {"fields": ("tags",), "classes": ("collapse",)}),
        ("Timestamps", {"fields": ("created_at", "updated_at")}),
    )


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    form = ProductAdminForm
    list_display = (
        "id",
        "title",
        "status",
        "metric_unit",
        "category",
        "price",
        "media",
        "created_at",
        "updated_at",
    )
    search_fields = (
        "id",
        "title",
        "description",
        "category__title",
        "price__description",
    )
    list_filter = (
        "status",
        "metric_unit",
        TagArrayFilter,
        "category",
        "price",
        "created_at",
        "updated_at",
    )
    autocomplete_fields = ("category", "price", "media")
    list_select_related = ("category", "price", "media")
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-created_at",)
    actions = (make_visible, make_not_visible)

    fieldsets = (
        (
            None,
            {
                "fields": (
                    "title",
                    "description",
                    "status",
                    "category",
                    "metric_unit",
                    "price",
                    "media",
                    "tags",
                )
            },
        ),
        ("Timestamps", {"fields": ("created_at", "updated_at")}),
    )
