from app.enums import ProductMetricUnitEnum, StatusEnum, TagEnum


def enum_choices(
    enum_cls: type[StatusEnum] | type[TagEnum] | type[ProductMetricUnitEnum],
) -> list[tuple[str, str]]:
    return [(item.value, item.value) for item in enum_cls]
