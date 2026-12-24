"""Instrument resolution: Gaussian smearing of reflectivity in q."""
import math
from collections.abc import Callable


def apply_resolution(q: float, del_q: float, wavelength: float,
                     reflectivity_at_q: Callable[[float], float]) -> tuple[float, float]:
    """Return (q, resolution-averaged reflectivity).

    q and del_q are in 1/angstrom, wavelength is in angstrom. del_q is the
    full width at half maximum of the Gaussian, sampled from q - del_q to
    q + del_q in steps of del_q / 5.
    """
    if del_q <= 0:
        return q, reflectivity_at_q(q)

    q_step = del_q / 5
    q_max = 4 * math.pi / wavelength  # q at 90 degrees
    r_final = 0.0
    r_normal = 0.0
    for k in range(-5, 6):
        i = k * q_step
        q1 = q + i
        if not 0 < q1 <= q_max:  # no grazing angle corresponds to this q
            continue
        factor = math.exp(-4 * i * i * math.log(2) / del_q**2)
        r_final += reflectivity_at_q(q1) * factor
        r_normal += factor

    return q, r_final / r_normal
