import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function generate(outputDir) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const target = outputDir ?? join(root, 'dist');
  const result = spawnSync('python3', [join(root, 'cad/generate_cornerclamp.py'), '--output-dir', target], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`CornerClamp Python generator failed\n${result.stdout}${result.stderr}`);
  process.stdout.write(result.stdout);
  return JSON.parse(readFileSync(join(target, 'dimensions.json'), 'utf8'));
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedDirectly) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  generate(process.argv[2] ?? join(root, 'dist'));
}
