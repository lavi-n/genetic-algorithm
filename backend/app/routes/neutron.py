import math

from fastapi import APIRouter, HTTPException

from app.csv_files import neutron_tables, write_files
from app.models import NeutronRequest
from app.routes.layers import validate_layers
from app.serialization import json_values
from calculations.smearedReflectivity import neutron_reflectivity_data
from calculations.sldProfile import calculate_neutron_sld_profile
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
        # Each row is [q, [spin 1 reflectivity], [spin 2 reflectivity]].
        plot = neutron_reflectivity_data(layers, request.wavelength_angstrom, angles, request.resolution)
        sld_profile = calculate_neutron_sld_profile(calc_layers)
        if not all(math.isfinite(value) for row in plot for value in row.values()):
            raise ValueError("Non-finite reflectivity.")
        run_id = write_files(neutron_tables(request.spin), {
            "reflectivity": plot, "layers": calc_layers, "sld_profile": sld_profile})
    except (ValueError, ArithmeticError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return json_values({"wavelength_angstrom": request.wavelength_angstrom, "spin": request.spin,
                        "layers": calc_layers, "run_id": run_id})
