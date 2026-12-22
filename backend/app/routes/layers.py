from fastapi import APIRouter, HTTPException

from app.models import LayerStack

router = APIRouter()


@router.post("/layers/validate", response_model=LayerStack)
def validate_layers(stack: LayerStack):
    if len({layer.id for layer in stack.layers}) != len(stack.layers):
        raise HTTPException(status_code=422, detail="Layer IDs must be unique.")
    if stack.layers[0].repeat or stack.layers[-1].repeat:
        raise HTTPException(status_code=422, detail="The first and last layers cannot repeat.")
    return stack
