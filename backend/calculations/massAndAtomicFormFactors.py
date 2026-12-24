import math
import re
from typing import cast

from constants.AtomicScatteringFactors import get_element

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


def calculate_f1(composition: dict[str, float]) -> float:
    return _sum_element_property(composition, "f1")


def calculate_f2(composition: dict[str, float]) -> float:
    return _sum_element_property(composition, "f2")

def calculate_nf1(composition: dict[str, float]) -> float:
    return _sum_element_property(composition, "nf1") * 1e-15 #convert to m from fm


def calculate_nf2(composition: dict[str, float]) -> float:
    return _sum_element_property(composition, "nf2") * 1e-20 #convert to m from fm*1e-5


def calculate_formula_mass(formula: str) -> float:
    return calculate_mass(parse_formula(formula))


def calculate_formula_f1(formula: str) -> float:
    return calculate_f1(parse_formula(formula))


def calculate_formula_f2(formula: str) -> float:
    return calculate_f2(parse_formula(formula))


def calculate_formula_nf1(formula: str) -> float:
    return calculate_nf1(parse_formula(formula))


def calculate_formula_nf2(formula: str) -> float:
    return calculate_nf2(parse_formula(formula))