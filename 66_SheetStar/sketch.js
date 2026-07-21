const IMAGE_FILE = "Sheet.jpg";

let seatImage;
let skyTexture;
let vignetteLayer;
let stars = [];
let shootingStars = [];
let rotationAngle = 0;
let rotationSpeed = 0.000035;
let pointerDown = false;
let audioContext;
let audioMaster;
let audioDelay;
let musicStarted = false;
let nextChordTime = 0;
let chordStep = 0;

// Canon in D: D - A - Bm - F#m - G - D - G - A
const CANON_CHORDS = [
  [146.83, 185.00, 220.00],
  [110.00, 138.59, 164.81],
  [123.47, 146.83, 185.00],
  [92.50, 110.00, 138.59],
  [98.00, 123.47, 146.83],
  [73.42, 92.50, 110.00],
  [98.00, 123.47, 146.83],
  [110.00, 138.59, 164.81]
];

function preload() {
  seatImage = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  makeSkyTexture();
  buildStars();
  makeVignette();
}

// Resize and darken the large photograph only once. Applying a filter to the
// original 5 MP image every frame was the main performance bottleneck.
function makeSkyTexture() {
  const maxSide = 1600;
  const s = min(1, maxSide / max(seatImage.width, seatImage.height));
  skyTexture = createGraphics(round(seatImage.width * s), round(seatImage.height * s));
  skyTexture.pixelDensity(1);
  const ctx = skyTexture.drawingContext;
  ctx.save();
  ctx.filter = "brightness(42%) contrast(135%) saturate(82%) hue-rotate(7deg)";
  skyTexture.image(seatImage, 0, 0, skyTexture.width, skyTexture.height);
  ctx.restore();
}

function buildStars() {
  randomSeed(66);
  stars = [];
  seatImage.loadPixels();
  const targetCount = constrain(floor(width * height / 350), 1800, 6500);
  let attempts = 0;

  // Pick bright cyan/yellow flecks from the fabric, so the added light sits
  // directly on the photographed pattern instead of floating randomly.
  while (stars.length < targetCount && attempts < targetCount * 45) {
    attempts++;
    const px = floor(random(seatImage.width));
    const py = floor(random(seatImage.height));
    const index = 4 * (py * seatImage.width + px);
    const r = seatImage.pixels[index];
    const g = seatImage.pixels[index + 1];
    const b = seatImage.pixels[index + 2];
    const brightness = max(r, g, b);
    const yellow = r > 145 && g > 125 && r > b * 1.08;
    const cyan = g > 125 && b > 135 && brightness - r > 20;
    if (!(yellow || cyan) || random(255) > brightness) continue;

    stars.push({
      u: px / seatImage.width - 0.5,
      v: py / seatImage.height - 0.5,
      size: chooseStarSize(),
      phase: random(TWO_PI),
      speed: random(0.65, 2.1),
      warmth: yellow,
      alpha: random(85, 220)
    });
  }
}

function chooseStarSize() {
  const chance = random();
  if (chance < 0.09) return random(2.4, 5.2);
  if (chance < 0.25) return random(1.25, 2.35);
  return random(0.38, 1.3);
}

function draw() {
  updateIcyMusic();
  const dt = min(deltaTime, 40);
  const targetSpeed = pointerDown ? 0.00023 : 0.000035;
  rotationSpeed = lerp(rotationSpeed, targetSpeed, 0.035);
  rotationAngle += rotationSpeed * dt;

  background(1, 3, 12);
  drawRotatingSky();
  drawVignette();
  updateShootingStars();
  drawHint();
}

function drawRotatingSky() {
  push();
  translate(width / 2, height / 2);
  rotate(rotationAngle);

  // The extra scale keeps the corners covered while the photograph turns.
  const cover = max(width / skyTexture.width, height / skyTexture.height);
  const diagonal = sqrt(width * width + height * height);
  const scaleFactor = max(cover, diagonal / min(skyTexture.width, skyTexture.height));
  const iw = skyTexture.width * scaleFactor;
  const ih = skyTexture.height * scaleFactor;
  image(skyTexture, 0, 0, iw, ih);

  noStroke();
  blendMode(SCREEN);
  const t = millis() * 0.001;
  for (const star of stars) {
    const twinkle = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(t * star.speed + star.phase), 2);
    const alpha = star.alpha * twinkle;
    const size = star.size * (0.78 + twinkle * 0.35);
    const sx = star.u * iw;
    const sy = star.v * ih;

    // Only larger stars get a second glow circle; the thousands of tiny stars
    // stay as a single point to keep the dense sky lightweight.
    if (star.size > 1.45) {
      if (star.warmth) fill(255, 202, 110, alpha * 0.13);
      else fill(120, 210, 255, alpha * 0.13);
      circle(sx, sy, size * 4.5);
    }
    if (star.warmth) fill(255, 229, 174, alpha);
    else fill(205, 238, 255, alpha);
    circle(sx, sy, size);

    if (star.size > 3 && twinkle > 0.7) {
      stroke(220, 240, 255, alpha * 0.45);
      strokeWeight(0.65);
      line(sx - size * 2.3, sy, sx + size * 2.3, sy);
      line(sx, sy - size * 2.3, sx, sy + size * 2.3);
      noStroke();
    }
  }
  blendMode(BLEND);
  pop();
}

