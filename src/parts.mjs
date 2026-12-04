import {
  combineMeshes,
  createBox,
  createCylinder,
  createEccentricAnnularCylinder,
  createPrismXY,
  createPrismXZ
} from './geometry.mjs';
import { DEFAULT_PARAMS } from './params.mjs';

function baseOutline(params) {
  const L = params.frame.armLength;
  const W = params.frame.armWidth;
  return [
    [0, 0],
    [L, 0],
    [L, W],
    [W, W],
    [W, L],
    [0, L]
  ];
}

export function fenceOutline(params = DEFAULT_PARAMS) {
  const f = params.frame;
  const outer = Math.min(f.fenceInnerX, f.fenceInnerY) - f.fenceWidth;
  const L = f.armLength;
  return [
    [outer, outer],
    [L, outer],
    [L, f.fenceInnerY],
    [f.fenceStart, f.fenceInnerY],
    [f.fenceInnerX, f.fenceStart],
    [f.fenceInnerX, L],
    [outer, L]
  ];
}

export function buildFrame(params = DEFAULT_PARAMS) {
  const pieces = [];
  const f = params.frame;
  const baseTop = f.baseThickness;
  pieces.push(createPrismXY(baseOutline(params), 0, baseTop, [0, 0, 0], [0, 0, 0], 'l-base'));
  pieces.push(createPrismXY(
    fenceOutline(params),
    baseTop,
    baseTop + f.fenceHeight,
    [0, 0, 0],
    [0, 0, 0],
    'chamfered-reference-fence'
  ));

  const railCenterX = f.railStart + f.railLength / 2;
  const railOffset = f.channelWidth / 2 + f.railWidth / 2;
  const railZ = baseTop + f.railHeight / 2;
  for (const side of [-1, 1]) {
    pieces.push(createBox(
      [f.railLength, f.railWidth, f.railHeight],
      [railCenterX, f.channelCenter + side * railOffset, railZ],
      [0, 0, 0],
      'x-arm-wedge-guide-rail'
    ));
    pieces.push(createBox(
      [f.railWidth, f.railLength, f.railHeight],
      [f.channelCenter + side * railOffset, railCenterX, railZ],
      [0, 0, 0],
      'y-arm-wedge-guide-rail'
    ));
  }

  for (const [x, y] of [f.xPivot, f.yPivot]) {
    pieces.push(createCylinder(
      f.pivotBossDiameter / 2,
      f.pivotBossHeight,
      params.mesh.circleSegments,
      [x, y, baseTop + f.pivotBossHeight / 2],
      [0, 0, 0],
      'cam-pivot-boss'
    ));
  }

  // Low triangular corner gussets stiffen the fence roots without entering the glue-relief opening.
  for (const x of [58, 92]) {
    pieces.push(createBox([12, 3, 8], [x, 29.5, baseTop + 4], [0, 0, 0], 'x-fence-root-rib'));
    pieces.push(createBox([3, 12, 8], [29.5, x, baseTop + 4], [0, 0, 0], 'y-fence-root-rib'));
  }

  return combineMeshes('frame', pieces, params.mesh.keyPrecision);
}

