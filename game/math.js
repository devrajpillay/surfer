// Column-major transforms, metres, right handed, -Z out to sea.
const { sin, cos, abs, max, min, sqrt, pow, PI, atan2, exp, floor, round } = Math,
  TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  mix = (a, b, t) => a + (b - a) * t;
function smooth(a, b, v) {
  let x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
}
const ease = (a, b, k, dt) => mix(a, b, 1 - exp(-k * dt));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  blend = (a, b, t) => add(a, scale(sub(b, a), t));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => sqrt(dot(a, a)),
  norm = (a) => scale(a, 1 / (len(a) || 1));
const X = [1, 0, 0],
  Y = [0, 1, 0],
  Z = [0, 0, 1],
  O = [0, 0, 0];
const axes = (x = X, y = Y, z = Z, p = O) => [...x, 0, ...y, 0, ...z, 0, ...p, 1];
const identity = axes(),
  shift = (x, y, z) => axes(X, Y, Z, [x, y, z]),
  size = (x, y = x, z = x) => axes(scale(X, x), scale(Y, y), scale(Z, z));
const rx = (a) => axes(X, [0, cos(a), sin(a)], [0, -sin(a), cos(a)]);
const ry = (a) => axes([cos(a), 0, -sin(a)], Y, [sin(a), 0, cos(a)]);
const rz = (a) => axes([cos(a), sin(a), 0], [-sin(a), cos(a), 0], Z);
const vector = (m, [x, y, z]) => [
  x * m[0] + y * m[4] + z * m[8],
  x * m[1] + y * m[5] + z * m[9],
  x * m[2] + y * m[6] + z * m[10],
];
const point = (m, v) => add(vector(m, v), [m[12], m[13], m[14]]);
function mul(a, b, ...rest) {
  const r = Array(16);
  for (let i = 0; i < 16; i += 4)
    for (let j = 0; j < 4; j++)
      r[i + j] = a[j] * b[i] + a[4 + j] * b[i + 1] + a[8 + j] * b[i + 2] + a[12 + j] * b[i + 3];
  return rest.length ? mul(r, ...rest) : r;
}
const transpose = (m) => axes([m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]);
function view(eye, target, roll) {
  const z = norm(sub(eye, target)),
    x = norm(cross(Y, z)),
    y = cross(z, x);
  return mul(rz(roll), transpose(axes(x, y, z)), shift(...scale(eye, -1)));
}
function proj(fov, aspect) {
  let f = 1 / Math.tan(fov * 0.5),
    n = 0.06,
    r = 1500;
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, (2 * r * n) / (n - r), 0];
}
function randomSequence(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
const random = randomSequence(6123);
