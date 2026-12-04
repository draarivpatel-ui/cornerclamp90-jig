#!/usr/bin/env python3
"""Deterministic CornerClamp 90 manifold3d generator.

The printable STLs are boolean union solids, not concatenated primitive shells.
Assembly-clearance probes are evaluated on the use-oriented solids before the
pad is rotated into its flat print orientation.
"""

import argparse
import hashlib
import json
import math
import struct
from pathlib import Path

import numpy as np
from manifold3d import CrossSection, FillRule, Manifold, OpType
import trimesh
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]

PARAMS = {
    "schemaVersion": 2,
    "units": "mm",
    "product": "CornerClamp 90",
    "board": {"minThickness": 10.0, "maxThickness": 30.0},
    "printer": {
        "nozzleDiameter": 0.4,
        "layerHeight": 0.2,
        "minWallThickness": 2.4,
        "bedX": 180.0,
        "bedY": 180.0,
        "slidingClearancePerSide": 0.2,
    },
    "frame": {
        "armLength": 132.0,
        "armWidth": 36.0,
        "baseThickness": 6.0,
        "fenceInnerX": 36.0,
        "fenceInnerY": 36.0,
        "fenceWidth": 9.0,
        "fenceHeight": 15.0,
        "fenceStart": 44.0,
        "chamferLeg": 8.0,
        "railLength": 74.0,
        "railStart": 48.0,
        "railWidth": 3.0,
        "railHeight": 3.0,
        "channelCenter": 18.0,
        "channelWidth": 12.0,
        "pivotBossDiameter": 6.0,
        "pivotBossHeight": 9.0,
        "embedDepth": 1.0,
        "xPivot": [126.0, 18.0],
        "yPivot": [18.0, 126.0],
    },
    "wedge": {
        "length": 54.0,
        "width": 11.6,
        "baseHeight": 4.0,
        "rearBodyStartX": 11.0,
        "rearBodyEndX": 42.0,
        "rearBodyTopZ": 14.0,
        "carriageDepth": 12.0,
        "carriageTopZ": 23.0,
        "slotWidth": 6.0,
        "slotFloorZ": 4.5,
        "tailStartX": 40.0,
        "tailEndX": 54.0,
        "tailTopZ": 14.0,
        "travelMinX": 58.0,
        "travelMaxX": 68.0,
    },
    "pad": {
        "faceWidth": 11.0,
        "faceHeight": 10.0,
        "faceThickness": 4.0,
        "tongueLength": 11.0,
        "tongueEmbed": 0.8,
        "tongueWidth": 5.6,
        "tongueThickness": 4.0,
        "tongueBottomZ": 6.0,
        "minimumLiftAboveFrameMm": 0.5,
        "maximumLiftAboveFrameMm": 10.5,
        "nominalAxialClearanceMm": 0.2,
    },
    "cam": {
        "boreDiameter": 6.4,
        "outerRadius": 11.0,
        "eccentricity": 3.5,
        "thickness": 8.0,
        "handleLength": 48.0,
        "handleWidth": 10.0,
        "gripRadius": 5.0,
        "requiredLockingStroke": 5.0,
    },
    "mesh": {"circleSegments": 64},
}

REQUIRED_STOCK_PROBES = [10.0, 12.0, 18.0, 24.0, 30.0]
WEDGE_X_PROBES = [58.0, 63.0, 68.0]


def close_loop(points):
    out = [tuple(float(v) for v in p) for p in points]
    if out[0] != out[-1]:
        out.append(out[0])
    return out


def signed_area(points):
    loop = close_loop(points)
    return sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(loop, loop[1:])) / 2.0


def positive_loop(points):
    loop = close_loop(points)
    if signed_area(loop) < 0.0:
        loop = close_loop(list(reversed(loop)))
    return loop


def section(points, label):
    cs = CrossSection([positive_loop(points)], FillRule.Positive)
    if cs.is_empty() or cs.area() <= 0.0:
        raise RuntimeError(label + " produced an empty cross-section")
    return cs


