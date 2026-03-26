from enum import StrEnum, auto, unique


@unique
class StatusEnum(StrEnum):
    VISIBLE = auto()
    NOT_VISIBLE = auto()


@unique
class TagEnum(StrEnum):
    SALE = auto()
    ECO = auto()
    PREMIUM = auto()
    NEW = auto()
