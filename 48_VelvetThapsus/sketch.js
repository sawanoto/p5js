const IMAGE_FILE = "VelvetThapsus.png";
const POP_FILE = "Bubble_Wrap.mp3";
const CYCLE_SECONDS = 10;
const LIGHT_WINDOW = 0.082;
const LEFT_ROOT = { x: 0.355, y: 0.872 };
const RIGHT_ROOT = { x: 0.675, y: 0.908 };

const SPIKES = [
  { plant: "left", width: 0.026, lag: 0.00, points: [[0.355, 0.665], [0.344, 0.545], [0.326, 0.410], [0.305, 0.260], [0.292, 0.134]] },
  { plant: "left", width: 0.018, lag: 0.05, points: [[0.342, 0.666], [0.315, 0.555], [0.292, 0.453]] },
  { plant: "left", width: 0.017, lag: 0.08, points: [[0.360, 0.662], [0.380, 0.555], [0.385, 0.402]] },
  { plant: "left", width: 0.016, lag: 0.11, points: [[0.365, 0.672], [0.423, 0.580], [0.445, 0.464]] },
  { plant: "left", width: 0.015, lag: 0.12, points: [[0.337, 0.684], [0.275, 0.607], [0.256, 0.487]] },
  { plant: "left", width: 0.014, lag: 0.16, points: [[0.357, 0.685], [0.310, 0.602], [0.304, 0.523]] },
  { plant: "right", width: 0.048, lag: 0.00, points: [[0.665, 0.784], [0.650, 0.620], [0.635, 0.445], [0.612, 0.255], [0.602, 0.060]] },
  { plant: "right", width: 0.027, lag: 0.06, points: [[0.616, 0.760], [0.585, 0.670], [0.542, 0.595]] },
  { plant: "right", width: 0.023, lag: 0.10, points: [[0.695, 0.775], [0.728, 0.658], [0.762, 0.508]] },
  { plant: "right", width: 0.020, lag: 0.14, points: [[0.676, 0.790], [0.775, 0.720], [0.820, 0.607]] },
  { plant: "right", width: 0.017, lag: 0.18, points: [[0.647, 0.796], [0.600, 0.715], [0.565, 0.627]] },
  { plant: "right", width: 0.015, lag: 0.21, points: [[0.690, 0.815], [0.815, 0.793], [0.875, 0.700]] }
];

const BLOOMS = [
  { spike: 0, t: 0.36, r: 0.020 }, { spike: 0, t: 0.55, r: 0.020 }, { spike: 0, t: 0.79, r: 0.017 }, { spike: 0, t: 0.91, r: 0.018 },
  { spike: 1, t: 0.40, r: 0.021 }, { spike: 2, t: 0.28, r: 0.017 }, { spike: 2, t: 0.62, r: 0.018 }, { spike: 3, t: 0.38, r: 0.017 },
  { spike: 4, t: 0.45, r: 0.018 }, { spike: 5, t: 0.50, r: 0.016 },
  { spike: 6, t: 0.17, r: 0.018 }, { spike: 6, t: 0.31, r: 0.021 }, { spike: 6, t: 0.48, r: 0.020 }, { spike: 6, t: 0.70, r: 0.024 }, { spike: 6, t: 0.94, r: 0.025 },
  { spike: 7, t: 0.25, r: 0.023 }, { spike: 7, t: 0.72, r: 0.018 },
  { spike: 8, t: 0.20, r: 0.018 }, { spike: 8, t: 0.43, r: 0.024 }, { spike: 8, t: 0.72, r: 0.018 },
  { spike: 9, t: 0.34, r: 0.021 }, { spike: 9, t: 0.80, r: 0.020 },
  { spike: 10, t: 0.45, r: 0.018 }, { spike: 11, t: 0.38, r: 0.017 }, { spike: 11, t: 0.72, r: 0.020 }
];

let plantImg;
let popSound;
let imgBox;
let playing = false;
let startedAt = 0;
let pausedProgress = 0;
let progress = 0;
let lastProgress = 0;
let audioUnlocked = false;
let flowerEvents = [];
let bursts = [];
let motes = [];