def require_solid(solid, label):
    if solid.is_empty() or str(solid.status()) != "Error.NoError" or solid.volume() <= 0.0:
        raise RuntimeError("%s: %s volume=%s" % (label, solid.status(), solid.volume()))
    return solid


def add_all(parts, label):
    return require_solid(Manifold.batch_boolean(parts, OpType.Add), label)


def subtract_all(base, cutters, label):
    return require_solid(Manifold.batch_boolean([base] + cutters, OpType.Subtract), label)


def intersect(a, b, label):
    result = Manifold.batch_boolean([a, b], OpType.Intersect)
    if str(result.status()) != "Error.NoError":
        raise RuntimeError("%s: intersection status %s" % (label, result.status()))
    return result


def box(size, lower):
    return Manifold.cube(tuple(float(v) for v in size), False).translate(tuple(float(v) for v in lower))


def extrude_xy(points, z0, z1, label):
    solid = Manifold.extrude(section(points, label), float(z1) - float(z0)).translate((0.0, 0.0, float(z0)))
    return require_solid(solid, label)


def extrude_xz(points, y0, y1, label):
    # Local CrossSection axes are X/Z. The final extrusion axis is mapped to global -Y
    # so the cyclic orientation remains right-handed, then translated to y1.
    matrix = np.array(((1, 0, 0, 0), (0, 0, -1, y1), (0, 1, 0, 0)), dtype=float)
    solid = Manifold.extrude(section(points, label), float(y1) - float(y0)).transform(matrix)
    return require_solid(solid, label)


def normalize_to_print_bed(solid):
    bbox = solid.bounding_box()
    return solid.translate((-float(bbox[0]), -float(bbox[1]), -float(bbox[2])))


def base_outline(params):
    f = params["frame"]
    L = f["armLength"]
    W = f["armWidth"]
    return [(0, 0), (L, 0), (L, W), (W, W), (W, L), (0, L)]


def fence_outline(params):
    f = params["frame"]
    outer = min(f["fenceInnerX"], f["fenceInnerY"]) - f["fenceWidth"]
    L = f["armLength"]
    return [
        (outer, outer),
        (L, outer),
        (L, f["fenceInnerY"]),
        (f["fenceStart"], f["fenceInnerY"]),
        (f["fenceInnerX"], f["fenceStart"]),
        (f["fenceInnerX"], L),
        (outer, L),
    ]


def build_frame_use(params=PARAMS):
    f = params["frame"]
    base_top = f["baseThickness"]
    embed = f["embedDepth"]
    pieces = [
        extrude_xy(base_outline(params), 0.0, base_top, "L-frame base"),
        # The chamfered reference fence owns the small diagonal triangle just outside
        # the L-shaped base outline. Fill that triangle below the base top so the
        # fence is printed as a supported heightfield rather than as a floating
        # horizontal cantilever. The added material remains below the z=6 work surface.
        box((8.2, 8.2, base_top), (35.8, 35.8, 0.0)),
        extrude_xy(fence_outline(params), base_top - embed, base_top + f["fenceHeight"], "embedded reference fence"),
    ]

    rail_center_x = f["railStart"] + f["railLength"] / 2.0
    rail_offset = f["channelWidth"] / 2.0 + f["railWidth"] / 2.0
    rail_z0 = base_top - embed
    rail_height_total = f["railHeight"] + embed
    for side in (-1.0, 1.0):
        pieces.append(box(
            (f["railLength"], f["railWidth"], rail_height_total),
            (f["railStart"], f["channelCenter"] + side * rail_offset - f["railWidth"] / 2.0, rail_z0),
        ))
        pieces.append(box(
            (f["railWidth"], f["railLength"], rail_height_total),
            (f["channelCenter"] + side * rail_offset - f["railWidth"] / 2.0, f["railStart"], rail_z0),
        ))

    boss_height_total = f["pivotBossHeight"] + embed
    for x, y in (f["xPivot"], f["yPivot"]):
        pieces.append(Manifold.cylinder(
            boss_height_total,
            f["pivotBossDiameter"] / 2.0,
            circular_segments=params["mesh"]["circleSegments"],
            center=False,
        ).translate((x, y, base_top - embed)))

    for x in (58.0, 92.0):
        pieces.append(box((12.0, 3.0, 8.0 + embed), (x - 6.0, 28.0, base_top - embed)))
        pieces.append(box((3.0, 12.0, 8.0 + embed), (28.0, x - 6.0, base_top - embed)))

    return add_all(pieces, "frame boolean union")


