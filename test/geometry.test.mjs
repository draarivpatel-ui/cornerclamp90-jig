import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMesh,
  createBox,
  createEccentricAnnularCylinder,
  createPrismXY,
  signedAreaXY,
  triangulatePolygon
} from '../src/geometry.mjs';
import { binarySTLToMesh, meshToBinarySTL } from '../src/stl.mjs';
import { fenceOutline } from '../src/parts.mjs';

function expectClosed(mesh) {
  const result = analyzeMesh(mesh);
  assert.equal(result.nonmanifoldEdges, 0, `${mesh.name} non-manifold edges`);
  assert.equal(result.boundaryEdges, 0, `${mesh.name} boundary edges`);
  assert.equal(result.degenerateTriangles, 0, `${mesh.name} degenerate triangles`);
  assert.ok(result.triangles > 0);
  return result;
}

test('box primitive is watertight and manifold', () => {
  const result = expectClosed(createBox([10, 10, 10]));
  assert.equal(result.triangles, 12);
  assert.ok(Math.abs(Math.abs(result.signedVolume) - 1000) < 1e-4);
});

test('eccentric annular cam primitive is watertight with positive wall', () => {
  const result = expectClosed(createEccentricAnnularCylinder(3.2, 11, 3.5, 8, 64));
  assert.equal(result.triangles, 512);
  assert.equal(result.boundaryEdges, 0);
  assert.ok(Math.abs(result.signedVolume) > 1000);
});

test('chamfered L fence polygon is simple, concave, and triangulates deterministically', () => {
  const polygon = fenceOutline();
  assert.equal(polygon.length, 7);
  assert.ok(signedAreaXY(polygon) > 0);
  const triangles = triangulatePolygon(polygon);
  assert.equal(triangles.length, polygon.length - 2);
  const mesh = expectClosed(createPrismXY(polygon, 6, 21));
  assert.equal(mesh.degenerateTriangles, 0);
});

test('binary STL round trip preserves closed eccentric topology', () => {
  const mesh = createEccentricAnnularCylinder(3.2, 11, 3.5, 8, 64);
  const stl = meshToBinarySTL(mesh);
  assert.equal(stl.length, 84 + mesh.triangles.length * 50);
  const parsed = binarySTLToMesh(stl, 'roundtrip');
  assert.equal(parsed.triangles.length, mesh.triangles.length);
  expectClosed(parsed);
});
