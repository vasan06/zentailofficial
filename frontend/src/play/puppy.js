import * as T from "three";
import { group } from "./shapes";

const cream = "#fff3df";
const honey = "#eb8537";
const soft = T.MathUtils.smoothstep;
const fur = new T.Color(cream);
const orange = new T.Color(honey);

export function puppy(parent, s) {
  const { sculpt, oval, line, mesh, shadow } = s;
  const dog = group(parent, 0, 0, -0.13);
  dog.userData.action = "pet";
  shadow(parent, 0, -0.08, 1.48, 1.35, 0.43);
  const chest = group(dog, 0, 0.88, 0);
  const head = group(dog, 0, 1.92, 0.11);
  const tail = group(dog, 0.27, 0.43, -0.52);
  const tongue = group(head, 0, -0.376, 0.93);
  const eyes = [],
    ears = [];
  const coffee = new T.MeshStandardMaterial({
    color: "#341d1e",
    roughness: 0.46,
  });
  const gloss = new T.MeshStandardMaterial({
    color: "#1a1217",
    roughness: 0.28,
  });
  const gleam = new T.MeshBasicMaterial({ color: "#fffef7" });

  sculpt(
    chest,
    [0.78, 0.84, 0.7],
    (v) => {
      v.x *= 1 - 0.17 * v.y;
      return orange.clone().lerp(fur, soft(v.z, 0.42, 0.56));
    },
    64,
  );

  // A broad lower face, creamy cheeks and the white blaze between the eyes.
  sculpt(
    head,
    [1.08, 0.9, 0.857],
    (v) => {
      const { x, y, z } = v;
      v.x *= 1 - 0.13 * y;
      v.z *= 1 - 0.05 * y;
      const bib =
        1 - soft(y, -0.33 + Math.abs(x) * 0.16, -0.28 + Math.abs(x) * 0.16);
      const blaze = 0.105 + 0.23 * Math.pow(y - 0.42, 2);
      const mark = 1 - soft(Math.abs(x), blaze - 0.021, blaze + 0.02);
      const color = new T.Color("#d96e25").lerp(
        new T.Color("#ffab51"),
        0.46 + 0.41 * y + 0.16 * z,
      );
      return color.lerp(fur, Math.max(bib, mark * soft(z, -0.25, 0.2)));
    },
    128,
  );

  for (const side of [-1, 1]) {
    const haunch = oval(
      dog,
      honey,
      side * 0.574,
      0.412,
      -0.155,
      0.38,
      0.428,
      0.54,
    );
    haunch.rotation.z = -side * 0.22;
    oval(dog, cream, side * 0.73, 0.16, 0.197, 0.239, 0.166, 0.32);
    const arm = sculpt(dog, [0.237, 0.536, 0.256], (v) =>
      orange.clone().lerp(fur, 1 - soft(v.y, -0.36, -0.25)),
    );
    arm.position.set(side * 0.386, 0.642, 0.523);
    arm.rotation.x = -0.26;
    const paw = group(dog, side * 0.386, 0.204, 0.74);
    oval(paw, cream, 0, 0, 0, 0.305, 0.222, 0.337);
    for (const toe of [-1, 0, 1])
      oval(
        paw,
        cream,
        toe * 0.15,
        -0.018,
        0.17 - Math.abs(toe) * 0.032,
        0.125,
        0.17,
        0.197,
      );
    shadow(parent, side * 0.386, 0.648, 0.46, 0.49, 0.37);
    shadow(parent, side * 0.764, 0.08, 0.495, 0.456, 0.31);

    // Slightly cupped ears with two rings of colour on the inside.
    const ear = group(head, side * 0.665, 0.37, -0.074);
    const pinna = sculpt(
      ear,
      [0.443, 0.695, 0.231],
      (v) => {
        const { x, y, z } = v;
        v.x *= 1 - 0.43 * y;
        v.z = z - 0.47 * soft(z, 0.53, 1);
        const border = orange.clone().lerp(fur, soft(z, 0.46, 0.66));
        const inner = new T.Color("#df776b").lerp(
          new T.Color("#ffb4a0"),
          0.53 + 0.45 * y,
        );
        return border.lerp(inner, soft(z, 0.636, 0.71));
      },
      72,
    );
    pinna.position.y = 0.36;
    ear.rotation.y = -side * 0.11;
    ears.push({ node: ear, side });

    // The pupil, iris and catchlights sit in the same pivot as the eyelid.
    const eye = group(head, side * 0.444, 0.095, 0.756);
    eye.rotation.y = side * 0.31;
    eye.rotation.x = -0.082;
    oval(eye, "#7c3a18", 0, 0.011, -0.01, 0.207, 0.224, 0.11);
    oval(eye, cream, 0, 0, 0, 0.205, 0.207, 0.105);
    const iris = group(eye, -side * 0.021, 0.009, 0.035);
    oval(iris, coffee, 0, 0, 0, 0.178, 0.192, 0.117);
    oval(iris, "#8f461f", 0, -0.026, 0.015, 0.162, 0.164, 0.115);
    oval(iris, gloss, 0, 0.017, 0.047, 0.145, 0.151, 0.11);
    oval(iris, gleam, -0.049, 0.086, 0.136, 0.043);
    oval(iris, gleam, 0.084, -0.049, 0.125, 0.016);
    oval(
      head,
      "#ffe1ae",
      side * 0.49,
      0.386,
      0.63,
      0.106,
      0.048,
      0.063,
    ).rotation.z = -side * 0.145;
    eyes.push({ eye, iris, side });
    oval(head, "#fff0d9", side * 0.603, -0.257, 0.565, 0.338, 0.24, 0.19);
    oval(
      head,
      "#ffb69b",
      side * 0.622,
      -0.196,
      0.749,
      0.093,
      0.045,
      0.019,
    ).rotation.y = side * 0.27;
  }

  // Smile and tongue come forward from under two plump whisker pads.
  oval(head, "#4d2022", 0, -0.361, 0.786, 0.307, 0.25, 0.127);
  oval(tongue, "#ef7382", 0, -0.137, 0.02, 0.176, 0.193, 0.089).rotation.x =
    -0.47;
  line(
    tongue,
    "#ce5568",
    [
      [0, -0.103, 0.102],
      [0, -0.158, 0.129],
      [0, -0.215, 0.145],
    ],
    0.008,
  );
  for (const side of [-1, 1]) {
    line(
      head,
      coffee,
      [
        [side * 0.168, -0.333, 0.872],
        [side * 0.32, -0.321, 0.829],
        [side * 0.427, -0.25, 0.775],
      ],
      0.029,
    );
    oval(
      head,
      cream,
      side * 0.18,
      -0.168,
      0.797,
      0.307,
      0.218,
      0.236,
    ).rotation.z = side * 0.205;
    for (const [x, y, z] of [
      [0.25, -0.19, 1.027],
      [0.317, -0.167, 1.013],
      [0.31, -0.235, 0.997],
    ])
      oval(head, "#b67a5d", side * x, y, z, 0.016);
  }
  const nose = sculpt(head, [0.223, 0.145, 0.151], (v) => {
    v.x *= 1 + 0.25 * v.y;
    return new T.Color("#24171a").lerp(
      new T.Color("#5f3932"),
      soft(v.y, -0.1, 1),
    );
  });
  nose.position.set(0, -0.031, 1.012);
  for (const side of [-1, 1])
    oval(head, "#201319", side * 0.103, -0.062, 1.14, 0.043, 0.029, 0.015);
  oval(head, "#bd8d7d", -0.049, 0.051, 1.13, 0.046, 0.016, 0.009);

  // Soft tip and curved plume, with the pivot at the base of the tail.
  const plume = sculpt(tail, [0.24, 0.622, 0.25], (v) => {
    v.x -= 0.68 * v.y ** 2;
    v.x *= 1 + 0.17 * v.y;
    return orange.clone().lerp(fur, soft(v.y, 0.285, 0.365));
  });
  plume.position.y = 0.55;
  tail.rotation.z = -1.14;
  bandana(chest, { oval, mesh, line });

  return { dog, head, chest, tail, tongue, eyes, ears };
}