def build_wedge_use(params=PARAMS):
    w = params["wedge"]
    half = w["width"] / 2.0
    cheek_width = (w["width"] - w["slotWidth"]) / 2.0
    pieces = [
        box((w["length"], w["width"], w["baseHeight"]), (0.0, -half, 0.0)),
        box(
            (w["rearBodyEndX"] - w["rearBodyStartX"], w["width"], w["rearBodyTopZ"] - w["baseHeight"]),
            (w["rearBodyStartX"], -half, w["baseHeight"]),
        ),
    ]
    for side in (-1.0, 1.0):
        y0 = w["slotWidth"] / 2.0 if side > 0 else -half
        pieces.append(box(
            (w["carriageDepth"], cheek_width, w["carriageTopZ"] - w["baseHeight"]),
            (0.0, y0, w["baseHeight"]),
        ))
    pieces.append(
        extrude_xz(
            [
                (w["tailStartX"], w["baseHeight"]),
                (w["tailEndX"], w["baseHeight"]),
                (w["tailStartX"], w["tailTopZ"]),
            ],
            -half,
            half,
            "embedded sloped cam follower tail",
        )
    )
    union = add_all(pieces, "wedge body boolean union")
    slot = box(
        (w["carriageDepth"] + 0.4, w["slotWidth"], w["carriageTopZ"] - w["slotFloorZ"] + 0.4),
        (-0.2, -w["slotWidth"] / 2.0, w["slotFloorZ"]),
    )
    return subtract_all(union, [slot], "open-top vertical pad slot")


def build_pad_use(params=PARAMS):
    p = params["pad"]
    face = box(
        (p["faceThickness"], p["faceWidth"], p["faceHeight"]),
        (-p["faceThickness"], -p["faceWidth"] / 2.0, 0.0),
    )
    tongue_tip_x = p["tongueLength"] - p["tongueEmbed"]
    tongue = box(
        (p["tongueLength"], p["tongueWidth"], p["tongueThickness"]),
        (-p["tongueEmbed"], -p["tongueWidth"] / 2.0, p["tongueBottomZ"]),
    )
    solid = add_all([face, tongue], "clamp pad boolean union")
    if tongue_tip_x <= 0.0:
        raise RuntimeError("pad tongue does not project into the wedge slot")
    return solid


def pad_use_to_print(solid):
    # Rotate the vertical use pad about Y so its broad pressure face lies flat on the
    # bed and the tongue becomes an upward integral boss. No support-causing underside remains.
    return normalize_to_print_bed(solid.rotate((0.0, -90.0, 0.0)))


def build_cam_use(params=PARAMS):
    c = params["cam"]
    outer = Manifold.cylinder(
        c["thickness"],
        c["outerRadius"],
        circular_segments=params["mesh"]["circleSegments"],
        center=False,
    ).translate((c["eccentricity"], 0.0, 0.0))
    bore = Manifold.cylinder(
        c["thickness"] + 0.4,
        c["boreDiameter"] / 2.0,
        circular_segments=params["mesh"]["circleSegments"],
        center=False,
    ).translate((0.0, 0.0, -0.2))
    ring = subtract_all(outer, [bore], "eccentric cam bore subtraction")
    rear_x = c["eccentricity"] + c["outerRadius"]
    handle = box(
        (c["handleLength"], c["handleWidth"], c["thickness"]),
        (rear_x - 2.0, -c["handleWidth"] / 2.0, 0.0),
    )
    grip = Manifold.cylinder(
        c["thickness"],
        c["gripRadius"],
        circular_segments=48,
        center=False,
    ).translate((rear_x + c["handleLength"] - 2.3, 0.0, 0.0))
    return add_all([ring, handle, grip], "cam lever boolean union")


