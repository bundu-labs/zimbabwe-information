// Zimbabwe province outlines from geoBoundaries (ZWE ADM1, CC BY 4.0, https://www.geoboundaries.org),
// fetched once a day and simplified here so the map loads a small file.
const GEO_URL =
  "https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/ZWE/ADM1/geoBoundaries-ZWE-ADM1_simplified.geojson";
const TOLERANCE = 0.008; // degrees, about 900 m

function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0],
    [bx, by] = pts[pts.length - 1];
  const len = Math.hypot(bx - ax, by - ay);
  let dmax = 0,
    idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i];
    const d =
      len > 1e-9
        ? Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / len
        : Math.hypot(px - ax, py - ay);
    if (d > dmax) {
      dmax = d;
      idx = i;
    }
  }
  if (dmax <= tol) return [pts[0], pts[pts.length - 1]];
  return simplify(pts.slice(0, idx + 1), tol)
    .slice(0, -1)
    .concat(simplify(pts.slice(idx), tol));
}

function ring(r) {
  let s = simplify(r, TOLERANCE).map(([x, y]) => [
    Math.round(x * 1000) / 1000,
    Math.round(y * 1000) / 1000,
  ]);
  if (s.length < 4)
    s = r
      .filter((_, i) => i % Math.max(1, Math.floor(r.length / 4)) === 0)
      .concat([r[0]]);
  const [f, l] = [s[0], s[s.length - 1]];
  if (f[0] !== l[0] || f[1] !== l[1]) s.push(f);
  return s;
}

export async function loadProvinceShapes() {
  const r = await fetch(GEO_URL, {
    cf: { cacheTtl: 7 * 24 * 60 * 60, cacheEverything: true },
  });
  if (!r.ok) throw new Error(`geoBoundaries returned HTTP ${r.status}`);
  const d = await r.json();
  const shapes = {};
  for (const f of d.features) {
    const g = f.geometry;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    shapes[f.properties.shapeName] = {
      type: "MultiPolygon",
      coordinates: polys
        .map((p) => p.map(ring))
        .filter((p) => p[0].length >= 4),
    };
  }
  return shapes;
}
