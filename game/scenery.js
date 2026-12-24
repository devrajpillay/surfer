// Geometry helpers generate indexed meshes in local coordinates.
const hex = (n) => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
class Shape {
  v = [];
  i = [];
  vertex(p, n, c) {
    this.v.push(...p, ...n, ...c);
    return this.v.length / 9 - 1;
  }
  tri(a, b, c, col) {
    const n = norm(cross(sub(b, a), sub(c, a))),
      j = this.vertex(a, n, col);
    this.vertex(b, n, col);
    this.vertex(c, n, col);
    this.i.push(j, j + 1, j + 2);
  }
  face(a, b, c, d, col) {
    this.tri(a, b, c, col);
    this.tri(c, d, a, col);
  }
  box(center, dims, color, m = identity) {
    let corners = [];
    for (let j = 0; j < 8; j++)
      corners.push(
        point(
          m,
          center.map((v, k) => v + (((j >> k) & 1) - 0.5) * dims[k]),
        ),
      );
    for (const face of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [2, 6, 7, 3],
      [0, 1, 5, 4],
      [0, 4, 6, 2],
      [1, 3, 7, 5],
    ])
      this.face(...face.map((k) => corners[k]), color);
  }
  tube(a, b, r, R, col, sides = 7) {
    const axis = norm(sub(b, a)),
      x = norm(cross(axis, abs(axis[0]) > 0.95 ? Y : X)),
      z = cross(axis, x);
    let j = this.v.length / 9;
    const k = (r - R) / (len(sub(b, a)) || 1);
    for (let i = 0; i <= sides; i++) {
      let t = (i / sides) * TAU,
        d = add(scale(x, cos(t)), scale(z, sin(t))),
        n = norm(add(d, scale(axis, k)));
      this.vertex(add(a, scale(d, r)), n, col);
      this.vertex(add(b, scale(d, R)), n, col);
      if (i) {
        this.i.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
        j += 2;
      }
    }
  }
  ell(center, rad, col, m = identity, h = 10, w = 16) {
    let first = this.v.length / 9;
    for (let i = 0; i <= h; i++)
      for (let j = 0; j <= w; j++) {
        let a = PI * (i / h - 0.5),
          b = (TAU * j) / w,
          d = [cos(a) * cos(b), sin(a), cos(a) * sin(b)];
        let n = norm(d.map((v, k) => v / rad[k]));
        let id = this.vertex(
          point(
            m,
            add(
              center,
              d.map((v, k) => v * rad[k]),
            ),
          ),
          vector(m, n),
          col,
        );
        if (i && j) this.i.push(id - w - 2, id - 1, id, id - w - 2, id, id - w - 1);
      }
  }
  finish() {
    return mesh(this.v, this.i);
  }
}
const chalk = hex(0xfff8df),
  carbon = hex(0x182234),
  gold = hex(0xffb410),
  night = hex(0x0a111d);
