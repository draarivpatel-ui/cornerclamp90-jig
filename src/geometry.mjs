const TAU = Math.PI * 2;

function keyOf(v, precision = 6) {
  return v.map((x) => Object.is(x, -0) ? '0' : x.toFixed(precision)).join(',');
}

export class Mesh {
  constructor(name = 'mesh', keyPrecision = 6) {
    this.name = name;
    this.keyPrecision = keyPrecision;
    this.vertices = [];
    this.triangles = [];
    this.vertexMap = new Map();
  }

  addVertex(point) {
    const key = keyOf(point, this.keyPrecision);
    const existing = this.vertexMap.get(key);
    if (existing !== undefined) return existing;
    const index = this.vertices.length;
    this.vertices.push([...point]);
    this.vertexMap.set(key, index);
    return index;
  }

  addTriangle(a, b, c) {
    if (a === b || b === c || c === a) return;
    this.triangles.push([a, b, c]);
  }

  addQuad(a, b, c, d) {
    this.addTriangle(a, b, c);
    this.addTriangle(a, c, d);
  }

  merge(other) {
    const remap = new Map();
    for (let i = 0; i < other.vertices.length; i++) remap.set(i, this.addVertex(other.vertices[i]));
    for (const tri of other.triangles) this.addTriangle(remap.get(tri[0]), remap.get(tri[1]), remap.get(tri[2]));
  }

  transformed({ rotate = [0, 0, 0], translate = [0, 0, 0] } = {}) {
    const out = new Mesh(this.name, this.keyPrecision);
    for (const v of this.vertices) out.addVertex(translatePoint(rotatePoint(v, rotate), translate));
    for (const tri of this.triangles) out.addTriangle(...tri);
    return out;
  }

  bounds() {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const v of this.vertices) {
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], v[i]);
        max[i] = Math.max(max[i], v[i]);
      }
    }
    return { min, max, size: max.map((x, i) => x - min[i]) };
  }
}

export function rotatePoint([x, y, z], [rx, ry, rz]) {
  let c = Math.cos(rx), s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ry); s = Math.sin(ry);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rz); s = Math.sin(rz);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
}

export function translatePoint([x, y, z], [tx, ty, tz]) {
  return [x + tx, y + ty, z + tz];
}

export function combineMeshes(name, meshes, keyPrecision = 6) {
  const out = new Mesh(name, keyPrecision);
  for (const mesh of meshes) out.merge(mesh);
  return out;
}

export function createBox(size, center = [0, 0, 0], rotate = [0, 0, 0], name = 'box') {
  const [sx, sy, sz] = size.map((v) => v / 2);
  const mesh = new Mesh(name);
  const local = [
    [-sx, -sy, -sz], [sx, -sy, -sz], [sx, sy, -sz], [-sx, sy, -sz],
    [-sx, -sy, sz], [sx, -sy, sz], [sx, sy, sz], [-sx, sy, sz]
  ];
  const ids = local.map((p) => mesh.addVertex(translatePoint(rotatePoint(p, rotate), center)));
  mesh.addQuad(ids[0], ids[3], ids[2], ids[1]);
  mesh.addQuad(ids[4], ids[5], ids[6], ids[7]);
  mesh.addQuad(ids[0], ids[1], ids[5], ids[4]);
  mesh.addQuad(ids[3], ids[7], ids[6], ids[2]);
  mesh.addQuad(ids[0], ids[4], ids[7], ids[3]);
  mesh.addQuad(ids[1], ids[2], ids[6], ids[5]);
  return mesh;
}

export function createCylinder(radius, height, segments = 64, center = [0, 0, 0], rotate = [0, 0, 0], name = 'cylinder') {
  const mesh = new Mesh(name);
  const z0 = -height / 2;
  const z1 = height / 2;
  const bottom = [];
  const top = [];
  for (let i = 0; i < segments; i++) {
    const a = TAU * i / segments;
    const x = radius * Math.cos(a);
    const y = radius * Math.sin(a);
    bottom.push(mesh.addVertex(translatePoint(rotatePoint([x, y, z0], rotate), center)));
    top.push(mesh.addVertex(translatePoint(rotatePoint([x, y, z1], rotate), center)));
  }
  const cb = mesh.addVertex(translatePoint(rotatePoint([0, 0, z0], rotate), center));
  const ct = mesh.addVertex(translatePoint(rotatePoint([0, 0, z1], rotate), center));
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    mesh.addQuad(bottom[i], bottom[j], top[j], top[i]);
    mesh.addTriangle(cb, bottom[j], bottom[i]);
    mesh.addTriangle(ct, top[i], top[j]);
  }
  return mesh;
}

