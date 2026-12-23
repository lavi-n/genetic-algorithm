import math

from fastapi import APIRouter, HTTPException

from app.models import NeutronRequest
from app.routes.layers import validate_layers
from app.serialization import json_values
from calculations.neutron.neutronCalculations import (
    calculate_neutron_layers, calculate_reflectivity_at_all_angles,
)

router = APIRouter()


@router.post("/neutron/calculate")
def calculate_neutron(request: NeutronRequest):
    validate_layers(request)
    if any(layer.repeat for layer in request.layers):
        raise HTTPException(status_code=422, detail="Repeat counts are not configured for neutron calculations yet.")
    layers = []
    for layer in request.layers:
        values = layer.model_dump()
        values["magnetic_moment"] = values.pop("magneticMoment")
        layers.append(values)
    try:
        calc_layers = calculate_neutron_layers(layers, request.wavelength_angstrom, request.spin)
        angles = calculate_reflectivity_at_all_angles(layers, request.wavelength_angstrom)
        # Each row is [angle_rad, [spin 1 reflectivity], [spin 2 reflectivity]].
        plot = [{"angle_deg": math.degrees(angle_rad),
                 "reflectivity_spin1": spin1.real, "reflectivity_spin2": spin2.real}
                for angle_rad, (spin1,), (spin2,) in angles]
        if not all(math.isfinite(value) for row in plot for value in row.values()):
            raise ValueError("Non-finite reflectivity.")
    except (ValueError, ArithmeticError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return json_values({"wavelength_angstrom": request.wavelength_angstrom, "spin": request.spin,
                        "layers": calc_layers, "plot": plot})