function beachTown() {
  const g = new Shape(),
    rand = randomSequence(1729);
  function palm(x, z, h, tilt) {
    const trunk = hex(0x654131),
      p = [x, sand(x, z) - 0.24, z];
    let prev = p;
    for (let i = 1; i <= 16; i++) {
      let t = i / 16,
        q = add(p, [tilt * t * t, h * t, sin(x) * t]);
      g.tube(prev, q, 0.17 - 0.06 * t, 0.15 - 0.06 * t, scale(trunk, 0.76 + rand() * 0.36), 7);
      prev = q;
    }
    for (let k = 0; k < 15; k++) {
      let a = k * 2.4,
        s = 3 + rand() * 1.65,
        up = rand() * 2.6;
      let dir = [cos(a), 0, sin(a)],
        side = [-sin(a), 0, cos(a)];
      const blade = (t) => add(prev, add(scale(dir, t * s), [0, t * (2.8 + up) - 4.8 * t * t, 0]));
      for (let i = 0; i < 13; i += software ? 2 : 1) {
        let t = i / 13,
          r = blade(t),
          b = blade(t + (software ? 0.16 : 0.084));
        g.tube(r, b, 0.046 * (1 - t), 0.039 * (1 - t), hex(0x434b25), 4);
        for (let sign of [-1, 1]) {
          let extent = (0.56 + 0.1 * rand()) * pow(sin((t + 0.05) * PI), 0.57);
          let tip = add(blade(t + 0.13), add(scale(side, sign * extent), [0, -extent, 0]));
          g.tri(r, b, tip, scale([0.17, 0.31, 0.14], 0.5 + rand() * 0.8));
        }
      }
    }
  }
  for (let s of [-1, 1]) {
    for (let i = 0; i < (software ? 3 : 6); i++)
      palm(s * (6 + i * 5 + rand() * 4), 8 + rand() * 10, 5.3 + rand() * 3, -s * (1 + rand() * 2.6));
    for (let i = 0; i < (software ? 6 : 11); i++) {
      let x = s * (11 + i * 3.8 + rand()),
        z = 4.7 + rand() * 3;
      let p = [x, sand(x, z), z],
        q = add(p, [0, 2.3, 0]);
      g.tube(p, q, 0.034, 0.032, chalk);
      for (let k = 0; k < 12; k++) {
        const edge = (a) => add(q, [1.35 * sin((a * PI) / 6), -0.54, 1.35 * cos((a * PI) / 6)]);
        g.tri(q, edge(k + 1), edge(k), k % 2 ? chalk : i % 2 ? hex(0xc53130) : hex(0x0ba5b8));
      }
    }
  }
  // The inland promenade comes into view with the forward tracking camera.
  for (let j = -8; j <= 8; j++) {
    const x = j * 4.6 + rand() * 2,
      z = 29 + rand() * 7;
    palm(x, z, 5 + rand() * 4, rand() * 2.5 - 1);
    const height = 4 + rand() * 12;
    const shade = blend(hex(0xf8b492), hex(0x66bfc9), rand());
    const back = 44 + rand() * 7;
    g.box([x, 3 + height * 0.5, back], [4.65, height, 6], shade);
    for (let f = 5; f < 3 + height; f += 2.25) {
      g.box([x, f, back - 3], [3.99, 1.05, 0.12], hex(0x355567));
      g.box([x, f + 0.57, back - 3], [4.8, 0.14, 0.75], chalk);
    }
  }
  // Elevated lifeguard hut and railings.
  for (const x of [-9.3, -6.9]) for (const z of [5, 7.5]) g.box([x, 1.52, z], [0.15, 2.65, 0.15], chalk);
  g.box([-8.1, 2.72, 6.2], [4.6, 0.22, 3.7], chalk);
  g.box([-8.1, 3.55, 6.2], [3.25, 1.55, 2.8], hex(0xe45244));
  g.box([-8.1, 4.23, 6.2], [3.28, 0.76, 2.82], hex(0x1a374c));
  g.box([-8.1, 4.7, 6.2], [4, 0.22, 3.45], chalk);
  g.tube([-8, 4.7, 6], [-8, 6.4, 6], 0.04, 0.03, chalk);
  g.tri([-8, 6.4, 6], [-6.4, 6.22, 6], [-8, 5.8, 6], gold);
  for (let z of [5.74, 6.66]) {
    g.tube([-5.95, 2.6, z], [-3.54, 0.53, z], 0.073, 0.073, hex(0x83422e));
    g.tube([-5.95, 3.51, z], [-3.54, 1.47, z], 0.038, 0.038, chalk);
    for (let k = 0; k < 4; k++)
      g.box([-5.95 + k * 0.78, 3.04 - k * 0.65, z], [0.048, 0.95, 0.048], chalk);
  }
  for (let k = 0; k < 10; k++) {
    g.box([-9.94 + 0.409 * k, 3.19, 7.99], [0.055, 0.79, 0.055], chalk);
    g.box([-9.57 + 0.335 * k, 4.31, 7.633], [0.045, 0.69, 0.032], chalk);
  }
  g.box([-8.1, 3.59, 7.99], [3.78, 0.055, 0.055], chalk);
  for (let k = 0; k < 7; k++)
    g.box([-8.1, 2.93 + k * 0.127, 7.61], [3.253, 0.012, 0.017], hex(0xbc3d28));
  for (let j = 0; j < 8; j++) g.box([-5.75 + 0.28 * j, 2.61 - 0.26 * j, 6.2], [0.34, 0.11, 1.1], chalk);
  return g.finish();
}
function metropolis() {
  const g = new Shape(),
    rand = randomSequence(4101);
  g.ell([-275, -3, -263], [146, 10, 141], hex(0x364451), identity, 7, 45);
  for (let i = 0; i < 76; i++) {
    let z = -130 - rand() * 229,
      x = -257 - rand() * 74 + 0.31 * (-z - 120),
      h = 8 + rand() ** 2 * 43,
      w = 8 + rand() * 11;
    const color = blend(hex(0x454763), hex(0xb58781), rand());
    g.box([x, h / 2, z], [w, h, w], color);
    let rows = floor((h - 5) / 3);
    for (let k = 2; k < rows; k += 4) {
      const strip = rand() < 0.08 ? hex(0xffbf60) : scale(color, 0.56);
      g.box([x, k * 3.1, z], [w + 0.12, 0.55, w + 0.12], strip);
    }
    if (i % 3 === 0) {
      g.box([x, h + 1, z], [w * 0.67, 3, w * 0.6], color);
      g.tube([x, h, z], [x, h + 10, z], 0.42, 0.13, chalk);
    }
  }
  return g.finish();
}
function boatMesh() {
  let g = new Shape();
  g.ell(O, [4, 0.72, 1.13], chalk);
  g.tube(O, [0, 10, 0], 0.11, 0.052, chalk);
  g.tri([0, 10, 0], [0, 1, 0], [-3.85, 1, 0], chalk);
  g.tri([0.2, 8, 0], [3.6, 1, 0], [0.2, 1, 0], hex(0xffce94));
  g.tri([0, 9.1, 0], [0, 10, 0], [-1.7, 9.6, 0], hex(0xff4626));
  return g.finish();
}
function targetMesh() {
  const g = new Shape();
  for (let i = 0; i < 100; i++) {
    const a = (i * TAU) / 100,
      b = ((i + 1) * TAU) / 100;
    let ring = (a, r) => [cos(a) * r, sin(a) * r, 0];
    g.face(ring(a, 2.24), ring(a, 2.37), ring(b, 2.37), ring(b, 2.24), gold);
    g.face(ring(a, 2.267), ring(a, 2.331), ring(b, 2.331), ring(b, 2.267), hex(0xffed89));
    if (i % 25 < 17) g.face(ring(a, 2.49), ring(a, 2.52), ring(b, 2.52), ring(b, 2.49), chalk);
  }
  for (let i of [-1, 1])
    g.face([i * 0.44, 2.66, 0], [0, 2.42, 0], [0, 2.61, 0], [i * 0.44, 2.83, 0], gold);
  return g.finish();
}
function buildScene() {
  let wing = new Shape();
  wing.tri(O, [0.47, 0.14, -0.1], [0.55, 0.085, 0.02], carbon);
  wing.tri([0.47, 0.14, -0.1], [1, 0.016, 0.23], [0.55, 0.085, 0.02], carbon);
  wing.tri(O, [0.55, 0.085, 0.02], [0, 0, 0.14], carbon);
  let fish = new Shape();
  fish.ell(O, [0.25, 0.105, 0.053], hex(0xffc637), identity, 5, 9);
  fish.tri([-0.18, 0, 0], [-0.38, 0.11, 0], [-0.37, -0.11, 0], gold);
  fish.ell([0.136, 0.027, 0.037], [0.018, 0.018, 0.009], night, identity, 4, 5);
  fish.ell([-0.012, 0, 0], [0.042, 0.113, 0.059], carbon, identity, 5, 7);
  return {
    town: beachTown(),
    fleet: crew.map((r) => [makeOpponent(r.color, false), makeOpponent(r.color, true)]),
    checker: buoyMesh(true),
    buoy: buoyMesh(false),
    city: metropolis(),
    boat: boatMesh(),
    gate: targetMesh(),
    wing: wing.finish(),
    fish: fish.finish(),
    bodies: [athlete(modelData), athlete(femaleModel)],
    heads: crew.map(headGear),
    board: boardMesh(),
    fins: finMesh(),
    jets: crew.map((r) => jetMesh(r.color)),
    spray: mesh([], null, [3, 3], true),
    foam: mesh([], null, [3, 3, 3], true),
  };
}
function environment() {
  const p = P,
    t = p.time;
  if (underwater) {
    for (let j = 0; j < 29; j++) {
      let ang = 1.7 * j + t * 0.48;
      let x = p.x + (p.ski ? 5 : 7) * sin(ang * 0.43),
        z = p.z - 16 + ((j * 8.31 - p.z * 0.81) % 21);
      solid(
        assets.fish,
        mul(
          shift(x, -3.42 + 1.46 * cos(j) + 0.4 * sin(t + j), z),
          ry(cos(ang * 0.43) > 0 ? 0.3 + sin(ang * 6) * 0.23 : PI - 0.22 + sin(ang * 6) * 0.29),
          size(0.6 + (0.7 * (j % 4)) / 4),
        ),
      );
    }
    return;
  }
  drawFleet();
  if (p.z > -12 || (frontView && p.z > -150)) solid(assets.town);
  if (frontView) solid(assets.city, mul(shift(p.x + 31, 0, min(0, p.z + 132) - 46), ry(PI * 0.73)), 6);
  solid(assets.city, shift(p.x * 0.96, 0, p.z * 0.82), 6);
  for (let i = 0; i < 4; i++) {
    let x = p.x + [-46, 64, 108, -88][i] + 10 * sin(i * 8 + t * 0.056),
      z = p.z - [95, 119, 87, 195][i];
    solid(assets.boat, mul(shift(x, wave(x, z), z), ry(i - 0.32), rz(0.1 * sin(i + t))));
  }
  for (let i = 0; i < 13; i++) {
    const a = 0.31 * t + 0.94 * i,
      x = sin(a) * 24 + sin(i * 2.7) * 7,
      z = -20 - 10 * cos(i * 11 + t * 0.124);
    for (let s of [-1, 1]) {
      const m = mul(
        shift(p.x + x, 4.8 + 1.55 * sin(i * 9) + 1.22 * sin(t * 0.8 + i), p.z + z),
        ry(0.84 * cos(a)),
        rz(s * (0.16 + 0.36 * sin(4.4 * t + i) * (0.5 + 0.49 * sin(t + i)))),
        size(0.67 * s, 0.72, 0.61),
      );
      solid(assets.wing, m);
    }
  }
  for (let ring of p.rings) {
    if (!ring.got && ring.z < p.z + 4 && ring.z > p.z - 98)
      solid(
        assets.gate,
        mul(shift(ring.x, wave(ring.x, ring.z) + 1.01, ring.z), size(p.race ? 1.51 : 1)),
        4,
      );
  }
}
function effects() {
  const p = P,
    points = [];
  if (!underwater) drawWakes(points);
  if (p.diveTime > 0) {
    for (let k = 0; k < 114; k++) {
      let age = (p.time * 2.7 + 0.039 * k) % 1,
        sign = k % 2 ? 1 : -1;
      let dx = sign * (0.46 + age * (0.82 + 0.44 * sin(k * 1.57))),
        back = 1.3 + age * 4.6;
      points.push(
        p.x + dx * cos(p.heading) - back * sin(p.heading),
        p.y + 0.12 + age * 0.83 * sin(k * 0.78) + age * age * 0.78,
        p.z + dx * sin(p.heading) + back * cos(p.heading),
        0.041 + 0.17 * age,
        0.78 * (1 - age),
        0,
      );
    }
  }
  for (let i of p.particles) points.push(i.x, i.y, i.z, i.r * (1.42 - i.l * 0.5), i.l * 1.25, 0);
  if (underwater) {
    for (let i = 0; i < 138; i++)
      points.push(
        p.x + sin(i * 5.37 + p.time) * 4.8,
        -6 + ((p.time * 1.4 + i * 0.33) % 6),
        p.z + ((i * 4.9 - p.z * 0.83) % 16) - 10,
        0.023 + (0.046 * (i % 4)) / 3,
        0.83,
        0,
      );
  } else {
    // Wind disperses mist off breaking crests.
    for (let j = 0; j < 23; j++) {
      let x = p.x + (j - 11) * 3.2;
      for (let k = 0; k < 4; k++) {
        let z = (p.time * conditions[tide].rate * 0.92 - 2.2 - 0.029 * x - (k + 1) * TAU) / 0.158;
        z -= (Math.ceil((z - p.z + 5) / ((4 * TAU) / 0.158)) * 4 * TAU) / 0.158;
        for (let it = 0; it < 2; it++) {
          let f =
            0.158 * z -
            0.92 * p.time * conditions[tide].rate +
            0.029 * x +
            0.47 * sin(0.074 * x + 0.025 * z + 0.27 * p.time * conditions[tide].rate) +
            2.2;
          z -= (f - round(f / TAU) * TAU) / 0.158;
        }
        if (z > p.z || z < p.z - 89) continue;
        let y = wave(x, z);
        if (y < conditions[tide].amp * 1.16) continue;
        for (let n = 0; n < 5; n++) {
          let a = p.time * 3 + j * 6 + n * 16.4 + k * 8.4;
          points.push(
            x + n * 0.6,
            y + 0.18 + 0.23 * sin(a),
            z + 0.3 * cos(a),
            1.3 + 0.6 * sin(a),
            0.24 + 0.06 * cos(a),
            1,
          );
        }
      }
    }
  }
  use(programs.spray);
  gl.uniform1f(active.screen, canvas.height * 0.88);
  draw(assets.spray, gl.POINTS, points);
}
