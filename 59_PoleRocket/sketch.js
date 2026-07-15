const IMAGE_FILE = "PoleRocket.jpg";

let poleImage;
let audioContext;
let rockets = [];
let stars = [];
let rungFlashes = [];
let launchCount = 0;
let imageLayout = { x: 0, y: 0, w: 0, h: 0 };

// Coordinates measured from the photograph (0–1). Bottom to top.
const POLE_BOTTOM = { x: 0.489, y: 1.02 };
const POLE_TOP = { x: 0.497, y: 0.218 };
const RUNG_LEVELS = [0.660, 0.562, 0.516, 0.486, 0.447, 0.426, 0.393,
  0.347, 0.316, 0.286, 0.267, 0.254];
// Direction and photographed length of each protrusion, bottom to top.
const RUNG_SIDES = [-1, 1, -1, 1, -1, 1, -1, 1, -1, 1, -1, 1];
const RUNG_LENGTHS = [0.030, 0.029, 0.027, 0.026, 0.024, 0.022,
  0.022, 0.020, 0.019, 0.018, 0.017, 0.016];
const SCALE = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88];
const NOTE_COLORS = [
  [255, 62, 67], [255, 211, 44], [47, 205, 94], [20, 174, 255],
  [179, 76, 222], [255, 112, 193], [255, 151, 44]
];

function preload() {
  poleImage = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  layoutScene();
}

function draw() {
  image(poleImage, imageLayout.x, imageLayout.y, imageLayout.w, imageLayout.h);
  drawSkyTint();

  for (const star of stars) drawStar(star);
  updateAndDrawRungFlashes();
  for (let i = rockets.length - 1; i >= 0; i--) {
    updateRocket(rockets[i]);
    drawRocket(rockets[i]);
    if (rockets[i].finished) rockets.splice(i, 1);
  }

  if (rockets.length === 0 && stars.length === 0) drawHint();
}

function launchRocket() {
  startAudio();
  const hue = random(NOTE_COLORS);
  const launchNumber = launchCount++;
  rockets.push({
    progress: 0,
    speed: 0.0095,
    rung: 0,
    phase: "pole",
    x: sceneX(POLE_BOTTOM.x),
    y: sceneY(POLE_BOTTOM.y),
    vx: random(-0.35, 0.35),
    vy: 0,
    skyAge: 0,
    straightFrames: 0,
    skyFrames: 0,
    scatterStartX: 0,
    scatterStartY: 0,
    targetX: distributedX(launchNumber),
    targetY: distributedY(launchNumber),
    color: hue,
    trail: [],
    finished: false
  });
}

function updateRocket(r) {
  if (r.phase === "pole") {
    r.progress += r.speed;
    r.x = lerp(sceneX(POLE_BOTTOM.x), sceneX(POLE_TOP.x), r.progress);
    r.y = lerp(sceneY(POLE_BOTTOM.y), sceneY(POLE_TOP.y), r.progress);

    while (r.rung < RUNG_LEVELS.length && r.y <= sceneY(RUNG_LEVELS[r.rung])) {
      playBell(SCALE[r.rung % SCALE.length], r.rung);
      flashRung(r.rung, r.color);
      r.rung++;
    }

    if (r.progress >= 1) {
      r.phase = "sky";
      r.vy = -max(9, height * 0.015);
      r.vx = 0;
      // First fly straight, then curve toward an evenly distributed sky position.
      r.straightFrames = floor(random(7, 13));
      r.skyFrames = r.straightFrames + floor(random(38, 54));
    }
  } else {
    r.skyAge++;
    if (r.skyAge <= r.straightFrames) {
      r.vy *= 0.975;
      r.y += r.vy;
    } else {
      if (r.skyAge === r.straightFrames + 1) {
        r.scatterStartX = r.x;
        r.scatterStartY = r.y;
      }
      const duration = r.skyFrames - r.straightFrames;
      const t = constrain((r.skyAge - r.straightFrames) / duration, 0, 1);
      const ease = 1 - pow(1 - t, 3);
      r.x = lerp(r.scatterStartX, r.targetX, ease);
      // A shallow arc preserves the feeling of a firework bursting outward.
      r.y = lerp(r.scatterStartY, r.targetY, ease) - sin(t * PI) * height * 0.055;
    }
    if (r.skyAge >= r.skyFrames) {
      stars.push({
        x: r.targetX,
        y: r.targetY,
        color: r.color,
        born: frameCount,
        spin: random(TWO_PI)
      });
      playBell(1046.5, 12);
      r.finished = true;
    }
  }

  r.trail.push({ x: r.x, y: r.y });
  if (r.trail.length > 30) r.trail.shift();
}

// Golden-ratio spacing fills the whole sky without repeatedly choosing its edges.
function distributedX(index) {
  const margin = min(54, width * 0.08);
  const golden = 0.61803398875;
  const position = (0.5 + index * golden) % 1;
  return lerp(margin, width - margin, position);
}

function distributedY(index) {
  const levels = [0.055, 0.105, 0.16, 0.215];
  return height * levels[(index * 3) % levels.length];
}

