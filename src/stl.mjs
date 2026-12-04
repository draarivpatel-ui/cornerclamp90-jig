import { createHash } from 'node:crypto';
import { analyzeTriangles } from './geometry.mjs';

export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

export function parseBinarySTL(buffer, name = 'stl', precision = 5) {
  if (!Buffer.isBuffer(buffer)) throw new Error('parseBinarySTL requires a Buffer');
  if (buffer.length < 84) throw new Error(`${name}: too short for binary STL`);
  const count = buffer.readUInt32LE(80);
  if (buffer.length !== 84 + count * 50) throw new Error(`${name}: binary STL byte length mismatch`);
  const vertices = [];
  const lookup = new Map();
  const triangles = [];
  let offset = 84;
  for (let i = 0; i < count; i++) {
    offset += 12;
    const tri = [];
    for (let j = 0; j < 3; j++) {
      const point = [buffer.readFloatLE(offset), buffer.readFloatLE(offset + 4), buffer.readFloatLE(offset + 8)];
      offset += 12;
      const key = point.map((v) => (Object.is(v, -0) ? 0 : v).toFixed(precision)).join(',');
      if (!lookup.has(key)) { lookup.set(key, vertices.length); vertices.push(point); }
      tri.push(lookup.get(key));
    }
    triangles.push(tri);
    offset += 2;
  }
  return { vertices, triangles, ...analyzeTriangles(vertices, triangles, name) };
}

export function inspectBinarySTL(buffer, name) {
  return { ...parseBinarySTL(buffer, name), sha256: sha256(buffer), bytes: buffer.length };
}
