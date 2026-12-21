import math
import re
from typing import cast

from constants.xRayAtomicScatteringFactors import get_element

NUMBER = re.compile(r"(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)")
TOKEN = re.compile(r"[A-Z][a-z]?|[a-z]{1,2}|[0-9]+(?:\.[0-9]+)?|\.[0-9]+|[()]")


def calculate_formula_mass(formula: str):
    formula = formula.strip()
    tokens = TOKEN.findall(formula)
    if not tokens or "".join(tokens) != formula:
        raise ValueError(f"Invalid chemical formula: {formula!r}")

    groups: list[dict[str, float]] = [{}]
    atomic_weights: dict[str, float] = {}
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
            atomic_weights[symbol] = float(cast(float, element["atomic_weight"]))
            group = {symbol: 1.0}

        i += 1
        count = 1
        if i < len(tokens) and NUMBER.fullmatch(tokens[i]):
            count = float(tokens[i]) if "." in tokens[i] else int(tokens[i])
            if count <= 0 or not math.isfinite(count):
                raise ValueError("Element counts must be positive.")
            i += 1
        for symbol, amount in group.items():
            groups[-1][symbol] = groups[-1].get(symbol, 0.0) + amount * count

    if len(groups) != 1 or not groups[0]:
        raise ValueError(f"Invalid chemical formula: {formula!r}")
    composition = groups[0]
    mass = math.fsum(atomic_weights[symbol] * count for symbol, count in composition.items())
    return {"formula": formula, "composition": dict(composition), "formula_mass_u": mass}


def get_mass_and_atomic_form_factors(layer_name: str):
    return calculate_formula_mass(layer_name)
