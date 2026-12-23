from fastapi import APIRouter, HTTPException

from app.models import XrayRequest
from app.routes.layers import validate_layers
from calculations.xray.xrayCalculations import calculate_xray_layers, calculate_everything_all_angles
from calculations.xray.sldProfile import calculate_sld_profile

router = APIRouter()


def json_values(value):
    """Represent complex values as real and imaginary parts for JSON."""
    if isinstance(value, complex):
        return {"real": value.real, "imag": value.imag}
    if isinstance(value, list):
        return [json_values(item) for item in value]
    if isinstance(value, dict):
        return {key: json_values(item) for key, item in value.items()}
    return value


@router.post("/xray/calculate")
def calculate_xray(request: XrayRequest):
    validate_layers(request)
    try:
        layers = calculate_xray_layers(
            [layer.model_dump() for layer in request.layers],
            request.wavelength_angstrom,
        )
        angles = calculate_everything_all_angles(layers, request.wavelength_angstrom * 1e-10)
        plot = [{"angle_deg": row["angle_deg"], "reflectivity": row["reflectivity"]} for row in angles]
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return json_values({"wavelength_angstrom": request.wavelength_angstrom,
                        "layers": layers, "angles": angles, "plot": plot,
                        "sld_profile": calculate_sld_profile(layers)})
