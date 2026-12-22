// Paint the title once at high resolution, with tapered brush ends and dry bristles.
function paintTitle() {
  const c = document.getElementById("logo").getContext("2d");
  let seed = 3923;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const white = "#fffdf5";
  function stroke(points, w, color = white) {
    const pts = points.map(([x, y]) => [x - y * 0.285, y]);
    const path = new Path2D();
    path.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) {
      if (pts.length > 2 && i < pts.length - 1) {
        path.quadraticCurveTo(
          ...pts[i],
          (pts[i][0] + pts[i + 1][0]) / 2,
          (pts[i][1] + pts[i + 1][1]) / 2,
        );
      } else path.lineTo(...pts[i]);
    }
    const [x, y] = pts[0],
      v = pts[1],
      n = Math.atan2(v[1] - y, v[0] - x);
    c.strokeStyle = color;
    c.lineCap = "butt";
    c.lineJoin = "round";
    c.lineWidth = w * 0.88;
    c.stroke(path);
    for (let i = 0; i < w * 2; i++) {
      let a = (rand() - 0.5) * w,
        b = (rand() - 0.5) * w * 0.42;
      c.save();
      c.translate(Math.cos(n) * b - Math.sin(n) * a, Math.sin(n) * b + Math.cos(n) * a);
      c.lineWidth = rand() * 3 + 0.5;
      c.globalAlpha = rand() * 0.6 + 0.4;
      c.stroke(path);
      c.restore();
    }
  }
  c.save();
  c.translate(174, 139);
  c.rotate(-0.066);
  const line = (x, y, u, v, w) =>
    stroke(
      [
        [x, y],
        [u, v],
      ],
      w,
    );
  line(38, 6, 33, 330, 87);
  stroke(
    [
      [-16, 57],
      [148, -15],
      [202, 55],
      [181, 120],
      [67, 176],
    ],
    72,
  );
  line(70, 161, 175, 334, 81);
  line(282, 10, 269, 316, 83);
  line(390, 10, 376, 321, 85);
  stroke(
    [
      [348, 53],
      [465, -7],
      [536, 53],
      [515, 137],
      [379, 178],
    ],
    77,
  );
  line(671, 46, 651, 322, 86);
  line(568, 54, 799, 29, 75);
  line(870, 1, 847, 309, 89);
  line(984, 13, 969, 310, 82);
  stroke(
    [
      [941, 44],
      [1082, 12],
      [1171, 87],
      [1159, 193],
      [1094, 265],
      [955, 286],
    ],
    79,
  );
  line(1265, 31, 1242, 307, 86);
  line(1217, 52, 1430, 27, 75);
  line(1243, 171, 1391, 146, 64);
  line(1212, 290, 1431, 266, 76);
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 3200; i++) {
    let x = rand() * 1450 - 60,
      y = rand() * 340;
    c.beginPath();
    c.moveTo(x, y);
    let b = rand() ** 4 * 50 + 2;
    c.lineTo(x - b * (rand() * 0.27 + 0.2), y + b);
    c.lineWidth = rand() ** 2 * 2.3;
    c.globalAlpha = rand() * 0.9;
    c.stroke();
  }
  c.restore();
  c.save();
  c.translate(19, 0);
  c.strokeStyle = "#ffcb28";
  c.lineCap = "round";
  for (let i = 0; i < 310; i++) {
    let a = rand(),
      b = rand();
    c.beginPath();
    c.moveTo(12 + rand() * 92 + a * 55, 513 + rand() * 12 - a * 27);
    c.quadraticCurveTo(
      453 + a * 600,
      377 + 27 * a + b * 44,
      1558 - b ** 3 * 1250,
      369 + a * 12 + b * 30,
    );
    c.lineWidth = rand() * 3 + 0.4;
    c.globalAlpha = rand() * 0.75 + 0.23;
    c.stroke();
  }
  c.restore();
}
paintTitle();
