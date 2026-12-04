// CornerClamp 90 — parametric OpenSCAD reference model
// Units: millimeters. No external libraries are required.

part = "assembly"; // ["assembly", "frame", "sliding_wedge_block", "cam_lock_lever", "clamp_pad"]
board_min_thickness = 10;
board_max_thickness = 30;
printer_bed_x = 180;
printer_bed_y = 180;
min_wall = 2.4;

frame_arm_length = 132;
frame_arm_width = 36;
base_thickness = 6;
fence_inner_x = 36;
fence_inner_y = 36;
fence_width = 9;
fence_height = 15;
fence_start = 44;
chamfer_leg = 8;
rail_length = 74;
rail_start = 48;
rail_width = 3;
rail_height = 3;
channel_center = 18;
channel_width = 12;
pivot_boss_diameter = 6;
pivot_boss_height = 9;
x_pivot = [126, 18];
y_pivot = [18, 126];

wedge_body_length = 38;
wedge_nose_length = 12;
wedge_width = 11.6;
wedge_base_height = 6;
wedge_body_height = 26;
wedge_cheek_height = 33.6;
wedge_cheek_width = 2.8;
wedge_carriage_depth = 10;
wedge_slot_width = 6;
wedge_slot_bottom_z = 6;
wedge_slot_top_z = 30;
wedge_rear_ramp_height = 20;

pad_face_width = 24;
pad_face_height = 20;
pad_face_thickness = 4;
pad_tongue_length = 9.2;
pad_tongue_embed = 0.8;
pad_tongue_width = 5.6;
pad_tongue_thickness = 4;
pad_leaf_width = 4;
pad_leaf_thickness = 2.5;

cam_bore_diameter = 6.4;
cam_outer_radius = 11;
cam_eccentricity = 3.5;
cam_thickness = 8;
cam_handle_length = 48;
cam_handle_width = 10;
cam_grip_radius = 5;

$fn = 64;
eps = 0.02;

module l_base() {
  linear_extrude(height=base_thickness)
    polygon([
      [0,0], [frame_arm_length,0], [frame_arm_length,frame_arm_width],
      [frame_arm_width,frame_arm_width], [frame_arm_width,frame_arm_length], [0,frame_arm_length]
    ]);
}

module reference_fence() {
  outer = min(fence_inner_x, fence_inner_y) - fence_width;
  translate([0,0,base_thickness])
    linear_extrude(height=fence_height)
      polygon([
        [outer,outer], [frame_arm_length,outer], [frame_arm_length,fence_inner_y],
        [fence_start,fence_inner_y], [fence_inner_x,fence_start],
        [fence_inner_x,frame_arm_length], [outer,frame_arm_length]
      ]);
}

module guide_rails() {
  rail_center = rail_start + rail_length/2;
  rail_offset = channel_width/2 + rail_width/2;
  z = base_thickness + rail_height/2;
  for (side=[-1,1]) {
    translate([rail_center, channel_center + side*rail_offset, z])
      cube([rail_length,rail_width,rail_height], center=true);
    translate([channel_center + side*rail_offset, rail_center, z])
      cube([rail_width,rail_length,rail_height], center=true);
  }
}

module pivot_bosses() {
  for (p=[x_pivot,y_pivot])
    translate([p[0],p[1],base_thickness])
      cylinder(d=pivot_boss_diameter,h=pivot_boss_height);
}

module frame() {
  union() {
    l_base();
    reference_fence();
    guide_rails();
    pivot_bosses();
    for (x=[58,92]) {
      translate([x-6,28,base_thickness]) cube([12,3,8]);
      translate([28,x-6,base_thickness]) cube([3,12,8]);
    }
  }
}

module pad_slot_side_cheeks() {
  cheek_y = wedge_slot_width/2 + wedge_cheek_width/2;
  cheek_height = wedge_cheek_height - wedge_base_height;
  for (side=[-1,1]) {
    translate([wedge_carriage_depth/2, side*cheek_y, wedge_base_height + cheek_height/2])
      cube([wedge_carriage_depth, wedge_cheek_width, cheek_height], center=true);
  }
}

