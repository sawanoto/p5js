const IMAGE_FILE = "CastleFence.png";
const COLS = 12;
const ROWS = 2;
const NOTES = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25];
const COLORS = [
  [244, 38, 45], [255, 121, 36], [255, 222, 0], [31, 178, 82],
  [16, 154, 214], [164, 71, 174], [248, 151, 188]
];

let fence, box, balls = [], towers = [];
let pointer = { x: 0, y: 0, active: false };
let audioContext, master, audioReady = false;

function preload() { fence = loadImage(IMAGE_FILE); }

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  layout();
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      balls.push({
        row, col, y: 0, vy: 0, pulse: 0, inside: false,
        color: COLORS[(col + row * 2) % COLORS.length]
      });
    }
  }
  for (let i = 0; i < 13; i++) towers.push({ stretch: 0, velocity: 0 });
}

function draw() {
  background(248, 247, 243);
  updateObjects();
  drawStage();
  drawBalls();
  drawTowers();
  drawMessage();
}

function holePoint(row, col) {
  return {
    x: box.x + box.w * (0.144 + col * 0.0654),
    y: box.y + box.h * (row === 0 ? 0.347 : 0.596)
  };
}

function updateObjects() {
  for (const b of balls) {
    const home = holePoint(b.row, b.col);
    const d = pointer.active ? dist(pointer.x, pointer.y, home.x, home.y + b.y) : 99999;
    const range = max(70, box.w * 0.075);
    const near = d < range;
    if (near && !b.inside) {
      b.vy -= box.h * 0.022;
      b.pulse = 1;
      chime(b.col, b.row);
      towers[constrain(b.col + (b.row ? 1 : 0), 0, 12)].velocity += 0.34;
    }
    b.inside = near;
    const target = near ? -box.h * (b.row === 0 ? 0.17 : 0.205) : 0;
    b.vy += (target - b.y) * 0.075;
    b.vy *= 0.79;
    b.y += b.vy;
    b.pulse *= 0.90;
  }
  for (const t of towers) {
    t.velocity += (0 - t.stretch) * 0.12;
    t.velocity *= 0.72;
    t.stretch += t.velocity;
    t.stretch = constrain(t.stretch, 0, 1.15);
  }
}

function drawStage() {
  push();
  tint(0, 34);
  image(fence, box.x + 7, box.y + 9, box.w, box.h);
  noTint();
  image(fence, box.x, box.y, box.w, box.h);
  pop();
}

function drawBalls() {
  const r = box.w * 0.027;
  for (const b of balls) {
    const p = holePoint(b.row, b.col);
    const y = p.y + b.y;
    drawingContext.shadowColor = `rgba(${b.color.join(",")},.55)`;
    drawingContext.shadowBlur = 10 + b.pulse * 22;
    noStroke();
    fill(0, 35);
    ellipse(p.x + 3, y + r * 0.62, r * 1.55, r * 0.52);
    fill(...b.color);
    circle(p.x, y, r * 1.72 * (1 + b.pulse * 0.08));
    fill(255, 135);
    ellipse(p.x - r * 0.25, y - r * 0.28, r * 0.48, r * 0.32);
    drawingContext.shadowBlur = 0;
  }
}

function drawTowers() {
  for (let i = 0; i < towers.length; i++) {
    const t = towers[i];
    if (t.stretch < 0.01) continue;
    const centerNorm = 0.109 + i * 0.0642;
    const sourceX = fence.width * (centerNorm - 0.014);
    const sourceY = fence.height * 0.174;
    const sourceW = fence.width * 0.028;
    const sourceH = fence.height * 0.116;
    const drawW = box.w * 0.028;
    const normalH = box.h * 0.116;
    const drawH = normalH * (1 + t.stretch * 0.72);
    const centerX = box.x + box.w * centerNorm;
    const baseY = box.y + box.h * 0.290;

    push();
    drawingContext.shadowColor = "rgba(0, 0, 0, 0.24)";
    drawingContext.shadowBlur = 7;
    drawingContext.shadowOffsetX = 3;
    drawingContext.shadowOffsetY = 3;
    image(
      fence,
      centerX - drawW / 2, baseY - drawH, drawW, drawH,
      sourceX, sourceY, sourceW, sourceH
    );
    pop();
  }
}

function chime(col, row) {
  if (!audioReady || !audioContext || window.SoundPicture?.muted) return;
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = "sine";
  osc.frequency.value = NOTES[(col + row * 4) % NOTES.length] * (row ? 0.5 : 1);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 0.7);
}

function startAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
    master = audioContext.createGain();
    master.gain.value = window.SoundPicture?.muted ? 0 : 0.55;
    master.connect(audioContext.destination);
  }
  if (audioContext.state === "suspended") audioContext.resume();
  audioReady = true;
}

function drawMessage() {
  noStroke();
  fill(255, 235);
  rectMode(CENTER);
  rect(width / 2, height - 28, 300, 31, 16);
  rectMode(CORNER);
  fill(45);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(audioReady ? "色の玉に指やマウスを近づけてね" : "タップして音をスタート", width / 2, height - 28);
}

function setPointer(x, y) { pointer = { x, y, active: true }; }
function mouseMoved() { setPointer(mouseX, mouseY); }
function mouseDragged() { setPointer(mouseX, mouseY); }
function mousePressed() { startAudio(); setPointer(mouseX, mouseY); }
function mouseOut() { pointer.active = false; }
function touchStarted() {
  startAudio();
  const touch = touches[0];
  setPointer(touch ? touch.x : mouseX, touch ? touch.y : mouseY);
  return false;
}
function touchMoved() {
  const touch = touches[0];
  if (touch) setPointer(touch.x, touch.y);
  return false;
}
function touchEnded() {
  pointer.active = false;
  return false;
}

function layout() {
  const margin = min(width, height) * 0.025;
  const scale = min((width - margin * 2) / fence.width, (height - margin * 2) / fence.height);
  box = { w: fence.width * scale, h: fence.height * scale };
  box.x = (width - box.w) / 2;
  box.y = (height - box.h) / 2;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layout();
}

window.addEventListener("soundpicture:mutechange", (event) => {
  if (!master || !audioContext) return;
  master.gain.setTargetAtTime(event.detail.muted ? 0 : 0.55, audioContext.currentTime, 0.015);
});
