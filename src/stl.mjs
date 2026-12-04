import { createHash } from 'node:crypto';
import { Mesh, analyzeMesh, triangleNormal } from './geometry.mjs';

function canonicalNormalComponent(value) {
  return Math.abs(value) < 1e-12 ? 0 : value;
}

export function meshToBinarySTL(mesh, headerText = 'CornerClamp 90 procedural binary STL') {
  const header = Buffer.alloc(80, 0x20);
  header.write(headerText.slice(0, 79), 0, 'ascii');
  const body = Buffer.alloc(4 + mesh.triangles.length * 50);
  body.writeUInt32LE(mesh.triangles.length, 0);
  let offset = 4;
  for (const tri of mesh.triangles) {
    const a = mesh.vertices[tri[0]];
    const b = mesh.vertices[tri[1]];
    const c = mesh.vertices[tri[2]];
    const n = triangleNormal(a, b, c);
    for (const value of n) { body.writeFloatLE(canonicalNormalComponent(value), offset); offset += 4; }
    for (const point of [a, b, c]) {
      for (const value of point) { body.writeFloatLE(value, offset); offset += 4; }
    }
    body.writeUInt16LE(0, offset);
    offset += 2;
  }
  return Buffer.concat([header, body]);
}

export function binarySTLToMesh(buffer, name = 'stl', keyPrecision = 5) {
  if (!Buffer.isBuffer(buffer)) throw new Error('binarySTLToMesh requires a Buffer');
  if (buffer.length < 84) throw new Error(`${name}: file too short for binary STL`);
  const count = buffer.readUInt32LE(80);
  const expected = 84 + count * 50;
  if (buffer.length !== expected) throw new Error(`${name}: length ${buffer.length} does not match binary STL length ${expected}`);
  const mesh = new Mesh(name, keyPrecision);
  let offset = 84;
  for (let i = 0; i < count; i++) {
    offset += 12;
    const ids = [];
    for (let v = 0; v < 3; v++) {
      const point = [buffer.readFloatLE(offset), buffer.readFloatLE(offset + 4), buffer.readFloatLE(offset + 8)];
      offset += 12;
      ids.push(mesh.addVertex(point));
    }
    mesh.addTriangle(ids[0], ids[1], ids[2]);
    offset += 2;
  }
  return mesh;
}

export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

export function inspectBinarySTL(buffer, name) {
  return { ...analyzeMesh(binarySTLToMesh(buffer, name)), sha256: sha256(buffer), bytes: buffer.length };
}