def transform_translate(solid, xyz):
    return solid.translate(tuple(float(v) for v in xyz))


def pad_lift_for_stock(thickness, params=PARAMS):
    lo = params["pad"]["minimumLiftAboveFrameMm"]
    hi = params["pad"]["maximumLiftAboveFrameMm"]
    t0 = params["board"]["minThickness"]
    t1 = params["board"]["maxThickness"]
    return lo + (hi - lo) * (float(thickness) - t0) / (t1 - t0)


def collision_probes(params=PARAMS):
    frame = build_frame_use(params)
    wedge = build_wedge_use(params)
    pad = build_pad_use(params)
    f = params["frame"]
    results = []
    for stock in REQUIRED_STOCK_PROBES:
        lift = pad_lift_for_stock(stock, params)
        for wedge_x in WEDGE_X_PROBES:
            wedge_world = transform_translate(wedge, (wedge_x, f["channelCenter"], f["baseThickness"]))
            pad_world = transform_translate(pad, (wedge_x - params["pad"]["nominalAxialClearanceMm"], f["channelCenter"], f["baseThickness"] + lift))
            pad_frame_intersection = intersect(pad_world, frame, "pad/frame probe")
            pad_wedge_intersection = intersect(pad_world, wedge_world, "pad/wedge probe")
            results.append({
                "stockThicknessMm": stock,
                "wedgeXmm": wedge_x,
                "padLiftAboveFrameMm": lift,
                "padFrameIntersectionVolumeMm3": pad_frame_intersection.volume(),
                "padFrameMinimumGapMm": frame.min_gap(pad_world, 10.0),
                "padWedgeIntersectionVolumeMm3": pad_wedge_intersection.volume(),
                "padWedgeMinimumGapMm": pad_world.min_gap(wedge_world, 5.0),
            })
            if pad_frame_intersection.volume() > 1e-7:
                raise RuntimeError("pad/frame positive-volume collision at stock %s wedge %s" % (stock, wedge_x))
            if pad_wedge_intersection.volume() > 1e-7:
                raise RuntimeError("pad/wedge positive-volume collision at stock %s wedge %s" % (stock, wedge_x))
    return results


def canonical(value):
    if isinstance(value, dict):
        return {k: canonical(value[k]) for k in sorted(value)}
    if isinstance(value, (list, tuple)):
        return [canonical(v) for v in value]
    if isinstance(value, (np.floating, float)):
        rounded = round(float(value), 6)
        return 0.0 if rounded == 0.0 else rounded
    if isinstance(value, (np.integer,)):
        return int(value)
    return value


def write_json(path, data):
    path.write_text(json.dumps(canonical(data), indent=2, allow_nan=False) + "\n")


def mesh_arrays(solid):
    mesh = solid.to_mesh()
    verts = np.ascontiguousarray(mesh.vert_properties[:, :3], dtype=np.float32)
    faces = np.ascontiguousarray(mesh.tri_verts, dtype=np.uint32)
    return verts, faces


def write_stl(path, solid, name):
    verts, faces = mesh_arrays(solid)
    header = name.encode("ascii", "replace")[:79]
    valid_faces = []
    for tri in faces:
        a, b, c = (verts[int(i)] for i in tri)
        norm = float(np.linalg.norm(np.cross(b - a, c - a)))
        if norm > 1e-10:
            valid_faces.append(tri)
    if len(valid_faces) != len(faces):
        # Boolean kernels can emit zero-area bookkeeping slivers along coplanar
        # union seams. They carry no surface or topology and are omitted here;
        # the written STL is still required to pass the strict manifold audit.
        print("omitted %d zero-area boolean seam triangles from %s" % (len(faces) - len(valid_faces), name))
    out = bytearray(header + b"\0" * (80 - len(header)))
    out += struct.pack("<I", len(valid_faces))
    for tri in valid_faces:
        a, b, c = (verts[int(i)] for i in tri)
        n = np.cross(b - a, c - a)
        norm = float(np.linalg.norm(n))
        n = n / norm
        values = []
        for value in list(n) + [coordinate for point in (a, b, c) for coordinate in point]:
            v = float(value)
            values.append(0.0 if abs(v) < 1e-12 else v)
        out += struct.pack("<12fH", *values, 0)
    payload = bytes(out)
    path.write_bytes(payload)
    return hashlib.sha256(payload).hexdigest(), len(payload), len(valid_faces), len(verts)