function makeVignette() {
  vignetteLayer = createGraphics(width, height);
  vignetteLayer.pixelDensity(1);
  const ctx = vignetteLayer.drawingContext;
  const radius = max(width, height) * 0.72;
  const glow = ctx.createRadialGradient(width / 2, height / 2, radius * 0.1,
    width / 2, height / 2, radius);
  glow.addColorStop(0, "rgba(10,18,48,0)");
  glow.addColorStop(0.62, "rgba(2,5,20,0.08)");
  glow.addColorStop(1, "rgba(0,2,12,0.78)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

function drawVignette() {
  image(vignetteLayer, width / 2, height / 2);
}

function makeShootingStar(x, y) {
  shootingStars.push({ x, y, vx: random(10, 15), vy: random(4, 7), life: 1 });
}

function updateShootingStars() {
  blendMode(ADD);
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const s = shootingStars[i];
    s.x += s.vx;
    s.y += s.vy;
    s.life -= 0.018;
    const tail = 95;
    stroke(190, 226, 255, 210 * s.life);
    strokeWeight(1.4);
    line(s.x, s.y, s.x - s.vx * tail / 12, s.y - s.vy * tail / 12);
    noStroke();
    fill(255, 255, 245, 240 * s.life);
    circle(s.x, s.y, 3.4);
    if (s.life <= 0 || s.x > width + 120 || s.y > height + 120) shootingStars.splice(i, 1);
  }
  blendMode(BLEND);
}

function drawHint() {
  if (millis() > 6500) return;
  const a = map(millis(), 4200, 6500, 110, 0, true);
  noStroke();
  fill(225, 238, 255, a);
  textAlign(CENTER, BOTTOM);
  textSize(11);
  text("press and hold to turn the sky  ·  tap for a shooting star", width / 2, height - 22);
}

function mousePressed() {
  startIcyMusic();
  pointerDown = true;
  makeShootingStar(mouseX - random(80, 180), mouseY - random(50, 120));
}

function mouseReleased() { pointerDown = false; }
function touchStarted() { mousePressed(); return false; }
function touchEnded() { pointerDown = false; return false; }

function startIcyMusic() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    audioMaster = audioContext.createGain();
    audioMaster.gain.value = 0.12;

    const highpass = audioContext.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 45;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -26;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;

    audioDelay = audioContext.createDelay(2);
    audioDelay.delayTime.value = 0.68;
    const feedback = audioContext.createGain();
    feedback.gain.value = 0.2;
    const wet = audioContext.createGain();
    wet.gain.value = 0.24;

    audioMaster.connect(highpass);
    highpass.connect(compressor);
    highpass.connect(audioDelay);
    audioDelay.connect(feedback);
    feedback.connect(audioDelay);
    audioDelay.connect(wet);
    wet.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") audioContext.resume();
  if (!musicStarted) {
    musicStarted = true;
    nextChordTime = audioContext.currentTime + 0.08;
  }
}

function updateIcyMusic() {
  if (!musicStarted || !audioContext || audioContext.state !== "running") return;
  while (nextChordTime < audioContext.currentTime + 0.35) {
    playIcyChord(CANON_CHORDS[chordStep], nextChordTime, chordStep);
    nextChordTime += 3.8;
    chordStep = (chordStep + 1) % CANON_CHORDS.length;
  }
}

function playIcyChord(notes, start, step) {
  // Additive harmonics imitate several ranks of organ pipes.
  const harmonics = [
    { multiple: 0.5, level: 0.026, type: "sine" },
    { multiple: 1, level: 0.062, type: "sine" },
    { multiple: 2, level: 0.025, type: "sine" },
    { multiple: 3, level: 0.012, type: "triangle" },
    { multiple: 4, level: 0.007, type: "sine" }
  ];

  for (let i = 0; i < notes.length; i++) {
    const pan = audioContext.createStereoPanner();
    pan.pan.value = map(i, 0, notes.length - 1, -0.26, 0.26);
    pan.connect(audioMaster);

    for (const harmonic of harmonics) {
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = harmonic.type;
      osc.frequency.value = notes[i] * harmonic.multiple;
      osc.detune.value = (i - 1) * 1.5;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(harmonic.level, start + 0.32);
      gain.gain.setValueAtTime(harmonic.level, start + 3.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 5.6);
      osc.connect(gain);
      gain.connect(pan);
      osc.start(start);
      osc.stop(start + 5.7);
    }
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  buildStars();
  makeVignette();
}
