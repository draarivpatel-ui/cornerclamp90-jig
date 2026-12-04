import test from 'node:test';
import assert from 'node:assert/strict';
import { auditDesign, REQUIRED_PARTS } from '../src/audit.mjs';
import { DEFAULT_PARAMS } from '../src/params.mjs';

function mutableParams() {
  return JSON.parse(JSON.stringify(DEFAULT_PARAMS));
}
function failingIds(report) {
  return new Set(report.checks.filter((c) => !c.pass).map((c) => c.id));
}

test('audit rejects unrealistically tight cam bore clearance', () => {
  const params = mutableParams();
  params.cam.boreDiameter = 6.05;
  const report = auditDesign(params, new Map());
  assert.equal(report.pass, false);
  assert.ok(failingIds(report).has('cam-bore-clearance'));
});

test('audit rejects wedge that does not fit the guide channel', () => {
  const params = mutableParams();
  params.wedge.width = 12.2;
  const report = auditDesign(params, new Map());
  const ids = failingIds(report);
  assert.equal(report.pass, false);
  assert.ok(ids.has('parameters-valid'));
  assert.ok(ids.has('wedge-channel-clearance'));
});

test('audit rejects pad adjustment that cannot reach 30 mm stock', () => {
  const params = mutableParams();
  params.wedge.slotTopZ = 20;
  const report = auditDesign(params, new Map());
  const ids = failingIds(report);
  assert.equal(report.pass, false);
  assert.ok(ids.has('pad-coverage-high'));
  assert.ok(ids.has('pad-coverage-continuity'));
});

test('audit rejects inadequate wedge travel reserve', () => {
  const params = mutableParams();
  params.frame.railLength = 55;
  const report = auditDesign(params, new Map());
  assert.equal(report.pass, false);
  assert.ok(failingIds(report).has('wedge-travel-reserve'));
});

test('audit rejects structural wall thinner than configured FDM minimum', () => {
  const params = mutableParams();
  params.printer.minWallThickness = 3.0;
  const report = auditDesign(params, new Map());
  const ids = failingIds(report);
  assert.equal(report.pass, false);
  assert.ok(ids.has('minimum-structural-wall'));
});

test('audit rejects undersized glue relief', () => {
  const params = mutableParams();
  params.frame.chamferLeg = 5;
  const report = auditDesign(params, new Map());
  assert.equal(report.pass, false);
  assert.ok(failingIds(report).has('glue-relief-size'));
});

test('audit rejects threaded-fastener dependence or missing STL set', () => {
  const params = mutableParams();
  params.mechanism.fastenerFree = false;
  const report = auditDesign(params, new Map());
  const ids = failingIds(report);
  assert.equal(report.pass, false);
  assert.ok(ids.has('threaded-fastener-free'));
  assert.ok(ids.has('required-stl-files'));
});

test('audit rejects inward-oriented negative-volume mesh winding', () => {
  const inspections = new Map();
  for (const file of REQUIRED_PARTS) {
    inspections.set(file, {
      triangles: 300,
      nonmanifoldEdges: 0,
      boundaryEdges: 0,
      degenerateTriangles: 0,
      signedVolume: 100,
      bounds: { size: [20, 20, 20] }
    });
  }
  inspections.get('frame.stl').signedVolume = -100;
  const report = auditDesign(mutableParams(), inspections);
  assert.equal(report.pass, false);
  assert.ok(failingIds(report).has('positive-volume-frame.stl'));
});
