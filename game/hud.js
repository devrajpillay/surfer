const counted = (n, word) => n + " " + word + (n === 1 ? "" : "s");
const raceName = (r) => (r.duration === 180 ? "Sprint" : "Endurance");
function menuItems() {
  const nav = {
    home: "choices",
    lineup: "riderOptions",
    events: "eventOptions",
    pause: "pauseOptions",
    results: "finishOptions",
  }[state];
  return nav ? [...el(nav).querySelectorAll("button:not([hidden])")] : [];
}
function raceClock(r) {
  const s = Math.ceil(r.duration - max(0, r.ticks) / 120);
  return String(floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}
function showNames(p) {
  const labels = el("tags").children;
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const taken = [];
  for (const a of p.rivals) {
    let label = labels[a.id];
    label.hidden = true;
    if (frontView || underwater || !p.race || a.z > p.z + 1 || a.z < p.z - 46 || p.diveTime > 0)
      continue;
    const m = cameraMatrix,
      loc = [a.x, a.y + 2.16, a.z];
    const w = m[3] * a.x + m[7] * loc[1] + m[11] * a.z + m[15];
    if (w <= 0.1) continue;
    const q = point(m, loc);
    let x = (1 + q[0] / w) * width * 0.5,
      y = (1 - q[1] / w) * height * 0.5;
    if (x < 32 || x > width - 32 || y < height * 0.21 || y > height * 0.76) continue;
    if (
      abs(x - width * 0.5) < 53 &&
      y > height * (p.race.ticks < 0 ? 0.18 : 0.382) &&
      y < height * 0.64
    )
      continue;
    let visible = true;
    for (const f of [0.24, 0.51, 0.73]) {
      const X = mix(renderEye[0], a.x, f),
        Z = mix(renderEye[2], a.z, f);
      if (wave(X, Z) > mix(renderEye[1], loc[1] - 0.4, f)) visible = false;
    }
    if (!visible || taken.some(([u, v]) => abs(u - x) < 72 && abs(v - y) < 31)) continue;
    taken.push([x, y]);
    label.hidden = false;
    label.style.left = round(x) + "px";
    label.style.top = round(y) + "px";
  }
}
function competitionHUD(p) {
  const r = p.race;
  el("startLights").hidden = !(r && r.ticks < 0);
  if (r) {
    el("timeLeft").textContent = raceClock(r);
    el("raceTimer").style.setProperty("--charge", clamp(1 - r.ticks / (120 * r.duration)));
    el("raceTimer").classList.toggle("last", r.duration - r.ticks / 120 <= 10);
    const count = Math.ceil(-r.ticks / 120);
    if (count > 0 && el("startLights").textContent !== String(count)) {
      el("startLights").textContent = count;
      el("startLights").animate(
        [
          { transform: "translate(-50%,-50%) scale(1.35)", opacity: 0 },
          { transform: "translate(-50%,-50%)", opacity: 1 },
        ],
        { duration: 200, fill: "both" },
      );
    }
    el("dist").textContent =
      raceName(r) +
      "  ·  " +
      round(startZ - p.z).toLocaleString("en-US") +
      " m  ·  " +
      counted(p.ringCount, "ring");
  }
  if (p.ski) {
    let label = "Dive ready",
      charge = 1,
      shade = "#53f4e8";
    if (p.diveTime) {
      label = "Diving  " + p.diveTime.toFixed(1) + " s";
      charge = p.diveTime / 3;
    } else if (p.burst) {
      shade = "#ffcf31";
      label = "Boost  " + p.burst.toFixed(1) + " s";
      charge = p.burst / 2.7;
    } else if (p.diveCooldown > 0) {
      label = "Recharge  " + p.diveCooldown.toFixed(1) + " s";
      charge = 1 - p.diveCooldown / 5;
      shade = "#e5edf2";
    } else if (p.air) {
      label = "Airborne";
      shade = "#ffcf31";
    }
    el("diveStatus").style.setProperty("--accent", shade);
    el("diveStatus").style.setProperty("--charge", charge);
    el("diveLabel").textContent = label;
    el("diveStatus").hidden = r?.ticks < 0;
    el("dive").classList.toggle("cooldown", !!p.diveCooldown);
  }
  showNames(p);
}
function finishRace() {
  const r = P.race;
  const medals = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
  const key = "riptide.record." + r.duration;
  const distance = round(startZ - P.z);
  let record = 0;
  try {
    record = Number(localStorage.getItem(key)) || 0;
    if (distance > record) localStorage.setItem(key, String(distance));
  } catch {}
  el("eventName").textContent =
    raceName(r) + "  ·  " + r.duration / 60 + " min  ·  " + conditions[tide].name;
  el("finishTitle").textContent = r.place === 1 ? "Victory" : medals[r.place - 1] + " place";
  el("finishStats").textContent =
    round(r.top * 3.6) +
    " km/h peak  ·  " +
    counted(P.dives, "dive") +
    "  ·  " +
    counted(P.ringCount, "ring");
  el("standings").innerHTML = raceStandings(P)
    .map(
      (a, i) =>
        '<div class="' +
        (a.player ? "me" : "") +
        '"><b>' +
        medals[i] +
        '</b><span style="--paint:#' +
        a.paint.toString(16).padStart(6, "0") +
        '">' +
        a.name +
        "</span>" +
        (a.player && distance > record ? "<small>Personal best</small>" : "") +
        "<strong>" +
        round(a.distance).toLocaleString("en-US") +
        " m</strong></div>",
    )
    .join("");
  show("results");
  feedback("ring");
}
