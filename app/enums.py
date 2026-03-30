from enum import StrEnum, auto, unique


@unique
class StatusEnum(StrEnum):
    VISIBLE = auto()
    NOT_VISIBLE = auto()


@unique
class TagProductEnum(StrEnum):
    TITAN = "Защитный лак Titan"
    DURABLE = "Прочный"
    WEAR_RESISTANCE = "Повышенная износостойкость"
    FLOOR_HEATING = "Подходит для теплых полов"
    EXTREME_PROTECTION = "Защитный лак Extreme Protection"
    LIVE_STRUCT = "Эффект 'Живая структура'"
    STEADY_TEMPERATURE = "Устойчивый к перепадам температур"
    NOISE_INSULATION = "Улучшенная тепло- и звукоизоляция"
    VLAGA = "Влагостойкий"
    FAST_LAYING = "Быстрая и простая укладка"
    EASY_CARE = "Лёгкий уход"


@unique
class ProductMetricUnitEnum(StrEnum):
    SQUARE_METER = "м²"
    CUBIC_METER = "м³"
    PIECE = "шт"
    LITER = "л"


# Backward-compatible alias for existing imports across the project.
TagEnum = TagProductEnum
