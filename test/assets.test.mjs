import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');

test('package is zero-dependency and uses node:test', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  assert.equal(pkg.scripts.test, 'node --test');
});

test('offline calculator has no external network dependencies', () => {
  const html = read('index.html');
  assert.equal(/<script[^>]+src=/i.test(html), false);
  assert.equal(/<link[^>]+href=/i.test(html), false);
  const socialMeta = /<meta (?:property|name)="(?:og|twitter):[^"]+" content="https:\/\/aariv\.xyz\/cornerclamp90-jig\/[^"]*">/g;
  assert.equal((html.match(socialMeta) ?? []).length, 3);
  assert.equal(/https?:\/\//i.test(html.replace(socialMeta, '')), false);
  assert.equal(/@import/i.test(html), false);
  assert.match(html, /CornerClamp 90 sizing and miter-tolerance companion/);
  assert.match(html, /minBoard:10/);
  assert.match(html, /maxBoard:30/);
  assert.match(html, /camThrow:7/);
  assert.match(html, /stock width × tan/);
  assert.match(html, /<h1>CornerClamp 90<\/h1>\s*<div class="grid">/);
  assert.match(html, /@media\(max-width:420px\)/);
  assert.match(html, /table-layout:fixed/);
  assert.match(html, /overflow-wrap:anywhere/);
});

test('OpenSCAD critical parameters and reference structure match generator constants', () => {
  const scadFile = readFileSync(join(root, 'scad/cornerclamp90.scad'));
  assert.equal(scadFile.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])), false, 'UTF-8 BOM');
  const scad = scadFile.toString('utf8');
  for (const pattern of [
    /board_min_thickness = 10/,
    /board_max_thickness = 30/,
    /min_wall = 2\.4/,
    /frame_arm_length = 132/,
    /channel_width = 12/,
    /wedge_width = 11\.6/,
    /wedge_slot_width = 6/,
    /wedge_cheek_height = 33\.6/,
    /wedge_rear_ramp_height = 20/,
    /pad_tongue_width = 5\.6/,
    /pad_leaf_width = 4/,
    /pad_leaf_thickness = 2\.5/,
    /cam_bore_diameter = 6\.4/,
    /cam_eccentricity = 3\.5/,
    /printer_bed_x = 180/,
    /printer_bed_y = 180/
  ]) assert.match(scad, pattern);
  assert.match(scad, /module sliding_wedge_block/);
  assert.match(scad, /module pad_slot_side_cheeks/);
  assert.match(scad, /module cam_lock_lever/);
  assert.match(scad, /module reference_fence/);
  assert.match(scad, /cube\(\[rail_length,rail_width,rail_height\], center=true\)/);
  assert.match(scad, /cube\(\[rail_width,rail_length,rail_height\], center=true\)/);
  assert.match(scad, /cube\(\[3,5,10\], center=true\)/);
  assert.match(scad, /translate\(\[x_pivot\[0\],x_pivot\[1\],base_thickness\]\) cam_lock_lever\(\)/);
  assert.doesNotMatch(scad, /base_thickness\+pivot_boss_height\]\) cam_lock_lever/);
});

test('MakerWorld draft has mandatory real-photo gate and no fake print claim', () => {
  const listing = read('MAKERWORLD_LISTING.md');
  assert.match(listing, /three real, in-hand photographs/i);
  assert.match(listing, /zero fake print claims/i);
  assert.match(listing, /procedural design prototype/i);
  assert.match(listing, /Do \*\*not\*\* upload/i);
  assert.match(listing, /\[INSERT REAL PHOTO: full printed assembly\]/);
  assert.match(listing, /January 11, 2027 at 23:59 UTC/);
  assert.doesNotMatch(listing, /C:\\|\/Users\/|\/home\//);
});

test('public documentation avoids machine-local paths and submission claims', () => {
  for (const file of ['README.md', 'MAKERWORLD_LISTING.md', 'index.html']) {
    const text = read(file);
    assert.doesNotMatch(text, /C:\\|\/Users\/|\/home\//, file);
  }
  const readme = read('README.md');
  assert.match(readme, /no claim that this design has been printed/i);
  assert.match(readme, /does not upload, register, deploy, or submit anything/i);
  assert.match(readme, /node --test/);
});
