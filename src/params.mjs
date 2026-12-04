// Design metadata mirror for CornerClamp 90. The canonical dimensions and parameters are in cad/generate_cornerclamp.py and dist/dimensions.json.
export const GENERATOR = 'cad/generate_cornerclamp.py';
export const DIMENSIONS_SCHEMA_VERSION = 2;
export const UNITS = 'mm';
export const PRINT_CONTRACT = Object.freeze({
  singleShell: true,
  watertightManifold: true,
  zMinMm: 0,
  unsupportedHorizontalUndersideAreaMm2: 0,
  unsupportedOverhangAreaMm2: 0,
  firstLayerIslandCount: 1,
  supportMaterialRequired: false
});
