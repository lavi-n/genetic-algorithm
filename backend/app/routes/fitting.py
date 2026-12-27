import io
import json
import math
import warnings

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.models import FitRequest
from app.routes.layers import calculation_layers, validate_layers
from calculations.experimental_file_reader import read_experimental_data
from calculations.genetic.fit_input import FitInput, get_fit_input, set_fit_input
from calculations.genetic.fitness import apply_values, simulate
from calculations.genetic.genetic_algorithm import iterate_genetic_algorithm
from constants.geneticConstants import CONVERGENCE_GENERATIONS, FIT_PARAMETERS

router = APIRouter()


def _read_data(content: str) -> list[list[float | None]]:
    error = "Could not read the file. It needs 3 or 4 tab-separated columns of numbers."
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")  # an empty file is reported below
            data = read_experimental_data(io.StringIO(content.lstrip("\ufeff")))
    except ValueError as failure:
        raise HTTPException(status_code=422, detail=f"{error} {failure}") from failure
    if not data or len(data[0]) < 4:
        raise HTTPException(status_code=422, detail=error)
    if not all(math.isfinite(value) for row in data for value in row if value is not None):
        raise HTTPException(status_code=422, detail="The file contains NaN or infinite values.")
    return data


def _check_limits(request: FitRequest):
    names = FIT_PARAMETERS[request.fit_type]
    if len(request.limits) != len(request.layers) - 1:
        raise HTTPException(status_code=422, detail="Give limits for every layer below air.")
    for layer, limits in zip(request.layers[1:], request.limits):
        for name in names:
            low, high = limits.get(name, (-1, -1))
            if not 0 <= low <= high:
                raise HTTPException(status_code=422, detail=f"{layer.name}: {name} needs 0 <= min <= max.")
    if request.fit_type == "neutron" and request.spin is None:
        raise HTTPException(status_code=422, detail="A neutron fit needs spin 1 or 2.")


@router.post("/fit/input")
def save_fit_input(request: FitRequest):
    data = _read_data(request.content)
    validate_layers(request)
    _check_limits(request)
    settings = request.model_dump(exclude={"content", "layers", "groups"})
    set_fit_input(FitInput(data=data, layers=calculation_layers(request), **settings))
    return {"filename": request.filename, "points": len(data)}


def _fit_events(fit):
    """One JSON object per line: progress for each generation, then the result."""
    try:
        for step in iterate_genetic_algorithm(fit):
            if "values" not in step:
                yield json.dumps({"type": "progress", "patience": CONVERGENCE_GENERATIONS, **step}) + "\n"
        layers = apply_values(fit.layers, step["values"], FIT_PARAMETERS[fit.fit_type])
        curve = [{"q": row[0], "measured": row[1], "fitted": value}
                 for row, value in zip(fit.data, simulate(layers, fit.data, fit))]
        yield json.dumps({"type": "result", "fitness": step["fitness"], "generations": step["generations"],
                          "layers": layers[1:], "curve": curve}, allow_nan=False) + "\n"
    except (ValueError, KeyError, ArithmeticError) as error:
        yield json.dumps({"type": "error", "detail": str(error)}) + "\n"


@router.post("/fit/run")
def run_fit():
    try:
        fit = get_fit_input()
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return StreamingResponse(_fit_events(fit), media_type="application/x-ndjson")
