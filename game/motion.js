// The six adults share a bind pose. Shape and timing vary without changing
// handling or making one avatar faster than another.
const crew = [
  {
    name: "Luca",
    color: 0xffcd32,
    skin: 0xc57950,
    hair: 0x301b16,
    streak: 0x80452b,
    width: 1.02,
    stance: 1,
    style: "waves",
    beard: 0.76,
  },
  {
    name: "Mika",
    color: 0x12e4e2,
    skin: 0xde936a,
    hair: 0x10131d,
    streak: 0x38334a,
    width: 0.97,
    stance: 1.12,
    style: "tail",
    woman: true,
  },
  {
    name: "Rio",
    color: 0xff6243,
    skin: 0x8c4a32,
    hair: 0x171014,
    streak: 0x472921,
    width: 1.106,
    stance: 0.91,
    style: "fade",
    beard: 1,
  },
  {
    name: "Zane",
    color: 0x6ba0ff,
    skin: 0xe69b68,
    hair: 0x97562a,
    streak: 0xffcc78,
    width: 0.968,
    stance: 1.09,
    style: "sweep",
    beard: 0.36,
  },
  {
    name: "Nia",
    color: 0xbdff4b,
    skin: 0x914d37,
    hair: 0x211319,
    streak: 0x593125,
    width: 1.052,
    stance: 0.94,
    style: "puff",
    woman: true,
  },
  {
    name: "Kaia",
    color: 0xff5da1,
    skin: 0xe8a07e,
    hair: 0x792917,
    streak: 0xef7132,
    width: 1.016,
    stance: 1.04,
    style: "tail",
    woman: true,
  },
];
let chosenRider = 0;
function initMotion(a, person) {
  a.person = person;
  a.motion = {
    tilt: 0,
    turn: 0,
    compress: 0,
    dip: 0,
    drive: 0,
    push: 0,
    head: 0,
    glance: 0,
    hair: 0,
    swing: 0,
    heave: 0,
    heading: a.heading,
    speed: a.speed,
    lastY: null,
    lift: 0,
    k: crew[person].stance,
  };
}
// Damped joint response. Driven at 120 Hz so changes in display rate
// don't change the lag between the hull, the hips and the head.
function spring(m, x, v, target, omega, dt) {
  m[v] += dt * (omega * omega * (target - m[x]) - 1.58 * omega * m[v]);
  m[x] += dt * m[v];
}
function stepMotion(a, dt, isPlayer) {
  const m = a.motion;
  if (!dt) return;
  const speed = isPlayer ? a.speed : Math.hypot(a.speed, a.side);
  const throttle = clamp((speed - m.speed) / dt, -13, 13);
  const angular = clamp((a.heading - m.heading) / dt, -2.6, 2.6);
  const heave = m.lastY === null ? 0 : clamp((a.y - m.lastY) / dt, -16, 16);
  const shock = clamp((heave - m.heave) * 0.093, 0, 1);
  m.lastY = a.y;
  m.heading = a.heading;
  m.speed = speed;
  m.heave = ease(m.heave, heave, 18, dt);
  const g = clamp((speed * angular) / 23, -1, 1);
  const steering = isPlayer ? a.steer : clamp(a.side / 10, -1, 1);
  const lean = clamp(0.6 * g + 0.43 * steering - 0.38 * a.bank, -1, 1);
  const tuck = clamp(speed / (a.ski ? 40 : 17));
  const load = a.air ? 0.17 : clamp(0.58 * shock + 0.48 * a.impact + 0.25 * abs(lean) + 0.17 * tuck);
  spring(m, "tilt", "turn", lean, 12 * m.k, dt);
  spring(m, "compress", "dip", load, 17 * m.k, dt);
  spring(
    m,
    "drive",
    "push",
    clamp(0.65 * tuck + throttle * 0.027 + 0.1 * a.pitch, -0.25, 1),
    9 * m.k,
    dt,
  );
  spring(m, "head", "glance", 0.33 * steering + 0.16 * g, 15 * m.k, dt);
  spring(
    m,
    "hair",
    "swing",
    clamp(-0.48 * g - 0.54 * a.bank - 0.025 * m.turn, -0.86, 0.86),
    8.1 * m.k,
    dt,
  );
  m.lift = ease(m.lift, clamp(speed / 37 - m.heave * 0.025 + 0.52 * (a.under || 0)), 8, dt);
}
// Opponents launch from a steepening face at speed, then fly ballistically.
// Keep the skis in contact when the crest is too flat to generate lift.
function followWave(a, t, dt) {
  const x = a.x,
    z = a.z,
    dx = sin(a.heading),
    dz = -cos(a.heading);
  const radius = a.ski ? 1.12 : 0.81;
  const front = wave(x + dx * radius, z + dz * radius),
    rear = wave(x - dx * radius, z - dz * radius);
  const surface = wave(x, z) * 0.7 + (front + rear) * 0.15 + 0.053;
  const slope = (front - rear) / (radius * 2);
  const roll = wave(x - dz * 0.5, z + dx * 0.5) - wave(x + dz * 0.5, z - dx * 0.5);
  const speed = Math.hypot(a.speed, a.side);
  const rise = dt && a.lastSurface !== null ? clamp((surface - a.lastSurface) / dt, -18, 18) : 0;
  a.impact = ease(a.impact, 0, 7, dt);
  a.launchDelay = max(0, a.launchDelay - dt);
  if (
    !a.air &&
    dt &&
    speed > 8 &&
    !a.launchDelay &&
    a.rise > (a.ski ? 5 : 2.35) &&
    rise < a.rise &&
    surface > conditions[tide].level + 0.55 * conditions[tide].amp &&
    slope < 0.16
  ) {
    a.air = true;
    a.vy = clamp(0.51 * a.rise, 2.45, 5.26);
    a.trail.length = 0;
  }
  a.lastSurface = surface;
  a.rise = ease(a.rise, rise, 14, dt);
  if (a.air) {
    a.vy -= 9.81 * dt;
    a.y += a.vy * dt;
    if (a.y < surface) {
      a.impact = clamp((rise - a.vy) / 8);
      a.air = false;
      a.launchDelay = 2.77 + 0.38 * a.id;
      a.vy = 0;
    }
  }
  if (!a.air) a.y = surface;
  const pitch = a.air ? atan2(a.vy, speed) * 0.89 : 0.075 + atan2(slope, 1);
  const tilt = clamp(-a.side * 0.033 + (a.air ? 0 : 0.69 * atan2(roll, 1)), -0.69, 0.69);
  a.pitch = dt ? ease(a.pitch, pitch, a.air ? 6 : 15, dt) : pitch;
  a.bank = dt ? ease(a.bank, tilt, 10, dt) : tilt;
  stepMotion(a, dt, false);
  if (!a.air && speed > 3 && (!a.trail.length || t - a.trail.at(-1).t > 0.06))
    a.trail.push({ x, z, t, dir: a.heading });
  while (a.trail.length && t - a.trail[0].t > 0.68) a.trail.shift();
}
