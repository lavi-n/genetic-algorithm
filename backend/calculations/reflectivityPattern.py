"""Instrument resolution: smearing of reflectivity in q."""
import math
from collections.abc import Callable


def apply_resolution(q: float, del_q: float, wavelength: float,
                     reflectivity_at_q: Callable[[float], float]) -> tuple[float, float]:
    """Return (q, resolution-averaged reflectivity).

    q and del_q are in 1/angstrom, wavelength is in angstrom.
    """
    if del_q <= 0:
        return q, reflectivity_at_q(q)

    q_step = del_q / 5
    r_final = 0.0
    r_normal = 0.0
    for k in range(-5, 6):
        i = k * q_step
        q1 = q + i
        factor = math.exp(-4 * i * i * math.log(2) / del_q**2)
        r_final += reflectivity_at_q(q1) * factor
        r_normal += factor

    return q, r_final / r_normal


