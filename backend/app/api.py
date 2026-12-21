from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter()


class Layer(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    id: int
    name: str
    repeat: bool = False
    thickness: float | None = None
    density: float | None = None
    roughness: float | None = None
    magneticMoment: float | None = None


class LayerStack(BaseModel):
    layers: list[Layer] = Field(min_length=2)


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/layers/validate", response_model=LayerStack)
def validate_layers(stack: LayerStack):
    if len({layer.id for layer in stack.layers}) != len(stack.layers):
        raise HTTPException(status_code=422, detail="Layer IDs must be unique.")
    if stack.layers[0].repeat or stack.layers[-1].repeat:
        raise HTTPException(status_code=422, detail="The first and last layers cannot repeat.")
    return stack


