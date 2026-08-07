let sourceImage;
let backgroundImage;
let hopperImage;
let hopper = { x: 0.52, y: 0.37, fromX: 0.52, toX: 0.52, direction: 1 };
let jumpStartedAt = -1;
let queuedJump = false;

const JUMP_DURATION = 920;
const SOURCE_W = 1448;
const SOURCE_H = 1086;
const CUT = { x: 420, y: 102, w: 650, h: 440 };

function preload() {
  sourceImage = loadImage("GrassHopper.png");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(min(window.devicePixelRatio || 1, 2));
  imageMode(CENTER);
  buildLayers();
}

function buildLayers() {
  backgroundImage = sourceImage.get();
  hopperImage = createImage(CUT.w, CUT.h);
  sourceImage.loadPixels();
  backgroundImage.loadPixels();
  hopperImage.loadPixels();

  // Erase the complete original hopper (including its pale folds and shadow).
  // Sampling only by colour leaves the yellow-green paper behind, so the
  // background uses a feathered silhouette-sized patch of the surrounding sky.
  eraseOriginalHopper();

  for (let y = 0; y < CUT.h; y++) {
    for (let x = 0; x < CUT.w; x++) {
      const sx = CUT.x + x;
      const sy = CUT.y + y;
      const si = 4 * (sy * sourceImage.width + sx);
      const di = 4 * (y * CUT.w + x);
      const r = sourceImage.pixels[si];
      const g = sourceImage.pixels[si + 1];
      const b = sourceImage.pixels[si + 2];

      // The folded paper is strongly green; the pale blue crayon sky is not.
      const green = g - max(r, b);
      const darkInk = r < 85 && g < 130 && b < 100;
      let alpha = constrain((green - 5) * 13, 0, 255);
      if (darkInk && g > b * 1.15) alpha = 255;
      alpha *= edgeFade(x, y, CUT.w, CUT.h);

      hopperImage.pixels[di] = r;
      hopperImage.pixels[di + 1] = g;
      hopperImage.pixels[di + 2] = b;
      hopperImage.pixels[di + 3] = alpha;

    }
  }
  hopperImage.updatePixels();
  backgroundImage.updatePixels();
}

function eraseOriginalHopper() {
  eraseSkyEllipse(755, 326, 360, 238, 0.86);
  // The long folded tips protrude beyond the main oval.
  eraseSkyEllipse(474, 132, 105, 105, 0.58);
  eraseSkyEllipse(1035, 500, 125, 88, 0.58);
}

function eraseSkyEllipse(cx, cy, radiusX, radiusY, featherStart) {
  const leftSampleX = 372;
  const rightSampleX = 1135;
  const fromY = max(0, floor(cy - radiusY));
  const toY = min(sourceImage.height - 1, ceil(cy + radiusY));

  for (let y = fromY; y <= toY; y++) {
    const vertical = (y - cy) / radiusY;
    if (abs(vertical) >= 1) continue;
    const halfWidth = radiusX * sqrt(1 - vertical * vertical);
    const fromX = max(0, floor(cx - halfWidth));
    const toX = min(sourceImage.width - 1, ceil(cx + halfWidth));

    for (let x = fromX; x <= toX; x++) {
      const horizontal = (x - cx) / radiusX;
      const distance = sqrt(horizontal * horizontal + vertical * vertical);
      const blend = 1 - smoothstep(featherStart, 1, distance);
      if (blend <= 0) continue;

      const amount = constrain((x - leftSampleX) / (rightSampleX - leftSampleX), 0, 1);
      const li = 4 * (y * sourceImage.width + leftSampleX);
      const ri = 4 * (y * sourceImage.width + rightSampleX);
      const di = 4 * (y * sourceImage.width + x);

      for (let channel = 0; channel < 3; channel++) {
        const sky = lerp(sourceImage.pixels[li + channel], sourceImage.pixels[ri + channel], amount);
        backgroundImage.pixels[di + channel] = lerp(backgroundImage.pixels[di + channel], sky, blend);
      }
    }
  }
}

