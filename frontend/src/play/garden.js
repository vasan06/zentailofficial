import * as T from "three";
import { group } from "./shapes";

const turn = Math.PI * 2;

export function garden(root, s) {
  const { spun, oval, line, mesh, shadow } = s;
  const garden = group(root);
  const grass = spun(garden, "#adcf65", [
    [0, -0.176],
    [2.61, -0.176],
    [2.69, -0.117],
    [2.701, -0.09],
    [2.69, -0.056],
    [2.652, -0.018],
    [2.598, 0],
    [0, 0],
  ]);
  grass.castShadow = false;
  spun(garden, "#d39050", [
    [0, -0.361],
    [2.5, -0.361],
    [2.585, -0.329],
    [2.616, -0.286],
    [2.63, -0.141],
    [2.59, -0.13],
    [0, -0.13],
  ]);
  spun(garden, "#f5c27d", [
    [2.62, -0.269],
    [2.633, -0.254],
    [2.637, -0.22],
    [2.632, -0.215],
    [2.621, -0.206],
  ]);
  shadow(root, 0, 0, 3.16, 2.98, 0.36, -0.445);
  shadow(root, 0, 0, 3.69, 3.27, 0.12, -0.445);
  // Small plantings around the edge leave the foreground clear for play.
  for (const [x, z, h, color] of [
    [-2.1, -0.74, 0.61, "#fffdee"],
    [-1.92, -1.25, 0.38, "#ff997a"],
    [1.94, -0.56, 0.56, "#fff7e4"],
    [2.25, -0.04, 0.32, "#fffdf4"],
    [1.52, -1.56, 0.39, "#ffd575"],
    [-0.78, -2.13, 0.37, "#fff7e4"],
  ]) {
    const flower = group(garden, x, 0, z);
    flower.rotation.z = -0.14 * x;
    oval(flower, "#60934e", 0, h / 2, 0, 0.025, h / 2, 0.021);
    const petals = group(flower, 0, h, 0);
    petals.rotation.x = -0.44;
    petals.rotation.y = -0.14 * x;
    petals.scale.setScalar(0.7 + h * 0.52);
    for (let i = 0; i < 6; i++) {
      const a = (i * turn) / 6;
      oval(
        petals,
        color,
        0.119 * Math.sin(a),
        0.119 * Math.cos(a),
        0,
        0.073,
        0.111,
        0.04,
      ).rotation.z = -a;
    }
    oval(petals, "#ffb031", 0, 0, 0.03, 0.088, 0.088, 0.061);
    for (const side of [-1, 1]) {
      oval(
        flower,
        "#548e45",
        side * 0.091,
        0.122,
        0,
        0.067,
        0.163,
        0.04,
      ).rotation.z = -side * 0.78;
    }
    shadow(garden, x, z, 0.36, 0.25, 0.21);
  }
  for (const [x, z] of [
    [-2.21, 0.26],
    [-2, 1.16],
    [-1, -1.8],
    [2.21, 0.84],
    [0.64, -2.27],
    [0.7, 1.954],
    [-0.48, 2.176],
    [1.19, -2.04],
    [-2.3, -0.29],
  ]) {
    for (const i of [-1, 0, 1])
      oval(
        garden,
        i === 0 ? "#6a9a45" : "#7eb148",
        x + i * 0.058,
        0.077,
        z,
        0.038,
        i === 0 ? 0.124 : 0.098,
        0.032,
      ).rotation.z = -i * 0.58;
  }

  const bowl = group(root, -1.61, 0, 0.407);
  bowl.userData.action = "water";
  shadow(bowl, 0, 0, 0.695, 0.68, 0.49);
  spun(bowl, "#158b87", [
    [0, 0],
    [0.496, 0],
    [0.524, 0.016],
    [0.524, 0.06],
    [0.428, 0.293],
    [0.421, 0.308],
    [0.408, 0.32],
    [0.366, 0.306],
    [0.352, 0.281],
    [0.334, 0.086],
    [0, 0.067],
  ]);
  spun(bowl, "#ecf6d7", [
    [0.436, 0.272],
    [0.43, 0.307],
    [0.416, 0.326],
    [0.391, 0.335],
    [0.368, 0.328],
    [0.356, 0.31],
    [0.352, 0.27],
  ]);
  const water = mesh(
    bowl,
    new T.CylinderGeometry(0.349, 0.336, 0.052, 40),
    new T.MeshStandardMaterial({ color: "#65ddef", roughness: 0.29 }),
    0,
    0.156,
    0,
  );
  const ripple = mesh(
    water,
    new T.TorusGeometry(0.259, 0.012, 8, 32),
    "#dcffff",
    0,
    0.03,
    0,
  );
  ripple.rotation.x = Math.PI * 0.5;
  const drops = Array.from({ length: 7 }, () =>
    oval(bowl, "#68cbe8", 0, 0, 0, 0.061, 0.102, 0.061),
  );
  const ball = group(root, 1.51, 0.301, 1.37);
  ball.userData.action = "toss";
  const ballShadow = shadow(
    root,
    ball.position.x,
    ball.position.z,
    0.48,
    0.5,
    0.42,
  );
  oval(ball, "#ff6739", 0, 0, 0, 0.302);
  const seam = Array.from({ length: 64 }, (_, i) => {
    const a = (i * turn) / 64;
    const phi = 0.73 * Math.sin(2 * a + 0.44);
    return [
      0.302 * Math.cos(a) * Math.cos(phi),
      0.302 * Math.sin(phi),
      0.302 * Math.sin(a) * Math.cos(phi),
    ];
  });
  line(ball, "#fff5dd", seam, 0.015, true);
  ball.rotation.x = 0.39;
  const hearts = [];
  const heartShape = new T.Shape();
  heartShape.moveTo(0, -0.103);
  heartShape.bezierCurveTo(-0.252, 0.063, -0.065, 0.167, 0, 0.065);
  heartShape.bezierCurveTo(0.065, 0.167, 0.252, 0.063, 0, -0.103);
  const charm = new T.ExtrudeGeometry(heartShape, {
    depth: 0.026,
    bevelSize: 0.013,
    bevelThickness: 0.017,
    bevelSegments: 4,
  });
  for (let i = 0; i < 3; i++) hearts.push(mesh(root, charm, "#ff5d53"));
  return { bowl, water, ripple, drops, ball, ballShadow, hearts };
}
