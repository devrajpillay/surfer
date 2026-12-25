// The shader and physics share the same displacement equation. The main swell
// steepens at the crest, modulated by wave groups, crossing seas and shoaling.
const conditions = [
  { name: "Low tide", amp: 0.65, rate: 0.78, level: -0.18 },
  { name: "High tide", amp: 1.46, rate: 1, level: 0.06 },
  { name: "King tide", amp: 2.48, rate: 1.18, level: 0.34 },
];
let tide = 1,
  P,
  keys = {},
  jumpBuffer = 0,
  best = 0,
  elapsed = 0;
const held = (...names) => names.some((k) => keys[k]);
function wave(x, z, time = P.time) {
  const c = conditions[tide],
    t = time * c.rate;
  const shoal = smooth(2, -24, z);
  const a = 0.158 * z - 0.92 * t + 0.029 * x + 0.47 * sin(0.074 * x + 0.025 * z + 0.27 * t) + 2.2;
  const b = 0.232 * z - 1.23 * t - 0.095 * x + 0.54 * sin(0.04 * z + 0.13 * t);
  const group = 1 + 0.34 * sin(0.048 * z - 0.32 * t - 0.047 * x) + 0.19 * sin(0.092 * x + 0.17 * t);
  const f = cos(a),
    g = cos(b);
  return (
    c.level +
    mix(0.16, c.amp, shoal) *
      ((f + 0.29 * (2 * f * f - 1) + 0.09 * (4 * f * f * f - 3 * f)) * group +
        0.31 * g +
        0.13 * sin(0.312 * z + 0.23 * x - 1.74 * t)) +
    0.058 * sin(0.78 * z - 0.42 * x - 2.18 * t) +
    0.032 * sin(1.53 * z + 0.51 * x - 2.54 * t)
  );
}
// Steer into a swell to track a point on its moving face. Project the
// crest velocity along shore by differentiating the primary wave phase.
function waveFace(x, z, time) {
  const rate = conditions[tide].rate,
    t = time * rate,
    k = 0.074 * x + 0.025 * z + 0.27 * t;
  const a = 0.158 * z - 0.92 * t + 0.029 * x + 0.47 * sin(k) + 2.2;
  return {
    phase: a - round(a / TAU) * TAU,
    value: a,
    x: 0.029 + 0.03478 * cos(k),
    z: 0.158 + 0.01175 * cos(k),
    t: rate * (-0.92 + 0.1269 * cos(k)),
  };
}
// A pitching lip is a real 3D surface above the rideable wave face.
// Solve for the same moving primary crest used by the board and the sea shader.
function crestAt(x, seedZ, time, phase = round(waveFace(x, seedZ, time).value / TAU) * TAU) {
  let z = seedZ;
  for (let k = 0; k < 4; k++) {
    const f = waveFace(x, z, time);
    z -= (f.value - phase) / f.z;
  }
  return z;
}
function barrelProfile(x, z, time) {
  const peak = wave(x, z, time),
    // Continuous but uneven peeling sections rather than identical rigid tubes.
    peel = 0.84 + 0.16 * sin(x * 0.105 + time * 0.65 + z * 0.09),
    strength = (tide === 2 ? 4.8 : 3.7) * peel;
  return [
    [z - 2.2, wave(x, z - 2.2, time) - 0.02],
    [z + 0.6, peak + strength * 1.15],
    [z + 8.2, peak + strength * 0.83],
    [z + 6.35, wave(x, z + 6.35, time) + 0.82 + 0.25 * peel],
  ];
}
function barrelPoint(profile, u) {
  const a = 1 - u, weights = [a*a*a, 3*a*a*u, 3*a*u*u, u*u*u];
  return [0, 1].map(axis => weights.reduce((sum, w, i) => sum + w * profile[i][axis], 0));
}
function barrelRoof(x, z, time) {
  if (!tide || z > -22) return -Infinity;
  const profile = barrelProfile(x, crestAt(x, z, time), time);
  let last = barrelPoint(profile, 0), roof = -Infinity;
  for (let i = 1; i <= 20; i++) {
    const next = barrelPoint(profile, i / 20);
    if ((z - last[0]) * (z - next[0]) <= 0 && abs(next[0] - last[0]) > 0.0001)
      roof = max(roof, mix(last[1], next[1], (z - last[0]) / (next[0] - last[0])));
    last = next;
  }
  return roof;
}
const sand = (x, z) =>
  max(-9, z * 0.087 + min(z + 2, 0) * 0.36) +
  0.036 * sin(0.55 * x + 0.3 * z) +
  0.024 * sin(1.5 * x - 0.73 * z);