function preload() {
  plantImg = loadImage(IMAGE_FILE);
  popSound = loadSound(POP_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  textFont("sans-serif");
  layoutImage();
  buildFlowerEvents();
  if (popSound && popSound.isLoaded()) {
    popSound.playMode("restart");
  }
}

function draw() {
  updateProgress();
  drawBackground();
  drawPlant();
  drawRootGlow();
  drawProgressLight();
  updateMotes();
  drawBursts();
  drawGuide();
}

function updateProgress() {
  lastProgress = progress;

  if (!playing) {
    return;
  }

  progress = constrain((millis() - startedAt) / (CYCLE_SECONDS * 1000), 0, 1);
  for (const event of flowerEvents) {
    if (!event.hit && lastProgress < event.progress && progress >= event.progress) {
      triggerBloom(event);
      event.hit = true;
    }
  }

  if (progress >= 1) {
    playing = false;
    pausedProgress = 0;
  }
}

function drawBackground() {
  background(21, 32, 29);

  noStroke();
  for (let i = 18; i >= 0; i--) {
    const t = i / 18;
    fill(197, 183, 96, 8 * (1 - t));
    ellipse(width * 0.58, height * 0.45, width * (0.18 + t * 0.70), height * (0.28 + t * 0.70));
  }

  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    fill(150, 178, 151, 7 * (1 - t));
    ellipse(width * 0.48, height * 0.86, width * (0.22 + t * 0.76), height * (0.05 + t * 0.22));
  }
}

function drawPlant() {
  const sway = getSway();
  const root = imagePoint(0.52, 0.96);

  push();
  translate(root.x, root.y);
  rotate(sway.angle);
  translate(sway.x, sway.y);
  tint(232, 240, 205, 238);
  image(plantImg, imgBox.x - root.x, imgBox.y - root.y, imgBox.w, imgBox.h);
  noTint();
  pop();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  fill(0, 20, 15, 38);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawRootGlow() {
  if (!playing && progress <= 0) {
    return;
  }

  const glow = playing ? 1 : 0.42;
  const points = [LEFT_ROOT, RIGHT_ROOT];
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (const root of points) {
    const p = imagePoint(root.x, root.y);
    for (let i = 5; i >= 0; i--) {
      const t = i / 5;
      fill(249, 216, 87, 13 * glow * (1 - t));
      ellipse(p.x, p.y, imgBox.w * (0.040 + t * 0.16), imgBox.h * (0.012 + t * 0.055));
    }
  }

  drawingContext.restore();
}

function drawProgressLight() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  strokeCap(ROUND);
  noFill();

  for (let i = 0; i < SPIKES.length; i++) {
    const spike = SPIKES[i];
    const local = localProgress(spike);
    const tail = constrain(local - LIGHT_WINDOW * (1.25 + spike.width * 7), 0, 1);
    const head = constrain(local, 0, 1);
    const baseVisible = constrain(map(progress, 0.02, 0.14, 0, 1), 0, 1);

    stroke(170, 170, 115, 14 * baseVisible);
    strokeWeight(max(1, imgBox.w * spike.width * 0.60));
    drawPolyline(spike.points, local, 0);

    if (head > 0 && head > tail) {
      stroke(246, 211, 48, 46);
      strokeWeight(max(2, imgBox.w * spike.width * 1.08));
      drawPolyline(spike.points, head, tail);

      stroke(255, 245, 168, 132);
      strokeWeight(max(1.2, imgBox.w * spike.width * 0.34));
      drawPolyline(spike.points, head, tail + 0.018);

      drawLeadingSpark(spike, head);
    }
  }

  drawingContext.restore();
}

function drawLeadingSpark(spike, head) {
  const p = pointOnPolyline(spike.points, head);
  const c = imagePoint(p.x, p.y);
  const pulse = 1 + sin(frameCount * 0.18 + p.x * 30) * 0.10;

  noStroke();
  fill(255, 245, 155, 86);
  circle(c.x, c.y, max(3, imgBox.w * spike.width * 1.15 * pulse));
  fill(255, 255, 226, 155);
  circle(c.x, c.y, max(1.6, imgBox.w * spike.width * 0.35));
}

