import * as T from "three";

// Metres in miniature. Y is up and the animal's nose points along +Z.
export function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

export function palette() {
  const paints = new Map();
  const sphere = new T.SphereGeometry(1, 28, 18);
  const small = new T.SphereGeometry(1, 14, 10);
  const gradient = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
  });
  function mesh(parent, geometry, color, x = 0, y = 0, z = 0) {
    if (typeof color === "string" && !paints.has(color))
      paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.77 }));
    const shape = new T.Mesh(geometry, paints.get(color) || color);
    shape.position.set(x, y, z);
    shape.castShadow = shape.receiveShadow = true;
    parent.add(shape);
    return shape;
  }
  function oval(parent, color, x, y, z, width, height = width, depth = width) {
    const shape = mesh(
      parent,
      Math.max(width, height, depth) < 0.14 ? small : sphere,
      color,
      x,
      y,
      z,
    );
    shape.scale.set(width, height, depth);
    return shape;
  }
  function sculpt(parent, size, sculptVertex, detail = 40) {
    const geometry = new T.SphereGeometry(1, detail, detail / 2);
    const positions = geometry.attributes.position;
    const colors = new T.BufferAttribute(
      new Float32Array(positions.count * 3),
      3,
    );
    const vertex = new T.Vector3();
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i);
      const color = sculptVertex(vertex);
      positions.setXYZ(
        i,
        vertex.x * size[0],
        vertex.y * size[1],
        vertex.z * size[2],
      );
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    geometry.setAttribute("color", colors);
    geometry.computeVertexNormals();
    return mesh(parent, geometry, gradient);
  }
  function line(parent, color, points, radius, closed = false) {
    const path = new T.CatmullRomCurve3(
      points.map((point) => new T.Vector3(...point)),
      closed,
    );
    return mesh(
      parent,
      new T.TubeGeometry(path, Math.max(14, points.length), radius, 8, closed),
      color,
    );
  }
  function spun(parent, color, profile) {
    return mesh(
      parent,
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        80,
      ),
      color,
    );
  }
  // A soft contact gradient anchors the little objects even at a grazing angle.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  falloff.addColorStop(0, "#fff");
  falloff.addColorStop(0.4, "#ffffff99");
  falloff.addColorStop(1, "#ffffff00");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new T.CanvasTexture(canvas);
  const plane = new T.PlaneGeometry(2, 2);
  function shadow(parent, x, z, w, d, opacity, y = 0.012) {
    const material = new T.MeshBasicMaterial({
      color: "#304332",
      map: texture,
      transparent: true,
      depthWrite: false,
      opacity,
    });
    const shape = mesh(parent, plane, material, x, y, z);
    shape.scale.set(w, d, 1);
    shape.rotation.x = -Math.PI / 2;
    shape.castShadow = shape.receiveShadow = false;
    return shape;
  }
  return { mesh, oval, sculpt, line, spun, shadow };
}