export function buildSlidingWedge(params = DEFAULT_PARAMS) {
  const w = params.wedge;
  const pieces = [];
  const halfWidth = w.width / 2;
  pieces.push(createBox(
    [w.bodyLength, w.width, w.baseHeight],
    [w.bodyLength / 2, 0, w.baseHeight / 2],
    [0, 0, 0],
    'wedge-base-shoe'
  ));
  pieces.push(createBox(
    [w.bodyLength - w.carriageDepth + 0.4, w.width, w.bodyHeight - w.baseHeight],
    [w.carriageDepth + (w.bodyLength - w.carriageDepth) / 2 + 0.1, 0, w.baseHeight + (w.bodyHeight - w.baseHeight) / 2],
    [0, 0, 0],
    'wedge-rear-body'
  ));

  const cheekY = w.slotWidth / 2 + w.cheekWidth / 2;
  const cheekHeight = w.cheekHeight;
  for (const side of [-1, 1]) {
    pieces.push(createBox(
      [w.carriageDepth, w.cheekWidth, cheekHeight - w.baseHeight],
      [w.carriageDepth / 2, side * cheekY, w.baseHeight + (cheekHeight - w.baseHeight) / 2],
      [0, 0, 0],
      'pad-slot-side-cheek'
    ));
  }
  pieces.push(createBox(
    [w.carriageDepth, w.width, 3],
    [w.carriageDepth / 2, 0, cheekHeight - 1.2],
    [0, 0, 0],
    'pad-slot-top-bridge'
  ));

  pieces.push(createPrismXZ(
    [
      [w.bodyLength - 0.2, w.baseHeight],
      [w.bodyLength + w.noseLength, w.baseHeight],
      [w.bodyLength - 0.2, w.rearRampHeight]
    ],
    -halfWidth,
    halfWidth,
    [0, 0, 0],
    [0, 0, 0],
    'sloped-cam-follower-tail'
  ));

  pieces.push(createBox(
    [16, w.width, 3],
    [w.bodyLength - 7.8, 0, w.bodyHeight + 1.5],
    [0, 0, 0],
    'anti-lift-top-spine'
  ));

  return combineMeshes('sliding-wedge-block', pieces, params.mesh.keyPrecision);
}

export function buildClampPad(params = DEFAULT_PARAMS) {
  const p = params.pad;
  const pieces = [];
  pieces.push(createBox(
    [p.faceThickness, p.faceWidth, p.faceHeight],
    [p.faceThickness / 2, 0, p.faceHeight / 2],
    [0, 0, 0],
    'clamp-pad-pressure-face'
  ));
  pieces.push(createBox(
    [p.tongueLength, p.tongueWidth, p.tongueThickness],
    [p.faceThickness + p.tongueLength / 2 - p.tongueEmbed, 0, p.faceHeight / 2],
    [0, 0, 0],
    'sliding-pad-tongue'
  ));
  pieces.push(createBox(
    [p.tongueLength * 0.72, p.leafWidth, p.leafThickness],
    [p.faceThickness + p.tongueLength * 0.36, 0, p.faceHeight / 2 + p.tongueThickness / 2 + p.leafThickness / 2 - 0.2],
    [0, 0, 0],
    'integral-detent-spring-leaf'
  ));
  for (const side of [-1, 1]) {
    pieces.push(createBox(
      [3, 5, 10],
      [1.5, side * (p.faceWidth / 2 - 2.5), p.faceHeight / 2],
      [0, 0, 0],
      'pressure-face-edge-rib'
    ));
  }
  return combineMeshes('clamp-pad', pieces, params.mesh.keyPrecision);
}

export function buildCamLever(params = DEFAULT_PARAMS) {
  const c = params.cam;
  const pieces = [];
  pieces.push(createEccentricAnnularCylinder(
    c.boreDiameter / 2,
    c.outerRadius,
    c.eccentricity,
    c.thickness,
    params.mesh.circleSegments,
    [0, 0, c.thickness / 2],
    [0, 0, 0],
    'eccentric-cam-lobe'
  ));
  pieces.push(createBox(
    [c.handleLength, c.handleWidth, c.thickness],
    [c.eccentricity + c.outerRadius + c.handleLength / 2 - 2, 0, c.thickness / 2],
    [0, 0, 0],
    'cam-lock-handle'
  ));
  pieces.push(createCylinder(
    c.gripRadius,
    c.thickness,
    48,
    [c.eccentricity + c.outerRadius + c.handleLength - 2.3, 0, c.thickness / 2],
    [0, 0, 0],
    'rounded-handle-end'
  ));
  return combineMeshes('cam-lock-lever', pieces, params.mesh.keyPrecision);
}

export function buildAllParts(params = DEFAULT_PARAMS) {
  const parts = new Map();
  parts.set('frame.stl', buildFrame(params));
  parts.set('sliding_wedge_block.stl', buildSlidingWedge(params));
  parts.set('cam_lock_lever.stl', buildCamLever(params));
  parts.set('clamp_pad.stl', buildClampPad(params));
  return parts;
}