def signed_area_2d(points):
    return sum(
        x0 * y1 - x1 * y0
        for (x0, y0), (x1, y1) in zip(points, list(points[1:]) + [points[0]])
    ) / 2.0


def first_layer_metrics(mesh, zmin, layer_height):
    slice_z = zmin + min(0.05, layer_height / 4.0)
    section_path = mesh.section(plane_origin=[0.0, 0.0, slice_z], plane_normal=[0.0, 0.0, 1.0])
    if section_path is None or len(section_path.entities) == 0:
        return {"areaMm2": 0.0, "islandCount": 999, "sliceZMm": slice_z}

    loops = []
    for entity in section_path.entities:
        points = section_path.vertices[entity.points][:, :2]
        if len(points) < 4:
            continue
        pts = [(float(x), float(y)) for x, y in points]
        if abs(signed_area_2d(pts)) < 1e-8:
            continue
        loops.append((pts, Polygon(pts)))

    # Trimesh does not guarantee a consistent clockwise/counter-clockwise
    # orientation across all boolean kernels. Classify loops by containment
    # parity instead: even depth is a material outer boundary, odd depth is a hole.
    depths = []
    for index, (pts, poly) in enumerate(loops):
        probe = Point(pts[0])
        depth = 0
        for other_index, (_, other_poly) in enumerate(loops):
            if other_index != index and other_poly.covers(probe):
                depth += 1
        depths.append(depth)
    outers = [pts for (pts, _), depth in zip(loops, depths) if depth % 2 == 0]
    holes = [pts for (pts, _), depth in zip(loops, depths) if depth % 2 == 1]

    material_polygons = []
    hole_polygons = [(Polygon(points), points) for points in holes]
    for outer_points in outers:
        outer_poly = Polygon(outer_points)
        contained = []
        for hole_poly, hole_points in hole_polygons:
            if outer_poly.covers(Point(hole_points[0])):
                contained.append(hole_points)
        poly = Polygon(outer_points, contained)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if not poly.is_empty and poly.area > 1e-8:
            material_polygons.append(poly)

    if not material_polygons:
        return {"areaMm2": 0.0, "islandCount": 999, "sliceZMm": slice_z}
    unioned = unary_union(material_polygons)
    if unioned.geom_type == "Polygon":
        count = 1
        area = float(unioned.area)
    elif unioned.geom_type == "MultiPolygon":
        count = len(unioned.geoms)
        area = float(unioned.area)
    else:
        geoms = [g for g in getattr(unioned, "geoms", []) if g.geom_type in ("Polygon", "MultiPolygon")]
        count = sum(len(g.geoms) if g.geom_type == "MultiPolygon" else 1 for g in geoms)
        area = float(sum(g.area for g in geoms))
    return {"areaMm2": area, "islandCount": count, "sliceZMm": slice_z}


