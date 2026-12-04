const base = {
  schemaVersion: 1,
  units: 'mm',
  product: 'CornerClamp 90',
  board: {
    minThickness: 10,
    maxThickness: 30
  },
  printer: {
    nozzleDiameter: 0.4,
    layerHeight: 0.2,
    minWallThickness: 2.4,
    bedX: 180,
    bedY: 180,
    slidingClearancePerSide: 0.2
  },
  frame: {
    armLength: 132,
    armWidth: 36,
    baseThickness: 6,
    fenceInnerX: 36,
    fenceInnerY: 36,
    fenceWidth: 9,
    fenceHeight: 15,
    fenceStart: 44,
    chamferLeg: 8,
    railLength: 74,
    railStart: 48,
    railWidth: 3,
    railHeight: 3,
    channelCenter: 18,
    channelWidth: 12,
    pivotBossDiameter: 6,
    pivotBossHeight: 9,
    xPivot: [126, 18],
    yPivot: [18, 126]
  },
  wedge: {
    bodyLength: 38,
    noseLength: 12,
    width: 11.6,
    baseHeight: 6,
    bodyHeight: 26,
    cheekHeight: 33.6,
    cheekWidth: 2.8,
    carriageDepth: 10,
    slotWidth: 6,
    slotBottomZ: 6,
    slotTopZ: 30,
    rearRampHeight: 20,
    minimumTravel: 18
  },
  pad: {
    faceWidth: 24,
    faceHeight: 20,
    faceThickness: 4,
    tongueLength: 9.2,
    tongueEmbed: 0.8,
    tongueWidth: 5.6,
    tongueThickness: 4,
    leafWidth: 4,
    leafThickness: 2.5
  },
  cam: {
    boreDiameter: 6.4,
    outerRadius: 11,
    eccentricity: 3.5,
    thickness: 8,
    handleLength: 48,
    handleWidth: 10,
    gripRadius: 5,
    requiredLockingStroke: 5
  },
  mechanism: {
    fastenerFree: true,
    copiesPerStation: 2,
    miterNominalDegrees: 45
  },
  mesh: {
    circleSegments: 64,
    keyPrecision: 6
  }
};

export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

export const DEFAULT_PARAMS = deepFreeze(structuredClone(base));

export function camBoreClearance(params = DEFAULT_PARAMS) {
  return params.cam.boreDiameter - params.frame.pivotBossDiameter;
}

export function camMinimumWall(params = DEFAULT_PARAMS) {
  return params.cam.outerRadius - params.cam.boreDiameter / 2 - params.cam.eccentricity;
}

export function channelClearancePerSide(params = DEFAULT_PARAMS) {
  return (params.frame.channelWidth - params.wedge.width) / 2;
}

export function padSlotClearancePerSide(params = DEFAULT_PARAMS) {
  return (params.wedge.slotWidth - params.pad.tongueWidth) / 2;
}

export function padContactEnvelope(params = DEFAULT_PARAMS) {
  const halfTongue = params.pad.tongueThickness / 2;
  const halfFace = params.pad.faceHeight / 2;
  const minCenter = params.wedge.slotBottomZ + halfTongue;
  const maxCenter = params.wedge.slotTopZ - halfTongue;
  return {
    minCenter,
    maxCenter,
    lowestCoverage: minCenter - halfFace,
    highestCoverage: maxCenter + halfFace,
    continuityGap: (maxCenter - minCenter) - (params.board.maxThickness - params.board.minThickness)
  };
}

export function chamferAngleDegrees(params = DEFAULT_PARAMS) {
  const leg = params.frame.chamferLeg;
  return Math.atan2(leg, leg) * 180 / Math.PI;
}

export function camThrow(params = DEFAULT_PARAMS) {
  return 2 * params.cam.eccentricity;
}

export function validateParams(params = DEFAULT_PARAMS) {
  const errors = [];
  const positive = (path, value) => {
    if (!(Number.isFinite(value) && value > 0)) errors.push(`${path} must be positive`);
  };
  positive('board.minThickness', params.board.minThickness);
  positive('board.maxThickness', params.board.maxThickness);
  if (params.board.minThickness >= params.board.maxThickness) errors.push('board.minThickness must be less than board.maxThickness');
  positive('printer.minWallThickness', params.printer.minWallThickness);
  positive('frame.armLength', params.frame.armLength);
  positive('frame.armWidth', params.frame.armWidth);
  positive('frame.channelWidth', params.frame.channelWidth);
  positive('wedge.width', params.wedge.width);
  positive('wedge.slotWidth', params.wedge.slotWidth);
  positive('pad.tongueWidth', params.pad.tongueWidth);
  positive('cam.outerRadius', params.cam.outerRadius);
  positive('cam.eccentricity', params.cam.eccentricity);
  if (params.wedge.width >= params.frame.channelWidth) errors.push('wedge.width must be smaller than frame.channelWidth');
  if (params.pad.tongueWidth >= params.wedge.slotWidth) errors.push('pad.tongueWidth must be smaller than wedge.slotWidth');
  if (camMinimumWall(params) <= 0) errors.push('cam eccentricity leaves no positive wall around the bore');
  if (!Number.isInteger(params.mechanism.copiesPerStation) || params.mechanism.copiesPerStation !== 2) errors.push('mechanism.copiesPerStation must be exactly 2');
  return errors;
}
