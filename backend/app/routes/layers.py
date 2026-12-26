from itertools import groupby

from fastapi import APIRouter, HTTPException

from app.models import LayerStack

router = APIRouter()

MAX_TOTAL_LAYERS = 1000  # after repeats; keeps calculation time reasonable


def _invalid(message: str):
    raise HTTPException(status_code=422, detail=message)


def check_groups(stack: LayerStack):
    repeats = {group.id: group.repeats for group in stack.groups}
    if len(repeats) != len(stack.groups):
        _invalid("Group IDs must be unique.")
    if stack.layers[0].group is not None or stack.layers[-1].group is not None:
        _invalid("Air (the first layer) and the substrate (the last layer) cannot be repeated.")

    seen = set()
    total = 0
    for group_id, members in groupby(stack.layers, key=lambda layer: layer.group):
        size = len(list(members))
        if group_id is None:
            total += size
            continue
        if group_id not in repeats:
            _invalid(f"Group {group_id} has no repeat count.")
        if group_id in seen:
            _invalid("The layers in a repeat group must be next to each other.")
        if size < 2:
            _invalid("A repeat group needs at least 2 layers.")
        seen.add(group_id)
        total += size * repeats[group_id]

    if seen != set(repeats):
        _invalid("Every repeat group needs layers.")
    if total > MAX_TOTAL_LAYERS:
        _invalid(f"The stack has {total} layers after repeats. The limit is {MAX_TOTAL_LAYERS}.")


def calculation_layers(stack: LayerStack) -> list[dict]:
    """Layer dicts for the calculations, each carrying its group's repeat count."""
    repeats = {group.id: group.repeats for group in stack.groups}
    return [{**layer.model_dump(), "repeat_count": repeats.get(layer.group, 1)}
            for layer in stack.layers]


@router.post("/layers/validate", response_model=LayerStack)
def validate_layers(stack: LayerStack):
    if len({layer.id for layer in stack.layers}) != len(stack.layers):
        raise HTTPException(status_code=422, detail="Layer IDs must be unique.")
    check_groups(stack)
    return stack
