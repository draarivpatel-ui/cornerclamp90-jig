import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generate } from '../src/generate.mjs';
import { auditDirectory } from '../src/audit.mjs';
import { inspectBinarySTL } from '../src/stl.mjs';
import {
  DEFAULT_PARAMS,
  camBoreClearance,
  camMinimumWall,
  camThrow,
  channelClearancePerSide,
  chamferAngleDegrees,
  padContactEnvelope,
  padSlotClearancePerSide,
  validateParams
} from '../src/params.mjs';

const dirs = [];
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'cornerclamp90-test-'));
  dirs.push(dir);
  return dir;
}
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

test('generator writes all required binary STL parts and manifest', () => {
  const dir = tempDir();
  const manifest = generate(dir);
  assert.equal(manifest.parts.length, 4);
  assert.deepEqual(manifest.parts.map((p) => p.file), [
    'frame.stl',
    'sliding_wedge_block.stl',
    'cam_lock_lever.stl',
    'clamp_pad.stl'
  ]);
  for (const part of manifest.parts) {
    const bytes = readFileSync(join(dir, part.file));
    assert.equal(bytes.length, part.bytes);
    assert.equal(bytes.readUInt32LE(80), part.triangles);
    assert.equal(bytes.length, 84 + part.triangles * 50);
  }
});

test('generator is byte-for-byte deterministic across independent runs', () => {
  const a = tempDir();
  const b = tempDir();
  const ma = generate(a);
  const mb = generate(b);
  assert.deepEqual(ma, mb);
  for (const part of ma.parts) {
    assert.equal(part.sha256, mb.parts.find((p) => p.file === part.file).sha256);
  }
});

test('strict audit passes generated output with zero failures', () => {
  const dir = tempDir();
  generate(dir);
  const report = auditDirectory(dir);
  assert.equal(report.pass, true, JSON.stringify(report.checks.filter((c) => !c.pass), null, 2));
  assert.equal(report.summary.failed, 0);
  assert.equal(report.summary.total, 36);
  assert.ok(report.summary.totalTriangles >= 1000);
});

test('every generated STL is binary, watertight, positive-volume, and bed-sized', () => {
  const dir = tempDir();
  const manifest = generate(dir);
  for (const part of manifest.parts) {
    const info = inspectBinarySTL(readFileSync(join(dir, part.file)), part.file);
    assert.equal(info.nonmanifoldEdges, 0, part.file);
    assert.equal(info.boundaryEdges, 0, part.file);
    assert.equal(info.degenerateTriangles, 0, part.file);
    assert.ok(Math.abs(info.signedVolume) > 10, part.file);
    assert.ok(info.bounds.size[0] <= DEFAULT_PARAMS.printer.bedX, part.file);
    assert.ok(info.bounds.size[1] <= DEFAULT_PARAMS.printer.bedY, part.file);
  }
});

test('derived mechanical parameters match design contract', () => {
  assert.ok(Math.abs(camBoreClearance() - 0.4) < 1e-9);
  assert.equal(camMinimumWall(), 4.3);
  assert.equal(camThrow(), 7);
  assert.ok(Math.abs(channelClearancePerSide() - 0.2) < 1e-9);
  assert.ok(Math.abs(padSlotClearancePerSide() - 0.2) < 1e-9);
  assert.equal(chamferAngleDegrees(), 45);
  const envelope = padContactEnvelope();
  assert.equal(envelope.minCenter, 8);
  assert.equal(envelope.maxCenter, 28);
  assert.equal(envelope.lowestCoverage, -2);
  assert.equal(envelope.highestCoverage, 38);
  assert.equal(envelope.continuityGap, 0);
  assert.deepEqual(validateParams(), []);
});
