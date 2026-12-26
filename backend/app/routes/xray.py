from fastapi import APIRouter, HTTPException

from app.csv_files import XRAY, write_files
from app.models import XrayRequest
from app.routes.layers import calculation_layers, validate_layers
from app.serialization import json_values
from calculations.common import calculate_sld_profile
from calculations.xray import (
    calculate_xray_layers, calculate_reflectivity_at_all_angles, xray_reflectivity_data,
)

router = APIRouter()


@router.post("/xray/calculate")
def calculate_xray(request: XrayRequest):
    validate_layers(request)
    layers = calculation_layers(request)
    try:
        calc_layers = calculate_xray_layers(layers, request.wavelength_angstrom)
        angles = calculate_reflectivity_at_all_angles(layers, request.wavelength_angstrom)
        plot = xray_reflectivity_data(layers, request.wavelength_angstrom, angles, request.resolution)
        sld_profile = calculate_sld_profile(calc_layers)
        run_id = write_files(XRAY, {"reflectivity": plot, "layers": calc_layers,
                                    "sld_profile": sld_profile})
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    # Per-interface details for a long multilayer would make the reply tens of MB.
    if sum(layer["repeat_count"] for layer in layers) > 50 and request.groups:
        angles = [{key: value for key, value in row.items() if key not in ("layers", "interfaces")}
                  for row in angles]
    return json_values({"wavelength_angstrom": request.wavelength_angstrom,
                        "layers": calc_layers, "angles": angles, "run_id": run_id})