module sliding_wedge_block() {
  union() {
    translate([wedge_body_length/2,0,wedge_base_height/2])
      cube([wedge_body_length,wedge_width,wedge_base_height], center=true);
    translate([wedge_carriage_depth + (wedge_body_length-wedge_carriage_depth)/2 + 0.1,0,wedge_base_height + (wedge_body_height-wedge_base_height)/2])
      cube([wedge_body_length-wedge_carriage_depth+0.4,wedge_width,wedge_body_height-wedge_base_height], center=true);
    translate([wedge_body_length-0.2,wedge_width/2,0])
      rotate([90,0,0])
        linear_extrude(height=wedge_width)
          polygon([[0,wedge_base_height],[wedge_nose_length+0.2,wedge_base_height],[0,wedge_rear_ramp_height]]);
    translate([wedge_body_length-7.8,0,wedge_body_height+1.5])
      cube([16,wedge_width,3], center=true);
    // Continuous vertical pad slot. Height positioning is friction/detent indexed in use.
    pad_slot_side_cheeks();
    translate([wedge_carriage_depth/2,0,wedge_cheek_height-1.2])
      cube([wedge_carriage_depth,wedge_width,3], center=true);
  }
}

module clamp_pad() {
  union() {
    translate([pad_face_thickness/2,0,pad_face_height/2])
      cube([pad_face_thickness,pad_face_width,pad_face_height], center=true);
    translate([pad_face_thickness+pad_tongue_length/2-pad_tongue_embed,0,pad_face_height/2])
      cube([pad_tongue_length,pad_tongue_width,pad_tongue_thickness], center=true);
    translate([pad_face_thickness+pad_tongue_length*0.36,0,pad_face_height/2+pad_tongue_thickness/2+pad_leaf_thickness/2-0.2])
      cube([pad_tongue_length*0.72,pad_leaf_width,pad_leaf_thickness], center=true);
    for (side=[-1,1]) {
      translate([1.5,side*(pad_face_width/2-2.5),pad_face_height/2])
        cube([3,5,10], center=true);
    }
  }
}

module eccentric_cam_profile() {
  // Constant-radius outer lobe whose circular pivot bore is offset by cam_eccentricity.
  difference() {
    translate([cam_eccentricity,0,0]) cylinder(r=cam_outer_radius,h=cam_thickness);
    translate([0,0,-eps]) cylinder(d=cam_bore_diameter,h=cam_thickness+2*eps);
  }
}

module cam_lock_lever() {
  union() {
    eccentric_cam_profile();
    translate([cam_eccentricity+cam_outer_radius-2,-cam_handle_width/2,0])
      cube([cam_handle_length,cam_handle_width,cam_thickness]);
    translate([cam_eccentricity+cam_outer_radius+cam_handle_length-2.3,0,0])
      cylinder(r=cam_grip_radius,h=cam_thickness);
  }
}

module assembly() {
  color("#d9a441") frame();
  // Print two each of the wedge, cam, and pad. These illustrative positions show use on both axes.
  color("#4f86c6") translate([66,channel_center,base_thickness]) sliding_wedge_block();
  color("#4f86c6") translate([channel_center,66,base_thickness]) rotate([0,0,90]) sliding_wedge_block();
  color("#c65050") translate([x_pivot[0],x_pivot[1],base_thickness]) cam_lock_lever();
  color("#c65050") translate([y_pivot[0],y_pivot[1],base_thickness]) rotate([0,0,90]) cam_lock_lever();
  color("#66aa66") translate([62,channel_center,base_thickness+9]) clamp_pad();
  color("#66aa66") translate([channel_center,62,base_thickness+9]) rotate([0,0,90]) clamp_pad();
}

if (part == "frame") frame();
else if (part == "sliding_wedge_block") sliding_wedge_block();
else if (part == "cam_lock_lever") cam_lock_lever();
else if (part == "clamp_pad") clamp_pad();
else assembly();
