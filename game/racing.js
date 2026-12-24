// All distances are metres. Both events use the same 120 Hz simulation clock.
const startZ = -27;
const grid = [
  { name: "Mika", paint: 0x12e4e2, lane: -5, gap: 4, pace: 30.55 },
  { name: "Rio", paint: 0xff6243, lane: 5, gap: 5, pace: 31.15 },
  { name: "Zane", paint: 0x6ba0ff, lane: -10, gap: 10, pace: 29.86 },
  { name: "Nico", paint: 0xbdff4b, lane: 10, gap: 10, pace: 29.45 },
  { name: "Kai", paint: 0xff5da1, lane: 0, gap: 15, pace: 30.92 },
];
function courseX(d) {
  return (13 * sin(d * 0.016) + 6 * sin(d * 0.032) + 4 * sin(d * 0.0065)) * smooth(25, 120, d);
}
function newField(p, seconds) {
  p.race = seconds ? { duration: seconds, ticks: -360, place: 6, done: false, top: 0 } : null;
  p.rivals = grid.map((r, i) => ({
    ...r,
    id: i,
    x: r.lane,
    z: startZ - r.gap,
    y: 0,
    speed: seconds ? 0 : p.speed,
    heading: 0,
    pitch: 0,
    bank: 0,
    ski: p.ski,
    trail: [],
    side: 0,
  }));
  p.draft = 0;
  p.offCourse = 0;
  p.diveTime = 0;
  p.diveCooldown = 0;
  p.diveStart = 0;
  p.burst = 0;
  p.launch = false;
  p.dives = 0;
  p.lastDive = -10;
  p.launchPower = 0;
  if (seconds) p.speed = 0;
  updateField(p, 0);
}
function startDive() {
  const p = P;
  if (!p.ski || p.air || p.diveTime || p.diveCooldown > 0 || p.race?.ticks < 0 || p.race?.done) return;
  p.diveTime = 3;
  p.carve = 0;
  p.diveStart = p.y;
  p.lastDive = p.time;
  p.dives++;
  p.trail.length = 0;
  jumpBuffer = 0;
  splash(68, 1.03);
  feedback("dive");
}
function skiDive(dt, water, bed) {
  const p = P;
  p.diveTime = max(0, p.diveTime - dt);
  const t = 3 - p.diveTime,
    entry = smooth(0, 0.69, t);
  // Ease through the surface and level out below the troughs. At low
  // speed the hull has less downforce and follows a shallower trajectory.
  const depth = 4.8 + 0.039 * min(32, p.speed) + 0.15 * sin(t * 3.4);
  const floorY = max(bed + 1.45, min(conditions[tide].level - depth, water - 2.8));
  const plunge = mix(p.diveStart, floorY, entry);
  const h = clamp((t - 2.28) / 0.72);
  // Cubic Hermite ascent reaches the local surface with positive velocity.
  const ascent = h * h * (2 - h);
  const next = mix(plunge, water + 0.065, ascent);
  p.vy = ease(p.vy, (next - p.y) / dt, 14, dt);
  p.y = next;
  p.depth = max(0, water - p.y);
  p.under = smooth(0, 0.48, t) * (1 - smooth(2.67, 3, t));
  p.pitch = ease(p.pitch, clamp(atan2(p.vy, max(p.speed, 12)), -0.62, 0.65), 12, dt);
  if (p.diveTime < 1e-6) {
    p.diveTime = p.depth = p.under = 0;
    // Convert a limited fraction of buoyant rise and thrust into a launch.
    const lift = sqrt(2 * 9.81 * depth * 0.45);
    // Read the oncoming lip a hull-length ahead. Water rising
    // underneath the hull imparts extra vertical momentum.
    const hAhead = 0.12;
    const lip = wave(
      p.x + sin(p.heading) * p.speed * hAhead,
      p.z - cos(p.heading) * p.speed * hAhead,
      p.time + hAhead,
    );
    const ramp = clamp((lip - water) / hAhead, 0, 10);
    p.vy = clamp(lift + p.speed * 0.071 + clamp(p.vy, 0, 11) * 0.13 + ramp * 0.14, 7.6, 11.5);
    p.launchPower = clamp(p.speed / 30, 0.4, 1);
    p.speed = min(42, p.speed + 7.2 + 4.9 * p.launchPower);
    p.air = p.launch = true;
    p.airTime = 0;
    p.burst = 2.7;
    p.diveCooldown = 5;
    p.trail.length = 0;
    splash(215, 2.15);
    feedback("splash");
    notifyRide("Breakout");
  }
}
function raceStandings(p) {
  const rows = [
    { name: "You", paint: 0xffcd32, distance: startZ - p.z, player: true },
    ...p.rivals.map((a) => ({
      name: a.name,
      paint: a.paint,
      distance: startZ - a.z,
      player: false,
    })),
  ];
  return rows.sort((a, b) => b.distance - a.distance);
}
function readyGrid(p, dt) {
  p.time += dt;
  p.race.ticks++;
  p.y = wave(p.x, p.z) + 0.04;
  p.pitch = ease(p.pitch, 0.09 + atan2(wave(p.x, p.z - 0.8) - wave(p.x, p.z + 0.8), 1.6), 13, dt);
  p.cam = [p.x, p.y + 2.43, p.z + 6.95];
  p.aim = [p.x, p.y + 0.88, p.z - 1];
  updateField(p, dt);
  if (!p.race.ticks) {
    p.speed = 3;
    notifyRide("GO!");
    feedback("select");
  }
}
function updateField(p, dt) {
  const race = p.race,
    t = p.time;
  let draft = 0,
    place = 1;
  for (const a of p.rivals) {
    const i = a.id;
    let gap = p.z - a.z;
    const rolling = !race || race.ticks > 0;
    if (rolling) {
      const dist = startZ - a.z;
      let pace, lane;
      if (race) {
        // Rivals choose their own racing lines, take turns surging, and
        // draft to catch up. They always advance by their actual velocity.
        let line = courseX(dist + 10);
        lane = line + a.lane * (0.73 + 0.14 * cos(t * 0.3 + i)) + 2.2 * sin(t * 0.76 + i * 1.4);
        const racePush = smooth(race.duration - 28, race.duration - 8, race.ticks / 120);
        const chase = clamp((5 - gap) / 20) * (4.7 - 3.8 * racePush);
        const coast =
          clamp((gap - 7) / 24) *
          ((i === 3 ? 4 : 2.85) + clamp((gap - 27) / 22) * 3.2) *
          (1 - 0.72 * racePush);
        const push = sin(t * 0.71 + 3.1 * i) + 0.8 * sin(t * 0.33 + i);
        pace = a.pace + 1.35 + push + chase - coast + 2.5 * max(0, sin(t * 0.305 + i * 3.8)) ** 7;
        if (race.ticks < 840) pace -= 1.15;
      } else {
        // Nearby riders match the direction of a free ride, including
        // shoreward surfing, keeping daylight between boards.
        lane = p.x + a.lane + sin(0.57 * t + i) * 2.55 + sin(p.heading) * 6;
        let goal = a.gap + 5.8 * sin(t * 0.54 + 2 * i);
        if (p.z > startZ + 6) goal += p.z - startZ;
        pace = p.speed * cos(p.heading) + clamp((goal - gap) * 0.95, -9, 10);
        if (p.run || p.z > startZ + 7) pace = 0;
      }
      const delta = a.x - p.x;
      if (abs(gap) < 6 && abs(delta) < 2.4) lane += (delta > 0 ? 1 : -1) * 3;
      for (const other of p.rivals) {
        if (other === a || abs(other.z - a.z) > 4) continue;
        if (abs(other.x - a.x) < 2.65) lane += other.x > a.x ? -2 : 2;
      }
      a.side = ease(a.side, clamp((lane - a.x) * 2.25, -14, 14), 6, dt);
      a.x += a.side * dt;
      const u = abs(a.side);
      pace = race ? max(0, pace - u * u * 0.011) : pace;
      a.speed = ease(a.speed, pace, race ? 1.7 : 3.9, dt);
      a.z -= a.speed * dt;
      // A small hull deflection avoids two riders passing through each other.
      if (abs(a.z - p.z) < 2.7 && abs(a.x - p.x) < 1.38 && p.under < 0.1 && !p.air) {
        const push = (a.x >= p.x ? 1 : -1) * (1.38 - abs(a.x - p.x));
        a.x += push * 0.84;
        p.x -= push * 0.16;
      }
      a.heading = ease(a.heading, atan2(a.side, max(3, a.speed)), 6, dt);
      a.bank = ease(a.bank, -0.036 * a.side, 8, dt);
    }
    gap = p.z - a.z;
    if (gap > 0) place++;
    if (gap > 3 && gap < 17) draft = max(draft, clamp(1 - abs(a.x - p.x) / 2.6));
    a.ski = p.ski;
    if (gap < -22 || gap > 125) continue;
    a.y = wave(a.x, a.z) + 0.058;
    a.pitch = ease(a.pitch, 0.078 + atan2(wave(a.x, a.z - 0.95) - wave(a.x, a.z + 0.95), 1.9), 15, dt);
    if (abs(a.speed) > 3 && (!a.trail.length || t - a.trail.at(-1).t > 0.06))
      a.trail.push({ x: a.x, z: a.z, t, dir: a.heading });
    while (a.trail.length && t - a.trail[0].t > 0.68) a.trail.shift();
  }
  p.draft = ease(p.draft, draft, 4, dt);
  if (race) {
    race.place = place;
    race.top = max(race.top, p.speed);
    if (race.ticks >= race.duration * 120) race.done = true;
  }
}
