# CornerClamp 90

Parametric, zero-dependency, local-only geometry package for **CornerClamp 90 — Cam-Lock Right-Angle & Picture-Frame Assembly Jig**.

The design is a compact 90 degree woodworking assembly jig with:

- an L-shaped frame and perpendicular reference fences;
- a 45 degree inside glue-relief chamfer;
- two identical threaded-fastener-free clamping stations;
- sliding wedge blocks guided by printed rails;
- eccentric cam-lock levers on integral printed pivot bosses;
- continuous vertical clamp-pad slots covering 10–30 mm board thickness;
- conservative FDM clearances and a minimum 2.4 mm modeled structural wall target;
- separate parts designed to fit a 180 × 180 mm print bed.

## Status

This is a **procedural design prototype**. The repository contains generators, STLs, audits, tests, and documentation, but there is **no claim that this design has been printed**. Real print photographs and measured fit notes are mandatory before any MakerWorld upload. The project does not upload, register, deploy, or submit anything.

## Requirements

- Node.js 18.17 or newer for generation, tests, and audits
- OpenSCAD only if you want to inspect or customize the reference `.scad` model
- No npm packages, CDN assets, network services, or external runtime dependencies

## Quick start

```sh
npm run generate
npm run audit
npm test
```

Equivalent direct commands:

```sh
node src/generate.mjs
node src/audit.mjs
node --test
```

Generated binary STL files and `manifest.json` are written to `dist/`. Generation is deterministic: repeated runs with unchanged inputs produce identical bytes and SHA-256 hashes.

## Printable parts

| File | Quantity for one jig | Function |
|---|---:|---|
| `frame.stl` | 1 | L-frame, perpendicular reference fences, glue-relief chamfer, guide rails, and cam pivot bosses |
| `sliding_wedge_block.stl` | 2 | Channel-guided clamping wedge with continuous vertical pad slot |
| `cam_lock_lever.stl` | 2 | Eccentric printed cam lever; no threaded fastener required |
| `clamp_pad.stl` | 2 | Replaceable pressure pad with sliding tongue and integral detent leaf |

## Mechanical design contract

Nominal values are defined in `src/params.mjs` and mirrored in `scad/cornerclamp90.scad`:

- board thickness range: 10–30 mm;
- frame footprint: 132 × 132 mm;
- guide channel: 12.0 mm;
- wedge width: 11.6 mm, leaving 0.20 mm per side;
- pad slot: 6.0 mm;
- pad tongue: 5.6 mm, leaving 0.20 mm per side;
- pivot boss: 6.0 mm diameter;
- cam bore: 6.4 mm diameter, leaving 0.40 mm diametral clearance;
- cam eccentricity: 3.5 mm, providing 7.0 mm total throw;
- minimum audited structural wall: 2.4 mm;
- bed limit: 180 × 180 mm.

The strict audit in `src/audit.mjs` checks these relationships plus watertight manifold topology, positive enclosed volume, degenerate triangles, required file presence, mesh density, and bed fit.

## Offline sizing companion

Open `index.html` directly in a browser. It is intentionally self-contained and has no external scripts, fonts, images, stylesheets, or network calls. It provides:

- board-thickness support checks;
- recommended clamp-pad tongue centerline;
- sliding-fit dimensions for user-entered printer clearance;
- signed two-cut miter error accumulation;
- estimated outer-edge miter gap;
- compact mechanism diagram and design constants.

The calculator is a layout aid, not a substitute for measuring real stock and dry-fitting a printed assembly.

## OpenSCAD model

`scad/cornerclamp90.scad` is a parametric reference implementation with a `part` selector:

- `assembly`
- `frame`
- `sliding_wedge_block`
- `cam_lock_lever`
- `clamp_pad`

The pure Node generator is the deterministic source of the included binary STL files. The OpenSCAD model is provided for inspection, remixing, and user customization.

## Repository layout

```text
src/params.mjs       immutable design constants and derived mechanical formulas
src/geometry.mjs     dependency-free mesh primitives and topology analysis
src/stl.mjs          binary STL writer/parser and SHA-256 helpers
src/parts.mjs        procedural printable-part construction
src/generate.mjs     deterministic STL and manifest generator
src/audit.mjs        strict mechanical, clearance, manifold, volume, and bed-fit audit
scad/                parametric OpenSCAD reference source
test/                deterministic node:test suite
index.html           offline interactive sizing and miter-tolerance companion
MAKERWORLD_LISTING.md gated draft listing copy
dist/                generated binary STLs and manifest
```

## MakerWorld publication boundary

`MAKERWORLD_LISTING.md` is draft copy only. It explicitly requires three real in-hand photographs before manual upload and prohibits fake print claims. Do not treat generated geometry or this documentation as evidence of a successful physical print.

## License

CC0-1.0. See the package metadata and listing draft before republication.