def inspect_printed_stl(path, layer_height):
    mesh = trimesh.load(str(path), force="mesh", process=True)
    if mesh.is_empty:
        raise RuntimeError(path.name + ": empty STL")
    zmin = float(mesh.bounds[0][2])
    normals = mesh.face_normals
    centroids = mesh.triangles_center
    areas = mesh.area_faces
    above_bed = centroids[:, 2] > zmin + 1e-5
    downward = (normals[:, 2] < -1e-6) & above_bed
    horizontal_downward = (normals[:, 2] < -0.999999) & above_bed
    unsupported_overhang = (normals[:, 2] < -(2.0 ** -0.5)) & above_bed
    bed_contact = (normals[:, 2] < -0.999999) & (centroids[:, 2] <= zmin + 1e-5)
    components = mesh.split(only_watertight=False)
    first = first_layer_metrics(mesh, zmin, layer_height)
    return {
        "shellCount": int(len(components)),
        "watertight": bool(mesh.is_watertight),
        "windingConsistent": bool(mesh.is_winding_consistent),
        "volumeMm3": float(mesh.volume),
        "surfaceAreaMm2": float(mesh.area),
        "zMinMm": zmin,
        "downwardFacingAreaAboveBedMm2": float(areas[downward].sum()) if len(areas) else 0.0,
        "unsupportedHorizontalUndersideAreaMm2": float(areas[horizontal_downward].sum()) if len(areas) else 0.0,
        "unsupportedOverhangAreaMm2": float(areas[unsupported_overhang].sum()) if len(areas) else 0.0,
        "bedContactAreaMm2": float(areas[bed_contact].sum()) if len(areas) else 0.0,
        "firstLayerAreaMm2": first["areaMm2"],
        "firstLayerIslandCount": first["islandCount"],
        "firstLayerSliceZMm": first["sliceZMm"],
        "bboxMm": {
            "min": [float(v) for v in mesh.bounds[0]],
            "max": [float(v) for v in mesh.bounds[1]],
            "size": [float(v) for v in (mesh.bounds[1] - mesh.bounds[0])],
        },
    }


def build_parts(params=PARAMS):
    return {
        "frame.stl": {
            "id": "l-frame-with-reference-fences",
            "use": build_frame_use(params),
            "print": normalize_to_print_bed(build_frame_use(params)),
        },
        "sliding_wedge_block.stl": {
            "id": "sliding-wedge-block-open-pad-slot",
            "use": build_wedge_use(params),
            "print": normalize_to_print_bed(build_wedge_use(params)),
        },
        "cam_lock_lever.stl": {
            "id": "eccentric-cam-lock-lever",
            "use": build_cam_use(params),
            "print": normalize_to_print_bed(build_cam_use(params)),
        },
        "clamp_pad.stl": {
            "id": "low-clearance-clamp-pad-flat-print",
            "use": build_pad_use(params),
            "print": pad_use_to_print(build_pad_use(params)),
        },
    }


def validate_print_metrics(file_name, metrics, params=PARAMS):
    problems = []
    if metrics["shellCount"] != 1:
        problems.append("shellCount != 1")
    if not metrics["watertight"] or not metrics["windingConsistent"]:
        problems.append("not watertight/winding-consistent")
    if metrics["volumeMm3"] <= 10.0:
        problems.append("volume too small")
    if abs(metrics["zMinMm"]) > 1e-5:
        problems.append("zmin is not zero")
    if metrics["unsupportedOverhangAreaMm2"] > 1e-6:
        problems.append("unsupported over-45-degree overhang area")
    if metrics["unsupportedHorizontalUndersideAreaMm2"] > 1e-6:
        problems.append("unsupported horizontal underside")
    if metrics["firstLayerIslandCount"] != 1:
        problems.append("first layer is not one connected island")
    if metrics["bedContactAreaMm2"] <= 1.0:
        problems.append("insufficient bed contact")
    if metrics["bboxMm"]["size"][0] > params["printer"]["bedX"] or metrics["bboxMm"]["size"][1] > params["printer"]["bedY"]:
        problems.append("exceeds print bed")
    if problems:
        raise RuntimeError(file_name + " print validation failed: " + ", ".join(problems))


