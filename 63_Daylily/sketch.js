const FLOWER_FILE = "OneDaylily.png";
const FLOWER_COUNT = 52;

let sourceFlower;
let flowerImage;
let stars = [];
let dust = [];
let meteors = [];
let audioContext;
let masterGain;
let chimeDelay;
let chimeFeedback;
let audioReady = false;
let hintAlpha = 255;
let nextMeteorAt = 0;

function preload() {
  sourceFlower = loadImage(FLOWER_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  flowerImage = makeTransparentFlower(sourceFlower);
  buildSky();
  nextMeteorAt = millis() + random(3500, 7500);
}

function makeTransparentFlower(img) {
  const result = img.get();
  result.loadPixels();

  for (let i = 0; i < result.pixels.length; i += 4) {
    const r = result.pixels[i];
    const g = result.pixels[i + 1];
    const b = result.pixels[i + 2];
    const brightness = (r + g + b) / 3;
    const yellow = max(0, r + g - b * 1.62 - 75);
    const saturation = max(r, g, b) - min(r, g, b);
    let alpha = map(yellow + saturation * 1.35, 25, 205, 0, 255);
    alpha *= map(brightness, 70, 170, 0.25, 1, true);
    result.pixels[i + 3] = constrain(alpha, 0, 255);
  }

  result.updatePixels();
  return result;
}

function buildSky() {
  randomSeed(6307);
  stars = [];
  dust = [];

  for (let i = 0; i < FLOWER_COUNT; i++) {
    const depth = random();
    stars.push({
      x: random(width),
      y: random(height),
      size: lerp(30, 105, pow(depth, 1.8)),
      phase: random(TWO_PI),
      speed: random(0.012, 0.035),
      tilt: random(-0.22, 0.22),
      flip: random() < 0.5 ? -1 : 1,
      targetFlip: 1,
      active: false,
      cooldown: 0
    });
  }

  for (let i = 0; i < 260; i++) {
    dust.push({
      x: random(width),
      y: random(height),
      size: random(0.5, 2.4),
      phase: random(TWO_PI),
      speed: random(0.015, 0.055)
    });
  }
  randomSeed();
}

function draw() {
  drawNightSky();
  drawStarDust();

  for (const star of stars) updateAndDrawFlower(star);
  updateMeteors();
  drawHint();
}

function drawNightSky() {
  const ctx = drawingContext;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#02051b");
  gradient.addColorStop(0.5, "#07133a");
  gradient.addColorStop(1, "#160d34");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  noStroke();
  fill(44, 34, 112, 24);
  ellipse(width * 0.2, height * 0.55, width * 0.75, height * 0.7);
  fill(18, 77, 122, 18);
  ellipse(width * 0.82, height * 0.3, width * 0.65, height * 0.5);
}

function drawStarDust() {
  noStroke();
  for (const dot of dust) {
    const glow = map(sin(frameCount * dot.speed + dot.phase), -1, 1, 45, 205);
    fill(210, 224, 255, glow);
    circle(dot.x, dot.y, dot.size);
  }
}

function updateAndDrawFlower(star) {
  const distance = dist(mouseX, mouseY, star.x, star.y);
  const radius = max(70, star.size * 1.15);
  const near = pointerInside() && distance < radius;

  if (near && !star.active) {
    star.targetFlip *= -1;
    star.active = true;
    if (millis() > star.cooldown) {
      playSparkle(star.x / width, star.size);
      star.cooldown = millis() + 500;
    }
  } else if (!near && distance > radius * 1.22) {
    star.active = false;
  }

  star.flip = lerp(star.flip, star.targetFlip, near ? 0.12 : 0.075);
  const twinkle = 0.82 + sin(frameCount * star.speed + star.phase) * 0.15;
  const proximity = near ? pow(1 - distance / radius, 2) : 0;
  const displaySize = star.size * (twinkle + proximity * 0.24);

  push();
  translate(star.x, star.y);
  rotate(star.tilt + sin(frameCount * 0.006 + star.phase) * 0.035);

  drawingContext.shadowColor = `rgba(255, 221, 76, ${0.4 + proximity * 0.45})`;
  drawingContext.shadowBlur = star.size * (0.28 + proximity * 0.5);
  tint(255, 190 + twinkle * 65);
  scale(star.flip, 1);
  image(flowerImage, 0, 0, displaySize * 1.5, displaySize);
  noTint();
  drawingContext.shadowBlur = 0;
  pop();

  if (near) drawSparkleRays(star, displaySize, proximity);
}

function drawSparkleRays(star, size, strength) {
  push();
  translate(star.x, star.y);
  rotate(frameCount * 0.012 + star.phase);
  stroke(255, 238, 137, 70 + strength * 155);
  strokeWeight(1);
  const inner = size * 0.52;
  const outer = size * (0.72 + sin(frameCount * 0.12) * 0.08);
  for (let i = 0; i < 4; i++) {
    line(inner, 0, outer, 0);
    rotate(HALF_PI);
  }
  pop();
}

function updateMeteors() {
  if (millis() > nextMeteorAt) {
    spawnMeteor();
    nextMeteorAt = millis() + random(5000, 11000);
  }

  blendMode(ADD);
  for (let i = meteors.length - 1; i >= 0; i--) {
    const meteor = meteors[i];
    meteor.x += meteor.vx;
    meteor.y += meteor.vy;
    meteor.life -= 5;

    const length = 120;
    const magnitude = sqrt(meteor.vx * meteor.vx + meteor.vy * meteor.vy);
    const tx = meteor.x - meteor.vx / magnitude * length;
    const ty = meteor.y - meteor.vy / magnitude * length;
    const ctx = drawingContext;
    const trail = ctx.createLinearGradient(tx, ty, meteor.x, meteor.y);
    trail.addColorStop(0, "rgba(100,160,255,0)");
    trail.addColorStop(0.75, `rgba(180,215,255,${meteor.life / 420})`);
    trail.addColorStop(1, `rgba(255,250,190,${meteor.life / 255})`);
    ctx.save();
    ctx.strokeStyle = trail;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(meteor.x, meteor.y);
    ctx.stroke();
    ctx.restore();
    noStroke();
    fill(255, 248, 190, meteor.life);
    circle(meteor.x, meteor.y, 4);

    if (meteor.life <= 0 || meteor.x > width + 160 || meteor.y > height + 160) {
      meteors.splice(i, 1);
    }
  }
  blendMode(BLEND);
}

function spawnMeteor() {
  const fromTop = random() < 0.6;
  meteors.push({
    x: fromTop ? random(width * 0.1, width * 0.7) : -80,
    y: fromTop ? -50 : random(height * 0.05, height * 0.45),
    vx: random(11, 17),
    vy: random(6, 10),
    life: 255
  });
}

function startAudio() {
  if (audioReady) {
    audioContext.resume();
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  audioContext = new AudioCtx();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.24;
  masterGain.connect(audioContext.destination);

  // 山あいに響くような、薄く長い反射音
  chimeDelay = audioContext.createDelay(1);
  chimeFeedback = audioContext.createGain();
  chimeDelay.delayTime.value = 0.23;
  chimeFeedback.gain.value = 0.22;
  chimeDelay.connect(chimeFeedback);
  chimeFeedback.connect(chimeDelay);
  chimeDelay.connect(masterGain);

  audioReady = true;
  hintAlpha = 0;
}

function playSparkle(panPosition, size) {
  if (!audioReady || audioContext.state !== "running") return;
  const now = audioContext.currentTime;
  const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
  const noteIndex = floor(map(size, 30, 105, 0, notes.length - 0.001, true));
  const base = notes[noteIndex];

  // 金属管の響きに近い非整数倍音。少しずつ鳴り始めをずらす。
  const partials = [
    { ratio: 1, gain: 0.14, decay: 2.8 },
    { ratio: 2.01, gain: 0.052, decay: 2.1 },
    { ratio: 2.76, gain: 0.032, decay: 1.55 },
    { ratio: 4.08, gain: 0.018, decay: 1.15 }
  ];

  for (let i = 0; i < partials.length; i++) {
    const partial = partials[i];
    const start = now + i * 0.008 + random(0, 0.012);
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const pan = audioContext.createStereoPanner();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base * partial.ratio * random(0.997, 1.003), start);
    osc.detune.setValueAtTime(random(-4, 4), start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(partial.gain, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + partial.decay);
    pan.pan.value = constrain(
      map(panPosition, 0, 1, -0.8, 0.8) + random(-0.08, 0.08),
      -1,
      1
    );
    osc.connect(gain);
    gain.connect(pan);
    pan.connect(masterGain);
    pan.connect(chimeDelay);
    osc.start(start);
    osc.stop(start + partial.decay + 0.1);
  }

  // 小さな隣のチャイムが風で遅れて触れる感じ
  if (random() < 0.72) {
    playChimeEcho(base * (random() < 0.5 ? 1.25 : 1.5), panPosition, now + random(0.09, 0.19));
  }
}

function playChimeEcho(frequency, panPosition, start) {
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const pan = audioContext.createStereoPanner();
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.055, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.7);
  pan.pan.value = constrain(map(panPosition, 0, 1, -0.7, 0.7) + random(-0.15, 0.15), -1, 1);
  osc.connect(gain);
  gain.connect(pan);
  pan.connect(masterGain);
  pan.connect(chimeDelay);
  osc.start(start);
  osc.stop(start + 1.8);
}

function drawHint() {
  if (hintAlpha <= 0) return;
  const pulse = map(sin(frameCount * 0.035), -1, 1, 150, 235);
  push();
  textAlign(CENTER, CENTER);
  textSize(constrain(width * 0.021, 14, 20));
  fill(255, 245, 190, min(hintAlpha, pulse));
  noStroke();
  text("クリックで音をひらく　／　キスゲの星にマウスを近づけてください", width / 2, height - 30);
  pop();
}

function pointerInside() {
  return mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height;
}

function mousePressed() {
  startAudio();
  return false;
}

function touchStarted() {
  startAudio();
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  buildSky();
}