export function createAnnularSector(innerRadius, outerRadius, height, startAngle, endAngle, segments = 64, center = [0, 0, 0], rotate = [0, 0, 0], name = 'annular-sector') {
  if (!(innerRadius > 0 && outerRadius > innerRadius && height > 0)) throw new Error('invalid annular sector dimensions');
  const mesh = new Mesh(name);
  const z0 = -height / 2;
  const z1 = height / 2;
  const closed = Math.abs((endAngle - startAngle) - TAU) < 1e-9;
  const ob = [], ot = [], ib = [], it = [];
  const place = (p) => translatePoint(rotatePoint(p, rotate), center);
  const ringCount = closed ? segments : segments + 1;
  for (let i = 0; i < ringCount; i++) {
    const a = startAngle + (endAngle - startAngle) * i / segments;
    const co = Math.cos(a), si = Math.sin(a);
    ob.push(mesh.addVertex(place([outerRadius * co, outerRadius * si, z0])));
    ot.push(mesh.addVertex(place([outerRadius * co, outerRadius * si, z1])));
    ib.push(mesh.addVertex(place([innerRadius * co, innerRadius * si, z0])));
    it.push(mesh.addVertex(place([innerRadius * co, innerRadius * si, z1])));
  }
  for (let i = 0; i < segments; i++) {
    const j = closed ? (i + 1) % segments : i + 1;
    mesh.addQuad(ob[i], ob[j], ot[j], ot[i]);
    mesh.addQuad(ib[i], it[i], it[j], ib[j]);
    mesh.addQuad(ot[i], ot[j], it[j], it[i]);
    mesh.addQuad(ob[i], ib[i], ib[j], ob[j]);
  }
  if (!closed) {
    mesh.addQuad(ob[0], ot[0], it[0], ib[0]);
    const e = segments;
    mesh.addQuad(ob[e], ib[e], it[e], ot[e]);
  }
  return mesh;
}

export function createAnnularCylinder(innerRadius, outerRadius, height, segments = 64, center = [0, 0, 0], rotate = [0, 0, 0], name = 'annular-cylinder') {
  return createAnnularSector(innerRadius, outerRadius, height, 0, TAU, segments, center, rotate, name);
}

export function signedAreaXY(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

function pointInTriangle(p, a, b, c) {
  const cross = (o, u, v) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]);
  const d1 = cross(p, a, b);
  const d2 = cross(p, b, c);
  const d3 = cross(p, c, a);
  const hasNeg = d1 < -1e-10 || d2 < -1e-10 || d3 < -1e-10;
  const hasPos = d1 > 1e-10 || d2 > 1e-10 || d3 > 1e-10;
  return !(hasNeg && hasPos);
}