function updateMotes() {
  if (playing && frameCount % 3 === 0) {
    for (const spike of SPIKES) {
      const local = localProgress(spike);
      if (local <= 0 || local >= 1 || random() > 0.34) {
        continue;
      }

      const p = pointOnPolyline(spike.points, max(0, local - random(0.015, LIGHT_WINDOW)));
      motes.push({
        x: p.x,
        y: p.y,
        vx: random(-0.34, 0.34),
        vy: random(-0.95, -0.18),
        size: random(1.0, 2.9),
        bornAt: millis(),
        life: random(0.55, 1.20)
      });
    }
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = motes.length - 1; i >= 0; i--) {
    const mote = motes[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / mote.life;
    if (life <= 0) {
      motes.splice(i, 1);
      continue;
    }

    const p = imagePoint(mote.x, mote.y);
    fill(255, 226, 86, 112 * life);
    circle(p.x + mote.vx * age * 18, p.y + mote.vy * age * 18, mote.size * (0.7 + life));
  }

  drawingContext.restore();
}

function triggerBloom(event) {
  bursts.push({
    x: event.x,
    y: event.y,
    r: event.r,
    bornAt: millis(),
    seed: random(1000)
  });

  for (let i = 0; i < 7; i++) {
    const angle = random(TWO_PI);
    motes.push({
      x: event.x,
      y: event.y,
      vx: cos(angle) * random(0.45, 1.6),
      vy: sin(angle) * random(0.40, 1.3),
      size: random(1.4, 4.0),
      bornAt: millis(),
      life: random(0.60, 1.05)
    });
  }

  playPop(event);
}

function drawBursts() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();

  for (let i = bursts.length - 1; i >= 0; i--) {
    const burst = bursts[i];
    const age = (millis() - burst.bornAt) / 1000;
    const life = 1 - age / 0.95;
    if (life <= 0) {
      bursts.splice(i, 1);
      continue;
    }

    const center = imagePoint(burst.x, burst.y);
    const base = imgBox.w * burst.r;
    const pop = easeOutCubic(constrain(age / 0.95, 0, 1));

    noStroke();
    for (let ring = 6; ring >= 0; ring--) {
      const t = ring / 6;
      fill(255, 226, 58, 28 * life * (1 - t));
      circle(center.x, center.y, base * (1.4 + t * 6.0 + pop * 4.5));
    }

    strokeCap(ROUND);
    for (let ray = 0; ray < 13; ray++) {
      const a = burst.seed + ray * TWO_PI / 13 + sin(frameCount * 0.04 + ray) * 0.035;
      const inner = base * (0.55 + pop * 0.45);
      const outer = base * (2.2 + pop * 7.5) * randomStable(burst.seed + ray);
      stroke(255, 242, 127, 120 * life);
      strokeWeight(max(1, imgBox.w * 0.0015 * life));
      line(center.x + cos(a) * inner, center.y + sin(a) * inner, center.x + cos(a) * outer, center.y + sin(a) * outer);
    }

    noStroke();
    fill(255, 250, 216, 180 * life);
    circle(center.x, center.y, base * (0.85 + pop * 0.55));
  }

  drawingContext.restore();
}

function playPop(event) {
  if (!audioUnlocked || !popSound || !popSound.isLoaded()) {
    return;
  }

  const pan = constrain(map(event.x, 0.18, 0.90, -0.72, 0.72), -0.8, 0.8);
  popSound.pan(pan + random(-0.08, 0.08));
  popSound.rate(random(0.84, 1.28));
  popSound.setVolume(random(0.32, 0.58), 0.01);
  popSound.play();
}

function mousePressed() {
  togglePlayback();
}

function touchStarted() {
  togglePlayback();
  return false;
}

function keyPressed() {
  if (key === " ") {
    togglePlayback();
    return false;
  }

  if (key === "r" || key === "R") {
    restartPiece();
  }
}

function togglePlayback() {
  ensureAudio();

  if (progress >= 1) {
    restartPiece();
    return;
  }

  if (playing) {
    pausedProgress = progress;
    playing = false;
  } else {
    startedAt = millis() - pausedProgress * CYCLE_SECONDS * 1000;
    playing = true;
  }
}

function restartPiece() {
  ensureAudio();
  progress = 0;
  lastProgress = 0;
  pausedProgress = 0;
  startedAt = millis();
  bursts = [];
  motes = [];
  for (const event of flowerEvents) {
    event.hit = false;
  }
  playing = true;
}

function ensureAudio() {
  if (typeof userStartAudio === "function") {
    userStartAudio();
  }

  audioUnlocked = true;
}

