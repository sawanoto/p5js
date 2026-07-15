const IMAGE_FILE = "StreetLight.png";
const SOUND_FILE = "Underwater.mp3";

let streetLight;
let underwaterSound;
let soundStarted = false;
let fish;
let bubbles = [];
let bowl = { x: 0, y: 0, r: 0 };
let imageLayout = { x: 0, y: 0, w: 0, h: 0 };

function preload() {
  streetLight = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  layoutScene();

  underwaterSound = new Audio(SOUND_FILE);
  underwaterSound.loop = true;
  underwaterSound.volume = 0.55;
  startSound();

  fish = {
    x: bowl.x - bowl.r * 0.34,
    y: bowl.y - bowl.r * 0.08,
    vx: 0.42,
    vy: -0.05,
    facing: 1,
    phase: random(TWO_PI)
  };

  for (let i = 0; i < 13; i++) resetBubble({}, true);
}

function draw() {
  background(72);
  image(streetLight, imageLayout.x, imageLayout.y, imageLayout.w, imageLayout.h);
  drawLampGlow();
  drawWater();
  updateFish();
  drawFish();
  updateAndDrawBubbles();
  drawGlassDetails();
  if (!soundStarted) drawSoundHint();
}

function drawLampGlow() {
  const ctx = drawingContext;
  ctx.save();
  ctx.globalCompositeOperation = "screen";

  // A broad, softly breathing pool of warm light around the glass globe.
  const pulse = 1 + sin(frameCount * 0.018) * 0.018;
  const outerRadius = bowl.r * 4.8 * pulse;
  const glow = ctx.createRadialGradient(
    bowl.x, bowl.y, bowl.r * 0.62,
    bowl.x, bowl.y, outerRadius
  );
  glow.addColorStop(0, "rgba(255, 244, 198, 0.20)");
  glow.addColorStop(0.18, "rgba(255, 232, 169, 0.13)");
  glow.addColorStop(0.52, "rgba(247, 220, 163, 0.055)");
  glow.addColorStop(1, "rgba(245, 215, 160, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(bowl.x, bowl.y, outerRadius, 0, TWO_PI);
  ctx.fill();

  // A smaller halo makes the globe itself read as the light source.
  const halo = ctx.createRadialGradient(
    bowl.x, bowl.y, bowl.r * 0.18,
    bowl.x, bowl.y, bowl.r * 1.45
  );
  halo.addColorStop(0, "rgba(255, 248, 213, 0.16)");
  halo.addColorStop(0.66, "rgba(255, 236, 185, 0.07)");
  halo.addColorStop(1, "rgba(255, 226, 164, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(bowl.x, bowl.y, bowl.r * 1.45, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function startSound() {
  if (!underwaterSound || soundStarted) return;
  const playRequest = underwaterSound.play();
  if (playRequest) {
    playRequest.then(() => { soundStarted = true; }).catch(() => {});
  }
}

function drawSoundHint() {
  push();
  noStroke();
  fill(5, 18, 25, 125);
  rectMode(CENTER);
  rect(width / 2, height - 34, 190, 34, 17);
  fill(230, 249, 250, 205);
  textAlign(CENTER, CENTER);
  textSize(12);
  text("click / touch to hear the water", width / 2, height - 34);
  pop();
}

function mousePressed() {
  startSound();
}

function touchStarted() {
  startSound();
  return false;
}

function keyPressed() {
  startSound();
}

function drawWater() {
  const ctx = drawingContext;
  ctx.save();
  clipBowl(ctx);

  const waterTop = bowl.y - bowl.r * 0.43;
  const gradient = ctx.createLinearGradient(0, waterTop, 0, bowl.y + bowl.r);
  gradient.addColorStop(0, "rgba(126, 211, 224, 0.18)");
  gradient.addColorStop(0.55, "rgba(35, 142, 172, 0.25)");
  gradient.addColorStop(1, "rgba(7, 71, 105, 0.42)");
  ctx.fillStyle = gradient;
  ctx.fillRect(bowl.x - bowl.r, waterTop, bowl.r * 2, bowl.r * 1.5);

  noFill();
  stroke(205, 247, 250, 105);
  strokeWeight(max(1, bowl.r * 0.012));
  beginShape();
  for (let x = -bowl.r; x <= bowl.r; x += max(3, bowl.r * 0.04)) {
    const y = waterTop + sin(x * 0.035 + frameCount * 0.025) * bowl.r * 0.018;
    vertex(bowl.x + x, y);
  }
  endShape();
  ctx.restore();
}

function updateFish() {
  const radius = bowl.r * 0.67;
  const waterTop = bowl.y - bowl.r * 0.38;
  const mouseDistance = dist(mouseX, mouseY, fish.x, fish.y);
  const danger = bowl.r * 1.18;

  let ax = sin(frameCount * 0.011 + fish.phase) * 0.006;
  let ay = sin(frameCount * 0.017 + fish.phase * 1.7) * 0.008;

  if (mouseDistance < danger && mouseDistance > 0.1) {
    const strength = sq(1 - mouseDistance / danger) * 0.12;
    ax += (fish.x - mouseX) / mouseDistance * strength;
    ay += (fish.y - mouseY) / mouseDistance * strength;
  }

  // A faint wandering target keeps the fish moving gracefully when left alone.
  const tx = bowl.x + sin(frameCount * 0.004 + fish.phase) * bowl.r * 0.42;
  const ty = bowl.y - bowl.r * 0.03 + cos(frameCount * 0.006) * bowl.r * 0.23;
  ax += (tx - fish.x) * 0.00022;
  ay += (ty - fish.y) * 0.00022;

  fish.vx = (fish.vx + ax) * 0.985;
  fish.vy = (fish.vy + ay) * 0.985;
  const speed = sqrt(fish.vx * fish.vx + fish.vy * fish.vy);
  const maxSpeed = bowl.r * 0.018;
  if (speed > maxSpeed) {
    fish.vx = fish.vx / speed * maxSpeed;
    fish.vy = fish.vy / speed * maxSpeed;
  }
  fish.x += fish.vx;
  fish.y += fish.vy;

  const dx = fish.x - bowl.x;
  const dy = fish.y - bowl.y;
  const edge = sqrt(dx * dx + dy * dy);
  if (edge > radius) {
    const nx = dx / edge;
    const ny = dy / edge;
    fish.x = bowl.x + nx * radius;
    fish.y = bowl.y + ny * radius;
    const outward = fish.vx * nx + fish.vy * ny;
    if (outward > 0) {
      fish.vx -= nx * outward * 1.7;
      fish.vy -= ny * outward * 1.7;
    }
  }
  if (fish.y < waterTop + bowl.r * 0.08) {
    fish.y = waterTop + bowl.r * 0.08;
    fish.vy = abs(fish.vy) * 0.65;
  }
  if (abs(fish.vx) > 0.06) fish.facing = lerp(fish.facing, fish.vx > 0 ? 1 : -1, 0.06);
}

function drawFish() {
  const s = bowl.r * 0.19;
  const swim = frameCount * (0.09 + abs(fish.vx) * 0.04) + fish.phase;
  const heading = constrain(atan2(fish.vy, abs(fish.vx)) * 0.35, -0.28, 0.28);

  push();
  drawingContext.save();
  clipBowl(drawingContext);
  translate(fish.x, fish.y);
  rotate(heading);
  scale(fish.facing, 1);

  // soft shadow gives the fish depth inside the globe
  noStroke();
  fill(25, 42, 45, 30);
  ellipse(0, s * 0.34, s * 1.65, s * 0.38);

  push();
  translate(-s * 0.7, 0);
  rotate(sin(swim) * 0.18);
  fill(210, 37, 22, 205);
  triangle(0, 0, -s * 0.72, -s * 0.52, -s * 0.62, s * 0.57);
  fill(245, 74, 31, 95);
  triangle(-s * 0.2, 0, -s * 0.73, -s * 0.31, -s * 0.61, s * 0.36);
  pop();

  fill(224, 45, 24);
  ellipse(0, 0, s * 1.55, s * 0.86);
  fill(250, 94, 42, 185);
  ellipse(s * 0.27, -s * 0.12, s * 0.82, s * 0.43);
  fill(246, 91, 44, 155);
  triangle(-s * 0.1, -s * 0.3, s * 0.28, -s * 0.72, s * 0.46, -s * 0.25);
  triangle(-s * 0.02, s * 0.25, s * 0.2, s * 0.66, s * 0.48, s * 0.25);

  fill(250, 216, 148);
  circle(s * 0.46, -s * 0.1, s * 0.17);
  fill(20, 16, 13);
  circle(s * 0.49, -s * 0.1, s * 0.09);
  stroke(132, 22, 16, 145);
  strokeWeight(max(0.7, s * 0.025));
  noFill();
  arc(s * 0.7, s * 0.12, s * 0.22, s * 0.12, 0.05, PI * 0.8);
  drawingContext.restore();
  pop();
}

function resetBubble(b, initial = false) {
  const a = random(TWO_PI);
  const d = sqrt(random()) * bowl.r * 0.66;
  b.x = bowl.x + cos(a) * d;
  b.y = initial ? bowl.y + random(-0.25, 0.62) * bowl.r : bowl.y + bowl.r * 0.58;
  b.size = random(bowl.r * 0.015, bowl.r * 0.045);
  b.speed = random(bowl.r * 0.0012, bowl.r * 0.0032);
  b.phase = random(TWO_PI);
  if (!bubbles.includes(b)) bubbles.push(b);
}

function updateAndDrawBubbles() {
  push();
  drawingContext.save();
  clipBowl(drawingContext);
  noFill();
  strokeWeight(max(0.6, bowl.r * 0.006));
  for (const b of bubbles) {
    b.y -= b.speed;
    b.x += sin(frameCount * 0.025 + b.phase) * bowl.r * 0.00035;
    if (b.y < bowl.y - bowl.r * 0.38) resetBubble(b);
    stroke(222, 250, 255, 90);
    circle(b.x, b.y, b.size);
  }
  drawingContext.restore();
  pop();
}

function drawGlassDetails() {
  noFill();
  stroke(235, 252, 255, 42);
  strokeWeight(max(1, bowl.r * 0.012));
  arc(bowl.x, bowl.y, bowl.r * 1.82, bowl.r * 1.82, PI * 0.76, PI * 1.34);
  stroke(255, 255, 255, 75);
  strokeWeight(max(1, bowl.r * 0.018));
  arc(bowl.x - bowl.r * 0.03, bowl.y, bowl.r * 1.62, bowl.r * 1.62, PI * 0.88, PI * 1.12);
}

function clipBowl(ctx) {
  ctx.beginPath();
  ctx.arc(bowl.x, bowl.y, bowl.r * 0.9, 0, TWO_PI);
  ctx.clip();
}

function layoutScene() {
  // Cover the screen while preserving the photograph's aspect ratio.
  const scaleFactor = max(width / streetLight.width, height / streetLight.height);
  imageLayout.w = streetLight.width * scaleFactor;
  imageLayout.h = streetLight.height * scaleFactor;
  imageLayout.x = (width - imageLayout.w) * 0.5;
  imageLayout.y = (height - imageLayout.h) * 0.5;

  // Normalized coordinates of the glass globe in StreetLight.png.
  bowl.x = imageLayout.x + imageLayout.w * 0.6405;
  bowl.y = imageLayout.y + imageLayout.h * 0.3955;
  bowl.r = imageLayout.w * 0.0895;
}

function windowResized() {
  const old = { x: bowl.x, y: bowl.y, r: bowl.r };
  resizeCanvas(windowWidth, windowHeight);
  layoutScene();
  if (fish && old.r > 0) {
    fish.x = bowl.x + (fish.x - old.x) * bowl.r / old.r;
    fish.y = bowl.y + (fish.y - old.y) * bowl.r / old.r;
  }
  bubbles.length = 0;
  for (let i = 0; i < 13; i++) resetBubble({}, true);
}
