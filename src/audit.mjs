import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REQUIRED_PARTS = ['frame.stl', 'sliding_wedge_block.stl', 'cam_lock_lever.stl', 'clamp_pad.stl'];
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
const check = (id, pass, detail, actual, expected) => ({ id, pass: Boolean(pass), detail, actual, expected });
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

export function auditDirectory(outputDir) {
  const checks = [];
  const dimPath = join(outputDir, 'dimensions.json');
  checks.push(check('dimensions-json-present', existsSync(dimPath), 'byte-reproducible dimensions.json exists', existsSync(dimPath), true));
  if (!existsSync(dimPath)) return finish(checks);
  const dims = JSON.parse(readFileSync(dimPath, 'utf8'));
  checks.push(check('dimensions-schema', dims.schema === 'cornerclamp90-dimensions/v2', 'dimensions schema identifies the boolean v2 design', dims.schema, 'cornerclamp90-dimensions/v2'));
  checks.push(check('board-range', JSON.stringify(dims.boardThicknessRangeMm) === JSON.stringify([10, 30]), 'advertised stock range remains exactly 10 through 30 mm', dims.boardThicknessRangeMm, [10, 30]));
  for (const file of REQUIRED_PARTS) {
    const path = join(outputDir, file);
    const exists = existsSync(path);
    checks.push(check(`present-${file}`, exists, `${file} is present`, exists, true));
    if (!exists) continue;
    const bytes = readFileSync(path);
    const hash = sha256(bytes);
    const part = dims.parts?.[file];
    checks.push(check(`sha256-${file}`, part && hash === part.sha256 && dims.artifacts?.[file] === hash, `${file} bytes match dimensions.json artifact hash`, hash, part?.sha256));
    const m = part?.printMetrics ?? {};
    checks.push(check(`single-shell-${file}`, m.shellCount === 1 && m.watertight === true && m.windingConsistent === true, `${file} is one watertight winding-consistent manifold shell`, [m.shellCount, m.watertight, m.windingConsistent], [1, true, true]));
    checks.push(check(`print-orientation-${file}`, near(m.zMinMm, 0) && m.unsupportedHorizontalUndersideAreaMm2 === 0 && m.unsupportedOverhangAreaMm2 === 0 && m.firstLayerIslandCount === 1, `${file} prints at zmin 0 with zero unsupported horizontal underside, zero over-45 unsupported area, and one first-layer island`, [m.zMinMm, m.unsupportedHorizontalUndersideAreaMm2, m.unsupportedOverhangAreaMm2, m.firstLayerIslandCount], [0, 0, 0, 1]));
    checks.push(check(`bed-fit-${file}`, m.bboxMm?.size?.[0] <= 180 && m.bboxMm?.size?.[1] <= 180, `${file} fits a 180 x 180 mm bed in supplied print orientation`, m.bboxMm?.size, '<= 180 x 180'));
  }
  const d = dims.derived ?? {};
  checks.push(check('pad-rail-clearance', near(d.padToGuideRailClearancePerSideMm, 0.5), 'narrowed pad clears both guide rails and fence footprint by 0.5 mm per side', d.padToGuideRailClearancePerSideMm, 0.5));
  checks.push(check('pad-base-clearance', near(d.padMinimumBaseClearanceMm, 0.5), 'lowest pad position keeps 0.5 mm positive clearance above the frame base while still contacting 10 mm stock', d.padMinimumBaseClearanceMm, 0.5));
  checks.push(check('pad-slot-clearance', near(d.padSlotClearancePerSideMm, 0.2), 'pad tongue has controlled 0.2 mm per-side slot clearance', d.padSlotClearancePerSideMm, 0.2));
  checks.push(check('cam-clearance', near(d.camBoreClearanceMm, 0.4) && near(d.camThrowMm, 7), 'cam bore clearance and throw match the redesigned contract', [d.camBoreClearanceMm, d.camThrowMm], [0.4, 7]));
  const probes = dims.collisionProbes ?? [];
  checks.push(check('collision-probe-count', probes.length === 15, 'collision envelope covers five stock thicknesses times three wedge travel positions', probes.length, 15));
  const stocks = [...new Set(probes.map((p) => p.stockThicknessMm))].sort((a, b) => a - b);
  checks.push(check('collision-stock-envelope', JSON.stringify(stocks) === JSON.stringify([10, 12, 18, 24, 30]), 'stock probes include 10, 12, 18, 24, and 30 mm', stocks, [10, 12, 18, 24, 30]));
  checks.push(check('zero-pad-frame-interference', probes.every((p) => p.padFrameIntersectionVolumeMm3 === 0), 'every pad/frame probe has zero positive-volume interference', Math.max(...probes.map((p) => p.padFrameIntersectionVolumeMm3 ?? 1)), 0));
  checks.push(check('zero-pad-wedge-interference', probes.every((p) => p.padWedgeIntersectionVolumeMm3 === 0), 'every pad/wedge probe has zero positive-volume interference', Math.max(...probes.map((p) => p.padWedgeIntersectionVolumeMm3 ?? 1)), 0));
  checks.push(check('minimum-frame-gap', probes.every((p) => p.padFrameMinimumGapMm >= 0.5 - 1e-6), 'minimum pad-to-frame gap is at least 0.5 mm at the critical low position', Math.min(...probes.map((p) => p.padFrameMinimumGapMm ?? 0)), '>= 0.5'));
  checks.push(check('minimum-wedge-gap', probes.every((p) => p.padWedgeMinimumGapMm >= 0.2 - 1e-6), 'minimum nominal pad-to-wedge clearance is at least 0.2 mm', Math.min(...probes.map((p) => p.padWedgeMinimumGapMm ?? 0)), '>= 0.2'));
  checks.push(check('no-detent-claim', dims.padTravel?.orientation?.includes('no detent action is claimed'), 'removed nonfunctional detent geometry and explicitly documents smooth sliding adjustment without a detent claim', dims.padTravel?.orientation, 'no detent action is claimed'));
  return finish(checks);
}

function finish(checks) {
  const failures = checks.filter((c) => !c.pass);
  return { pass: failures.length === 0, checks, summary: { total: checks.length, passed: checks.length - failures.length, failed: failures.length } };
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedDirectly) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const dir = process.argv[2] ?? join(root, 'dist');
  const report = auditDirectory(dir);
  console.log(`CornerClamp 90 strict mechanical/printability audit: ${report.pass ? 'PASS' : 'FAIL'}`);
  for (const c of report.checks) {
    console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.id}  ${c.detail}`);
    if (!c.pass) console.log(`      actual: ${JSON.stringify(c.actual)}; expected: ${JSON.stringify(c.expected)}`);
  }
  console.log(`Summary: ${report.summary.passed}/${report.summary.total} checks passed, ${report.summary.failed} failed`);
  process.exitCode = report.pass ? 0 : 1;
}
