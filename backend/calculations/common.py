"""Code shared by the X-ray and neutron calculations."""
import math
import re
from itertools import groupby
from typing import cast

from constants.AtomicScatteringFactors import get_element


# --- Chemical formulas ---

NUMBER = re.compile(r"(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)")
TOKEN = re.compile(r"[A-Z][a-z]?|[a-z]{1,2}|[0-9]+(?:\.[0-9]+)?|\.[0-9]+|[()]")


def parse_formula(formula: str) -> dict[str, float]:
    """Convert a chemical formula into element counts."""
    formula = formula.strip()
    tokens = TOKEN.findall(formula)
    if not tokens or "".join(tokens) != formula:
        raise ValueError(f"Invalid chemical formula: {formula!r}")

    groups: list[dict[str, float]] = [{}]
    i = 0
    while i < len(tokens):
        token = tokens[i]
        if token == "(":
            groups.append({})
            i += 1
            continue
        if token == ")":
            if len(groups) == 1 or not groups[-1]:
                raise ValueError(f"Invalid parentheses in {formula!r}")
            group = groups.pop()
        else:
            element = get_element(token)
            if element is None:
                raise ValueError(f"Unknown element or unexpected token: {token!r}")
            symbol = cast(str, element["symbol"])
            group = {symbol: 1.0}

        i += 1
        count = 1.0
        if i < len(tokens) and NUMBER.fullmatch(tokens[i]):
            count = float(tokens[i])
            if count <= 0 or not math.isfinite(count):
                raise ValueError("Element counts must be positive and finite.")
            i += 1
        for symbol, amount in group.items():
            groups[-1][symbol] = groups[-1].get(symbol, 0.0) + amount * count

    if len(groups) != 1 or not groups[0]:
        raise ValueError(f"Invalid chemical formula: {formula!r}")
    return groups[0]


def _sum_element_property(composition: dict[str, float], property_name: str) -> float:
    terms = []
    for symbol, count in composition.items():
        element = get_element(symbol)
        if element is None:
            raise ValueError(f"Unknown element: {symbol!r}")
        value = element[property_name]
        if value is None:
            raise ValueError(f"No {property_name} value for {symbol!r}")
        terms.append(float(cast(float, value)) * count)
    return math.fsum(terms)


def calculate_mass(composition: dict[str, float]) -> float:
    return _sum_element_property(composition, "atomic_weight")


def calculate_formula_mass(formula: str) -> float:
    return calculate_mass(parse_formula(formula))


# --- Repeat groups ---

def expand_repeats(layers: list[dict]) -> list[dict]:
    """Unroll repeat groups into the full stack, top layer first.

    Neighbouring layers with the same "group" are repeated together as a block,
    "repeat_count" times: group (A, B) x 3 becomes A B A B A B.
    Expanded layers have group None, so expanding twice changes nothing.
    """
    result = []
    for group, members in groupby(layers, key=lambda layer: layer.get("group")):
        block = list(members)
        if group is None:
            result.extend(block)
        else:
            result.extend([{**layer, "group": None} for layer in block] * block[0]["repeat_count"])
    return result


# --- Angle and q ---

def q_from_angle(angle_rad: float, wavelength: float) -> float:
    """q in 1/angstrom for a grazing angle; wavelength in angstrom."""
    return 4 * math.pi * math.sin(angle_rad) / wavelength


def angle_from_q(q: float, wavelength: float) -> float:
    """Grazing angle in radians for q in 1/angstrom."""
    return math.asin(q * wavelength / (4 * math.pi))


def reflectivity_point(q: float, wavelength: float) -> dict:
    return {"angle_deg": math.degrees(angle_from_q(q, wavelength)), "q": q}


# --- SLD profile ---

def calculate_sld_profile(layers: list[dict], substrate_thickness: float = 50) -> list[dict]:
    layers = expand_repeats(layers)
    thickness = [layer["thickness_m"] * 1e10 for layer in layers] 
    pad = 30
    thickness[-1] = substrate_thickness 

    interfaces = [0.0]
    for value in thickness[1:-1]:
        interfaces.append(interfaces[-1] + value)
    end = interfaces[-1] + thickness[-1]

    steps = max(600, 10 * len(layers))  # long multilayers need a finer grid
    depths = {-pad + i * (end + pad) / steps for i in range(steps + 1)}
    for z in interfaces:
        depths.update((z - 1e-6, z + 1e-6))

    def profile(z, key):
        value = layers[0][key]
        for i, position in enumerate(interfaces, start=1):
            sigma = layers[i]["roughness_m"] * 1e10
            if sigma > 0:
                fraction = 0.5 * (1 + math.erf((z - position) / (sigma * math.sqrt(2))))
            else:
                fraction = 1 if z >= position else 0
            value += (layers[i][key] - layers[i - 1][key]) * fraction
        return value

    return [{"depth_angstrom": z,
             "sld_real": profile(z, "sld_real_m2"),
             "sld_absorption": profile(z, "sld_absorption_m2")} for z in sorted(depths)]
