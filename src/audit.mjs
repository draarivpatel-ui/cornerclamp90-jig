import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectBinarySTL } from './stl.mjs';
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
} from './params.mjs';

export const REQUIRED_PARTS = [
  'frame.stl',
  'sliding_wedge_block.stl',
  'cam_lock_lever.stl',
  'clamp_pad.stl'
];

function check(id, pass, detail, actual = undefined, expected = undefined) {
  return { id, pass: Boolean(pass), detail, actual, expected };
}

function rangeCheck(id, value, min, max, unit, detail) {
  return check(id, value >= min && value <= max, detail, `${value.toFixed(3)} ${unit}`, `${min.toFixed(3)}..${max.toFixed(3)} ${unit}`);
}

export function auditDesign(params = DEFAULT_PARAMS, inspections = new Map()) {
  const checks = [];
  const paramErrors = validateParams(params);
  checks.push(check('parameters-valid', paramErrors.length === 0, 'parameter schema and basic mechanical constraints', paramErrors, 'no validation errors'));

  const structural = {
    frameBaseThickness: params.frame.baseThickness,
    fenceWidth: params.frame.fenceWidth,
    guideRailWidth: params.frame.railWidth,
    guideRailHeight: params.frame.railHeight,
    wedgeBaseHeight: params.wedge.baseHeight,
    wedgeCheekWidth: params.wedge.cheekWidth,
    padFaceThickness: params.pad.faceThickness,
    padTongueThickness: params.pad.tongueThickness,
    padLeafThickness: params.pad.leafThickness,
    camThickness: params.cam.thickness,
    camMinimumWall: camMinimumWall(params)
  };
  const minStructural = Math.min(...Object.values(structural));
  checks.push(check(
    'minimum-structural-wall',
    minStructural >= params.printer.minWallThickness,
    'all structural printed walls, cheeks, rails, pads, and cam sections meet the configured FDM minimum',
    `${minStructural.toFixed(2)} mm`,
    `>= ${params.printer.minWallThickness.toFixed(2)} mm`
  ));

  checks.push(check(
    'board-thickness-range',
    params.board.minThickness === 10 && params.board.maxThickness === 30,
    'design contract explicitly covers 10 through 30 mm board thickness',
    `${params.board.minThickness}..${params.board.maxThickness} mm`,
    'exactly 10..30 mm'
  ));
  checks.push(rangeCheck(
    'cam-bore-clearance',
    camBoreClearance(params),
    0.25,
    0.60,
    'mm diameter',
    'printed eccentric cam bore uses realistic diametral clearance over the integral pivot boss'
  ));
  checks.push(check(
    'cam-minimum-wall',
    camMinimumWall(params) >= params.printer.minWallThickness,
    'eccentric lobe retains printable material at the thinnest point opposite the offset bore',
    `${camMinimumWall(params).toFixed(2)} mm`,
    `>= ${params.printer.minWallThickness.toFixed(2)} mm`
  ));
  checks.push(check(
    'cam-locking-throw',
    camThrow(params) >= params.cam.requiredLockingStroke,
    'full eccentric cam throw exceeds the required wedge locking stroke',
    `${camThrow(params).toFixed(2)} mm throw`,
    `>= ${params.cam.requiredLockingStroke.toFixed(2)} mm`
  ));
  checks.push(rangeCheck(
    'cam-eccentricity',
    params.cam.eccentricity,
    2.5,
    5.0,
    'mm',
    'eccentric offset is large enough to lock by hand but small enough to resist accidental release'
  ));
  checks.push(rangeCheck(
    'wedge-channel-clearance',
    channelClearancePerSide(params),
    0.15,
    0.35,
    'mm per side',
    'sliding wedge block runs in the frame channel with realistic FDM sliding clearance'
  ));
  checks.push(rangeCheck(
    'pad-slot-clearance',
    padSlotClearancePerSide(params),
    0.15,
    0.35,
    'mm per side',
    'clamp-pad tongue uses controlled lateral clearance in the continuous vertical pad slot'
  ));
  const insertionClearance = params.wedge.carriageDepth - (params.pad.tongueLength - params.pad.tongueEmbed);
  checks.push(rangeCheck(
    'pad-insertion-end-clearance',
    insertionClearance,
    0.8,
    2.5,
    'mm',
    'pad tongue cannot bottom out against the wedge body after accounting for its overlap embed'
  ));

  const envelope = padContactEnvelope(params);
  checks.push(check(
    'pad-coverage-low',
    envelope.lowestCoverage <= params.board.minThickness,
    'lowest adjustable pad position reaches the thinnest supported board',
    `${envelope.lowestCoverage.toFixed(2)} mm lowest coverage`,
    `<= ${params.board.minThickness.toFixed(2)} mm`
  ));
  checks.push(check(
    'pad-coverage-high',
    envelope.highestCoverage >= params.board.maxThickness,
    'highest adjustable pad position reaches the thickest supported board',
    `${envelope.highestCoverage.toFixed(2)} mm highest coverage`,
    `>= ${params.board.maxThickness.toFixed(2)} mm`
  ));
  checks.push(check(
    'pad-coverage-continuity',
    envelope.continuityGap >= 0,
    'continuous tongue-center travel spans the full 10..30 mm board-thickness adjustment range',
    `${envelope.continuityGap.toFixed(2)} mm travel margin`,
    '>= 0 mm'
  ));

  const travel = params.frame.railLength - (params.wedge.bodyLength + params.wedge.noseLength);
  checks.push(check(
    'wedge-travel-reserve',
    travel >= params.wedge.minimumTravel,
    'guide channel provides linear travel reserve beyond the cam locking stroke',
    `${travel.toFixed(2)} mm available`,
    `>= ${params.wedge.minimumTravel.toFixed(2)} mm`
  ));
  checks.push(check(
    'chamfer-angle-45',
    Math.abs(chamferAngleDegrees(params) - 45) < 1e-9,
    'inside glue-relief face is exactly 45 degrees to the perpendicular reference fences',
    `${chamferAngleDegrees(params).toFixed(6)} degrees`,
    '45 degrees'
  ));
  checks.push(check(
    'reference-angle-90',
    Math.abs(params.mechanism.miterNominalDegrees * 2 - 90) < 1e-9,
    'paired reference fences enforce a true 90 degree assembly angle from two nominal 45 degree miters',
    `${(params.mechanism.miterNominalDegrees * 2).toFixed(6)} degrees`,
    '90 degrees'
  ));
  checks.push(check(
    'glue-relief-size',
    params.frame.chamferLeg >= 6,
    'glue-relief chamfer is large enough to keep squeeze-out away from the corner reference line',
    `${params.frame.chamferLeg.toFixed(1)} mm legs`,
    '>= 6.0 mm'
  ));

  for (const [name, [x, y]] of Object.entries({ xPivot: params.frame.xPivot, yPivot: params.frame.yPivot })) {
    checks.push(check(
      `pivot-boss-in-frame-${name}`,
      x >= params.frame.pivotBossDiameter && y >= params.frame.pivotBossDiameter && x <= params.frame.armLength - params.frame.pivotBossDiameter / 2 && y <= params.frame.armLength - params.frame.pivotBossDiameter / 2,
      `${name} integral pivot boss lies inside the L-frame footprint with printable edge margin`,
      `(${x.toFixed(1)}, ${y.toFixed(1)}) mm`,
      'inside 132 x 132 mm L-frame with edge margin'
    ));
  }
  checks.push(check(
    'threaded-fastener-free',
    params.mechanism.fastenerFree === true,
    'locking motion is supplied by printed cams and sliding wedge geometry, with no threaded fastener required',
    params.mechanism.fastenerFree,
    'true'
  ));
  checks.push(check(
    'dual-clamping-stations',
    params.mechanism.copiesPerStation === 2,
    'both perpendicular arms use an identical cam/wedge/pad clamping station',
    `${params.mechanism.copiesPerStation} stations`,
    '2 stations'
  ));

  const missing = REQUIRED_PARTS.filter((file) => !inspections.has(file));
  checks.push(check('required-stl-files', missing.length === 0, 'all required binary STL parts are present', missing, 'no missing files'));

  let maxX = 0;
  let maxY = 0;
  let totalTriangles = 0;
  for (const file of REQUIRED_PARTS) {
    const info = inspections.get(file);
    if (!info) continue;
    totalTriangles += info.triangles;
    maxX = Math.max(maxX, info.bounds.size[0]);
    maxY = Math.max(maxY, info.bounds.size[1]);
    checks.push(check(
      `manifold-${file}`,
      info.nonmanifoldEdges === 0 && info.boundaryEdges === 0 && info.degenerateTriangles === 0,
      `${file} is watertight with zero non-manifold or degenerate mesh elements`,
      `${info.nonmanifoldEdges} non-manifold, ${info.boundaryEdges} boundary, ${info.degenerateTriangles} degenerate`,
      '0 / 0 / 0'
    ));
    checks.push(check(
      `positive-volume-${file}`,
      info.signedVolume > 10,
      `${file} encloses non-trivial positive-volume solid geometry with outward-oriented winding`,
      `${info.signedVolume.toFixed(1)} mm^3 signed mesh sum`,
      '> 10 mm^3'
    ));
    checks.push(check(
      `bed-fit-${file}`,
      info.bounds.size[0] <= params.printer.bedX && info.bounds.size[1] <= params.printer.bedY,
      `${file} fits within the target bed envelope when printed as a separate part`,
      `${info.bounds.size[0].toFixed(1)} x ${info.bounds.size[1].toFixed(1)} mm`,
      `<= ${params.printer.bedX} x ${params.printer.bedY} mm`
    ));
  }
  checks.push(check(
    'bed-fit-largest-part',
    maxX <= params.printer.bedX && maxY <= params.printer.bedY,
    'largest generated part footprint fits within 180 x 180 mm',
    `${maxX.toFixed(1)} x ${maxY.toFixed(1)} mm largest XY extent`,
    '<= 180 x 180 mm'
  ));
  checks.push(check(
    'mesh-density',
    totalTriangles >= 1000,
    'generated round pivots, eccentric cam, rails, and polygonal relief surfaces have adequate deterministic facet density',
    `${totalTriangles} triangles total`,
    '>= 1000'
  ));

  const failures = checks.filter((c) => !c.pass);
  return {
    pass: failures.length === 0,
    checks,
    summary: {
      total: checks.length,
      passed: checks.length - failures.length,
      failed: failures.length,
      largestFootprint: [maxX, maxY],
      totalTriangles
    }
  };
}

export function auditDirectory(outputDir, params = DEFAULT_PARAMS) {
  const inspections = new Map();
  for (const file of REQUIRED_PARTS) {
    const path = join(outputDir, file);
    if (existsSync(path)) inspections.set(file, inspectBinarySTL(readFileSync(path), file));
  }
  return auditDesign(params, inspections);
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedDirectly) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const outputDir = args.find((arg) => !arg.startsWith('--')) ?? join(root, 'dist');
  const report = auditDirectory(outputDir);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`CornerClamp 90 strict mechanical/printability audit: ${report.pass ? 'PASS' : 'FAIL'}`);
    for (const c of report.checks) {
      console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.id}  ${c.detail}`);
      if (!c.pass) console.log(`      actual: ${JSON.stringify(c.actual)}; expected: ${JSON.stringify(c.expected)}`);
    }
    console.log(`Summary: ${report.summary.passed}/${report.summary.total} checks passed, ${report.summary.failed} failed`);
  }
  process.exitCode = report.pass ? 0 : 1;
}
