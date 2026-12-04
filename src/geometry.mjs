// Read-only mesh analysis helpers retained for regression tooling.
// Boolean printable geometry is constructed only by the Python manifold3d generator.

export function triangleNormal(a, b, c) {
  const u = b.map((v, i) => v - a[i]);
  const v = c.map((x, i) => x - a[i]);
  const n = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0]
  ];
  const length = Math.hypot(...n);
  return length > 0 ? n.map((x) => x / length) : [0, 0, 0];
}

export function analyzeTriangles(vertices, triangles, name = 'mesh') {
  const edges = new Map();
  let degenerateTriangles = 0;
  for (const tri of triangles) {
    const normal = triangleNormal(vertices[tri[0]], vertices[tri[1]], vertices[tri[2]]);
    if (Math.hypot(...normal) < 0.5) degenerateTriangles++;
    for (let e = 0; e < 3; e++) {
      const a = tri[e]; const b = tri[(e + 1) % 3];
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  let boundaryEdges = 0;
  let nonmanifoldEdges = 0;
  for (const count of edges.values()) {
    if (count === 1) boundaryEdges++;
    if (count !== 2) nonmanifoldEdges++;
  }
  return { name, vertices: vertices.length, triangles: triangles.length, boundaryEdges, nonmanifoldEdges, degenerateTriangles };
}
