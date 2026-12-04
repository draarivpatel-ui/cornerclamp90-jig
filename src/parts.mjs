// Printable-part registry for CornerClamp 90. Geometry construction lives only in cad/generate_cornerclamp.py;
// there is intentionally no append-only JavaScript mesh composer here.
export const PRINT_PARTS = Object.freeze(['frame.stl','sliding_wedge_block.stl','cam_lock_lever.stl','clamp_pad.stl']);
export const PRINT_ORIENTATION_CONTRACT = Object.freeze({
  zMinMm: 0,
  unsupportedHorizontalUndersideAreaMm2: 0,
  unsupportedOverhangAreaMm2: 0,
  firstLayerIslandCount: 1
});
