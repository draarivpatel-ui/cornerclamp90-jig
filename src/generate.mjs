import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAllParts, fenceOutline } from './parts.mjs';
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
import { analyzeMesh } from './geometry.mjs';
import { meshToBinarySTL, sha256 } from './stl.mjs';

export function generate(outputDir, params = DEFAULT_PARAMS) {
  const errors = validateParams(params);
  if (errors.length) throw new Error(`Invalid parameters:\n${errors.join('\n')}`);
  mkdirSync(outputDir, { recursive: true });
  const parts = buildAllParts(params);
  const entries = [];
  for (const [file, mesh] of parts) {
    const stl = meshToBinarySTL(mesh);
    writeFileSync(join(outputDir, file), stl);
    const analysis = analyzeMesh(mesh);
    entries.push({
      file,
      bytes: stl.length,
      sha256: sha256(stl),
      triangles: analysis.triangles,
      vertices: analysis.vertices,
      bounds: analysis.bounds
    });
  }
  const manifest = {
    schemaVersion: params.schemaVersion,
    generatedBy: 'CornerClamp 90 pure-Node generator',
    units: params.units,
    deterministic: true,
    parameters: params,
    derived: {
      camBoreClearance: camBoreClearance(params),
      camMinimumWall: camMinimumWall(params),
      camThrow: camThrow(params),
      channelClearancePerSide: channelClearancePerSide(params),
      padSlotClearancePerSide: padSlotClearancePerSide(params),
      padContactEnvelope: padContactEnvelope(params),
      chamferAngleDegrees: chamferAngleDegrees(params),
      fenceOutline: fenceOutline(params)
    },
    parts: entries
  };
  writeFileSync(join(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedDirectly) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const outputDir = process.argv[2] ?? join(root, 'dist');
  const manifest = generate(outputDir);
  console.log(`Generated ${manifest.parts.length} STL parts in ${outputDir}`);
  for (const part of manifest.parts) console.log(`${part.file}: ${part.triangles} triangles, sha256 ${part.sha256}`);
}
