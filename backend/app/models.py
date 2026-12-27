from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, FiniteFloat

class Layer(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    id: int
    name: str
    group: int | None = None  # id of the RepeatGroup this layer belongs to
    thickness: float | None = None
    density: float | None = None
    roughness: float | None = None
    magneticMoment: float | None = None


class RepeatGroup(BaseModel):
    id: int
    repeats: int  # total number of copies in the stack


class LayerStack(BaseModel):
    layers: list[Layer] = Field(min_length=2)
    groups: list[RepeatGroup] = Field(default_factory=list)


class XrayRequest(LayerStack):
    wavelength_angstrom: float = Field(allow_inf_nan=False)
    resolution: float = Field(default=0, allow_inf_nan=False)  # delta q, 1/angstrom


class NeutronRequest(LayerStack):
    wavelength_angstrom: float = Field(allow_inf_nan=False)
    spin: int
    resolution: float = Field(default=0, allow_inf_nan=False)  # delta q, 1/angstrom


class FitRequest(LayerStack):
    filename: str = Field(pattern=r"(?i)\.dat$")
    content: str = Field(min_length=1)  # text of the .dat file
    fit_type: Literal["xray", "neutron"]
    # "linked": copies of a repeated layer share values; "independent": each copy is fitted
    repeat_mode: Literal["linked", "independent"] = "linked"
    resolution: float = Field(default=0, ge=0, le=1)  # delta q / q, for files without a delta q column
    wavelength_angstrom: float = Field(allow_inf_nan=False)
    # one {name: (low, high)} per layer below air; a repeated layer appears once
    limits: list[dict[str, tuple[FiniteFloat, FiniteFloat]]]
    spin: int | None = None  # neutron only
    population_size: int
    max_generations: int
    crossover_probability: float
    mutation_probability: float = Field(.005)
