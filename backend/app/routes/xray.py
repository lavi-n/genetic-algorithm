from fastapi import APIRouter, HTTPException

from app.models import XrayRequest
from app.routes.layers import validate_layers
from calculations.xrayCalculations import calculate_xray_layers

router = APIRouter()


@router.post("/xray/calculate")
def calculate_xray(request: XrayRequest):
    validate_layers(request)
    try:
        layers = calculate_xray_layers(
            [layer.model_dump() for layer in request.layers],
            request.wavelength_angstrom,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {"wavelength_angstrom": request.wavelength_angstrom, "layers": layers}
