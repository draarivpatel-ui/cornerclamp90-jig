# CornerClamp 90

Parametric local CAD package for **CornerClamp 90**, a cam-lock right-angle and picture-frame assembly jig.

The v2 design corrects the audited mechanical and mesh defects in the first prototype:

- every printable STL is a manifold3d boolean solid with one watertight shell;
- the clamp pad is narrowed to 11 mm so it clears the continuous fences and guide rails by 0.5 mm per side;
- the lowest pad position keeps 0.5 mm positive clearance above the frame while still overlapping 10 mm stock;
- pad/frame and pad/wedge interference is probed at 10, 12, 18, 24, and 30 mm stock positions across wedge travel;
- the pad prints as a flat plate with the tongue as an upward boss;
- the wedge prints flat with an open-top vertical pad slot;
- all supplied print orientations have zmin 0, zero unsupported horizontal underside area, zero over-45 unsupported area, and one connected first-layer island;
- the former nonfunctional detent leaf and hidden pressure-face ribs are removed. The pad uses smooth sliding adjustment and **no detent action is claimed**.

## Status

This is a **procedural design prototype**. The repository contains generators, STLs, audits, tests, and documentation, but there is **no claim that this design has been printed**. Real print photographs and measured fit notes are mandatory before any MakerWorld upload. The project does not upload, register, deploy, or submit anything.

## Requirements

- Python 3 with `numpy`, `manifold3d`, `trimesh`, and `shapely` for generation and mesh metrics
- Node.js 18.17 or newer for tests and audits
- OpenSCAD only for inspecting or modifying the reference model

## Quick start

```sh
npm run generate
npm run audit
npm test
```

Generated binary STL files, `manifest.json`, and byte-reproducible `dimensions.json` are written to `dist/`. Generation is deterministic: repeated runs with unchanged inputs produce identical bytes and SHA-256 hashes.

## Printable parts

| File | Quantity | Function |
|---|---:|---|
| `frame.stl` | 1 | L-frame, reference fences, guide rails, and cam pivot bosses |
| `sliding_wedge_block.stl` | 2 | Channel-guided wedge with open-top vertical pad slot |
| `cam_lock_lever.stl` | 2 | Eccentric printed cam lever |
| `clamp_pad.stl` | 2 | Narrow pressure pad printed flat with an upward tongue boss |

## Mechanical design contract

- board thickness range: 10-30 mm;
- frame footprint: 132 x 132 mm;
- guide channel: 12.0 mm; wedge width: 11.6 mm;
- pad width: 11.0 mm, giving 0.5 mm nominal clearance to the guide-rail/fence envelope;
- pad lift envelope: 0.5-10.5 mm above the frame base;
- pad slot: 6.0 mm; tongue: 5.6 mm, leaving 0.2 mm per side;
- pivot boss: 6.0 mm; cam bore: 6.4 mm, leaving 0.40 mm diametral clearance;
- cam eccentricity: 3.5 mm, providing 7.0 mm total throw;
- bed limit: 180 x 180 mm.

`dimensions.json` records the exact artifact hashes, mesh metrics, print-orientation measurements, and all 15 collision probes. `npm run audit` fails if any probe has positive-volume interference or if the minimum clearance envelope regress.

## OpenSCAD model

`scad/cornerclamp90.scad` is a parametric inspection reference with an assembled use pose. The Python manifold3d generator is the deterministic source of the binary STLs.

## Repository layout

```text
cad/generate_cornerclamp.py  canonical boolean generator
src/generate.mjs             Node wrapper around the Python generator
src/audit.mjs                strict artifact, printability, and collision audit
scad/                        parametric OpenSCAD inspection source
test/                        deterministic node:test regression suite
index.html                   offline sizing and miter-tolerance companion
MAKERWORLD_LISTING.md        gated draft listing copy
dist/                        generated binary STLs, manifest, and dimensions.json
```

## MakerWorld publication boundary

`MAKERWORLD_LISTING.md` is draft copy only. It explicitly requires three real in-hand photographs before manual upload and prohibits fake print claims. Do not treat generated geometry or this documentation as evidence of a successful physical print.

## License

CC0-1.0. See the package metadata and listing draft before republication.
