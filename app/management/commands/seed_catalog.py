from __future__ import annotations

import random
import uuid
from dataclasses import dataclass
from decimal import Decimal
from io import BytesIO
from typing import Any

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandParser
from django.db import transaction
from faker import Faker
from PIL import Image

from app.enums import ProductMetricUnitEnum, StatusEnum, TagEnum
from app.models import Categories, Collection, Media, Price, Product


@dataclass(slots=True, frozen=True)
class SeedConfig:
    collections: int
    categories_per_collection: int
    products_per_category: int
    clear_existing: bool
    seed: int


class Command(BaseCommand):
    help = (
        "Seed catalog with faker data: collections, categories and products. "
        "Default: 4 collections, 4 categories per collection, 50 products per category."
    )

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("--collections", type=int, default=4)
        parser.add_argument("--categories-per-collection", type=int, default=4)
        parser.add_argument("--products-per-category", type=int, default=50)
        parser.add_argument("--seed", type=int, default=42)
        parser.add_argument(
            "--clear-existing",
            action="store_true",
            help="Delete existing catalog entities before seeding.",
        )

    def handle(self, *args: Any, **options: Any) -> None:
        _ = args
        config = SeedConfig(
            collections=options["collections"],
            categories_per_collection=options["categories_per_collection"],
            products_per_category=options["products_per_category"],
            clear_existing=options["clear_existing"],
            seed=options["seed"],
        )
        self._validate_config(config)

        random.seed(config.seed)
        fake = Faker("ru_RU")
        fake.seed_instance(config.seed)

        with transaction.atomic():
            if config.clear_existing:
                self._clear_existing_data()
            self._seed_catalog(config=config, fake=fake)

        total_categories = config.collections * config.categories_per_collection
        total_products = total_categories * config.products_per_category
        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete: collections={config.collections}, "
                f"categories={total_categories}, products={total_products}."
            )
        )

    def _validate_config(self, config: SeedConfig) -> None:
        if config.collections < 1:
            raise ValueError("--collections must be >= 1")
        if config.categories_per_collection < 1:
            raise ValueError("--categories-per-collection must be >= 1")
        if config.products_per_category < 1:
            raise ValueError("--products-per-category must be >= 1")

    def _clear_existing_data(self) -> None:
        Product.objects.all().delete()
        Price.objects.all().delete()
        Categories.objects.all().delete()
        Collection.objects.all().delete()
        Media.objects.all().delete()

    def _seed_catalog(self, config: SeedConfig, fake: Faker) -> None:
        for collection_index in range(config.collections):
            collection = Collection.objects.create(
                title=f"Коллекция {collection_index + 1}: {fake.word().title()}",
                short_description=fake.text(max_nb_chars=100),
                description=fake.paragraph(nb_sentences=4),
                tags=self._generate_tags(),
                media=None,
                status=StatusEnum.VISIBLE,
            )

            for category_index in range(config.categories_per_collection):
                category_media = self._create_media(
                    title=f"Категория {collection_index + 1}.{category_index + 1}",
                )
                category = Categories.objects.create(
                    title=f"Категория {collection_index + 1}.{category_index + 1}",
                    description=fake.paragraph(nb_sentences=3),
                    tags=self._generate_tags(),
                    media=category_media,
                    collection=collection,
                    status=StatusEnum.VISIBLE,
                )

                for product_index in range(config.products_per_category):
                    product_media = self._create_media(
                        title=(
                            f"Товар {collection_index + 1}.{category_index + 1}."
                            f"{product_index + 1}"
                        ),
                    )
                    price = Price.objects.create(
                        description=fake.sentence(nb_words=6),
                        price=self._generate_price(),
                    )
                    Product.objects.create(
                        title=fake.sentence(nb_words=3).replace(".", ""),
                        description=fake.paragraph(nb_sentences=2),
                        is_availability=random.choice([True, True, True, False]),
                        status=StatusEnum.VISIBLE,
                        tags=self._generate_tags(),
                        metric_unit=self._generate_metric_unit(),
                        media=product_media,
                        price=price,
                        category=category,
                    )

    def _create_media(self, title: str) -> Media:
        image = Image.new(
            mode="RGB",
            size=(900, 600),
            color=(
                random.randint(32, 220),
                random.randint(32, 220),
                random.randint(32, 220),
            ),
        )

        buffer = BytesIO()
        image.save(buffer, format="PNG")
        file_name = f"{uuid.uuid4().hex}.png"
        content = ContentFile(buffer.getvalue(), name=file_name)

        media = Media(title=title, media=content)
        media.save()
        return media

    def _generate_tags(self) -> list[str]:
        candidates = [tag.value for tag in TagEnum]
        size = random.randint(1, min(2, len(candidates)))
        return random.sample(candidates, size)

    def _generate_price(self) -> Decimal:
        value = random.randint(400, 4500)
        return Decimal(f"{value}.00")

    def _generate_metric_unit(self) -> str:
        candidates = [unit.value for unit in ProductMetricUnitEnum]
        return random.choice(candidates)
