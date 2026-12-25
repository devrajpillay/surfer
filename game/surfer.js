// Fourteen weighted bones and two procedural wrists. Source mesh and weights: MakeHuman (CC0).
function athlete(source) {
  const buf = Uint8Array.from(atob(source), (s) => s.charCodeAt(0)).buffer;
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
  // Weld nearby vertices with the same dominant bone for distant riders.
  const faces = new Uint16Array(buf.slice(8 + count * 17), 0, num);
  const map = new Map(),
    low = [],
    remap = [],
    small = [];
  for (let j = 0; j < data.length; j += 14) {
    const cell =
      round(data[j] * 27) +
      70 * round(data[j + 1] * 27) +
      7000 * round(data[j + 2] * 27) +
      700000 * data[j + 6];
    if (!map.has(cell)) {
      map.set(cell, low.length / 14);
      low.push(...data.slice(j, j + 14));
    }
    remap.push(map.get(cell));
  }
  for (let i = 0; i < num; i += 3) {
    const a = remap[faces[i]],
      b = remap[faces[i + 1]],
      c = remap[faces[i + 2]];
    if (a !== b && a !== c && b !== c) small.push(a, b, c);
  }
  const format = [3, 3, 0, 4, 4];
  return [mesh(data, faces, format), mesh(low, small, format)];
}
// Build the hair, eyewear and jewellery once in head-bone coordinates.
function headGear(c, i) {
  const g = new Shape(),
    rand = randomSequence(617 + i);
  const root = hex(c.hair),
    tip = hex(c.streak);
  const tint = () => blend(root, tip, rand() ** 2 * 0.81);
  const cap = c.style === "fade",
    puff = c.style === "puff";
  const locks = (center, r, number, scale) => {
    for (let j = 0; j < number; j++) {
      const a = rand() * TAU,
        b = (rand() - 0.08) * 1.74;
      const pos = add(center, [cos(a) * cos(b) * r[0], sin(b) * r[1], sin(a) * cos(b) * r[2]]);
      const d = scale * (0.68 + 0.46 * rand());
      g.ell(
        O,
        [d, d, d * (cap || puff ? 1.15 : 1.85)],
        tint(),
        mul(shift(...pos), ry(a + 0.7 * rand()), rx((rand() - 0.5) * 1.45)),
        4,
        6,
      );
    }
  };
  const rad = cap ? 0.089 : c.woman ? 0.093 : 0.1;
  g.ell([0, 1.703, -0.036], [rad, cap ? 0.076 : 0.091, 0.122], root, identity, 8, 14);
  g.ell([0, 1.66, 0.016], [rad * 0.95, 0.097, 0.074], root, identity, 7, 11);
  if (cap) locks([0, 1.708, -0.032], [0.082, 0.066, 0.107], 102, 0.013);
  if (c.style === "waves") {
    locks([0, 1.703, -0.036], [0.094, 0.081, 0.113], 122, 0.022);
    locks([0, 1.639, 0.026], [0.081, 0.044, 0.064], 39, 0.019);
  } else if (c.style === "sweep") {
    for (let j = 0; j < 76; j++) {
      const x = (rand() - 0.5) * 0.196;
      const thick = 0.012 + rand() * 0.013;
      const pos = shift(x, 1.774 - 0.04 * (x / 0.1) ** 2 + 0.021 * rand(), -0.137 + 0.159 * rand());
      g.ell(
        O,
        [thick, thick * 0.91, 0.043 + rand() * 0.048],
        tint(),
        mul(pos, ry(-0.24 + rand() * 0.88), rx(-0.34 + rand() * 0.39)),
        4,
        7,
      );
    }
  }
  let pony = null;
  if (c.woman) {
    for (let j = 0; j < 44; j++) {
      const u = (j / 43 - 0.5) * PI;
      let prev;
      const color = tint();
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const pt = [
          0.093 * sin(u) * (1 - 0.5 * t * t),
          1.672 + 0.054 * cos(u) + 0.066 * sin(t * PI * 0.88) + 0.044 * t,
          -0.139 + 0.103 * (1 - cos(u)) + 0.203 * t,
        ];
        if (prev) g.tube(prev, pt, 0.008, 0.009, color, 4);
        prev = pt;
      }
    }
    if (puff) {
      g.ell([0.003, 1.796, 0.032], [0.105, 0.098, 0.098], root);
      locks([0.003, 1.797, 0.032], [0.098, 0.085, 0.094], 123, 0.023);
    } else {
      g.ell([0, 1.764, 0.053], [0.046, 0.04, 0.046], hex(c.color));
      const tail = new Shape();
      for (let j = 0; j < 24; j++) {
        const u = (TAU * j) / 24,
          clr = tint(),
          length = 0.29 + 0.094 * rand();
        let prev = O;
        for (let k = 1; k <= 9; k++) {
          const f = k / 9;
          const pt = [
            0.038 * cos(u) * sin(f * 2.6) + 0.021 * sin(f * 6.4 + 0.46 * u) * f,
            0.048 * sin(f * 4.4) - length * f * f + 0.023 * sin(u) * f,
            0.122 * (1 - exp(-4.3 * f)) + 0.035 * sin(u) * f + 0.036 * sin(f * 7),
          ];
          tail.tube(prev, pt, 0.016 * (1 - 0.66 * f), 0.016 * (1 - 0.91 * f), clr, 5);
          prev = pt;
        }
      }
      pony = tail.finish();
    }
  }
  const lenses = new Shape();
  const frame = i === 0 ? hex(0xf1bb51) : blend(root, hex(c.color), 0.18);
  for (const s of [-1, 1]) {
    const x = 0.038 * s;
    const lens = mul(shift(x, 1.658, -0.151), ry(-s * 0.34), rz(s * (c.woman ? 0.13 : 0.06)));
    g.ell(O, [0.038, 0.023, 0.006], frame, lens, 7, 14);
    lenses.ell([0, 0, -0.004], [0.035, 0.019, 0.005], hex(c.color), lens, 8, 15);
    g.tube([0.072 * s, 1.662, -0.139], [0.082 * s, 1.655, -0.037], 0.0038, 0.002, frame, 5);
    if (c.woman) {
      for (let k = 0; k < 10; k++) {
        const point = (a) => [s * (0.085 + 0.011 * cos(a)), 1.596 + 0.015 * sin(a), -0.038];
        g.tube(point((TAU * k) / 10), point((TAU * (k + 1)) / 10), 0.0016, 0.0016, gold, 5);
      }
    }
  }
  g.tube([-0.016, 1.664, -0.158], [0.016, 1.664, -0.158], 0.002, 0.002, frame, 6);
  return { hair: g.finish(), glasses: lenses.finish(), pony };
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
function jetMesh(color) {
  const g = new Shape(),
    panel = hex(0x343d54),
    paint = hex(color);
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
// Solve shoulders and knees separately against the moving deck or footwells.
// This is also used by the opponents, including airborne and impact poses.
function poseBones(p) {
  const dynamic = p.motion,
    k = dynamic.k;
  const t = p.time * k + 1.57 * p.person,
    run = p.phase,
    pop = smooth(0, 1, p.pop),
    ski = p.ski,
    air = p.air ? clamp(1 - abs(p.vy) * 0.115) : 0;
  const pressure = dynamic.compress,
    lean = dynamic.tilt;
  const breathing = sin(t * 2.42) * 0.009;
  const carry = 1 - pop,
    step = sin(run),
    bounce = sin(run * 2 + 0.5);
  const crouch = 0.061 * abs(lean) + 0.118 * pressure + 0.105 * air + 0.16 * p.under + 0.18 * (p.barrel || 0);
  let hips = [
    -0.038 * carry * step + pop * (ski ? 0.075 : 0.105) * lean,
    mix(
      0.88 + 0.047 * bounce,
      ski ? 0.96 + 0.047 * air - 0.03 * pressure : 0.802 - crouch + 0.013 * sin(t * 2.7),
      pop,
    ) +
      0.09 * sin(PI * pop),
    mix(0, ski ? 0.302 - 0.047 * dynamic.drive : 0.05, pop),
  ];
  let waist = mix(0.087 * step, ski ? -0.051 * lean : -1.355 + 0.062 * lean, pop),
    twist = mix(-0.117 * step, ski ? -0.095 * lean : -0.83 + lean * 0.32, pop);
  let tilt = mix(
    -0.17,
    ski
      ? -0.35 - 0.111 * dynamic.drive - 0.18 * p.under - 0.143 * pressure - 0.065 * air
      : -0.2 - crouch - 0.41 * p.under,
    pop,
  );
  let R0 = ry(waist),
    R1 = mul(ry(mix(waist, twist, 0.5)), rz(-lean * 0.068), rx(tilt * 0.55 + breathing)),
    R2 = mul(rz(-0.172 * lean - 0.21 * p.bank), ry(twist), rx(tilt + breathing - 0.126 * p.pitch));
  let chain = [];
  chain[0] = skin([0, 0.95, 0], hips, R0);
  chain[1] = skin([0, 1.025, 0], point(chain[0], [0, 1.025, 0]), R1);
  chain[2] = skin([0, 1.16, 0], point(chain[1], [0, 1.16, 0]), R2);
  chain[3] = skin(
    [0, 1.513, -0.008],
    point(chain[2], [0, 1.513, -0.008]),
    mul(
      rz(-0.58 * p.bank - 0.074 * lean),
      ry(twist * 0.21 - dynamic.head + 0.052 * sin(t * 1.13)),
      rx(-0.48 * p.pitch + 0.11 * tilt + 0.025 * sin(t * 2)),
    ),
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
    const grab = [0.34, 0.794 + 0.033 * bounce, -0.121];
    let swing = add(start, [-0.071, -0.402 - 0.146 * step, -0.167 + 0.29 * step]);
    let reach = ski
      ? [s * 0.342, 1.18, -0.264]
      : add(start, [
          s * (0.326 + 0.048 * air) + 0.1 - 0.104 * lean,
          -0.163 +
            0.075 * sin(t * 2.67 + s) -
            lean * s * 0.24 +
            air * 0.238 +
            0.26 * p.bank * s -
            0.097 * pressure,
          s * 0.278 - 0.046 + 0.09 * cos(2 * t + s) + 0.106 * dynamic.drive,
        ]);
    if (!ski) reach = blend(reach, [s * 0.201, 0.24, -0.443], p.under);
    let goal = blend(s > 0 ? grab : swing, reach, pop);
    let pole = blend(
      s > 0 ? [0.99, -0.12, 0.22] : [-0.25, -0.64, 0.89],
      ski ? [s * (0.53 + 0.22 * dynamic.drive), -0.89, 0.35] : [s * 0.24, -0.77, 0.64],
      pop,
    );
    const end = limb(chain, 7 + offset, shoulder, elbow, wrist, start, goal, pole, ry(twist * 0.46));
    // Let the palm pivot separately from the forearm. Keep the wrist at the
    // solved endpoint and point the hand over the grip or under the rail.
    const forearm = chain[8 + offset],
      rot = axes(vector(forearm, X), vector(forearm, Y), vector(forearm, Z));
    const hand = norm(vector(rot, [s * 0.046, -0.081, -0.123]));
    const direction = blend(s > 0 ? [-0.355, -1, 0.08] : hand, ski ? [0, -0.26, -1] : hand, pop);
    chain[s > 0 ? 15 : 14] = skin(wrist, end, mul(align(hand, direction), rot));
  }
  return chain;
}
function rider(shadow = false, actor = P) {
  const player = actor === P;
  const p = player
    ? P
    : { ...actor, time: P.time, under: 0, pop: 1, spin: 0, phase: 0, steer: actor.side / 12 };
  const c = crew[p.person],
    pop = smooth(0, 1, p.pop),
    carry = 1 - pop,
    bounce = sin(p.phase * 2 + 0.5);
  const m = mul(shift(p.x, p.y, p.z), ry(-p.heading + p.spin), rx(p.pitch * pop), rz(p.bank * pop));
  gl.uniform3fv(active.trim, hex(c.color));
  if (!player || !firstPerson || shadow) {
    const chain = poseBones(p),
      gear = assets.heads[p.person];
    const head = mul(m, chain[3]);
    gl.uniformMatrix4fv(active.bones, false, chain.flat());
    gl.uniform3fv(active.skinTone, hex(c.skin));
    gl.uniform4f(active.profile, c.woman ? 1 : 0, c.width, c.beard || 0, p.person);
    gl.uniform1i(active.lifeVest, player && p.ski && p.person === 0 ? 1 : 0);
    const far = !player && len(sub(renderEye, [p.x, p.y, p.z])) > 27;
    solid(assets.bodies[Number(!!c.woman)][far ? 1 : 0], m, 1);
    solid(gear.hair, head);
    if (!far) solid(gear.glasses, head, 7);
    if (gear.pony) {
      const wave = p.motion.swing * 0.025 + 0.08 * sin(p.time * 6 * p.motion.k);
      const pivot = mul(
        head,
        shift(0, 1.765, 0.057),
        rz(p.motion.hair + wave),
        rx(-0.18 - 0.7 * p.motion.lift - 0.064 * sin(p.time * 8.5) - 0.18 * p.impact),
      );
      solid(gear.pony, pivot);
    }
  }
  if (!player) solid(assets.fleet[p.person][p.ski ? 1 : 0], m, 3);
  else if (p.ski) solid(assets.jets[p.person], m, 3);
  else {
    const board = mul(
      m,
      shift(0.257 * carry, 0.027 + carry * (0.921 + 0.033 * bounce), -0.02),
      ry(-0.114 * carry),
      rx(0.21 * carry),
      rz(1.66 * carry),
    );
    solid(assets.board, board, 2);
    solid(assets.fins, board);
  }
}
