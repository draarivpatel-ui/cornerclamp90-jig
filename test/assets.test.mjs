import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(join(root, f), 'utf8');

test('package uses local Node tests and the manifold3d Python generator wrapper', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts.test, 'node --test');
  assert.equal(pkg.scripts.generate, 'node src/generate.mjs');
  assert.match(read('src/generate.mjs'), /cad\/generate_cornerclamp\.py/);
});

test('documentation states the real prototype boundary and revised support-free print contract', () => {
  const readme = read('README.md');
  assert.match(readme, /manifold3d/i);
  assert.match(readme, /no claim that this design has been printed/i);
  assert.match(readme, /zero unsupported horizontal underside/i);
  assert.match(readme, /no detent action is claimed/i);
  const listing = read('MAKERWORLD_LISTING.md');
  assert.match(listing, /three real, in-hand photographs/i);
  assert.match(listing, /Do \*\*not\*\* upload/i);
  for (const file of ['README.md', 'MAKERWORLD_LISTING.md', 'index.html']) assert.doesNotMatch(read(file), /C:\\|\/Users\/|\/home\//);
});

test('OpenSCAD reference has a use assembly and revised pad geometry constants', () => {
  const scad = read('scad/cornerclamp90.scad');
  for (const pattern of [/pad_face_width = 11/, /pad_face_height = 10/, /pad_nominal_axial_clearance = 0\.2/, /pad_minimum_lift = 0\.5/, /module assembly/, /clamp_pad_use/]) assert.match(scad, pattern);
  assert.match(scad, /stock_probe/);
  assert.doesNotMatch(scad, /integral-detent-spring-leaf|pad_leaf/);
});

test('offline calculator has no external runtime dependencies', () => {
  const html = read('index.html');
  const canonical = '<link rel="canonical" href="https://aariv.xyz/cornerclamp90-jig/" />';
  assert.ok(html.includes(canonical), 'exact canonical link missing');
  const withoutCanonical = html.replace(canonical, '');
  assert.equal(/<script[^>]+src=/i.test(withoutCanonical), false);
  assert.equal(/<link[^>]+href=/i.test(withoutCanonical), false);
  assert.match(html, /minBoard:10/); assert.match(html, /maxBoard:30/); assert.match(html, /camThrow:7/);
});
