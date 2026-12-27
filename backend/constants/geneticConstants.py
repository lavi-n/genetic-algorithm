"""Fixed settings of the genetic algorithm."""

BITS_PER_PARAMETER = 16

FIT_PARAMETERS = {
    "xray": ["thickness", "density", "roughness"],
    "neutron": ["thickness", "density", "roughness", "magneticMoment"],
}

CONVERGENCE_GENERATIONS = 50