function bandana(chest, { oval, mesh, line }) {
  const green = "#008e86";
  const scarf = group(chest, 0, 0.276, 0.005);
  const ring = mesh(scarf, new T.TorusGeometry(0.677, 0.097, 14, 60), green);
  ring.rotation.x = Math.PI * 0.5 - 0.116;
  const bib = group(scarf, 0, -0.056, 0.704);
  bib.rotation.x = -0.246;
  const pattern = new T.Shape();
  pattern.moveTo(-0.454, 0);
  pattern.quadraticCurveTo(0, -0.144, 0.454, 0);
  pattern.quadraticCurveTo(0.425, -0.076, 0.063, -0.421);
  pattern.quadraticCurveTo(0, -0.485, -0.063, -0.421);
  pattern.quadraticCurveTo(-0.425, -0.076, -0.454, 0);
  const cloth = new T.ExtrudeGeometry(pattern, {
    depth: 0.047,
    bevelThickness: 0.03,
    bevelSize: 0.026,
    bevelSegments: 4,
  });
  mesh(bib, cloth, green);
  line(
    bib,
    "#64cec2",
    [
      [-0.349, -0.106, 0.078],
      [0, -0.424, 0.078],
      [0.349, -0.106, 0.078],
    ],
    0.007,
  );
  const stitch = group(bib, 0, -0.25, 0.08);
  oval(stitch, cream, 0, -0.02, 0, 0.066, 0.043, 0.012);
  for (const side of [-1, 1]) {
    oval(stitch, cream, side * 0.029, 0.062, 0, 0.022, 0.031, 0.012);
    oval(stitch, cream, side * 0.077, 0.026, 0, 0.022, 0.031, 0.012);
  }
  const knot = group(scarf, -0.521, -0.06, 0.546);
  oval(knot, green, 0, 0, 0, 0.139, 0.12, 0.133);
  oval(knot, green, -0.11, -0.162, 0.03, 0.083, 0.185, 0.058).rotation.z =
    -0.49;
  oval(knot, green, -0.189, -0.02, -0.053, 0.189, 0.091, 0.063).rotation.z =
    0.215;
}
