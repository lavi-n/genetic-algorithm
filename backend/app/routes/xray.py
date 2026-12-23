from fastapi import APIRouter, HTTPException

from app.models import XrayRequest
from app.routes.layers import validate_layers
from app.serialization import json_values
from calculations.xray.xrayCalculations import calculate_xray_layers, calculate_reflectivity_at_all_angles

router = APIRouter()


@router.post("/xray/calculate")
def calculate_xray(request: XrayRequest):
    validate_layers(request)
    layers = [layer.model_dump() for layer in request.layers]
    try:
        calc_layers = calculate_xray_layers(layers, request.wavelength_angstrom)
        angles = calculate_reflectivity_at_all_angles(layers, request.wavelength_angstrom)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    plot = [{"angle_deg": row["angle_deg"], "reflectivity": row["reflectivity"]} for row in angles]
    return json_values({"wavelength_angstrom": request.wavelength_angstrom,
                        "layers": calc_layers, "angles": angles, "plot": plot})
