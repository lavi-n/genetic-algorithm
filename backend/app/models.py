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
    repeats: int = Field(ge=1, le=1000)  # total number of copies in the stack


class LayerStack(BaseModel):
    layers: list[Layer] = Field(min_length=2)
    groups: list[RepeatGroup] = Field(default_factory=list)


class XrayRequest(LayerStack):
    wavelength_angstrom: float = Field(gt=0, allow_inf_nan=False)
    resolution: float = Field(default=0, ge=0, le=1, allow_inf_nan=False)  # delta q, 1/angstrom


class NeutronRequest(LayerStack):
    wavelength_angstrom: float = Field(gt=0, allow_inf_nan=False)
    spin: int = Field(ge=1, le=2)
    resolution: float = Field(default=0, ge=0, le=1, allow_inf_nan=False)  # delta q, 1/angstrom


class FitRequest(LayerStack):
    filename: str = Field(pattern=r"(?i)\.dat$", max_length=255)
    content: str = Field(min_length=1, max_length=5_000_000)  # text of the .dat file
    fit_type: Literal["xray", "neutron"]
    wavelength_angstrom: float = Field(gt=0, allow_inf_nan=False)
    # one {name: (low, high)} per layer below air; a repeated layer appears once
    limits: list[dict[str, tuple[FiniteFloat, FiniteFloat]]]
    spin: int | None = Field(default=None, ge=1, le=2)  # neutron only
    population_size: int = Field(ge=5, le=25)
    max_generations: int = Field(ge=20, le=500000)
    crossover_probability: float = Field(ge=0, le=1)
    mutation_probability: float = Field(ge=0, le=0.005)