function buildFlowerEvents() {
  flowerEvents = BLOOMS.map((bloom) => {
    const spike = SPIKES[bloom.spike];
    const p = pointOnPolyline(spike.points, bloom.t);
    return {
      x: p.x,
      y: p.y,
      r: bloom.r,
      progress: globalProgressFor(spike, bloom.t),
      hit: false
    };
  }).sort((a, b) => a.progress - b.progress);
}

function localProgress(spike) {
  return constrain((progress - spike.lag) / (1 - spike.lag * 0.72), 0, 1);
}

function globalProgressFor(spike, local) {
  return constrain(spike.lag + local * (1 - spike.lag * 0.72), 0, 1);
}

function drawPolyline(points, head, tail) {
  const total = polylineLength(points);
  let travelled = 0;
  let drawing = false;

  beginShape();
  for (let i = 0; i < points.length - 1; i++) {
    const a = pointObject(points[i]);
    const b = pointObject(points[i + 1]);
    const segment = metricDistance(a.x, a.y, b.x, b.y);
    const startT = constrain((tail * total - travelled) / segment, 0, 1);
    const endT = constrain((head * total - travelled) / segment, 0, 1);

    if (endT > 0 && startT < 1 && endT > startT) {
      const sx = lerp(a.x, b.x, startT);
      const sy = lerp(a.y, b.y, startT);
      const ex = lerp(a.x, b.x, endT);
      const ey = lerp(a.y, b.y, endT);
      const sp = imagePoint(sx, sy);
      const ep = imagePoint(ex, ey);

      if (!drawing) {
        vertex(sp.x, sp.y);
        drawing = true;
      } else {
        vertex(sp.x, sp.y);
      }
      vertex(ep.x, ep.y);
    }

    travelled += segment;
  }
  endShape();
}

function pointOnPolyline(points, amount) {
  const total = polylineLength(points);
  let travelled = 0;
  const target = constrain(amount, 0, 1) * total;

  for (let i = 0; i < points.length - 1; i++) {
    const a = pointObject(points[i]);
    const b = pointObject(points[i + 1]);
    const segment = metricDistance(a.x, a.y, b.x, b.y);
    if (travelled + segment >= target) {
      const t = segment <= 0 ? 0 : (target - travelled) / segment;
      return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
    }
    travelled += segment;
  }

  const last = pointObject(points[points.length - 1]);
  return { x: last.x, y: last.y };
}

function polylineLength(points) {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = pointObject(points[i]);
    const b = pointObject(points[i + 1]);
    total += metricDistance(a.x, a.y, b.x, b.y);
  }
  return total;
}

function metricDistance(ax, ay, bx, by) {
  const ratio = plantImg ? plantImg.height / plantImg.width : 1.5;
  const dx = bx - ax;
  const dy = (by - ay) * ratio;
  return sqrt(dx * dx + dy * dy);
}

function pointObject(point) {
  return { x: point[0], y: point[1] };
}

function randomStable(seed) {
  return 0.78 + noise(seed * 0.07) * 0.44;
}

function getSway() {
  const active = playing ? 1 : 0.35;
  return {
    angle: sin(frameCount * 0.012) * 0.0028 * active,
    x: sin(frameCount * 0.018 + 1.7) * imgBox.w * 0.0018 * active,
    y: sin(frameCount * 0.017) * imgBox.h * 0.0010 * active
  };
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function easeOutCubic(t) {
  return 1 - pow(1 - t, 3);
}

function drawGuide() {
  const label = playing
    ? "space : pause    R : restart"
    : progress >= 1
      ? "click / tap : replay"
      : "click / tap : bubble progress";

  noStroke();
  fill(238, 232, 196, 224);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, 284, 28, 6);
  rectMode(CORNER);

  fill(20, 32, 29, 238);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(label, width * 0.5, height - 30);

  const barW = 284;
  fill(247, 209, 45, 150);
  rect(width * 0.5 - barW * 0.5, height - 49, barW * progress, 3);
}

function layoutImage() {
  const margin = min(width, height) * 0.012;
  const scaleAmount = min((width - margin * 2) / plantImg.width, (height - margin * 2) / plantImg.height);
  const w = plantImg.width * scaleAmount;
  const h = plantImg.height * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w,
    h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
