import math


def q_from_angle(angle_rad: float, wavelength: float) -> float:
    """q in 1/angstrom for a grazing angle; wavelength in angstrom."""
    return 4 * math.pi * math.sin(angle_rad) / wavelength


def angle_from_q(q: float, wavelength: float) -> float:
    """Grazing angle in radians for q in 1/angstrom."""
    return math.asin(q * wavelength / (4 * math.pi))
