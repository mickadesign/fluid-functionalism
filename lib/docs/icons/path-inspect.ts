// ---------------------------------------------------------------------------
// Reads an icon's outline back from the SVG it rendered, as a vector editor
// would show it: every path as anchor points joined by lines and cubic
// Béziers, with each curve's two control points. Circles, rects (rounded
// corners included), lines, polylines and arcs come out as the same cubic
// segments, and transforms (a rotated or scaled group) are applied, so the
// points land in the icon's 24-unit space.
//
// Only what the page already drew is read: an icon drawn as an image (a
// mask over a plain rect) has no outline to show, and reads as empty.
// ---------------------------------------------------------------------------

export type Pt = [number, number];
export type Segment =
  | { kind: "M"; to: Pt }
  | { kind: "L"; from: Pt; to: Pt }
  | { kind: "C"; from: Pt; c1: Pt; c2: Pt; to: Pt };

export interface Outline {
  /** One `d` per subpath group, in the icon's 24-unit space. */
  d: string;
  segments: Segment[];
}

const NUMBER = /-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi;
const TOKEN = /[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi;

/** The cubic Béziers that draw an SVG elliptical arc (the spec's endpoint to
 *  centre conversion, split into pieces of at most 90°). */
function arcToCubics(p0: Pt, rxIn: number, ryIn: number, angle: number, large: boolean, sweep: boolean, p1: Pt): [Pt, Pt, Pt][] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (!rx || !ry || (p0[0] === p1[0] && p0[1] === p1[1])) return [[p0, p1, p1]];
  const phi = (angle * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (p0[0] - p1[0]) / 2;
  const dy = (p0[1] - p1[1]) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const coef = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (coef * rx * y1) / ry;
  const cy1 = (-coef * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (p0[0] + p1[0]) / 2;
  const cy = sin * cx1 + cos * cy1 + (p0[1] + p1[1]) / 2;
  const angleOf = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const t1 = angleOf(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = angleOf((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const pieces = Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9);
  const step = dt / pieces;
  const k = (4 / 3) * Math.tan(step / 4);
  const point = (t: number): Pt => [
    cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
    cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
  ];
  const deriv = (t: number): Pt => [
    -rx * Math.sin(t) * cos - ry * Math.cos(t) * sin,
    -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos,
  ];
  const out: [Pt, Pt, Pt][] = [];
  for (let i = 0; i < pieces; i++) {
    const a = t1 + i * step;
    const b = a + step;
    const pa = point(a);
    const pb = i === pieces - 1 ? p1 : point(b);
    const da = deriv(a);
    const db = deriv(b);
    out.push([
      [pa[0] + k * da[0], pa[1] + k * da[1]],
      [pb[0] - k * db[0], pb[1] - k * db[1]],
      pb,
    ]);
  }
  return out;
}

/** A path's `d` as absolute moves, lines and cubics. */
export function parsePathData(d: string): Segment[] {
  const tokens = d.match(TOKEN) ?? [];
  const segs: Segment[] = [];
  let i = 0;
  let cmd = "";
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let lastC: Pt | null = null; // previous cubic's second control, for S
  let lastQ: Pt | null = null; // previous quadratic's control, for T
  const num = () => parseFloat(tokens[i++]);
  const isNum = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);
  const line = (to: Pt) => {
    segs.push({ kind: "L", from: cur, to });
    cur = to;
  };
  const cubic = (c1: Pt, c2: Pt, to: Pt) => {
    segs.push({ kind: "C", from: cur, c1, c2, to });
    cur = to;
  };
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++];
    else if (!cmd) break;
    const rel = cmd === cmd.toLowerCase();
    const R = (x: number, y: number): Pt => (rel ? [cur[0] + x, cur[1] + y] : [x, y]);
    const C = cmd.toUpperCase();
    if (C === "Z") {
      if (cur[0] !== start[0] || cur[1] !== start[1]) line(start);
      cur = start;
      lastC = lastQ = null;
      continue;
    }
    if (!isNum()) continue;
    if (C === "M") {
      cur = R(num(), num());
      start = cur;
      segs.push({ kind: "M", to: cur });
      cmd = rel ? "l" : "L"; // extra pairs after a move are lines
      lastC = lastQ = null;
    } else if (C === "L") {
      line(R(num(), num()));
      lastC = lastQ = null;
    } else if (C === "H") {
      const x = num();
      line([rel ? cur[0] + x : x, cur[1]]);
      lastC = lastQ = null;
    } else if (C === "V") {
      const y = num();
      line([cur[0], rel ? cur[1] + y : y]);
      lastC = lastQ = null;
    } else if (C === "C") {
      const c1 = R(num(), num());
      const c2 = R(num(), num());
      const to = R(num(), num());
      cubic(c1, c2, to);
      lastC = c2;
      lastQ = null;
    } else if (C === "S") {
      const c1: Pt = lastC ? [2 * cur[0] - lastC[0], 2 * cur[1] - lastC[1]] : cur;
      const c2 = R(num(), num());
      const to = R(num(), num());
      cubic(c1, c2, to);
      lastC = c2;
      lastQ = null;
    } else if (C === "Q" || C === "T") {
      const q: Pt = C === "Q" ? R(num(), num()) : lastQ ? [2 * cur[0] - lastQ[0], 2 * cur[1] - lastQ[1]] : cur;
      const to = R(num(), num());
      const from = cur;
      cubic(
        [from[0] + (2 / 3) * (q[0] - from[0]), from[1] + (2 / 3) * (q[1] - from[1])],
        [to[0] + (2 / 3) * (q[0] - to[0]), to[1] + (2 / 3) * (q[1] - to[1])],
        to,
      );
      lastQ = q;
      lastC = null;
    } else if (C === "A") {
      const rx = num();
      const ry = num();
      const rot = num();
      const large = num() !== 0;
      const sweep = num() !== 0;
      const to = R(num(), num());
      for (const [c1, c2, p] of arcToCubics(cur, rx, ry, rot, large, sweep, to)) cubic(c1, c2, p);
      lastC = lastQ = null;
    } else {
      i++;
    }
  }
  return segs;
}

const attr = (el: Element, name: string) => parseFloat(el.getAttribute(name) ?? "0") || 0;

/** The `d` an element draws, for the shapes that aren't paths. */
function shapeData(el: SVGGeometryElement): string | null {
  const tag = el.tagName.toLowerCase();
  if (tag === "path") return el.getAttribute("d");
  if (tag === "circle" || tag === "ellipse") {
    const cx = attr(el, "cx");
    const cy = attr(el, "cy");
    const rx = tag === "circle" ? attr(el, "r") : attr(el, "rx");
    const ry = tag === "circle" ? rx : attr(el, "ry");
    return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
  }
  if (tag === "rect") {
    const x = attr(el, "x");
    const y = attr(el, "y");
    const w = attr(el, "width");
    const h = attr(el, "height");
    let rx = el.hasAttribute("rx") ? attr(el, "rx") : attr(el, "ry");
    let ry = el.hasAttribute("ry") ? attr(el, "ry") : rx;
    rx = Math.min(rx, w / 2);
    ry = Math.min(ry, h / 2);
    if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
    return (
      `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}` +
      `A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}` +
      `V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`
    );
  }
  if (tag === "line") return `M${attr(el, "x1")} ${attr(el, "y1")}L${attr(el, "x2")} ${attr(el, "y2")}`;
  if (tag === "polyline" || tag === "polygon") {
    const n = (el.getAttribute("points") ?? "").match(NUMBER)?.map(Number) ?? [];
    const pairs = [];
    for (let k = 0; k + 1 < n.length; k += 2) pairs.push(`${n[k]} ${n[k + 1]}`);
    return pairs.length ? `M${pairs.join("L")}${tag === "polygon" ? "Z" : ""}` : null;
  }
  return null;
}

const f = (n: number) => +n.toFixed(3);

/** The outline of the icon an `<svg>` draws, in its 24-unit space. Shapes
 *  inside a `<mask>` (the clear space one layer cuts in another) are left
 *  out: they repeat the layers above. */
export function readOutline(svg: SVGSVGElement): Outline {
  const els = [...svg.querySelectorAll<SVGGeometryElement>("path, circle, ellipse, rect, line, polyline, polygon")].filter(
    (el) => !el.closest("mask"),
  );
  // An icon drawn as an image: one plain rect under a mask image.
  if (els.length === 1 && els[0].tagName.toLowerCase() === "rect" && els[0].getAttribute("fill") === "currentColor") {
    return { d: "", segments: [] };
  }
  const rootInverse = svg.getCTM()?.inverse();
  const segments: Segment[] = [];
  for (const el of els) {
    const data = shapeData(el);
    if (!data) continue;
    const ctm = el.getCTM();
    const m = rootInverse && ctm ? rootInverse.multiply(ctm) : null;
    const T = (p: Pt): Pt => {
      if (!m) return p;
      const q = new DOMPoint(p[0], p[1]).matrixTransform(m);
      return [q.x, q.y];
    };
    for (const s of parsePathData(data)) {
      if (s.kind === "M") segments.push({ kind: "M", to: T(s.to) });
      else if (s.kind === "L") segments.push({ kind: "L", from: T(s.from), to: T(s.to) });
      else segments.push({ kind: "C", from: T(s.from), c1: T(s.c1), c2: T(s.c2), to: T(s.to) });
    }
  }
  const d = segments
    .map((s) =>
      s.kind === "M"
        ? `M${f(s.to[0])} ${f(s.to[1])}`
        : s.kind === "L"
          ? `L${f(s.to[0])} ${f(s.to[1])}`
          : `C${f(s.c1[0])} ${f(s.c1[1])} ${f(s.c2[0])} ${f(s.c2[1])} ${f(s.to[0])} ${f(s.to[1])}`,
    )
    .join("");
  return { d, segments };
}
