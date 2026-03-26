from app.enums import StatusEnum, TagEnum


def enum_choices(enum_cls: type[StatusEnum] | type[TagEnum]) -> list[tuple[str, str]]:
    return [(item.value, item.value) for item in enum_cls]
