let photo;
let cleanGround;
let cracks = [];
let startTime = 0;

const SOURCE_W = 1097;
const SOURCE_H = 1430;
// Measured directly from Crack.jpg (not NoCrack.png).
const CENTER = { x: .500, y: .493 };
const MANHOLE_R = .174;
const DURATION = 10;
const PAUSE = 2;
const MAX_CRACKS = 2400;

function preload() {
  photo = loadImage('Crack.jpg');
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(min(window.devicePixelRatio || 1, 2));
  imageMode(CORNER);
  strokeCap(ROUND);
  strokeJoin(ROUND);
  makeCleanGround();
  makeCracks();
  startTime = millis();
}

// Makes an unbroken surface from Crack.jpg itself. Dark, thin pixels are
// replaced by a softly blurred sample of the exact same photograph, so the
// color and the manhole position can never jump between two source images.
function makeCleanGround() {
  const original = createGraphics(SOURCE_W, SOURCE_H);
  const soft = createGraphics(SOURCE_W, SOURCE_H);
  original.pixelDensity(1);
  soft.pixelDensity(1);
  original.image(photo, 0, 0, SOURCE_W, SOURCE_H);

  const ctx = soft.drawingContext;
  ctx.save();
  ctx.filter = 'blur(22px)';
  soft.image(photo, -28, -28, SOURCE_W + 56, SOURCE_H + 56);
  ctx.restore();

  original.loadPixels();
  soft.loadPixels();
  const cx = CENTER.x * SOURCE_W;
  const cy = CENTER.y * SOURCE_H;
  const lidR = MANHOLE_R * SOURCE_W * 1.07;

  for (let y = 0; y < SOURCE_H; y++) {
    for (let x = 0; x < SOURCE_W; x++) {
      if (dist(x, y, cx, cy) < lidR) continue;
      const i = 4 * (x + y * SOURCE_W);
      const lum = original.pixels[i] * .299 + original.pixels[i+1] * .587 + original.pixels[i+2] * .114;
      const blurLum = soft.pixels[i] * .299 + soft.pixels[i+1] * .587 + soft.pixels[i+2] * .114;
      // Retain a little photographic grain while dissolving the old cracks.
      original.pixels[i]   = lerp(original.pixels[i],   soft.pixels[i],   .82);
      original.pixels[i+1] = lerp(original.pixels[i+1], soft.pixels[i+1], .82);
      original.pixels[i+2] = lerp(original.pixels[i+2], soft.pixels[i+2], .82);

      const difference = blurLum - lum;
      if (difference > 7) {
        const amount = constrain(map(difference, 7, 48, .18, 1), .18, 1);
        original.pixels[i]   = lerp(original.pixels[i],   soft.pixels[i],   amount);
        original.pixels[i+1] = lerp(original.pixels[i+1], soft.pixels[i+1], amount);
        original.pixels[i+2] = lerp(original.pixels[i+2], soft.pixels[i+2], amount);
      }
    }
  }
  original.updatePixels();
  cleanGround = original;
}

function makeCracks() {
  cracks = [];
  randomSeed(8819);
  noiseSeed(8819);

  // Roots do not all start together. Each is an individual fracture.
  const roots = 132;
  for (let i = 0; i < roots; i++) {
    const angle = i / roots * TWO_PI + random(-.025, .025);
    // Start breaking almost immediately. The tiny stagger keeps individual
    // lines readable while making the whole surface fracture continuously.
    const delay = random(.002, .30) + (i % 9) * .0025;
    // Every radial root receives its own branch budget. This prevents the
    // first generated direction from consuming the global limit.
    const budget = { used: 0, max: floor(MAX_CRACKS / roots) };
    createCrack(angle, MANHOLE_R, random(.62, 1.08), 0, delay, i + 1, budget);
  }
  cracks.sort((a, b) => a.start - b.start);
}