export function triangulatePolygon(points) {
  const n = points.length;
  if (n < 3) throw new Error('polygon needs at least three points');
  const ccw = signedAreaXY(points) > 0;
  const ids = [...Array(n).keys()];
  const triangles = [];
  let guard = 0;
  while (ids.length > 3 && guard++ < n * n * 4) {
    let clipped = false;
    for (let k = 0; k < ids.length; k++) {
      const ia = ids[(k - 1 + ids.length) % ids.length];
      const ib = ids[k];
      const ic = ids[(k + 1) % ids.length];
      const a = points[ia], b = points[ib], c = points[ic];
      const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if ((ccw && cross <= 1e-10) || (!ccw && cross >= -1e-10)) continue;
      let contains = false;
      for (const ip of ids) {
        if (ip === ia || ip === ib || ip === ic) continue;
        const p = points[ip];
        if (pointInTriangle(p, a, b, c)) { contains = true; break; }
      }
      if (!contains) {
        triangles.push([ia, ib, ic]);
        ids.splice(k, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) throw new Error('unable to triangulate polygon');
  }
  if (ids.length === 3) triangles.push([ids[0], ids[1], ids[2]]);
  return triangles;
}

export function createPrismXY(points, zMin, zMax, center = [0, 0, 0], rotate = [0, 0, 0], name = 'prism-xy') {
  const mesh = new Mesh(name);
  const place = ([x, y], z) => translatePoint(rotatePoint([x, y, z], rotate), center);
  const bottom = points.map((p) => mesh.addVertex(place(p, zMin)));
  const top = points.map((p) => mesh.addVertex(place(p, zMax)));
  const tris = triangulatePolygon(points);
  const ccw = signedAreaXY(points) > 0;
  for (const [a, b, c] of tris) {
    if (ccw) {
      mesh.addTriangle(bottom[c], bottom[b], bottom[a]);
      mesh.addTriangle(top[a], top[b], top[c]);
    } else {
      mesh.addTriangle(bottom[a], bottom[b], bottom[c]);
      mesh.addTriangle(top[c], top[b], top[a]);
    }
  }
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    if (ccw) mesh.addQuad(bottom[i], bottom[j], top[j], top[i]);
    else mesh.addQuad(bottom[j], bottom[i], top[i], top[j]);
  }
  return mesh;
}

export function createPrismXZ(points, yMin, yMax, center = [0, 0, 0], rotate = [0, 0, 0], name = 'prism-xz') {
  const xyPoints = points.map(([x, z]) => [x, z]);
  const mesh = new Mesh(name);
  const place = ([x, z], y) => translatePoint(rotatePoint([x, y, z], rotate), center);
  const near = xyPoints.map((p) => mesh.addVertex(place(p, yMin)));
  const far = xyPoints.map((p) => mesh.addVertex(place(p, yMax)));
  const tris = triangulatePolygon(xyPoints);
  const ccw = signedAreaXY(xyPoints) > 0;
  for (const [a, b, c] of tris) {
    if (ccw) {
      mesh.addTriangle(near[a], near[b], near[c]);
      mesh.addTriangle(far[c], far[b], far[a]);
    } else {
      mesh.addTriangle(near[c], near[b], near[a]);
      mesh.addTriangle(far[a], far[b], far[c]);
    }
  }
  for (let i = 0; i < xyPoints.length; i++) {
    const j = (i + 1) % xyPoints.length;
    if (ccw) mesh.addQuad(near[j], near[i], far[i], far[j]);
    else mesh.addQuad(near[i], near[j], far[j], far[i]);
  }
  return mesh;
}

export function analyzeMesh(mesh) {
  const edgeMap = new Map();
  let degenerate = 0;
  for (const tri of mesh.triangles) {
    const area2 = crossNormSquared(mesh.vertices[tri[0]], mesh.vertices[tri[1]], mesh.vertices[tri[2]]);
    if (area2 < 1e-14) degenerate++;
    for (let e = 0; e < 3; e++) {
      const a = tri[e];
      const b = tri[(e + 1) % 3];
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      edgeMap.set(key, (edgeMap.get(key) || 0) + 1);
    }
  }
  let boundary = 0;
  let nonmanifold = 0;
  let overused = 0;
  for (const count of edgeMap.values()) {
    if (count === 1) { boundary++; nonmanifold++; }
    else if (count !== 2) { nonmanifold++; overused++; }
  }
  let signedVolume = 0;
  for (const tri of mesh.triangles) {
    const [a, b, c] = tri.map((i) => mesh.vertices[i]);
    signedVolume += dot(a, cross(b, c)) / 6;
  }
  return {
    name: mesh.name,
    vertices: mesh.vertices.length,
    triangles: mesh.triangles.length,
    edges: edgeMap.size,
    boundaryEdges: boundary,
    nonmanifoldEdges: nonmanifold,
    overusedEdges: overused,
    degenerateTriangles: degenerate,
    signedVolume,
    bounds: mesh.bounds()
  };
}

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function crossNormSquared(a, b, c) {
  const cr = cross(sub(b, a), sub(c, a));
  return dot(cr, cr);
}

export function triangleNormal(a, b, c) {
  const n = cross(sub(b, a), sub(c, a));
  const len = Math.sqrt(dot(n, n));
  return len > 0 ? n.map((x) => x / len) : [0, 0, 0];
}

export function createEccentricAnnularCylinder(boreRadius, outerRadius, eccentricity, height, segments = 64, center = [0, 0, 0], rotate = [0, 0, 0], name = 'eccentric-annular-cylinder') {
  if (!(boreRadius > 0 && outerRadius > boreRadius + eccentricity && height > 0)) {
    throw new Error('invalid eccentric annular cylinder dimensions');
  }
  const mesh = new Mesh(name);
  const z0 = -height / 2;
  const z1 = height / 2;
  const ob = [], ot = [], ib = [], it = [];
  const place = (p) => translatePoint(rotatePoint(p, rotate), center);
  for (let i = 0; i < segments; i++) {
    const a = TAU * i / segments;
    const co = Math.cos(a), si = Math.sin(a);
    ob.push(mesh.addVertex(place([eccentricity + outerRadius * co, outerRadius * si, z0])));
    ot.push(mesh.addVertex(place([eccentricity + outerRadius * co, outerRadius * si, z1])));
    ib.push(mesh.addVertex(place([boreRadius * co, boreRadius * si, z0])));
    it.push(mesh.addVertex(place([boreRadius * co, boreRadius * si, z1])));
  }
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    mesh.addQuad(ob[i], ob[j], ot[j], ot[i]);
    mesh.addQuad(ib[i], it[i], it[j], ib[j]);
    mesh.addQuad(ot[i], ot[j], it[j], it[i]);
    mesh.addQuad(ob[i], ib[i], ib[j], ob[j]);
  }
  return mesh;
}
