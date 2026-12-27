"""Fixed settings of the genetic algorithm."""

BITS_PER_PARAMETER = 16

FIT_PARAMETERS = {
    "xray": ["thickness", "density", "roughness"],
    "neutron": ["thickness", "density", "roughness", "magneticMoment"],
}

RANDOM_SEED = 500000
CURRENT_CURVE_SECONDS = 0.1  # how often the current-generation curve is sent