function flashRung(index, color) {
  const yNorm = RUNG_LEVELS[index];
  const poleXNorm = lerp(POLE_BOTTOM.x, POLE_TOP.x,
    (POLE_BOTTOM.y - yNorm) / (POLE_BOTTOM.y - POLE_TOP.y));
  const side = RUNG_SIDES[index];
  const baseX = sceneX(poleXNorm + side * 0.004);
  rungFlashes.push({
    x1: baseX,
    x2: sceneX(poleXNorm + side * RUNG_LENGTHS[index]),
    y: sceneY(yNorm),
    color,
    life: 1
  });
}

function updateAndDrawRungFlashes() {
  push();
  blendMode(ADD);
  strokeCap(ROUND);
  for (let i = rungFlashes.length - 1; i >= 0; i--) {
    const f = rungFlashes[i];
    const flicker = 0.82 + sin(frameCount * 0.8 + i) * 0.18;
    for (let weight = 22; weight >= 4; weight -= 6) {
      const alpha = map(weight, 22, 4, 18, 235) * f.life * flicker;
      stroke(f.color[0], f.color[1], f.color[2], alpha);
      strokeWeight(weight);
      line(f.x1, f.y, f.x2, f.y);
    }
    stroke(255, 255, 235, 230 * f.life);
    strokeWeight(2.5);
    line(f.x1, f.y, f.x2, f.y);
    f.life -= 0.065;
    if (f.life <= 0) rungFlashes.splice(i, 1);
  }
  pop();
}

function drawRocket(r) {
  push();
  blendMode(ADD);
  noFill();
  for (let i = 1; i < r.trail.length; i++) {
    const a = map(i, 1, r.trail.length, 0, 170);
    stroke(r.color[0], r.color[1], r.color[2], a);
    strokeWeight(map(i, 1, r.trail.length, 1, 7));
    line(r.trail[i - 1].x, r.trail[i - 1].y, r.trail[i].x, r.trail[i].y);
  }
  noStroke();
  for (let size = 42; size >= 8; size -= 7) {
    fill(r.color[0], r.color[1], r.color[2], map(size, 42, 8, 12, 230));
    circle(r.x, r.y, size + sin(frameCount * 0.3) * 2);
  }
  fill(255);
  circle(r.x, r.y, 7);
  pop();
}

function drawStar(s) {
  const age = frameCount - s.born;
  const appear = constrain(age / 22, 0, 1);
  const pulse = 1 + sin(frameCount * 0.045 + s.spin) * 0.12;
  push();
  translate(s.x, s.y);
  rotate(s.spin + sin(frameCount * 0.01) * 0.08);
  scale(appear * pulse);
  blendMode(ADD);
  noStroke();
  fill(s.color[0], s.color[1], s.color[2], 35);
  circle(0, 0, 48);
  fill(255, 246, 178, 245);
  beginShape();
  for (let i = 0; i < 10; i++) {
    const angle = -HALF_PI + i * PI / 5;
    const radius = i % 2 === 0 ? 12 : 4.8;
    vertex(cos(angle) * radius, sin(angle) * radius);
  }
  endShape(CLOSE);
  pop();
}

function playBell(frequency, index) {
  if (!audioContext) return;
  const now = audioContext.currentTime;
  const gain = audioContext.createGain();
  const osc = audioContext.createOscillator();
  const shimmer = audioContext.createOscillator();
  const shimmerGain = audioContext.createGain();

  osc.type = "sine";
  osc.frequency.value = frequency;
  shimmer.type = "sine";
  shimmer.frequency.value = frequency * 2.01;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.14, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
  shimmerGain.gain.setValueAtTime(0.035, now);
  shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
  osc.connect(gain).connect(audioContext.destination);
  shimmer.connect(shimmerGain).connect(audioContext.destination);
  osc.start(now); shimmer.start(now);
  osc.stop(now + 0.7); shimmer.stop(now + 0.4);
}

function startAudio() {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === "suspended") audioContext.resume();
}

function drawSkyTint() {
  const ctx = drawingContext;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "rgba(12, 25, 55, 0.13)");
  gradient.addColorStop(0.55, "rgba(30, 50, 75, 0.02)");
  gradient.addColorStop(1, "rgba(255, 224, 155, 0.03)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawHint() {
  push();
  noStroke();
  fill(8, 18, 34, 145);
  rectMode(CENTER);
  rect(width / 2, height - 38, 210, 40, 20);
  fill(255, 247, 215, 225);
  textAlign(CENTER, CENTER);
  textSize(13);
  text("click / touch to launch", width / 2, height - 38);
  pop();
}

function layoutScene() {
  const scaleFactor = max(width / poleImage.width, height / poleImage.height);
  imageLayout.w = poleImage.width * scaleFactor;
  imageLayout.h = poleImage.height * scaleFactor;
  imageLayout.x = (width - imageLayout.w) * 0.5;
  imageLayout.y = (height - imageLayout.h) * 0.5;
}

function sceneX(normalizedX) { return imageLayout.x + imageLayout.w * normalizedX; }
function sceneY(normalizedY) { return imageLayout.y + imageLayout.h * normalizedY; }

function mousePressed() { launchRocket(); }
function touchStarted() { launchRocket(); return false; }
function keyPressed() { if (key === " " || keyCode === ENTER) launchRocket(); }

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutScene();
}
