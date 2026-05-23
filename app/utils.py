from app.enums import ProductMetricUnitEnum, StatusEnum, TagEnum

type LinoleumEnum = type[StatusEnum] | type[TagEnum] | type[ProductMetricUnitEnum]


def enum_choices(
    enum_cls: LinoleumEnum,
) -> list[tuple[str, str]]:
    return [(item.value, item.value) for item in enum_cls]
