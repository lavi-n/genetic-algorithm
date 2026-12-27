import io
import json
import math
import threading
import time
import warnings
from itertools import groupby

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.models import FitRequest
from app.routes.layers import calculation_layers, validate_layers
from calculations.experimental_file_reader import read_experimental_data
from calculations.genetic.fit_input import FitInput, get_fit_input, set_fit_input
from calculations.genetic.fitness import apply_values, simulate
from calculations.genetic.genetic_algorithm import iterate_genetic_algorithm
from constants.geneticConstants import CURRENT_CURVE_SECONDS, FIT_PARAMETERS

router = APIRouter()
_paused = threading.Event()  # one fit at a time, like the saved fit input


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


def _check_limits(request: FitRequest, layers: list[dict]):
    names = FIT_PARAMETERS[request.fit_type]
    if len(request.limits) != len(layers) - 1:
        raise HTTPException(status_code=422, detail="Give limits for every layer below air.")
    for layer, limits in zip(layers[1:], request.limits):
        for name in names:
            if name not in limits:
                raise HTTPException(status_code=422, detail=f"{layer['name']}: missing limits for {name}.")
    if request.fit_type == "neutron" and request.spin is None:
        raise HTTPException(status_code=422, detail="A neutron fit needs spin 1 or 2.")


@router.post("/fit/input")
def save_fit_input(request: FitRequest):
    data = _read_data(request.content)
    # column 4 is delta q; without it, use delta q / q from the resolution box
    for row in data:
        if row[3] is None:
            row[3] = request.resolution * row[0]
    validate_layers(request)
    settings = request.model_dump(exclude={"content", "layers", "groups", "repeat_mode", "limits", "resolution"})
    layers = calculation_layers(request)
    if request.repeat_mode == "independent":
        layers = _expand_repeats(layers)
    _check_limits(request, layers)
    set_fit_input(FitInput(data=data, layers=layers, limits=request.limits, **settings))
    return {"filename": request.filename, "points": len(data)}


def _curve(fit, values):
    layers = apply_values(fit.layers, values, FIT_PARAMETERS[fit.fit_type])
    curve = [{"q": row[0], "measured": row[1], "fitted": value}
             for row, value in zip(fit.data, simulate(layers, fit.data, fit))]
    return layers, curve


def _expand_repeats(layers):
    """Writes out every copy of each repeat group so each one gets its own genes."""
    new_layers = [layers[0]]
    for group, members in groupby(layers[1:], key=lambda layer: layer["group"]):
        block = list(members)
        for copy in range(1, block[0]["repeat_count"] + 1):
            for layer in block:
                new_layers.append({**layer, "id": len(new_layers) + 1, "group": None, "repeat_count": 1,
                                   "copy": copy if group is not None else None})
    return new_layers


def _fit_events(fit):
    """One JSON object per line: progress for each generation, then the result."""
    try:
        last_sent = 0.0
        for step in iterate_genetic_algorithm(fit):
            # The next generation is only computed once this loop moves on.
            # Sending a line while paused lets the server notice if the user pressed Stop.
            while _paused.is_set():
                yield json.dumps({"type": "paused"}) + "\n"
                time.sleep(0.3)
            if "values" not in step:
                best_values = step.pop("best_values")
                current_values = step.pop("current_values")
                step["current_layers"] = apply_values(
                    fit.layers, current_values, FIT_PARAMETERS[fit.fit_type])[1:]
                if time.monotonic() - last_sent >= CURRENT_CURVE_SECONDS:
                    last_sent = time.monotonic()
                    current_curve = _curve(fit, current_values)[1]
                    step["current"] = [row["fitted"] for row in current_curve]
                if step["unchanged"] == 0:  # first step, or a better fit was found
                    best_layers, step["curve"] = _curve(fit, best_values)
                    step["best_layers"] = best_layers[1:]
                yield json.dumps({"type": "progress", **step},
                                 allow_nan=False) + "\n"
        layers, curve = _curve(fit, step["values"])
        yield json.dumps({"type": "result", "fitness": step["fitness"], "generations": step["generations"],
                          "layers": layers[1:], "curve": curve}, allow_nan=False) + "\n"
    except (ValueError, KeyError, ArithmeticError) as error:
        yield json.dumps({"type": "error", "detail": str(error)}) + "\n"


@router.post("/fit/pause")
def pause_fit():
    _paused.set()
    return {"paused": True}


@router.post("/fit/resume")
def resume_fit():
    _paused.clear()
    return {"paused": False}


@router.post("/fit/run")
def run_fit():
    try:
        fit = get_fit_input()
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    _paused.clear()  # a new fit never starts paused
    return StreamingResponse(_fit_events(fit), media_type="application/x-ndjson")
