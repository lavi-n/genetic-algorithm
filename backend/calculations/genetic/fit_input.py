"""Holds the latest data file and settings so the genetic algorithm can use them.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class FitInput:
    filename: str
    fit_type: str  # "xray" or "neutron"
    data: list[list[float | None]]
    wavelength_angstrom: float
    layers: list[dict]  # top layer first, with "group" and "repeat_count"
    limits: list[dict]  # per layer below air: name -> (low, high)
    population_size: int
    max_generations: int
    crossover_probability: float
    mutation_probability: float
    spin: int | None = None  # neutron only


_current: FitInput | None = None


def set_fit_input(fit_input: FitInput) -> None:
    global _current
    _current = fit_input


def get_fit_input() -> FitInput:
    if _current is None:
        raise ValueError("Upload a .dat file and save the fitting settings first.")
    return _current