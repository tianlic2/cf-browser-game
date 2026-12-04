// Inward-facing runs of skinned steel on the upper tiers of this BSP. A run
// spans several brush cells, but is one container with one set of markings.
export const upperRuns=[
  [-11.52,-21.53,-12.02,3.05,6.07,0x98acaf],
  [-11.52,17.01,26.52,3.05,6.10,0xb78368],
  [-11.52,-19.94,-10.43,6.07,9.12,0xad7362],
  [-11.52,-5.68,3.83,6.17,9.02,0x79959a],
  [11.74,3.80,10.14,3.05,6.10,0x839689],
  [11.74,-2.54,6.97,6.17,9.02,0xabb1a6],
  [11.74,11.20,20.71,6.12,9.17,0x738d9d],
];

// Footprints of the six continuous lower-tier steel loads, measured on the
// imported brush faces. Paint travels around each unit onto its actual doors.
export const workingContainers = [
  { x0:-14.68, x1:-11.51, z0:-24.70, z1:-15.19, color:0x728a94 },
  { x0:-14.68, x1:-11.51, z0:26.55, z1:36.06, color:0x70958b },
  { x0:11.73, x1:14.90, z0:-37.37, z1:-27.87, color:0xa6aba2 },
  { x0:11.73, x1:14.90, z0:-8.85, z1:-2.54, color:0x7a8a90 },
  { x0:-2.00, x1:7.51, z0:-28.66, z1:-25.49, color:0x668884 },
  { x0:-4.94, x1:4.57, z0:-18.36, z1:-15.19, color:0xad7662 },
];
