"""Run the calculations without the frontend and dump everything to a .dat file.

    cd backend
    python debug_run.py

Edit SETTINGS, then run. The output is tab-separated text; lines starting with
# are section titles. Needs no packages beyond Python itself.
To debug, set a breakpoint in xray_rows() or neutron_rows() and set
ONE_ANGLE_DEG to the angle you care about.
"""
import cmath
import math
from pathlib import Path

from calculations import common, neutron, xray
from constants import physicalConstants as constants

# ---------------- SETTINGS ----------------
# Top to bottom: air first, substrate last.
# thickness and roughness in angstrom, density in kg/m^3, magnetic_moment in Bohr magnetons.
LAYERS = [
    {"name": "Air", "thickness": 0, "density": 0, "roughness": 0, "magnetic_moment": 0},
    {"name": "Fe", "thickness": 200, "density": 7870, "roughness": 5, "magnetic_moment": 2.2},
    {"name": "Si", "thickness": 0, "density": 2330, "roughness": 3, "magnetic_moment": 0},
]
# To repeat neighbouring layers as a block, give each of them the same "group"
# and "repeat_count", e.g. {"name": "Fe", ..., "group": 1, "repeat_count": 10}.
XRAY_WAVELENGTH = 1.54     # angstrom
NEUTRON_WAVELENGTH = 2.9   # angstrom
DEL_Q = 0.05                # 1/angstrom
ONE_ANGLE_DEG = None       # e.g. 0.3 to calculate only that angle
OUTPUT = Path(__file__).with_name("debug_output.dat")
# ------------------------------------------

for number, layer in enumerate(LAYERS, start=1):
    layer.setdefault("id", number)


def angles_deg():
    if ONE_ANGLE_DEG is not None:
        return [ONE_ANGLE_DEG]
    return [a / 1000 for a in range(50, 3001, 10)]  # same grid as the app


def flatten(values, prefix=""):
    """Turn nested results into flat columns; complex numbers become _re and _im."""
    flat = {}
    for key, value in values.items():
        name = prefix + key
        if isinstance(value, complex):
            flat[name + "_re"], flat[name + "_im"] = value.real, value.imag
        else:
            flat[name] = value
    return flat


def xray_rows():
    rows = []
    for angle in angles_deg():
        angle_rad = angle * constants.deg_to_rad
        q = common.q_from_angle(angle_rad, XRAY_WAVELENGTH)
        result = xray.calculate_reflectance_at_one_angle(LAYERS, XRAY_WAVELENGTH, angle_rad)
        row = flatten({
            "angle_deg": angle, "angle_rad": angle_rad, "q": q,
            "reflectivity_sharp": result["reflectivity"],
            "reflectivity_smeared": xray.apply_xray_resolution(LAYERS, XRAY_WAVELENGTH, q, DEL_Q),
            "reflectance_amplitude": result["reflectance_amplitude"],
        })
        for layer in result["layers"]:
            values = {k: v for k, v in layer.items() if k not in ("id", "name")}
            row.update(flatten(values, f"L{layer['id']}_"))
        for face in result["interfaces"]:
            values = {k: v for k, v in face.items() if k not in ("from_id", "to_id")}
            row.update(flatten(values, f"I{face['from_id']}-{face['to_id']}_"))
        rows.append(row)
    return rows


def neutron_rows(spin):
    """Repeats the steps in neutron.calculate_reflectance_at_one_angle to keep the
    intermediate values, then checks the result against that function."""
    layers = common.expand_repeats(
        neutron.calculate_neutron_layers(LAYERS, NEUTRON_WAVELENGTH, spin))
    rows = []
    for angle in angles_deg():
        angle_rad = angle * constants.deg_to_rad
        q = common.q_from_angle(angle_rad, NEUTRON_WAVELENGTH)
        qz = 4 * math.pi * math.sin(angle_rad) / layers[0]["wavelength_m"]
        kz = [cmath.sqrt(qz * qz / 4 - 4 * math.pi * l["effective_sld"] * 1e20) for l in layers]
        details = {}
        for layer, value in zip(layers, kz):
            details.update(flatten({"kz": value}, f"L{layer['id']}_"))
        r = 0j
        for i in range(len(layers) - 2, -1, -1):
            upper, lower, below = kz[i], kz[i + 1], layers[i + 1]
            roughness_factor = cmath.exp(-2 * below["roughness_m"] ** 2 * upper * lower)
            interface = (upper - lower) / (upper + lower) * roughness_factor
            phase = cmath.exp(2j * below["thickness_m"] * lower)
            r = (interface + r * phase) / (1 + interface * r * phase)
            details.update(flatten({
                "roughness_factor": roughness_factor, "interface_amplitude": interface,
                "propagation_factor": phase, "combined_amplitude": r,
            }, f"I{layers[i]['id']}-{below['id']}_"))
        sharp = abs(r) ** 2
        expected = neutron.calculate_reflectance_at_one_angle(
            LAYERS, NEUTRON_WAVELENGTH, spin, angle_rad).real
        if not math.isclose(sharp, expected, rel_tol=1e-9, abs_tol=1e-15):
            raise RuntimeError("debug_run.py no longer matches neutron.py; update neutron_rows().")
        rows.append({
            **flatten({
                "angle_deg": angle, "angle_rad": angle_rad, "q": q,
                "reflectivity_sharp": sharp,
                "reflectivity_smeared": neutron.apply_neutron_resolution(
                    LAYERS, NEUTRON_WAVELENGTH, spin, q, DEL_Q),
                "reflectance_amplitude": r,
            }),
            **details,
        })
    return rows


def write_table(out, title, rows):
    out.write(f"\n# {title}\n")
    columns = list(rows[0])
    out.write("\t".join(columns) + "\n")
    for row in rows:
        out.write("\t".join(str(row[c]) for c in columns) + "\n")


def main():
    xray_layers = xray.calculate_xray_layers(LAYERS, XRAY_WAVELENGTH)
    spins = {s: neutron.calculate_neutron_layers(LAYERS, NEUTRON_WAVELENGTH, s) for s in (1, 2)}
    settings = {"XRAY_WAVELENGTH": XRAY_WAVELENGTH, "NEUTRON_WAVELENGTH": NEUTRON_WAVELENGTH,
                "DEL_Q": DEL_Q}
    used = {k: v for k, v in vars(constants).items()
            if not k.startswith("_") and isinstance(v, (int, float))}

    with OUTPUT.open("w", encoding="utf-8") as out:
        write_table(out, "Settings", [settings])
        write_table(out, "Physical constants", [used])
        write_table(out, "Input layers", LAYERS)
        write_table(out, "X-ray layer properties", [flatten(l) for l in xray_layers])
        for spin, layers in spins.items():
            write_table(out, f"Neutron layer properties, spin {spin}", [flatten(l) for l in layers])
        write_table(out, "X-ray by angle", xray_rows())
        for spin in (1, 2):
            write_table(out, f"Neutron by angle, spin {spin}", neutron_rows(spin))
        write_table(out, "X-ray SLD profile", common.calculate_sld_profile(xray_layers))
        write_table(out, "Neutron SLD profile", neutron.calculate_neutron_sld_profile(spins[1]))
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
