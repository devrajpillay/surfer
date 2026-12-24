// Lower-detail competition models keep the field cheap to render on mobile.
function makeOpponent(r, ski) {
  const kit = hex(r.paint),
    skin = hex([0xc98254, 0x985237, 0xe79c6b, 0x9a6244, 0xd58963][r.id]);
  const g = new Shape();
  const oval = (p, rad, c) => g.ell(p, rad, c, identity, 6, 10);
  const bone = (a, b, w, u, c) => g.tube(a, b, w, u, c, 8);
  if (ski) {
    oval([0, 0.16, 0], [0.59, 0.32, 1.57], night);
    oval([0, 0.33, -0.03], [0.597, 0.224, 1.53], kit);
    oval([0, 0.48, -0.62], [0.463, 0.354, 0.96], kit);
    oval([0, 0.58, -0.44], [0.35, 0.27, 1.11], carbon);
    oval([0, 0.69, 0.44], [0.28, 0.237, 0.851], night);
    g.box([0, 0.29, 1.19], [0.88, 0.25, 0.42], kit);
    g.box([0, 0.24, 1.404], [0.87, 0.08, 0.032], night);
    g.box([0, 0.346, 1.41], [0.53, 0.041, 0.019], hex(0xff3c15));
    bone([0, 0.61, -0.6], [0, 1.15, -0.38], 0.207, 0.088, carbon);
    bone([-0.45, 1.15, -0.38], [0.45, 1.15, -0.38], 0.033, 0.033, night);
    bone([0, 0.12, 1.25], [0, 0.12, 1.53], 0.18, 0.135, carbon);
    oval([0, 0.12, 1.52], [0.13, 0.13, 0.01], night);
  } else {
    oval([0, 0.065, 0], [0.311, 0.048, 1.13], kit);
    oval([0, 0.092, 0.3], [0.2, 0.03, 0.72], carbon);
  }
  const craft = g.finish(),
    body = new Shape();
  const ell = (p, r, c) => body.ell(p, r, c, identity, 6, 9);
  const limb = (a, b, r, s, c) => body.tube(a, b, r, s, c, 7);
  const pelvis = ski ? [0, 1, 0.33] : [0, 0.744, 0.03];
  const chest = ski ? [0, 1.44, 0.073] : [0.08, 1.18, -0.14];
  const head = ski ? [0, 1.661, -0.055] : [0.079, 1.416, -0.19];
  ell(pelvis, [0.192, 0.16, 0.172], carbon);
  limb(pelvis, chest, 0.136, 0.21, night);
  limb(blend(pelvis, chest, 0.25), chest, 0.149, 0.221, kit);
  ell(chest, [0.239, 0.124, 0.148], kit);
  limb(chest, head, 0.097, 0.081, skin);
  ell(head, [0.133, 0.155, 0.15], night);
  ell(add(head, [0, 0.042, 0.014]), [0.141, 0.13, 0.147], kit);
  ell(add(head, [0, 0.006, -0.086]), [0.14, 0.072, 0.086], carbon);
  for (const s of [-1, 1]) {
    const hip = add(pelvis, [s * 0.099, 0, ski ? 0 : s * 0.107]),
      knee = ski ? [s * 0.37, 0.818, -0.082] : [0.205, 0.418, s * 0.33 - 0.1],
      foot = ski ? [s * 0.369, 0.47, 0.09] : [0.025, 0.172, s * 0.337];
    limb(hip, knee, 0.115, 0.08, carbon);
    ell(knee, [0.081, 0.086, 0.08], night);
    limb(knee, foot, 0.078, 0.042, skin);
    ell(foot, [0.06, 0.056, 0.123], carbon);
    const shoulder = add(chest, [s * 0.198, 0.003, 0]),
      elbow = ski ? [s * 0.36, 1.179, 0.019] : [s * 0.414, 1.041, s * 0.145],
      hand = ski ? [s * 0.354, 1.151, -0.37] : [s * 0.59, 1.03, s * 0.283 - 0.126];
    ell(shoulder, [0.091, 0.095, 0.11], kit);
    limb(shoulder, elbow, 0.077, 0.053, skin);
    limb(elbow, hand, 0.059, 0.039, skin);
    ell(hand, [0.05, 0.06, 0.075], night);
    const mid = add(chest, [0.13 * s, -0.096, 0.204]);
    limb(add(mid, [0, 0.144, -0.065]), add(mid, [0, -0.182, 0.038]), 0.026, 0.018, carbon);
  }
  return { body: body.finish(), craft };
}
function buoyMesh(checker) {
  const g = new Shape();
  g.ell(O, [0.56, 0.69, 0.56], hex(0xff5229), identity, 6, 10);
  g.tube([0, 0.13, 0], [0, 0.245, 0], 0.565, 0.54, chalk, 10);
  g.tube([0, 0.38, 0], [0, checker ? 3.1 : 2.32, 0], 0.053, 0.038, carbon);
  if (checker) {
    for (let x = 0; x < 6; x++)
      for (let y = 0; y < 4; y++) {
        const u = x * 0.255,
          v = 3.08 - y * 0.255;
        g.face(
          [u, v, 0],
          [u + 0.255, v, 0],
          [u + 0.255, v - 0.255, 0],
          [u, v - 0.255, 0],
          (x + y) % 2 ? night : chalk,
        );
      }
  } else {
    g.tri([0, 1.06, 0], [0, 2.34, 0], [0.97, 2.1, 0], gold);
    g.tri([0.035, 1.43, 0.012], [0.035, 1.91, 0.012], [0.39, 1.855, 0.012], carbon);
  }
  return g.finish();
}
function drawFleet() {
  const p = P;
  if (p.race) {
    const d = startZ - p.z;
    const first = max(0, floor((d - 18) / 31));
    for (let i = first; i <= first + 6; i++) {
      const x = courseX(i * 31),
        z = startZ - i * 31;
      for (let sign of [-1, 1]) {
        const wx = x + sign * 14.5;
        solid(
          i % 4 ? assets.buoy : assets.checker,
          mul(shift(wx, wave(wx, z), z), rz(0.11 * sin(i + p.time * 2.6)), size(-sign, 1, 1)),
        );
      }
    }
  }
  for (let a of p.rivals) {
    const behind = a.z - p.z;
    if (behind > 12 || behind < -105 || abs(a.x - p.x) > 70) continue;
    const models = assets.fleet[a.id][a.ski ? 1 : 0];
    const M = mul(shift(a.x, a.y, a.z), ry(-a.heading), rx(a.pitch), rz(a.bank));
    solid(models.craft, M, 3);
    solid(
      models.body,
      mul(
        M,
        shift(0, 0.91, 0),
        rz(a.bank * 0.33),
        rx(0.046 * sin(4 * p.time + a.id)),
        shift(0, -0.91, 0),
      ),
    );
  }
}
function wakeStrip(verts, trail, ski, opacity) {
  let prev = null;
  for (let k = 0; k < trail.length; k++) {
    let { x, z, dir, t } = trail[k],
      age = P.time - t;
    let w = (ski ? 0.47 : 0.24) + (ski ? 1.92 : 1.02) * age;
    const fade = smooth(0, 0.12, age) * clamp(1 - age * (opacity === 1 ? 0.68 : 1.56)) * opacity;
    const edge = [-1.28, -0.84, -0.56, 0, 0.56, 0.84, 1.28].map((s, j) => {
      let u = w * s * (1 + 0.11 * sin(43 * t + j)),
        X = x + cos(dir) * u,
        Z = z + sin(dir) * u;
      return [X, wave(X, Z) + 0.061, Z, 0, 1, 0, fade, [0, 0.97, 0.75, 0.37, 0.75, 0.97, 0][j], 0];
    });
    if (prev && t - prev.t < 0.086 && len(sub(prev[3], edge[3])) < 4.2) {
      for (let j = 0; j < 6; j++)
        verts.push(...prev[j], ...prev[j + 1], ...edge[j], ...edge[j], ...prev[j + 1], ...edge[j + 1]);
    }
    edge.t = t;
    prev = edge;
  }
}
function drawWakes(points) {
  const p = P,
    verts = [];
  wakeStrip(verts, p.trail, p.ski, 1);
  for (let a of p.rivals) {
    if (a.z > p.z + 7 || a.z < p.z - 57 || abs(a.x - p.x) > 38 || a.speed < 3) continue;
    wakeStrip(verts, a.trail, a.ski, 0.82);
    for (let k = 0; k < 22; k++) {
      const phase = (p.time * 2.73 + k * 0.387) % 1;
      const angle = k * 6.48;
      const side = (k % 2 === 0 ? -1 : 1) * (0.44 + phase * 1.2);
      const d = 0.9 + phase * 3.5;
      const x = a.x + cos(a.heading) * side - sin(a.heading) * d;
      const z = a.z + sin(a.heading) * side + cos(a.heading) * d;
      points.push(
        x,
        wave(x, z) + 0.087 + sin(PI * phase) * (0.39 + 0.29 * cos(angle)),
        z,
        0.24 + 0.49 * phase,
        0.78 * (1 - phase),
        1,
      );
    }
  }
  if (verts.length) solid(assets.foam, identity, 5, verts);
}
