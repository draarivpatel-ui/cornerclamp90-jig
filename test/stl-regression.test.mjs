import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = ['frame.stl', 'sliding_wedge_block.stl', 'cam_lock_lever.stl', 'clamp_pad.stl'];
function readMesh(file) {
  const data = readFileSync(join(root, 'dist', file));
  const count = data.readUInt32LE(80);
  assert.equal(data.length, 84 + count * 50);
  const verts = []; const map = new Map(); const tris = [];
  const key = (p) => p.map((v) => (Object.is(v, -0) ? 0 : v).toFixed(5)).join(',');
  let off = 84;
  for (let i = 0; i < count; i++) {
    off += 12; const ids = [];
    for (let j = 0; j < 3; j++) {
      const p = [data.readFloatLE(off), data.readFloatLE(off + 4), data.readFloatLE(off + 8)]; off += 12;
      const k = key(p); if (!map.has(k)) { map.set(k, verts.length); verts.push(p); }
      ids.push(map.get(k));
    }
    tris.push(ids); off += 2;
  }
  return { verts, tris };
}
function inspect(mesh) {
  const edges = new Map(); const adj = new Map(); let degenerate = 0;
  const add = (a, b) => { const k = a < b ? `${a}:${b}` : `${b}:${a}`; edges.set(k, (edges.get(k) || 0) + 1); if (!adj.has(a)) adj.set(a, new Set()); if (!adj.has(b)) adj.set(b, new Set()); adj.get(a).add(b); adj.get(b).add(a); };
  for (const t of mesh.tris) {
    if (new Set(t).size !== 3) degenerate++;
    const [a,b,c]=t.map((i)=>mesh.verts[i]);
    const u=b.map((v,i)=>v-a[i]), v=c.map((x,i)=>x-a[i]);
    const cr=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if (Math.hypot(...cr)<1e-8) degenerate++;
    add(t[0],t[1]); add(t[1],t[2]); add(t[2],t[0]);
  }
  let bad = 0; for (const n of edges.values()) if (n !== 2) bad++;
  const seen = new Set(); let components = 0;
  for (const start of adj.keys()) if (!seen.has(start)) { components++; const stack=[start]; seen.add(start); while(stack.length) for(const n of adj.get(stack.pop())||[]) if(!seen.has(n)){seen.add(n);stack.push(n)} }
  return { bad, components, degenerate };
}
for (const file of files) {
  test(`${file} is independently verified as one closed manifold shell`, () => {
    const report = inspect(readMesh(file));
    assert.equal(report.bad, 0); assert.equal(report.components, 1); assert.equal(report.degenerate, 0);
  });
}
test('dimensions contract records exact print and collision closure metrics', () => {
  const dims = JSON.parse(readFileSync(join(root, 'dist/dimensions.json'), 'utf8'));
  assert.equal(dims.printContract.singleShell, true);
  assert.equal(dims.printContract.zMinMm, 0);
  assert.equal(dims.printContract.unsupportedHorizontalUndersideAreaMm2, 0);
  assert.equal(dims.printContract.unsupportedOverhangAreaMm2, 0);
  assert.equal(dims.printContract.firstLayerIslandCount, 1);
  assert.equal(dims.collisionProbes.length, 15);
  assert.deepEqual([...new Set(dims.collisionProbes.map((p) => p.stockThicknessMm))].sort((a,b)=>a-b), [10,12,18,24,30]);
  for (const p of dims.collisionProbes) {
    assert.equal(p.padFrameIntersectionVolumeMm3, 0); assert.equal(p.padWedgeIntersectionVolumeMm3, 0);
    assert.ok(p.padFrameMinimumGapMm >= 0.5); assert.ok(p.padWedgeMinimumGapMm >= 0.2);
  }
});
