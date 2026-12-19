// Row-major, view-root metres at idle_0(0) -> [muzzle to butt, top to
// bottom, signed depth]. Bake once before animating; never project from the
// camera, or the inlay will slide across the magazine during reloads.
//
// Calibration: take each gun vertex (no hands or stowed M4 suppressor) into
// the receiver bone's frame, then normalise its three extents to unit size
// and centre depth. Bones 4/4/48 use -X,-Z,Y, Barrett 1 uses Z,-Y,X.
// For the axe use the shaft axis and cutting edge in the blade plane.
const frames = {
  cfv_m4a1: [
     .00000387, -.06962050, 2.27993855, 1.05245107,
    -.00000453,-6.95380209, -.21234199,-.11042086,
    27.34033375,-.00001719,-.00004772,-2.91221533,
  ],
  cfv_deagle: [
    -.01568585,-.01221807, 3.26445667, 2.05982345,
     .09214190,-5.69143799,-.02085876,-.42653574,
    26.19250281,.42357733, .12744059,-4.35796350,
  ],
  ak: [
     .14085476,-.12298560, 1.00246965, 1.07872851,
    -.05769008,-3.38805470,-.40754909,-.52629178,
    18.44080836,-.00228625,-2.59135698,-4.51859619,
  ],
  barrett: [
    -.11403046,-.09335815, 1.78702692, .99998583,
     .01445509,-6.59359989,-.34354154,-.12241871,
    8.37017848,-.00945235, .53360856, .62004215,
  ],
  knife: [
     .69533473,-1.40355445,-.42014028, .46849158,
    3.31932016, 1.65399203,-.03196390, .41623103,
    3.76500955,-6.98448847,29.56405853,-.22178502,
  ],
};

export function project(id, x, y, z) {
  return projectFrame(frames[id], x, y, z);
}

export function projectFrame(m, x, y, z) {
  return [
    m[0]*x + m[1]*y + m[2]*z + m[3],
    m[4]*x + m[5]*y + m[6]*z + m[7],
    m[8]*x + m[9]*y + m[10]*z + m[11],
  ];
}
