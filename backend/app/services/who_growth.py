from dataclasses import dataclass
from datetime import datetime
from typing import Optional


@dataclass
class LmsPoint:
    x: float
    L: float
    M: float
    S: float


WFA_BOYS = [
    LmsPoint(0, 0.3487, 3.3464, 0.14602),
    LmsPoint(6, 0.1970, 7.9340, 0.10958),
    LmsPoint(12, 0.1730, 9.6479, 0.10788),
    LmsPoint(24, 0.0480, 12.1515, 0.11033),
    LmsPoint(36, -0.0680, 14.3429, 0.11548),
    LmsPoint(48, -0.1558, 16.3489, 0.12202),
    LmsPoint(60, -0.2286, 18.3366, 0.12824),
    LmsPoint(72, -0.2810, 20.5100, 0.13550),
]

WFA_GIRLS = [
    LmsPoint(0, 0.3809, 3.2322, 0.14171),
    LmsPoint(6, 0.0480, 7.2970, 0.11675),
    LmsPoint(12, -0.0082, 8.9481, 0.11665),
    LmsPoint(24, -0.1056, 11.4775, 0.11991),
    LmsPoint(36, -0.1892, 13.8503, 0.12437),
    LmsPoint(48, -0.2491, 16.0697, 0.13018),
    LmsPoint(60, -0.2966, 18.2193, 0.13672),
    LmsPoint(72, -0.3320, 20.2200, 0.14420),
]

HFA_BOYS = [
    LmsPoint(0, 1, 49.8842, 0.03795),
    LmsPoint(6, 1, 67.6236, 0.03165),
    LmsPoint(12, 1, 75.7488, 0.03116),
    LmsPoint(24, 1, 87.1161, 0.03417),
    LmsPoint(36, 1, 96.0835, 0.03816),
    LmsPoint(48, 1, 103.3273, 0.04109),
    LmsPoint(60, 1, 109.9970, 0.04279),
    LmsPoint(72, 1, 116.0100, 0.04400),
]

HFA_GIRLS = [
    LmsPoint(0, 1, 49.1477, 0.03790),
    LmsPoint(6, 1, 65.7311, 0.03348),
    LmsPoint(12, 1, 74.0150, 0.03363),
    LmsPoint(24, 1, 85.7153, 0.03651),
    LmsPoint(36, 1, 95.0515, 0.03984),
    LmsPoint(48, 1, 102.7104, 0.04217),
    LmsPoint(60, 1, 109.4375, 0.04365),
    LmsPoint(72, 1, 115.1100, 0.04470),
]


def interpolate_lms(table: list[LmsPoint], x: float) -> Optional[LmsPoint]:
    if x < table[0].x or x > table[-1].x:
        return None
    for a, b in zip(table, table[1:]):
        if a.x <= x <= b.x:
            t = 0.0 if b.x == a.x else (x - a.x) / (b.x - a.x)
            return LmsPoint(
                x=x,
                L=a.L + t * (b.L - a.L),
                M=a.M + t * (b.M - a.M),
                S=a.S + t * (b.S - a.S),
            )
    return table[-1]


def calculate_who_zscore(y: float, lms: Optional[LmsPoint]) -> Optional[float]:
    if not lms or y <= 0 or lms.M <= 0 or lms.S <= 0:
        return None
    if abs(lms.L) < 1e-6:
        import math
        z = math.log(y / lms.M) / lms.S
    else:
        z = ((y / lms.M) ** lms.L - 1.0) / (lms.L * lms.S)
    return round(z, 2)


def calculate_age_months(dob_iso: str, measurement_iso: str) -> float:
    dob = datetime.strptime(dob_iso, "%Y-%m-%d")
    meas = datetime.strptime(measurement_iso, "%Y-%m-%d")
    days = (meas - dob).days
    return max(0.0, round((days / 30.4375), 1))
