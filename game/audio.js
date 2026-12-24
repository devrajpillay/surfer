// Synthesized surf, propulsive engine tone and short scoring cues.
let AC,
  master,
  wash,
  windFilter,
  throttle,
  motor,
  muted = false;
function soundStart() {
  if (!window.AudioContext) return;
  if (AC) {
    if (AC.state === "suspended") AC.resume();
    return;
  }
  AC = new AudioContext();
  master = AC.createGain();
  master.connect(AC.destination);
  master.gain.value = muted ? 0 : 0.48;
  let sea = AC.createBuffer(1, AC.sampleRate * 5, AC.sampleRate),
    d = sea.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = 2 * Math.random() - 1;
  let source = AC.createBufferSource();
  source.buffer = sea;
  source.loop = true;
  windFilter = AC.createBiquadFilter();
  windFilter.type = "lowpass";
  windFilter.frequency.value = 1100;
  wash = AC.createGain();
  wash.gain.value = 0.12;
  source.connect(windFilter);
  windFilter.connect(wash);
  wash.connect(master);
  source.start();
  motor = AC.createOscillator();
  motor.type = "sawtooth";
  throttle = AC.createGain();
  throttle.gain.value = 0;
  let muffler = AC.createBiquadFilter();
  muffler.frequency.value = 280;
  motor.connect(muffler);
  muffler.connect(throttle);
  throttle.connect(master);
  motor.start();
}
function soundUpdate() {
  if (!AC) return;
  const running = state === "play",
    t = AC.currentTime;
  master.gain.setTargetAtTime(muted ? 0 : 0.48, t, 0.055);
  wash.gain.setTargetAtTime(
    running ? 0.25 + P.speed * 0.008 + 0.09 * sin(P.time * 1.6) + P.impact * 0.24 : 0.073,
    t,
    0.1,
  );
  windFilter.frequency.setTargetAtTime(running ? (underwater ? 310 : 860 + P.speed * 92) : 770, t, 0.15);
  throttle.gain.setTargetAtTime(running && P.ski ? 0.16 * (1 - 0.84 * P.under) : 0, t, 0.065);
  motor.frequency.setTargetAtTime(running ? 39 + P.speed * 3.85 + Number(P.air) * 31 : 50, t, 0.065);
}
function stopDiveSound() {
  const clip = el("diveSound");
  clip.pause();
  clip.currentTime = 0;
}
function feedback(type) {
  if (type === "switch") {
    stopDiveSound();
    return;
  }
  if (type === "dive") {
    const clip = el("diveSound");
    clip.volume = 0.84;
    clip.muted = muted;
    clip.currentTime = 0;
    clip.play().catch(() => {});
    return;
  }
  if (!AC || muted) return;
  const t = AC.currentTime;
  if (type === "splash" || type === "jump") {
    wash.gain.setValueAtTime(type === "jump" ? 0.25 : 0.78, t);
    return;
  }
  const notes = type === "ring" ? [523, 784, 1047] : type === "select" ? [440, 660] : [310];
  for (let j = 0; j < notes.length; j++) {
    let f = AC.createOscillator(),
      g = AC.createGain(),
      at = t + j * 0.079;
    f.frequency.value = notes[j];
    f.type = "sine";
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.136, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
    f.connect(g);
    g.connect(master);
    f.start(at);
    f.stop(at + 0.26);
  }
}
