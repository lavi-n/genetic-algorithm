from fastapi import APIRouter, HTTPException

from app.csv_files import XRAY, write_files
from app.models import XrayRequest
from app.routes.layers import validate_layers
from app.serialization import json_values
from calculations.smearedReflectivity import xray_reflectivity_data
from calculations.sldProfile import calculate_sld_profile
from calculations.xray.xrayCalculations import calculate_xray_layers, calculate_reflectivity_at_all_angles

router = APIRouter()


@router.post("/xray/calculate")
def calculate_xray(request: XrayRequest):
    validate_layers(request)
    layers = [layer.model_dump() for layer in request.layers]
    try:
        calc_layers = calculate_xray_layers(layers, request.wavelength_angstrom)
        angles = calculate_reflectivity_at_all_angles(layers, request.wavelength_angstrom)
        plot = xray_reflectivity_data(layers, request.wavelength_angstrom, angles, request.resolution)
        sld_profile = calculate_sld_profile(calc_layers)
        run_id = write_files(XRAY, {"reflectivity": plot, "layers": calc_layers,
                                    "sld_profile": sld_profile})
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return json_values({"wavelength_angstrom": request.wavelength_angstrom,
                        "layers": calc_layers, "angles": angles, "run_id": run_id})
