from typing import Any, ClassVar, cast

import filetype
from django.contrib.postgres.fields import ArrayField
from django.core.exceptions import ValidationError
from django.db import models
from filetype.types.image import (
    Heic,
    Ico,
    Jpeg,
    Png,
    Webp,
)

from app.enums import (
    ProductMetricUnitEnum,
    StatusEnum,
    TagEnum,
)
from app.utils import enum_choices


class TimestampMixin(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Media(models.Model):
    MAX_IMAGE_SIZE_BYTES: ClassVar[int] = 5 * 1024 * 1024

    title = models.CharField(
        max_length=100,
        help_text="Название картинки",
    )
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100)
    size = models.PositiveIntegerField()
    media = models.ImageField(
        upload_to="images/",
        help_text="Загрузите изображение.",
    )

    class Meta:
        db_table = "media"
        verbose_name = "Медиа"
        verbose_name_plural = "Медиа"

    def _validate_media(self) -> None:
        if not self.media:
            raise ValidationError({"media": "Загрузите изображение."})

        try:
            self.media.seek(0)
            kind = filetype.guess(self.media.read(261))
            self.media.seek(0)
        except Exception as exp:
            raise ValidationError(
                {"media": f"Произошла ошибка при чтении файла: {exp}"}
            )

        if not kind or not isinstance(kind, (Webp, Png, Jpeg, Ico, Heic)):
            raise ValidationError(
                {"media": "Допустимый формат изображения: Webp, Png, Jpeg/Jpg"}
            )

        if self.media.size > self.__class__.MAX_IMAGE_SIZE_BYTES:
            raise ValidationError({"media": "Изображение не должно превышать 5 МB"})

        self.original_name = self.media.name
        self.content_type = kind.mime
        self.size = self.media.size

    def save(self, *args: Any, **kwargs: Any) -> None:
        old_file_name: str | None = None

        if self.pk:
            old_instance = Media.objects.filter(pk=self.pk).only("media").first()

            if old_instance and old_instance.media:
                old_file_name = old_instance.media.name

        self._validate_media()
        super().save(*args, **kwargs)

        if old_file_name and old_file_name != self.media.name:
            self.media.storage.delete(old_file_name)

    def delete(self, *args: Any, **kwargs: Any) -> tuple[int, dict[str, int]]:
        file_name = self.media.name if self.media else ""

        result = cast(tuple[int, dict[str, int]], super().delete(*args, **kwargs))

        if file_name:
            self.media.storage.delete(file_name)

        return result

    def __str__(self) -> str:
        return f"{self.title} | {self.content_type}"


class Collection(TimestampMixin):
    title = models.CharField(max_length=255)
    short_description = models.CharField(max_length=100, blank=True, null=True)
    description = models.TextField(max_length=1000, blank=True, null=True)
    tags = ArrayField(
        base_field=models.CharField(max_length=128, choices=enum_choices(TagEnum)),
        null=True,
        blank=True,
    )
    media = models.ForeignKey(
        Media,
        on_delete=models.CASCADE,
        related_name="collections",
        null=True,
        blank=True,
    )
    status = models.CharField(
        max_length=16,
        choices=enum_choices(StatusEnum),
        default=StatusEnum.NOT_VISIBLE.value,
    )

    class Meta:
        db_table = "collections"
        verbose_name = "Коллекция"
        verbose_name_plural = "Коллекции"

    def __str__(self) -> str:
        return f"{self.title} | статус: {self.status}"


class Categories(TimestampMixin):
    title = models.CharField(max_length=255)
    description = models.TextField(max_length=1000, blank=True, null=True)
    tags = ArrayField(
        base_field=models.CharField(max_length=128, choices=enum_choices(TagEnum)),
        null=True,
        blank=True,
    )
    media = models.ForeignKey(
        Media, on_delete=models.CASCADE, related_name="categories"
    )
    collection = models.ForeignKey(
        Collection, on_delete=models.PROTECT, related_name="categories"
    )
    status = models.CharField(
        max_length=16,
        choices=enum_choices(StatusEnum),
        default=StatusEnum.NOT_VISIBLE.value,
    )

    class Meta:
        db_table = "сategories"
        verbose_name = "Категория"
        verbose_name_plural = "Категории"

    def __str__(self) -> str:
        return f"{self.title} | статус: {self.status}"


class Price(TimestampMixin):
    description = models.TextField(max_length=1000, blank=True, null=True)
    price = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        db_table = "prices"
        verbose_name = "Цена"
        verbose_name_plural = "Цены"

    def __str__(self) -> str:
        return f"{self.price} руб. | {self.description[:10]}..."


class Product(TimestampMixin):
    title = models.CharField(max_length=255)
    description = models.TextField(max_length=1000, blank=True, null=True)
    is_availability = models.BooleanField(default=True)
    status = models.CharField(
        max_length=16,
        choices=enum_choices(StatusEnum),
        default=StatusEnum.NOT_VISIBLE.value,
    )
    tags = ArrayField(
        base_field=models.CharField(max_length=128, choices=enum_choices(TagEnum)),
        null=True,
        blank=True,
    )
    metric_unit = models.CharField(
        max_length=8,
        choices=enum_choices(ProductMetricUnitEnum),
        default=ProductMetricUnitEnum.SQUARE_METER.value,
    )

    media = models.ForeignKey(
        Media,
        on_delete=models.CASCADE,
        related_name="products",
        null=True,
        blank=True,
    )
    price = models.ForeignKey(Price, on_delete=models.PROTECT, related_name="products")
    category = models.ForeignKey(
        Categories, on_delete=models.PROTECT, related_name="products"
    )

    class Meta:
        db_table = "products"
        verbose_name = "Продукт"
        verbose_name_plural = "Продукты"

    def __str__(self) -> str:
        return f"{self.title} | статус: {self.status}"
