"""Write calculation results to CSV files that the frontend downloads and plots."""
import csv
import io
import re
import shutil
import tempfile
import time
import uuid
from pathlib import Path

ROOT = Path(tempfile.gettempdir()) / "genetic-algorithm-csv"
NAMES = ("reflectivity", "layers", "sld_profile", "all_data")


def _field(header, key):
    return header, lambda row: row[key]


ANGLE = [_field("Grazing angle (deg)", "angle_deg"), _field("q (1/Å)", "q")]
LAYER = [
    _field("Layer ID", "id"), _field("Layer", "name"),
    ("Thickness (Å)", lambda row: row["thickness_m"] * 1e10),
    ("Roughness (Å)", lambda row: row["roughness_m"] * 1e10),
    _field("Density (kg/m^3)", "density_kg_m3"), _field("Mass (g/mol)", "mass_g_mol"),
]
REPEATS = [
    ("Repeat group", lambda row: row["group"] if row["group"] is not None else ""),
    ("Repeats", lambda row: row["repeat_count"]),
]
XRAY = {
    "reflectivity": ("Reflectivity", ANGLE + [
        _field("Reflectivity", "reflectivity"),
        _field("Reflectivity smeared", "reflectivity_smeared")]),
    "layers": ("Layer properties", LAYER + [
        _field("f1", "f1"), _field("f2", "f2"),
        _field("Real SLD (1/m^2)", "sld_real_m2"),
        _field("Absorption SLD (1/m^2)", "sld_absorption_m2"),
        _field("delta", "delta"), _field("beta", "beta")] + REPEATS),
    "sld_profile": ("SLD profile", [
        _field("Depth (Å)", "depth_angstrom"), _field("Real SLD (1/m^2)", "sld_real"),
        _field("Absorption SLD (1/m^2)", "sld_absorption")]),
}


def neutron_tables(spin: int) -> dict:
    return {
        "reflectivity": ("Reflectivity", ANGLE + [
            _field("Reflectivity spin 1 (up)", "reflectivity_spin1"),
            _field("Reflectivity spin 2 (down)", "reflectivity_spin2"),
            _field("Reflectivity spin 1 (up) smeared", "reflectivity_spin1_smeared"),
            _field("Reflectivity spin 2 (down) smeared", "reflectivity_spin2_smeared")]),
        "layers": ("Layer properties", LAYER + [
            ("Spin", lambda row: spin),
            _field("nf1 (m)", "nf1"), _field("nf2 (m)", "nf2"),
            _field("Potential", "potential"),
            _field("Imaginary potential", "imaginary_potential"),
            _field("Magnetic potential", "magnetic_potential"),
            _field("Real SLD (1/Å^2)", "neutron_sld_real"),
            _field("Imaginary SLD (1/Å^2)", "neutron_sld_imaginary"),
            _field("Magnetic SLD (1/Å^2)", "magnetic_sld"),
            ("Effective SLD real (1/Å^2)", lambda row: row["effective_sld"].real),
            ("Effective SLD imaginary (1/Å^2)", lambda row: row["effective_sld"].imag)] + REPEATS),
        "sld_profile": ("SLD profile", [
            _field("Depth (Å)", "depth_angstrom"),
            _field("Real SLD spin 1 (1/Å^2)", "spin1"),
            _field("Real SLD spin 2 (1/Å^2)", "spin2"),
            _field("Imaginary SLD (1/Å^2)", "imaginary")]),
    }


def _text(columns, rows) -> str:
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow([header for header, _ in columns])
    writer.writerows([[get(row) for _, get in columns] for row in rows])
    return out.getvalue()


def write_files(tables: dict, data: dict) -> str:
    """Write one CSV per table, plus all of them in one file. Return the run id."""
    ROOT.mkdir(exist_ok=True)
    for old in ROOT.iterdir():  # remove results older than a day
        if time.time() - old.stat().st_mtime > 86400:
            shutil.rmtree(old, ignore_errors=True)
    run_id = uuid.uuid4().hex
    folder = ROOT / run_id
    folder.mkdir()
    sections = []
    for name, (title, columns) in tables.items():
        text = _text(columns, data[name])
        (folder / f"{name}.csv").write_text(text, encoding="utf-8-sig", newline="")
        sections.append(f"{title}\r\n{text}")
    (folder / "all_data.csv").write_text("\r\n".join(sections), encoding="utf-8-sig", newline="")
    return run_id


def file_path(run_id: str, name: str) -> Path | None:
    if not re.fullmatch("[0-9a-f]{32}", run_id) or name not in NAMES:
        return None
    path = ROOT / run_id / f"{name}.csv"
    return path if path.is_file() else None