function edgeFade(x, y, w, h) {
  const edge = min(x, y, w - 1 - x, h - 1 - y);
  return smoothstep(0, 16, edge);
}

function draw() {
  background(248, 251, 244);
  const frame = fittedFrame();
  image(backgroundImage, frame.cx, frame.cy, frame.w, frame.h);

  let progress = jumpStartedAt < 0 ? 1 : constrain((millis() - jumpStartedAt) / JUMP_DURATION, 0, 1);
  if (progress >= 1 && jumpStartedAt >= 0) {
    jumpStartedAt = -1;
    hopper.x = hopper.toX;
    if (queuedJump) { queuedJump = false; startJump(); }
  }

  const eased = easeInOut(progress);
  const jump = sin(progress * PI);
  const x = lerp(hopper.fromX, hopper.toX, eased);
  const baseY = hopper.y;
  const y = baseY - jump * 0.19;
  const landing = progress > 0.86 ? sin(map(progress, 0.86, 1, 0, PI)) : 0;
  const tilt = hopper.direction * (-0.07 + jump * 0.18 - landing * 0.08);
  const squashX = 1 + landing * 0.08;
  const squashY = 1 - landing * 0.11;

  drawShadow(frame, x, baseY, jump);
  drawHopper(frame, x, y, tilt, squashX, squashY);
}

function drawHopper(frame, nx, ny, rotation, scaleX, scaleY) {
  const cutScale = frame.w / SOURCE_W;
  push();
  translate(frame.x + nx * frame.w, frame.y + ny * frame.h);
  rotate(rotation);
  // In the source artwork the head points left, so mirror it only when
  // travelling right. This keeps the head facing the clicked destination.
  scale(-hopper.direction * scaleX, scaleY);
  image(hopperImage, 0, 0, CUT.w * cutScale, CUT.h * cutScale);
  pop();
}

function drawShadow(frame, nx, ny, jump) {
  const x = frame.x + nx * frame.w + hopper.direction * frame.w * 0.01;
  const y = frame.y + ny * frame.h + frame.h * 0.105;
  const size = frame.w * lerp(0.19, 0.08, jump);
  noStroke();
  fill(36, 72, 33, lerp(32, 7, jump));
  ellipse(x, y, size, size * 0.12);
}

function startJump(targetX) {
  if (jumpStartedAt >= 0) { queuedJump = true; return; }
  hopper.fromX = hopper.x;
  if (Number.isFinite(targetX)) {
    const frame = fittedFrame();
    hopper.toX = constrain((targetX - frame.x) / frame.w, 0.28, 0.73);
    if (abs(hopper.toX - hopper.fromX) < 0.08) hopper.toX = constrain(hopper.fromX + hopper.direction * 0.18, 0.28, 0.73);
  } else {
    hopper.toX = constrain(hopper.fromX + hopper.direction * 0.18, 0.28, 0.73);
  }
  hopper.direction = hopper.toX >= hopper.fromX ? 1 : -1;
  jumpStartedAt = millis();
  const hint = document.querySelector("#hint");
  if (hint) hint.style.opacity = "0";
}

function mousePressed(event) {
  if (event?.target?.closest?.("a, button")) return;
  startJump(mouseX);
  return false;
}

function touchStarted() {
  startJump(touchX);
  return false;
}

function fittedFrame() {
  const aspect = SOURCE_W / SOURCE_H;
  let w = width;
  let h = w / aspect;
  if (h > height) { h = height; w = h * aspect; }
  return { x: (width - w) / 2, y: (height - h) / 2, cx: width / 2, cy: height / 2, w, h };
}

function easeInOut(t) { return t * t * (3 - 2 * t); }
function smoothstep(a, b, v) {
  const t = constrain((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