function createState(ski, seconds = 0) {
  const z = ski ? startZ : 19;
  P = {
    ski,
    x: 0,
    z,
    time: 0,
    y: 0,
    vy: 0,
    speed: ski ? 10 : 3,
    phase: 0,
    heading: 0,
    steer: 0,
    pitch: 0,
    bank: 0,
    pop: ski ? 1 : 0,
    run: !ski,
    air: false,
    airTime: 0,
    spin: 0,
    spinDir: 0,
    under: 0,
    depth: 0,
    score: 0,
    dist: 0,
    ringCount: 0,
    rings: [],
    lastRingX: 0,
    gateZ: seconds ? startZ - 52 : ski ? startZ - 36 : -29,
    hint: 0,
    notice: 0,
    switchTimer: 0,
    trail: [],
    particles: [],
    cam: [0, 2, z + 4],
    aim: [0, 1.2, z],
    roll: 0,
    impact: 0,
    carve: 0,
    lock: 0,
    faceTime: 0,
    barrel: 0,
    barrelTime: 0,
    release: 0,
    boost: 0,
  };
  newField(P, seconds);
  P.y = ski ? wave(0, z) : sand(0, z);
  P.cam[1] = P.y + 1.5;
  if (P.race) {
    P.cam = [P.x, P.y + 2.43, P.z + 6.95];
    P.aim = [P.x, P.y + 0.88, P.z - 1];
  }
  for (let i = 0; i < 6; i++) newRing();
  keys = {};
  jumpBuffer = 0;
  elapsed = 0;
}
function newRing() {
  const p = P,
    idx = p.rings.length;
  if (p.race) {
    const d = startZ - p.gateZ;
    p.rings.push({ x: courseX(d) + 4.4 * sin(d * 0.041), z: p.gateZ, got: false });
    p.gateZ -= 75 + 8 * sin(d * 0.03);
    return;
  }
  const x = idx === 0 ? p.x : mix(p.lastRingX, p.x, 0.32) + sin(1.82 - p.gateZ * 0.069) * 8.8;
  p.rings.push({ x, z: p.gateZ, got: false });
  p.gateZ -= 32 + 4 * sin(p.gateZ);
  p.lastRingX = x;
}
function switchRide() {
  if (!P || P.race || P.run || P.pop < 1 || P.switchTimer > 0) return;
  P.ski = !P.ski;
  P.diveTime = P.burst = 0;
  P.launch = false;
  P.trail.length = 0;
  feedback("switch");
  P.lock = 0;
  P.faceTime = 0;
  P.barrel = P.barrelTime = 0;
  P.under = P.depth = P.vy = P.spin = P.spinDir = P.airTime = 0;
  P.air = false;
  P.y = wave(P.x, P.z);
  P.switchTimer = 0.65;
  splash(120, 1.6);
  feedback("splash");
  notifyRide(P.ski ? "Jet ski" : "Surfboard");
  setRideText();
}
function splash(count, force = 1) {
  const p = P;
  for (let i = 0; i < count && p.particles.length < 480; i++) {
    let side = random() > 0.5 ? 1 : -1,
      w = (0.7 + random() * 2.9) * force * side,
      h = (1.2 + random() * 3.4) * force,
      off = random() * 0.84;
    p.particles.push({
      x: p.x - cos(p.heading) * (-side * 0.22) - sin(p.heading) * off,
      y: p.y + 0.08,
      z: p.z + cos(p.heading) * off + sin(p.heading) * side * 0.22,
      vx: w * cos(p.heading) + sin(p.heading) * p.speed * 0.3,
      vy: h,
      vz: sin(p.heading) * w - cos(p.heading) * p.speed * 0.3 + 1.3,
      l: 1,
      decay: 1.05 + random() * 1.3,
      r: 0.012 + random() ** 2 * 0.075,
    });
  }
}
function simulate(dt) {
  const p = P;
  if (p.race?.done) return;
  if (p.race?.ticks < 0) {
    readyGrid(p, dt);
    return;
  }
  if (p.race) p.race.ticks++;
  p.diveCooldown = p.diveCooldown <= dt + 1e-8 ? 0 : p.diveCooldown - dt;
  p.burst = max(0, p.burst - dt);
  p.time += dt;
  elapsed += dt;
  jumpBuffer = max(0, jumpBuffer - dt);
  p.notice -= dt;
  p.hint -= dt;
  p.switchTimer = max(0, p.switchTimer - dt);
  p.boost = max(0, p.boost - dt);
  const gas = held("KeyW", "ArrowUp", "ShiftLeft"),
    brake = held("KeyS", "ArrowDown");
  const turn = Number(held("KeyD", "ArrowRight")) - Number(held("KeyA", "ArrowLeft"));
  p.steer = ease(p.steer, turn, 7, dt);
  const steering = p.run ? 0.29 : p.race ? 0.806 : p.ski ? 1.02 : 1.28;
  p.release -= dt;
  let face = waveFace(p.x, p.z, p.time);
  let engaged =
    !p.air && !p.ski && p.under < 0.1 && abs(p.steer) > 0.81 && turn && p.z < -18 && p.release <= 0;
  if (engaged && p.faceTime === 0 && p.z < -39 && face.phase > 0.2 && face.phase < 1.22) {
    p.faceTime = 0.001;
    notifyRide("Wave caught");
  }
  if (!engaged || p.faceTime > 5.25) {
    if (p.faceTime > 0) p.release = 1.42;
    if (p.faceTime > 0.55) {
      const bonus = round(p.faceTime * 95 + p.barrelTime * 165);
      p.score += bonus;
      notifyRide((p.barrelTime > 0.5 ? "Barrel ride  +" : "Wave ride  +") + bonus);
    }
    p.faceTime = 0;
    p.barrelTime = 0;
  }
  if (p.faceTime > 0) p.faceTime += dt;
  p.lock = ease(p.lock, p.faceTime > 0 ? 1 : 0, p.faceTime > 0 ? 8 : 5, dt);
  let forward = steering * p.steer * (p.diveTime ? 0.74 : 1);
  if (p.race) {
    const deviation = p.x - courseX(startZ - p.z + 6);
    p.offCourse = smooth(12, 17, abs(deviation));
    forward = mix(forward, -Math.sign(deviation) * 0.58, p.offCourse);
  }
  const drift = clamp(
    (-face.t - face.x * p.speed * p.steer + (0.57 - face.phase) * 1.85) / face.z,
    -4,
    10,
  );
  let heading = atan2(sin(forward), mix(cos(forward), -drift / max(6, p.speed), p.lock));
  p.heading = ease(p.heading, heading, p.run ? 6 : p.air ? 1.6 : p.ski ? 4.15 : 4.5 + 5 * p.lock, dt);
  const dx = sin(p.heading),
    dz = -cos(p.heading);
  let target = p.run
    ? gas
      ? 7.2
      : 5.55
    : p.ski
      ? gas
        ? 31.3
        : brake
          ? 5
          : p.race
            ? 26.4
            : 19.4
      : gas
        ? 13.4
        : brake
          ? 5.3
          : 9.3;
  if (p.ski) {
    target += 4.9 * smooth(0, 0.75, p.boost) + p.draft * 2.45;
    target -= p.steer * p.steer * 2.2 + p.offCourse * 9;
    target = mix(target, brake ? 12 : gas ? 30.2 : 25.8, p.under);
    target += p.launchPower * 9.6 * smooth(0, 1.9, p.burst);
  } else target += (p.boost > 0 ? 3 : 0) - abs(p.steer) * 0.43 - p.under * 2;
  // Planing drag, wave-face acceleration along travel, and assisted cruising.
  const slope =
    p.run || p.air
      ? 0
      : (wave(p.x + dx * 0.65, p.z + dz * 0.65) - wave(p.x - dx * 0.65, p.z - dz * 0.65)) / 1.3;
  p.speed = clamp(
    p.speed +
      dt *
        ((target - p.speed) * (p.air ? 0.24 : p.run ? 3 : p.ski ? (brake ? 2.3 : 1.38) : 1.55) -
          (6.8 * slope) / (1 + slope * slope)),
    3,
    p.ski ? 43 : 28,
  );
  const vx = dx * p.speed,
    vz = mix(dz * p.speed, drift, p.lock);
  p.x += vx * dt;
  p.z += vz * dt;
  p.dist += Math.hypot(vx, vz) * dt;
  if (p.run) p.x = clamp(p.x, -2.75, 2.75);
  p.phase += dt * p.speed * 1.98;
  const water = wave(p.x, p.z),
    ground = sand(p.x, p.z);
  p.impact = ease(p.impact, 0, 7, dt);
  if (p.run) {
    p.y = ground;
    if (ground < water && random() < 0.5) splash(2, 0.44);
    if (p.z < -1.53 + conditions[tide].level * 3.5) {
      p.run = false;
      p.vy = 1.4;
      p.y = water;
      feedback("splash");
      splash(80, 0.8);
    }
  } else {
    p.pop = min(1, p.pop + dt * 1.48);
    const front = wave(p.x + dx * 0.85, p.z + dz * 0.85),
      back = wave(p.x - dx * 0.85, p.z - dz * 0.85);
    const across = wave(p.x - dz * 0.49, p.z + dx * 0.49) - wave(p.x + dz * 0.49, p.z - dx * 0.49);
    const dive = !p.ski && held("KeyC") && p.z < -17 && !p.air;
    if (p.diveTime > 0) {
      skiDive(dt, water, ground);
    } else {
      p.under = ease(p.under, dive ? 1 : 0, dive ? 3.3 : 3.9, dt);
      p.depth = ease(p.depth, dive ? 3.6 + 0.27 * sin(p.time * 1.2) : 0, dive ? 2.4 : 3.5, dt);
      let surface =
        mix(0.7 * water + 0.15 * (front + back) + 0.042, conditions[tide].level, p.under * 0.88) -
        p.depth;
      const crest = clamp(((water - conditions[tide].level) / conditions[tide].amp) * 0.6 + 0.26);
      if (!p.air) {
        const v = (surface - p.y) / dt;
        p.vy = ease(p.vy, v, 15, dt);
        p.y = surface;
        if (p.pop === 1 && p.under < 0.06 && jumpBuffer > 0) {
          const impulse =
            clamp(4.45 + crest * 2.3 + max(0, p.vy) * 0.42 + 0.07 * p.speed, 4.5, 10.6) *
            (p.ski ? 0.83 : 1);
          // If a steep face is rising faster than the board can clear it,
          // keep the pop loaded until the lip, then enter ballistic flight.
          let clear = true;
          for (const h of [0.065, 0.15, 0.28, 0.39]) {
            const lip = wave(p.x + vx * h, p.z + vz * h, p.time + h);
            if (lip > surface + impulse * h - 4.905 * h * h) clear = false;
          }
          if (!clear) jumpBuffer = max(jumpBuffer, 0.16);
          else {
            p.air = true;
            p.vy = impulse;
            p.airTime = 0;
            p.spinDir = 0;
            p.spin = 0;
            jumpBuffer = 0;
            splash(54, 1);
            feedback("jump");
          }
        }
        // Count sustained rail turns once, and bank them on release.
        if (!p.race && abs(p.steer) > 0.58 && p.pop === 1 && !dive && !p.faceTime) p.carve += dt;
        else if (p.carve > 0) {
          if (p.carve > 0.58 && !p.faceTime) {
            const n = min(150, round(p.carve * 48));
            p.score += n;
            notifyRide("Carve  +" + n);
          }
          p.carve = 0;
        }
      }
      if (p.air) {
        p.vy -= 9.81 * dt;
        p.y += p.vy * dt;
        p.airTime += dt;
        if (turn && p.airTime < 0.42 && !p.ski && !p.spinDir) p.spinDir = turn;
        if (p.spinDir) p.spin = -p.spinDir * TAU * smooth(0.04, 0.99, p.airTime);
        // In a breakout the hull can meet a rising wave while the jet
        // is still pushing up. Ride over the lip, shedding some forward
        // energy into lift. Only a descending hull can land the launch.
        if (p.launch && p.vy > 0 && p.y < surface) {
          const rise = surface - p.y;
          p.y = surface;
          p.vy = min(12, p.vy + rise * 0.62);
          p.speed = sqrt(max(9, p.speed * p.speed - 2 * 9.81 * rise));
        } else if (p.y <= surface && p.airTime > 0.16) {
          const trick = abs(p.spin) > 5.45,
            points = round(p.airTime * 105) + (trick ? 250 : 0);
          p.air = false;
          if (p.launch) {
            p.speed *= 0.96;
            p.launch = false;
          }
          p.airTime = 0;
          p.y = surface;
          p.impact = 1;
          p.score += points;
          if (!p.race) notifyRide((trick ? "Air 360" : p.ski ? "Jet air" : "Aerial") + "  +" + points);
          p.spin -= round(p.spin / TAU) * TAU;
          p.spinDir = 0;
          p.vy = 0;
          splash(94, 1.18);
          feedback("splash");
        }
      } else p.spin = ease(p.spin, 0, 14, dt);
      const pitch = p.air
        ? atan2(p.vy, p.speed) * 0.73
        : atan2(front - back, 1.7) + 0.055 + (p.ski ? 0.06 : 0);
      p.pitch = ease(p.pitch, mix(pitch, -0.05 + 0.07 * cos(p.time * 2), p.under), p.air ? 5 : 22, dt);
    }
    p.bank = ease(
      p.bank,
      clamp((p.air ? 0 : atan2(across, 0.98) * 0.9) - p.steer * (p.ski ? 0.31 : 0.23), -0.8, 0.8),
      8,
      dt,
    );
    // A brief sheet of water peels off the hull as it leaves the sea.
    if (p.launch && p.airTime < 0.86) {
      const shed = 1 - p.airTime / 0.86;
      const first = p.particles.length;
      splash(floor(dt * 260 * shed + random()), 0.6 + 0.4 * shed);
      for (let i = first; i < p.particles.length; i++) {
        let a = p.particles[i];
        a.vx += vx * 0.51;
        a.vz += vz * 0.51;
        a.vy += p.vy * 0.7 - 2.25;
        a.r *= 0.73;
      }
    }
    if (!p.air && p.under < 0.21 && p.pop > 0.28) {
      if (!p.trail.length || p.time - p.trail.at(-1).t > 0.035)
        p.trail.push({ x: p.x, z: p.z, t: p.time, dir: p.heading });
      splash(
        floor(dt * (p.ski ? 220 : 110) * (1 + abs(p.steer)) + random()),
        (p.ski ? 0.78 : 0.48) + 0.4 * abs(p.steer),
      );
    }
    for (const ring of p.rings) {
      if (
        !ring.got &&
        abs(ring.z - p.z) < 1.35 &&
        abs(ring.x - p.x) < (p.race ? 3.7 : 2.4) &&
        abs(p.y - water) < (p.race ? 4.6 : 3.4) &&
        !p.diveTime
      ) {
        ring.got = true;
        p.score += 250;
        p.boost = p.ski ? 2.5 : 1.55;
        p.ringCount++;
        notifyRide(p.race ? "Ring boost" : "Ring  +250");
        feedback("ring");
      }
    }
    if (p.rings[0].z > p.z + 14) {
      p.rings.shift();
      newRing();
    }
    if (!p.race && abs(p.rings[0].x - p.x) > 43 && p.lock < 0.06) {
      p.gateZ = p.z - 36;
      p.rings.length = 0;
      p.lastRingX = p.x;
      for (let j = 0; j < 6; j++) newRing();
    }
  }
  while (p.trail.length && p.time - p.trail[0].t > 1.6) p.trail.shift();
  for (let i = p.particles.length - 1; i >= 0; i--) {
    let a = p.particles[i];
    a.vy -= 10 * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.z += a.vz * dt;
    a.l -= dt * a.decay;
    if (a.l < 0) p.particles.splice(i, 1);
  }
  updateField(p, dt);
  const phaseNow = waveFace(p.x, p.z, p.time).phase;
  const inBarrel = !p.ski && !p.air && p.under < 0.08 && p.faceTime > 0 &&
    phaseNow > 0.22 && phaseNow < 0.96 && barrelRoof(p.x, p.z, p.time) > p.y + 1.65;
  if (inBarrel) {
    if (!p.barrelTime) notifyRide("Inside the barrel");
    p.barrelTime += dt;
  }
  p.barrel = ease(p.barrel, inBarrel ? 1 : 0, 7, dt);
  const high = p.ski ? 2.57 : mix(1.84, 1.34, p.barrel);
  const range =
    (p.run ? 3.3 : p.ski ? 5.65 : 4.02) +
    p.speed * (p.ski ? 0.009 : 0.034) -
    (p.ski ? 0.84 : -0.28) * p.under;
  const yaw = mix(p.heading * (0.62 - 0.06 * p.lock), Math.sign(p.steer || p.heading) * PI / 2, p.barrel),
    cx = p.x - range * sin(yaw),
    cz = p.z + range * cos(yaw);
  const camBase = max(p.run ? p.y : water, p.y - 0.45);
  let cy = max(camBase + high + abs(p.steer) * 0.32, wave(cx, cz) + 1.05);
  if (p.barrel > 0.05) {
    const roof = barrelRoof(cx, cz, p.time);
    if (roof > wave(cx, cz) + 1.45) cy = mix(cy, min(cy, roof - 0.36), p.barrel);
  }
  cy = mix(cy, p.y + (p.ski ? 1.28 : 0.95), p.under);
  p.cam[0] = ease(p.cam[0], cx, 9, dt);
  p.cam[2] = ease(p.cam[2], cz, p.ski ? 18 : 9, dt);
  p.cam[1] = ease(p.cam[1], cy, p.ski ? (p.under > 0.05 ? 14 : 6.5) : p.under > 0.1 ? 7 : 4.4, dt);
  if (p.diveTime ? p.diveTime < 0.18 : p.under < 0.35) {
    const startHeight = p.diveTime ? max(water, p.y) : p.y;
    let clearance = p.cam[1];
    // Avoid foreground crests intersecting the sight line to the board.
    for (let f = 0.22; f < 1.01; f += 0.13) {
      let wx = mix(p.x, p.cam[0], f),
        wz = mix(p.z, p.cam[2], f);
      clearance = max(clearance, startHeight + (wave(wx, wz) - startHeight - 0.09) / f + 0.74);
    }
    p.cam[1] = mix(p.cam[1], clearance, smooth(0.18, 0, p.diveTime) * (1 - 0.82 * p.barrel));
  }
  const aimY = mix(p.y + (p.run ? 1.24 : p.ski ? 0.99 : 0.98), p.y + (p.ski ? 0.97 : 0.73), p.under);
  p.aim[0] = p.x + 0.7 * sin(p.heading);
  p.aim[1] = ease(p.aim[1], aimY, p.air ? 12 : 16, dt);
  p.aim[2] = p.z - 0.46;
  p.roll = ease(p.roll, p.steer * 0.052, 4, dt);
}