function createCrack(angle, fromR, toR, depth, start, seed, budget) {
  if (cracks.length >= MAX_CRACKS || budget.used >= budget.max) return;
  budget.used++;
  const points = [];
  let r = fromR;
  let a = angle;
  let turn = 0;

  while (r < toR) {
    points.push({ x: CENTER.x + cos(a) * r, y: CENTER.y + sin(a) * r * SOURCE_W / SOURCE_H });
    turn = turn * .72 + random(-.012, .012);
    a += turn + (noise(seed * .13, r * 12) - .5) * .012;
    r += random(.006, .011);
  }

  const speed = depth === 0 ? random(.34, .52) : random(.18, .32);
  const crack = {
    points,
    start,
    finish: min(.96, start + speed),
    weight: depth === 0 ? random(1.1, 2.1) : random(.55, 1.25),
    shade: random(20, 48),
    depth
  };
  cracks.push(crack);

  // Side branches begin only after the parent fracture reaches that point.
  if (depth < 4 && points.length > 12) {
    const forkCount = depth === 0 ? floor(random(3, 6)) :
      depth === 1 ? floor(random(2, 5)) : floor(random(1, 4));
    for (let f = 0; f < forkCount; f++) {
      const at = random(.20, .78);
      const p = points[floor((points.length - 1) * at)];
      const forkR = dist(p.x, p.y * SOURCE_H / SOURCE_W,
        CENTER.x, CENTER.y * SOURCE_H / SOURCE_W);
      const forkAngle = atan2((p.y - CENTER.y) * SOURCE_H / SOURCE_W, p.x - CENTER.x);
      const forkStart = lerp(crack.start, crack.finish, at);
      const direction = random() < .5 ? -1 : 1;
      createCrack(forkAngle + direction * random(.075, .28), forkR,
        min(1.08, forkR + random(.10, .32) / (1 + depth * .16)), depth + 1,
        forkStart, seed * 9 + f + 3, budget);
    }
  }
}

function draw() {
  background(21, 18, 14);
  const b = imageBox();
  image(cleanGround, b.x, b.y, b.w, b.h);

  const seconds = (millis() - startTime) * .001;
  const time = constrain(seconds / DURATION, 0, 1);
  drawCracks(b, time);

  // The generated lines gradually resolve into the original photograph.
  // Because both layers come from Crack.jpg, their center and color match.
  const fadeStart = DURATION * .50;
  const photoFade = smoothstep(constrain((seconds - fadeStart) /
    (DURATION - fadeStart), 0, 1));
  if (photoFade > 0) {
    tint(255, photoFade * 255);
    image(photo, b.x, b.y, b.w, b.h);
    noTint();
  }

  if (seconds > DURATION + PAUSE) restart();
}

function drawCracks(b, time) {
  const ctx = drawingContext;
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();

  for (const crack of cracks) {
    if (time <= crack.start) continue;
    const amount = constrain((time - crack.start) / (crack.finish - crack.start), 0, 1);
    const eased = 1 - pow(1 - amount, 2.2);
    const last = min(crack.points.length - 1, floor(eased * crack.points.length));
    if (last < 1) continue;

    noFill();
    stroke(crack.shade, 225);
    strokeWeight(max(.48, crack.weight * b.w / SOURCE_W));
    beginShape();
    for (let i = 0; i <= last; i++) {
      const p = crack.points[i];
      vertex(b.x + p.x * b.w, b.y + p.y * b.h);
    }
    endShape();

    // A short, darker needle makes the breaking point visibly travel.
    if (amount < 1) {
      const from = max(0, last - 4);
      stroke(5, 185);
      strokeWeight(max(.55, crack.weight * .72 * b.w / SOURCE_W));
      beginShape();
      for (let i = from; i <= last; i++) {
        const p = crack.points[i];
        vertex(b.x + p.x * b.w, b.y + p.y * b.h);
      }
      endShape();
    }
  }
  ctx.restore();
}

function imageBox() {
  const s = min(width / SOURCE_W, height / SOURCE_H);
  return { w: SOURCE_W * s, h: SOURCE_H * s,
    x: (width - SOURCE_W * s) / 2, y: (height - SOURCE_H * s) / 2 };
}

function restart() {
  startTime = millis();
  document.querySelector('#caption')?.classList.add('hide');
}

function mousePressed() { restart(); return false; }
function touchStarted() { restart(); return false; }
function keyPressed() { if (key === ' ') restart(); }
function windowResized() { resizeCanvas(windowWidth, windowHeight); }
function smoothstep(t) { return t * t * (3 - 2 * t); }
