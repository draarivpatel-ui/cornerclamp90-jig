# MakerWorld Listing Draft — CornerClamp 90

> **Manual-upload gate:** Do **not** upload this listing yet. MakerWorld publication requires **three real, in-hand photographs** of the printed parts and assembly. This repository contains a procedural design prototype only and makes **zero fake print claims**. Capture and review real photos before any manual submission.

## Title

CornerClamp 90 — Cam-Lock Right-Angle & Picture-Frame Assembly Jig

## Short description

A parametric, threaded-fastener-free 90° woodworking clamping jig with a glue-relieved reference corner, two identical sliding wedge stations, eccentric cam-lock levers, and height-adjustable clamp pads for 10–30 mm stock.

## Required real photographs before publication

Replace every placeholder below with a genuine photograph taken after printing and assembly. Do not use renders as substitutes.

1. `[INSERT REAL PHOTO: full printed assembly]`
2. `[INSERT REAL PHOTO: close-up of cam-lock and sliding wedge station]`
3. `[INSERT REAL PHOTO: jig clamping a real 90-degree test assembly]`

Recommended additional photos: underside of the L-frame, continuous pad slot, chamfered glue-relief corner, and a scale reference showing the compact footprint.

## Long description draft

CornerClamp 90 is a compact printable assembly jig for squaring small casework, butt-jointed panels, mitered picture-frame pieces, and shop-made corner fixtures. The L-shaped frame carries perpendicular reference fences. At the inside corner, the fence transitions into a 45-degree glue-relief chamfer so squeeze-out has somewhere to go instead of lifting the work away from the reference surfaces.

Each arm uses the same printed clamping station:

- a sliding wedge block guided in a 12 mm channel;
- an eccentric cam-lock lever rotating on an integral 6 mm printed pivot boss;
- a removable narrow clamp pad whose tongue fits the open vertical slot in the wedge block;
- pad positioning coverage for boards from 10 mm through 30 mm thick. The smooth tongue has no detent action; height is user-set and must be validated in the printed fit.

The mechanism is intentionally threaded-fastener-free. The cam has a 3.5 mm eccentric offset, providing 7 mm of total locking throw. The default printed interfaces are dimensioned for ordinary FDM clearances: 0.20 mm per side at the wedge channel and pad tongue, and 0.40 mm diametral clearance at the cam bore.

## Design status and honesty notice

This is a **procedural design prototype**. The geometry generator, binary STLs, mechanical audit, and offline sizing calculator are included. There is currently **no claim that this design has been printed**, assembled, or used in a physical glue-up. Validation photographs and practical print notes must be added after a real print.

## Print orientation draft

Print parts separately in the orientations supplied by the generated STL files. The regenerated v2 orientations are audited for zmin 0, zero unsupported horizontal underside area, zero over-45 unsupported area, and one connected first-layer island:

| Part | Quantity | Draft material | Notes |
|---|---:|---|---|
| `frame.stl` | 1 | PETG or PLA+ | Flat on bed; no supports intended |
| `sliding_wedge_block.stl` | 2 | PETG preferred | Flat on bed; inspect channel fit and tune flow if tight |
| `cam_lock_lever.stl` | 2 | PETG preferred | Flat on bed; bore should rotate freely on pivot boss |
| `clamp_pad.stl` | 2 | PETG or PLA+ | Supplied orientation is flat on its broad face with the tongue upward; test tongue fit in the open slot |

Draft starting point: 0.2 mm layers, 0.4 mm nozzle, 4 walls, 25–40% gyroid or cubic infill. These are starting settings only, not validated print instructions.

## Bill of materials

No threaded fasteners, metal hardware, springs, or adhesives are part of the core printed mechanism. Optional non-slip tape or cork facing may be added to the pad faces after printing, but is not required by the parametric design.

## Files to upload after validation

- Generated binary STL files for the four printable parts
- `cornerclamp90.scad` parametric source
- Optionally the offline sizing companion as a project resource, if the platform accepts it
- Three or more real print photographs

Do not upload machine-local paths, personal information, or generated validation output as listing images.

## Contest checklist

- [ ] Print all parts exactly as oriented or document deliberate reorientation.
- [ ] Measure pivot, channel, and pad-slot fits with calipers.
- [ ] Assemble both clamping stations.
- [ ] Dry-fit 10 mm, 18 mm, and 30 mm scrap stock.
- [ ] Test the glue-relief corner with a sacrificial glue-up.
- [ ] Capture the three mandatory real in-hand photographs.
- [ ] Replace draft print settings with observed successful settings.
- [ ] Remove unchecked claims or mark them clearly as untested.
- [ ] Manually review licensing, contest eligibility, and deadline requirements before submission.

Contest target deadline noted for planning: January 11, 2027 at 23:59 UTC. This repository does not upload, register, deploy, or submit anything.

## License draft

MIT. See `LICENSE` for the full license text; preserve its copyright and permission notice when redistributing.