def generate(output_dir, params=PARAMS):
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)
    parts = build_parts(params)
    probes = collision_probes(params)
    entries = {}
    for file_name in ("frame.stl", "sliding_wedge_block.stl", "cam_lock_lever.stl", "clamp_pad.stl"):
        part = parts[file_name]
        sha, byte_count, triangles, vertices = write_stl(out / file_name, part["print"], part["id"])
        metrics = inspect_printed_stl(out / file_name, params["printer"]["layerHeight"])
        validate_print_metrics(file_name, metrics, params)
        use_bbox = part["use"].bounding_box()
        entries[file_name] = {
            "id": part["id"],
            "sha256": sha,
            "bytes": byte_count,
            "triangles": triangles,
            "vertices": vertices,
            "useBboxMm": {
                "min": list(use_bbox[:3]),
                "max": list(use_bbox[3:]),
                "size": [use_bbox[i + 3] - use_bbox[i] for i in range(3)],
            },
            "printMetrics": metrics,
        }

    derived = {
        "camBoreClearanceMm": params["cam"]["boreDiameter"] - params["frame"]["pivotBossDiameter"],
        "camMinimumWallMm": params["cam"]["outerRadius"] - params["cam"]["boreDiameter"] / 2.0 - params["cam"]["eccentricity"],
        "camThrowMm": 2.0 * params["cam"]["eccentricity"],
        "channelClearancePerSideMm": (params["frame"]["channelWidth"] - params["wedge"]["width"]) / 2.0,
        "padSlotClearancePerSideMm": (params["wedge"]["slotWidth"] - params["pad"]["tongueWidth"]) / 2.0,
        "padToGuideRailClearancePerSideMm": params["frame"]["channelWidth"] / 2.0 - params["pad"]["faceWidth"] / 2.0,
        "padMinimumBaseClearanceMm": params["pad"]["minimumLiftAboveFrameMm"],
        "padInsertionEndClearanceMm": params["wedge"]["carriageDepth"] - (params["pad"]["tongueLength"] - params["pad"]["tongueEmbed"] - params["pad"]["nominalAxialClearanceMm"]),
        "wedgeTravelMm": params["wedge"]["travelMaxX"] - params["wedge"]["travelMinX"],
        "fenceOutlineMm": fence_outline(params),
    }

    dimensions = {
        "schema": "cornerclamp90-dimensions/v2",
        "units": "mm",
        "coordinateSystem": "right-handed millimetres; printable STL orientation has +Z upward and zmin=0",
        "generator": {
            "script": "cad/generate_cornerclamp.py",
            "geometryKernel": "manifold3d boolean union/subtraction",
            "deterministic": True,
        },
        "parameters": params,
        "boardThicknessRangeMm": [params["board"]["minThickness"], params["board"]["maxThickness"]],
        "padTravel": {
            "minimumLiftAboveFrameMm": params["pad"]["minimumLiftAboveFrameMm"],
            "maximumLiftAboveFrameMm": params["pad"]["maximumLiftAboveFrameMm"],
            "stockProbesMm": REQUIRED_STOCK_PROBES,
            "wedgeXProbesMm": WEDGE_X_PROBES,
            "orientation": "pad tongue slides in the open-top vertical wedge slot; no detent action is claimed",
        },
        "derived": derived,
        "collisionProbes": probes,
        "printContract": {
            "singleShell": True,
            "watertightManifold": True,
            "zMinMm": 0.0,
            "unsupportedHorizontalUndersideAreaMm2": 0.0,
            "unsupportedOverhangAreaMm2": 0.0,
            "firstLayerIslandCount": 1,
            "supportMaterialRequired": False,
        },
        "parts": entries,
        "artifacts": {name: data["sha256"] for name, data in entries.items()},
    }

    manifest = {
        "schemaVersion": params["schemaVersion"],
        "generatedBy": "CornerClamp 90 manifold3d boolean generator",
        "units": params["units"],
        "deterministic": True,
        "parameters": params,
        "derived": derived,
        "parts": [
            {
                "file": file_name,
                "bytes": data["bytes"],
                "sha256": data["sha256"],
                "triangles": data["triangles"],
                "vertices": data["vertices"],
                "bounds": data["printMetrics"]["bboxMm"],
            }
            for file_name, data in entries.items()
        ],
    }
    write_json(out / "dimensions.json", dimensions)
    write_json(out / "manifest.json", manifest)
    print("generated %d boolean single-shell STL parts in %s" % (len(entries), out))
    for file_name, data in entries.items():
        print("%s: %d triangles, sha256 %s" % (file_name, data["triangles"], data["sha256"]))
    return dimensions


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", default=str(ROOT / "dist"))
    args = parser.parse_args()
    generate(args.output_dir)


if __name__ == "__main__":
    main()
