// Reduced to 14 driven bones. Source mesh and weights: MakeHuman (CC0).
function athlete() {
  const buf = Uint8Array.from(atob(modelData), (s) => s.charCodeAt(0)).buffer;
  const [count, num] = new Uint32Array(buf, 0, 2);
  const pos = new Int16Array(buf, 8, 3 * count),
    normal = new Int8Array(buf, 8 + count * 6, 3 * count);
  const bones = new Uint8Array(buf, 8 + count * 9, 4 * count),
    weights = new Uint8Array(buf, 8 + count * 13, 4 * count);
  let data = [];
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) data.push(pos[3 * i + k] / 15000);
    for (let k = 0; k < 3; k++) data.push(normal[3 * i + k] / 127);
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      data.push(bones[i * 4 + k]);
      sum += weights[i * 4 + k];
    }
    for (let k = 0; k < 4; k++) data.push(weights[i * 4 + k] / sum);
  }
  return mesh(data, new Uint16Array(buf.slice(8 + count * 17), 0, num), [3, 3, 0, 4, 4]);
}
function hairMesh() {
  const g = new Shape(),
    rand = randomSequence(617);
  let dark = hex(0x271812);
  g.ell([0, 1.712, -0.033], [0.101, 0.099, 0.125], dark);
  g.ell([0, 1.662, 0.042], [0.084, 0.079, 0.062], dark);
  for (let i = 0; i < (software ? 98 : 175); i++) {
    let a = rand() * TAU,
      th = rand() * 1.65;
    let x = sin(th) * sin(a) * 0.091,
      y = 1.717 + cos(th) * 0.076,
      z = sin(th) * cos(a) * 0.116 - 0.035;
    let col = blend(hex(0x24130e), hex(0x63371f), rand() ** 1.6);
    let m = mul(
      shift(x, y + min(0, -z - 0.015) * 0.12, z),
      rx(rand() * 1.2 - 0.8),
      rz(0.3 + rand() * 0.65),
    );
    g.ell(O, [0.012 + rand() * 0.012, 0.014 + rand() * 0.015, 0.028 + rand() * 0.028], col, m, 4, 6);
  }
  for (let s of [-1, 1]) g.ell([0.031 * s, 1.653, -0.14], [0.016, 0.012, 0.012], dark, identity, 5, 8);
  return g.finish();
}
function boardMesh() {
  const g = new Shape(),
    w = 32,
    h = 64;
  for (let j = 0; j <= h; j++) {
    let a = (PI * j) / h,
      z = -1.08 * cos(a),
      r = 0.298 * pow(max(0, sin(a)), 0.86) * (0.99 + 0.11 * z);
    let rocker = 0.117 * max(-z, 0) ** 3 + 0.044 * max(z, 0) ** 3;
    for (let k = 0; k <= w; k++) {
      let b = (k / w) * TAU;
      let x = r * sin(b),
        y = rocker + 0.039 * cos(b);
      let i = g.vertex(
        [x, y, z],
        norm([sin(b) * 0.31, cos(b), -0.084 * z * abs(z) * cos(b) + z * 0.055]),
        chalk,
      );
      if (k && j) g.i.push(i - w - 2, i - w - 1, i, i - w - 2, i, i - 1);
    }
  }
  return g.finish();
}
function finMesh() {
  const g = new Shape();
  for (let s of [-1, 0, 1]) {
    const x = 0.115 * s,
      z = 0.68 - 0.18 * abs(s);
    for (let b of [-1, 1]) {
      let u = x + 0.006 * b;
      g.face(
        [u, -0.015, z],
        [u, -0.017, z + 0.165],
        [u, -0.151, z + 0.218],
        [u, -0.129, z + 0.131],
        carbon,
      );
      g.tri([u, -0.129, z + 0.131], [u, -0.151, z + 0.218], [u, -0.171, z + 0.223], night);
    }
  }
  return g.finish();
}
function jetMesh() {
  const g = new Shape(),
    panel = hex(0x343d54),
    paint = hex(0xffac04);
  const profile = [
    [-1.59, 0.025, 0.38],
    [-1.45, 0.27, 0.29],
    [-1.12, 0.495, 0.15],
    [-0.72, 0.57, 0.09],
    [0, 0.59, 0.08],
    [1, 0.557, 0.1],
    [1.36, 0.49, 0.125],
    [1.47, 0.434, 0.155],
  ];
  let prev;
  for (const [z, w, b] of profile) {
    const edge = [
      [-0.74, -0.33],
      [-1, 0.04],
      [-1, 0.13],
      [-0.99, 0.17],
      [-0.84, 0.28],
      [-0.72, 0.305],
      [0.72, 0.305],
      [0.84, 0.28],
      [0.99, 0.17],
      [1, 0.13],
      [1, 0.04],
      [0.74, -0.33],
    ].map(([u, y]) => [u * w, b + y, z]);
    if (prev)
      for (let i = 0; i < edge.length; i++) {
        let j = (i + 1) % edge.length;
        g.face(
          edge[i],
          prev[i],
          prev[j],
          edge[j],
          [night, carbon, chalk, paint, paint, carbon, paint, paint, chalk, carbon, night, night][i],
        );
      }
    prev = edge;
  }
  for (let i = 0; i < prev.length; i++)
    g.tri(prev[i], prev[(i + 1) % prev.length], [0, 0.23, 1.47], carbon);
  g.ell([0, 0.53, -0.73], [0.442, 0.285, 0.79], paint);
  g.ell([0, 0.59, -0.62], [0.355, 0.31, 0.724], carbon);
  g.ell([0, 0.607, 0.41], [0.266, 0.246, 0.863], panel);
  g.ell([0, 0.734, 0.53], [0.257, 0.146, 0.717], night);
  g.ell([0, 0.847, 0.84], [0.265, 0.104, 0.405], panel);
  g.ell([0, 0.554, 1.09], [0.312, 0.144, 0.283], paint);
  g.tube([-0.24, 0.643, 1.32], [0.24, 0.643, 1.32], 0.029, 0.029, night, 10);
  g.box([0, 0.489, 1.303], [0.41, 0.09, 0.14], carbon);
  for (let k = -2; k <= 2; k++) g.box([k * 0.067, 0.56, 1.363], [0.047, 0.018, 0.012], night);
  g.tube([0, 0.56, -0.52], [0, 1.14, -0.36], 0.232, 0.103, carbon, 12);
  g.tube([-0.43, 1.15, -0.35], [0.43, 1.15, -0.35], 0.029, 0.029, night, 12);
  g.ell([0, 1.139, -0.36], [0.162, 0.064, 0.105], paint);
  for (let s of [-1, 1]) {
    g.tube([s * 0.26, 1.15, -0.35], [s * 0.424, 1.15, -0.35], 0.037, 0.042, carbon, 10);
    g.box([s * 0.409, 0.423, 0.43], [0.208, 0.044, 1.53], night);
    g.box([s * 0.45, 0.46, 0.81], [0.062, 0.021, 0.83], paint);
    g.tube([s * 0.574, 0.267, 0.94], [s * 0.572, 0.24, 0.4], 0.017, 0.021, gold);
    g.box([s * 0.23, 0.315, 1.476], [0.28, 0.08, 0.024], hex(0xf34619));
    g.box([s * 0.23, 0.306, 1.497], [0.24, 0.019, 0.016], hex(0xffac47));
  }
  g.tube([0, 0.092, 1.453], [0, 0.097, 1.566], 0.162, 0.137, night, 14);
  g.ell([0, 0.097, 1.54], [0.131, 0.131, 0.027], hex(0x04070b));
  return g.finish();
}
// Shortest rotation between bone vectors, with parent twist preserved.
function align(a, b) {
  let from = norm(a),
    to = norm(b),
    v = cross(from, to),
    k = 1 / max(0.001, 1 + dot(from, to));
  const turn = (x) => add(add(x, cross(v, x)), scale(cross(v, cross(v, x)), k));
  return axes(turn(X), turn(Y), turn(Z));
}
function skin(bind, target, rotation) {
  return mul(shift(...target), rotation, shift(...scale(bind, -1)));
}
function limb(chain, k, a, b, c, root, end, pole, rest) {
  let delta = sub(end, root),
    u = norm(delta),
    l1 = len(sub(a, b)),
    l2 = len(sub(b, c));
  let d = clamp(len(delta), abs(l1 - l2) + 0.001, l1 + l2 - 0.0001);
  let forward = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    side = sqrt(max(0, l1 * l1 - forward * forward));
  let bend = norm(sub(pole, scale(u, dot(pole, u))));
  let mid = add(root, add(scale(u, forward), scale(bend, side)));
  let finish = add(root, scale(u, d));
  chain[k] = skin(a, root, mul(align(vector(rest, sub(b, a)), sub(mid, root)), rest));
  chain[k + 1] = skin(b, mid, mul(align(vector(rest, sub(c, b)), sub(finish, mid)), rest));
  return finish;
}
function rider(shadow = false) {
  const p = P,
    t = p.time,
    run = p.phase,
    pop = smooth(0, 1, p.pop),
    ski = p.ski,
    air = p.air ? clamp(1 - abs(p.vy) * 0.115) : 0;
  const m = mul(shift(p.x, p.y, p.z), ry(-p.heading + p.spin), rx(p.pitch * pop), rz(p.bank * pop));
  const carry = 1 - pop,
    step = sin(run),
    bounce = sin(run * 2 + 0.5);
  const crouch = 0.1 * abs(p.steer) + 0.11 * p.impact + 0.14 * air + 0.16 * p.under;
  let hips = [
    -0.038 * carry * step + 0.052 * p.steer,
    mix(0.88 + 0.047 * bounce, ski ? 0.936 : 0.784 - crouch, pop) + 0.09 * sin(PI * pop),
    mix(0, ski ? 0.355 : 0.05, pop),
  ];
  let waist = mix(0.087 * step, ski ? 0 : -1.355, pop),
    twist = mix(-0.117 * step, ski ? 0 : -0.83 + p.steer * 0.27, pop);
  let tilt = mix(
    -0.17,
    ski
      ? -0.37 - 0.16 * p.under - 0.07 * p.impact - (0.09 * p.burst) / 2.7
      : -0.2 - crouch - 0.41 * p.under,
    pop,
  );
  let R0 = ry(waist),
    R1 = mul(ry(mix(waist, twist, 0.5)), rx(tilt * 0.55)),
    R2 = mul(rz(-0.115 * p.steer), ry(twist), rx(tilt));
  let chain = [];
  chain[0] = skin([0, 0.95, 0], hips, R0);
  chain[1] = skin([0, 1.025, 0], point(chain[0], [0, 1.025, 0]), R1);
  chain[2] = skin([0, 1.16, 0], point(chain[1], [0, 1.16, 0]), R2);
  chain[3] = skin(
    [0, 1.513, -0.008],
    point(chain[2], [0, 1.513, -0.008]),
    mul(ry(twist * 0.25 - 0.29 * p.steer), rx(0.035 + 0.043 * sin(t * 2))),
  );
  for (let s of [-1, 1]) {
    let offset = s > 0 ? 5 : 0,
      hip = [s * 0.111, 0.944, 0.011],
      knee = [0.154 * s, 0.52, -0.024],
      ankle = [0.202 * s, 0.073, -0.012];
    let r = run + (s === 1 ? 0 : PI),
      l = cos(r);
    let runFoot = [
      0.103 * s,
      0.075 + 0.35 * max(0, -l) ** 1.45 + 0.055 * max(0, sin(r)),
      0.39 * sin(r) + 0.092,
    ];
    let rideFoot = ski ? [s * 0.372, 0.53, -0.095] : [-0.015 + s * 0.006, 0.135, s * 0.35 + 0.055];
    let dest = blend(runFoot, rideFoot, pop);
    let kneeBend = blend([s * 0.14, 0, -1], ski ? [s * 0.4, 0, -1] : [0.85, 0, s * 0.56 - 0.18], pop);
    let foot = limb(chain, 4 + offset, hip, knee, ankle, point(chain[0], hip), dest, kneeBend, R0);
    let orientation = mul(
      ry(pop * (ski ? 0 : -1.17 - s * 0.37)),
      rx(-carry * (max(0, -l) * 0.93 + 0.24 * max(0, sin(r)))),
    );
    chain[6 + offset] = skin(ankle, foot, orientation);
    let shoulder = [s * 0.19, 1.416, -0.015],
      elbow = [s * 0.359, 1.222, -0.013],
      wrist = [s * 0.496, 1.091, -0.208];
    let start = point(chain[2], shoulder);
    const grab = [0.345, 0.824 + 0.038 * bounce, -0.115];
    let swing = add(start, [-0.071, -0.402 - 0.146 * step, -0.167 + 0.29 * step]);
    let reach = ski
      ? [s * 0.346, 1.178, -0.297]
      : add(start, [
          s * 0.326 + 0.1,
          -0.14 + 0.115 * sin(t * 2.7 + s) - p.steer * s * 0.19 + air * 0.19,
          s * 0.278 - 0.046,
        ]);
    if (!ski) reach = blend(reach, [s * 0.201, 0.24, -0.443], p.under);
    let goal = blend(s > 0 ? grab : swing, reach, pop);
    let pole = blend(
      [s * 0.25, -0.64, 0.89],
      ski ? [s * 0.48, -0.91, 0.35] : [s * 0.24, -0.77, 0.64],
      pop,
    );
    limb(chain, 7 + offset, shoulder, elbow, wrist, start, goal, pole, ry(twist * 0.46));
  }
  gl.uniformMatrix4fv(active.bones, false, chain.flat());
  if (!firstPerson || shadow) {
    solid(assets.man, m, 1);
    solid(assets.hair, mul(m, chain[3]));
  }
  if (ski) solid(assets.jet, m, 3);
  else {
    const board = mul(
      m,
      shift(0.278 * carry, 0.027 + carry * (0.975 + 0.033 * bounce), -0.02),
      ry(-0.114 * carry),
      rx(0.21 * carry),
      rz(1.37 * carry),
    );
    solid(assets.board, board, 2);
    solid(assets.fins, board);
  }
}
