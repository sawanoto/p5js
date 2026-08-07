let sourceTexture;
let globeTexture;
let frostTexture;
let windChimeSound;
let stripOffset = 0;
let stripVelocity = 0;
let currentRadius = 180;

const REVOLUTION_MS = 12000;

function preload() {
  sourceTexture = loadImage("texture.png");
  windChimeSound = loadSound("風鈴2.mp3");
}

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL);
  pixelDensity(1);
  textureMode(NORMAL);
  globeTexture = makeTransparentTexture(sourceTexture);
  frostTexture = makeFrostTexture();
}

function draw() {
  clear();
  ambientLight(210);
  directionalLight(255, 255, 255, -0.35, -0.55, -1);

  const size = min(width, height);
  const radius = constrain(size * 0.27, 120, 245);
  currentRadius = radius;
  const angle = TWO_PI * (millis() % REVOLUTION_MS) / REVOLUTION_MS;

  stripVelocity += -stripOffset * 0.045;
  stripVelocity *= 0.92;
  stripOffset += stripVelocity;

  push();
  translate(0, -radius * 0.05, 0);

  drawCord(radius);

  push();
  rotateY(angle);
  noStroke();

  // A single feathered veil sits just behind the front surface. Unlike a
  // second sphere, it does not accumulate opacity across many overlapping
  // transparent faces, so the glass remains clear around its rim.
  push();
  translate(0, 0, -radius * 0.08);
  rotateY(-angle);
  tint(255, 255);
  texture(frostTexture);
  plane(radius * 1.9, radius * 1.9);
  pop();

  tint(255, 235);
  texture(globeTexture);
  sphere(radius, 72, 48);
  pop();

  drawGlassHighlights(radius, angle);
  drawClapper(radius, angle);
  pop();
}

function makeTransparentTexture(source) {
  // texture.png is a horizontal turntable strip. Crop away the large white
  // margins so the photographed bell fills the sphere's UV surface.
  const cropY = floor(source.height * 0.275);
  const cropH = floor(source.height * 0.43);
  const result = source.get(0, cropY, source.width, cropH);
  result.resize(1600, 0);
  result.loadPixels();

  for (let i = 0; i < result.pixels.length; i += 4) {
    const r = result.pixels[i];
    const g = result.pixels[i + 1];
    const b = result.pixels[i + 2];
    const light = r * 0.299 + g * 0.587 + b * 0.114;
    const blue = b - (r + g) * 0.5;
    const chroma = max(r, g, b) - min(r, g, b);

    const paintAlpha = map(constrain(blue * 2.2, 0, 55), 0, 55, 0, 255);
    const glassAlpha = map(constrain(246 - light, 0, 42), 0, 42, 0, 105);
    const edgeGate = map(constrain(chroma, 2, 15), 2, 15, 0.15, 1);
    result.pixels[i + 3] = constrain(max(paintAlpha, glassAlpha * edgeGate), 0, 255);
  }

  result.updatePixels();
  return result;
}

function makeFrostTexture() {
  const size = 256;
  const result = createImage(size, size);
  result.loadPixels();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - size / 2) / (size / 2);
      const dy = (y + 0.5 - size / 2) / (size / 2);
      const distanceFromCenter = sqrt(dx * dx + dy * dy);
      const feather = 1 - smoothstepValue(0.68, 0.98, distanceFromCenter);
      const i = (x + y * size) * 4;
      result.pixels[i] = 250;
      result.pixels[i + 1] = 253;
      result.pixels[i + 2] = 253;
      result.pixels[i + 3] = 34 * feather;
    }
  }
  result.updatePixels();
  return result;
}

function smoothstepValue(edge0, edge1, value) {
  const t = constrain((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function drawCord(radius) {
  push();
  stroke(20, 102, 151, 235);
  strokeWeight(max(3, radius * 0.018));
  line(0, -height * 0.58, 0, 0, -radius * 0.9, 0);
  pop();
}

function drawGlassHighlights(radius, angle) {
  push();
  noFill();
  strokeWeight(max(1.2, radius * 0.008));
  stroke(255, 255, 255, 115);
  rotateY(-angle * 0.08);
  arc(-radius * 0.12, -radius * 0.04, radius * 1.55, radius * 1.72,
    PI * 1.08, PI * 1.56);
  stroke(93, 166, 190, 55);
  ellipse(0, radius * 0.72, radius * 1.38, radius * 0.25);
  pop();
}

function drawClapper(radius, angle) {
  const breeze = sin(angle) * radius * 0.035;
  const sway = breeze + stripOffset;
  push();
  stroke(18, 100, 151, 225);
  strokeWeight(max(3, radius * 0.016));
  line(0, -radius * 0.85, 0, sway, radius * 1.35, 0);

  noStroke();
  fill(44, 134, 181, 220);
  push();
  translate(sway, radius * 0.34, 0);
  sphere(radius * 0.055, 20, 14);
  pop();

  push();
  translate(sway, radius * 1.58, 0);
  rotateZ(-sway / radius * 0.8);
  fill(26, 117, 171, 225);
  beginShape();
  vertex(-radius * 0.09, -radius * 0.24, 0);
  vertex(radius * 0.08, -radius * 0.24, 0);
  vertex(radius * 0.13, radius * 0.29, 0);
  vertex(-radius * 0.12, radius * 0.29, 0);
  endShape(CLOSE);
  pop();
  pop();
}

function mouseMoved() {
  cursor(isOverStrip(mouseX, mouseY) ? "pointer" : "default");
}

function mousePressed() {
  if (!isOverStrip(mouseX, mouseY)) return false;
  userStartAudio();
  if (windChimeSound && windChimeSound.isLoaded()) {
    windChimeSound.stop();
    windChimeSound.setVolume(0.72);
    windChimeSound.play();
  }

  const centerX = width / 2 + stripOffset;
  const direction = mouseX < centerX ? 1 : -1;
  stripVelocity += direction * currentRadius * 0.065;
  document.querySelector("#hint")?.classList.add("hide");
  return false;
}

function touchStarted() {
  return mousePressed();
}

function isOverStrip(x, y) {
  const centerX = width / 2 + stripOffset;
  const centerY = height / 2 + currentRadius * 1.53;
  return abs(x - centerX) < currentRadius * 0.2 &&
    abs(y - centerY) < currentRadius * 0.36;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
