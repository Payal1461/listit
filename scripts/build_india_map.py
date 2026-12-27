"""Build app/static/india-map.svg, a map of India with all 36 states and union territories.

Source: https://github.com/udit-001/india-maps-data (district boundaries, merged here into
today's states and union territories). It shows India's boundary as India depicts it, including
all of Jammu & Kashmir and Ladakh. Do not edit the outline by hand.

Needs:  pip install shapely numpy
Run:    python scripts/build_india_map.py [path-to-india.geojson]
"""
import json
import sys
import urllib.request
from pathlib import Path

import numpy as np
from shapely.geometry import MultiPolygon, Polygon, shape
import shapely
from shapely.ops import unary_union

SRC = "https://raw.githubusercontent.com/udit-001/india-maps-data/main/geojson/india.geojson"
OUT = Path(__file__).resolve().parent.parent / "app" / "static" / "india-map.svg"

WIDTH, PAD = 600.0, 8.0
CODES = {
    "Andaman and Nicobar Islands": "AN", "Andhra Pradesh": "AP", "Arunachal Pradesh": "AR",
    "Assam": "AS", "Bihar": "BR", "Chandigarh": "CH", "Chhattisgarh": "CG",
    "Dadra and Nagar Haveli and Daman and Diu": "DH", "Delhi": "DL", "Goa": "GA",
    "Gujarat": "GJ", "Haryana": "HR", "Himachal Pradesh": "HP", "Jammu and Kashmir": "JK",
    "Jharkhand": "JH", "Karnataka": "KA", "Kerala": "KL", "Ladakh": "LA", "Lakshadweep": "LD",
    "Madhya Pradesh": "MP", "Maharashtra": "MH", "Manipur": "MN", "Meghalaya": "ML",
    "Mizoram": "MZ", "Nagaland": "NL", "Odisha": "OD", "Puducherry": "PY", "Punjab": "PB",
    "Rajasthan": "RJ", "Sikkim": "SK", "Tamil Nadu": "TN", "Telangana": "TS", "Tripura": "TR",
    "Uttar Pradesh": "UP", "Uttarakhand": "UK", "West Bengal": "WB",
}


def albers(lon, lat, lat1=12.47, lat2=35.17, lat0=24.0, lon0=80.0):
    """Albers equal-area conic, a standard choice for maps of India."""
    r = np.radians
    n = (np.sin(r(lat1)) + np.sin(r(lat2))) / 2
    c = np.cos(r(lat1)) ** 2 + 2 * n * np.sin(r(lat1))
    rho0 = np.sqrt(c - 2 * n * np.sin(r(lat0))) / n
    rho = np.sqrt(c - 2 * n * np.sin(r(np.asarray(lat)))) / n
    theta = n * r(np.asarray(lon) - lon0)
    return rho * np.sin(theta), rho0 - rho * np.cos(theta)


def polygons(geom):
    return list(geom.geoms) if isinstance(geom, MultiPolygon) else [geom]


def path_data(geom):
    parts = []
    for poly in polygons(geom):
        for ring in [poly.exterior, *poly.interiors]:
            pts = list(ring.coords)
            parts.append("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts[:-1]) + "Z")
    return "".join(parts)


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else None
    raw = Path(arg).read_text(encoding="utf-8") if arg else urllib.request.urlopen(SRC, timeout=60).read().decode()
    data = json.loads(raw)

    by_state: dict[str, list] = {}
    for f in data["features"]:
        by_state.setdefault(f["properties"]["st_nm"], []).append(shape(f["geometry"]).buffer(0))
    missing = set(CODES) - set(by_state)
    extra = set(by_state) - set(CODES)
    if missing or extra:
        sys.exit(f"State names do not match. Missing: {missing}. Unexpected: {extra}")

    merged = {name: unary_union(geoms) for name, geoms in by_state.items()}
    projected = {n: shapely.transform(g, lambda a: np.column_stack(albers(a[:, 0], a[:, 1]))) for n, g in merged.items()}
    minx, miny, maxx, maxy = unary_union(list(projected.values())).bounds
    scale = (WIDTH - 2 * PAD) / (maxx - minx)
    height = round((maxy - miny) * scale + 2 * PAD, 1)

    def to_svg(a):
        return np.column_stack(((a[:, 0] - minx) * scale + PAD, (maxy - a[:, 1]) * scale + PAD))

    paths, marks = [], []
    for name in sorted(CODES, key=lambda n: CODES[n]):
        code = CODES[name]
        g = shapely.transform(projected[name], to_svg)
        keep_min = 0.05 if code in ("AN", "LD") else 0.8  # drop specks, keep real islands
        polys = [p for p in polygons(g) if p.area >= keep_min] or [max(polygons(g), key=lambda p: p.area)]
        g = MultiPolygon(polys).simplify(0.35, preserve_topology=True)
        main_poly = max(polygons(g), key=lambda p: p.area)
        point = main_poly.centroid
        if not main_poly.contains(point):
            point = main_poly.representative_point()
        paths.append(
            f'<path class="state" data-s="{code}" data-cx="{point.x:.1f}" data-cy="{point.y:.1f}" d="{path_data(g)}"/>'
        )
        if g.area < 80:  # too small to tap: add a visible marker
            marks.append(f'<circle class="state mark" data-s="{code}" cx="{point.x:.1f}" cy="{point.y:.1f}" r="5"/>')

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH:.0f} {height}" '
        f'fill="#dfe7e1" stroke="#fbfaf6" stroke-width=".8" stroke-linejoin="round">'
        f'<g class="states">{"".join(paths)}{"".join(marks)}</g></svg>'
    )
    OUT.write_text(svg, encoding="utf-8")
    print(f"Wrote {OUT} ({len(svg) / 1024:.0f} KB), {len(paths)} states, {len(marks)} small-state markers, {WIDTH:.0f}x{height}")


if __name__ == "__main__":
    main()
