const el = (id) => document.getElementById(id);
let firstPerson = false,
  state = "home",
  fromHelp = "home",
  choice = 0,
  ready = false,
  last = 0,
  accumulator = 0,
  fpsTime = 0,
  fpsFrames = 0;
try {
  best = max(0, Number(localStorage.getItem("riptideBest")) || 0);
} catch {}
const coarse = matchMedia("(pointer:coarse)").matches;
const bindings = [
  ["Steer / spin in air", "A", "D", "←", "→"],
  ["Accelerate", "W", "↑"],
  ["Slow down", "S", "↓"],
  ["Jump", "Space"],
  ["Hold to dive on board", "C"],
  ["Switch ride on water", "J"],
  ["Camera", "V"],
  ["Pause / resume", "Esc"],
];
el("bindings").innerHTML = bindings
  .map(
    ([name, ...list]) =>
      "<div>" + name + "<span>" + list.map((s) => "<kbd>" + s + "</kbd>").join("") + "</span></div>",
  )
  .join("");
function choose(index) {
  let options = Array.from(
    document.querySelectorAll(state === "home" ? "#choices button" : "#pauseOptions button"),
  );
  choice = (index + options.length) % options.length;
  options.forEach((b, i) => b.classList.toggle("chosen", i === choice));
}
function show(mode) {
  state = mode;
  document.querySelector("header").hidden = mode === "help";
  el("home").hidden = mode !== "home" && !(mode === "help" && fromHelp === "home");
  el("hud").hidden = mode !== "play";
  el("cameraButton").hidden = mode !== "play";
  el("pauseButton").hidden = mode !== "play";
  el("shade").hidden = mode === "home" || mode === "play";
  el("pauseMenu").hidden = mode !== "pause";
  el("help").hidden = mode !== "help";
  keys = {};
  jumpBuffer = 0;
  document.querySelectorAll(".down").forEach((x) => x.classList.remove("down"));
  if (mode === "home" || mode === "pause") choose(0);
  if (mode === "home") {
    firstPerson = false;
    el("cameraButton").setAttribute("aria-pressed", "false");
    el("cameraButton").ariaLabel = "Rider camera";
  }
  if (mode === "play") {
    last = performance.now();
    accumulator = 0;
    fpsTime = 0;
    fpsFrames = 0;
  }
  soundUpdate();
}
function setRideText() {
  el("otherIcon").setAttribute("href", P.ski ? "#surf" : "#ski");
  el("otherName").textContent = P.ski ? "Switch to surf" : "Switch to jet ski";
  el("sport").textContent = P.ski ? "Jet ski" : "Surf";
  el("dive").ariaLabel = P.ski ? "Brake" : "Dive";
  el("rideTips").innerHTML =
    "<kbd>A</kbd><kbd>D</kbd> Steer <kbd>W</kbd> Speed <kbd>Space</kbd> Jump " +
    (P.ski ? "" : "<kbd>C</kbd> Dive ") +
    "<kbd>J</kbd> " +
    (P.ski ? "Surf" : "Jet ski");
}
function notifyRide(msg) {
  P.notice = 1.38;
  el("banner").textContent = msg;
}
function hud() {
  const p = P;
  el("speed").textContent = round(p.speed * 3.6);
  el("points").textContent = p.score.toLocaleString("en-US");
  el("banner").style.opacity = clamp(p.notice * 3);
  el("dist").textContent =
    conditions[tide].name +
    "  ·  " +
    (p.dist > 999 ? (p.dist / 1000).toFixed(2) + " km" : round(p.dist) + " m") +
    "  ·  " +
    p.ringCount +
    " rings";
  let hint = "";
  if (p.run) hint = coarse ? "Tap the arrows to steer" : "A / D   ·   Steer toward the water";
  else if (p.under > 0.4) hint = "Release " + (coarse ? "↓" : "C") + " to surface";
  else if (p.time < (p.ski ? 3.1 : 6.2) && p.pop === 1) hint = "Hit the gold rings for a boost";
  else if (p.faceTime > 0.5) hint = "Riding the face  ·  " + p.faceTime.toFixed(1) + " s";
  else if (p.time > 10 && p.time < 14 && !p.ski)
    hint = (coarse ? "Tap ↑" : "Space") + "   ·   Jump off a crest";
  else if (p.time > 17 && p.time < 21 && !p.ski)
    hint = "Hold " + (coarse ? "↓" : "C") + "   ·   Dive below the swell";
  else if (p.time > 24 && p.time < 28 && !p.ski) hint = "Hold a turn to catch a wave";
  if (p.notice > 0 || p.air || (firstPerson && p.faceTime === 0 && p.under < 0.4)) hint = "";
  if (el("callout").textContent !== hint) el("callout").textContent = hint;
  if (best < p.score) {
    best = p.score;
    try {
      localStorage.setItem("riptideBest", String(best));
    } catch {}
  }
}
function errorBox(err) {
  console.error(err);
  el("error").textContent = err.message || "Could not start WebGL. Try refreshing the page.";
  el("error").hidden = false;
  el("error").onclick = () => (el("error").hidden = true);
}
function start(ski) {
  try {
    if (!ready) {
      initialize();
      ready = true;
    }
    createState(ski);
    setRideText();
    show("play");
    hud();
    render();
  } catch (e) {
    show("home");
    errorBox(e);
  }
}
const step = 1 / 120;
function frame(now) {
  requestAnimationFrame(frame);
  if (state !== "play") return;
  let delta = max(0, (now - last) * 0.001);
  last = now;
  accumulator += min(software ? 0.28 : 0.1, delta);
  while (accumulator >= step) {
    simulate(step);
    accumulator -= step;
  }
  fpsTime += delta;
  fpsFrames++;
  if (fpsTime > 1.75) {
    const fps = fpsFrames / fpsTime;
    if (fps < 37 && resolution > (software ? 0.39 : 0.56)) {
      resolution = max(software ? 0.39 : 0.55, resolution * 0.82);
      renderWidth = 0;
    }
    if (fps > 56 && resolution < 1) {
      resolution = min(1, resolution + 0.05);
      renderWidth = 0;
    }
    fpsTime = fpsFrames = 0;
  }
  try {
    render();
    hud();
    soundUpdate();
  } catch (e) {
    show("home");
    errorBox(e);
  }
}
function act(action) {
  soundStart();
  feedback(action === "next" || action === "prev" ? "tap" : "select");
  switch (action) {
    case "surf":
    case "ski":
      start(action === "ski");
      break;
    case "mute":
      muted = !muted;
      el("audioIcon").setAttribute("href", muted ? "#muted" : "#speaker");
      document.querySelector("[data-do=mute]").ariaLabel = muted ? "Enable sound" : "Mute sound";
      soundUpdate();
      break;
    case "camera":
      firstPerson = !firstPerson;
      el("cameraButton").setAttribute("aria-pressed", String(firstPerson));
      el("cameraButton").ariaLabel = firstPerson ? "Chase camera" : "Rider camera";
      notifyRide(firstPerson ? "Rider view" : "Chase view");
      break;
    case "full":
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.fullscreenEnabled)
        document.documentElement.requestFullscreen().catch(() => {
          document.querySelector("[data-do=full]").hidden = true;
        });
      break;
    case "next":
    case "prev":
      tide = (tide + (action === "next" ? 1 : 2)) % 3;
      el("tideName").textContent = conditions[tide].name;
      break;
    case "help":
      fromHelp = state;
      show("help");
      break;
    case "close":
      show(fromHelp);
      break;
    case "pause":
      el("stats").textContent =
        P.score.toLocaleString("en-US") + " pts  ·  Best " + best.toLocaleString("en-US");
      show("pause");
      break;
    case "resume":
      show("play");
      break;
    case "restart":
      start(P.ski);
      break;
    case "other":
      if (P.run || P.pop < 1) start(!P.ski);
      else {
        P.switchTimer = 0;
        switchRide();
        show("play");
      }
      break;
    case "home":
      show("home");
      break;
  }
}
document.querySelectorAll("[data-do]").forEach((b) => {
  b.onclick = () => {
    b.blur();
    act(b.dataset.do);
  };
  if (b.classList.contains("choice"))
    b.onpointerenter = () => {
      if (state === "home" || state === "pause") choose([...b.parentNode.children].indexOf(b));
    };
});
function press(key) {
  keys[key] = true;
  if (key === "Space") jumpBuffer = 0.24;
  if (key === "KeyJ") switchRide();
}
document.querySelectorAll("[data-key]").forEach((b) => {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    press(b.dataset.key);
    b.classList.add("down");
  };
  b.onlostpointercapture =
    b.onpointerup =
    b.onpointercancel =
      () => {
        keys[b.dataset.key] = false;
        b.classList.remove("down");
      };
});
window.addEventListener("keydown", (e) => {
  const k = e.code;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if ((k === "Enter" || k === "Space") && document.activeElement.tagName === "BUTTON") return;
  if (["ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft", "Space", "Enter", "Escape"].includes(k))
    e.preventDefault();
  if (e.repeat) return;
  if (k === "KeyM") return act("mute");
  if (k === "KeyF") return act("full");
  if (state === "play") {
    if (k === "Escape" || k === "KeyP") act("pause");
    else if (k === "KeyV") act("camera");
    else press(k);
  } else if (state === "help") {
    if (k === "Escape" || k === "Enter" || k === "Space") act("close");
  } else {
    if (k === "Escape" || k === "KeyP") {
      if (state === "pause") act("resume");
      return;
    }
    if (k === "KeyW" || k === "ArrowUp" || k === "KeyS" || k === "ArrowDown") {
      choose(choice + (k === "KeyW" || k === "ArrowUp" ? -1 : 1));
      feedback("tap");
    }
    if (state === "home" && (k === "ArrowRight" || k === "ArrowLeft"))
      act(k === "ArrowRight" ? "next" : "prev");
    if (k === "Enter" || k === "Space")
      act(
        document.querySelector(state === "home" ? "#choices .chosen" : "#pauseOptions .chosen").dataset
          .do,
      );
  }
});
if (!document.fullscreenEnabled) document.querySelector("[data-do=full]").hidden = true;
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});
window.addEventListener("blur", () => {
  if (state === "play") act("pause");
});
window.addEventListener("resize", () => {
  renderWidth = 0;
  if (state === "pause") render();
});
document.addEventListener("fullscreenchange", () => {
  el("fsIcon").setAttribute("href", document.fullscreenElement ? "#shrink" : "#expand");
});
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  ready = false;
  show("home");
});
canvas.addEventListener("webglcontextrestored", () => {
  renderWidth = 0;
  ready = false;
});
requestAnimationFrame(frame);
