let fridgeSound;
let amp;

let started = false;
let levelSmooth = 0;
let doorPulse = 0;
let lastTriggerFrame = -999;

function preload() {
  soundFormats("mp3", "wav");
  fridgeSound = loadSound("OpenRefrigerator.mp3");
}

function setup() {
  createCanvas(900, 650);
  pixelDensity(1);
  textFont("sans-serif");

  amp = new p5.Amplitude(0.85);
  amp.setInput(fridgeSound);
}

function draw() {
  updateAudioTrigger();

  background(255);

  let t = doorEnvelope();
  let visible = sin(t * PI);
  let openAmount = doorOpenAmount(t);

  if (visible > 0.003) {
    drawRoundFridgeDoor(width * 0.5, height * 0.48, visible, openAmount);
  }

  drawGuide();
}

function mousePressed() {
  userStartAudio();

  if (fridgeSound.isPlaying()) {
    fridgeSound.stop();
  }

  fridgeSound.play();
  started = true;
  triggerDoor();
}

function updateAudioTrigger() {
  let level = fridgeSound.isPlaying() ? amp.getLevel() : 0;
  levelSmooth = lerp(levelSmooth, level, 0.32);

  if (fridgeSound.isPlaying() && levelSmooth > 0.012 && frameCount - lastTriggerFrame > 130) {
    triggerDoor();
  }

  doorPulse *= 0.86;
}

function triggerDoor() {
  lastTriggerFrame = frameCount;
  doorPulse = 1;
}

function doorEnvelope() {
  let age = frameCount - lastTriggerFrame;
  return constrain(age / 118, 0, 1);
}

function doorOpenAmount(t) {
  let open = smoothstep(0.16, 0.44, t);
  let close = smoothstep(0.52, 0.90, t);
  let soundKick = constrain(levelSmooth * 8.0 + doorPulse * 0.06, 0, 0.16);
  return constrain((open - close) * 0.88 + soundKick, 0, 0.94);
}

function drawRoundFridgeDoor(cx, cy, visible, openAmount) {
  let appear = easeOutCubic(constrain(visible * 1.18, 0, 1));
  let doorSize = 198;
  let faceW = doorSize * lerp(1.0, 0.34, openAmount);
  let faceH = doorSize;
  let hingeX = cx - doorSize * 0.5;
  let hingeY = cy;
  let faceX = hingeX + faceW * 0.5;
  let faceY = hingeY;
  let thickness = 7 + openAmount * 46;
  let alpha = 255 * appear;
  let lineW = 2.1 + openAmount * 1.2;

  if (openAmount > 0.02) {
    drawBackRoom(hingeX, hingeY, doorSize, alpha, openAmount);
  }

  push();
  translate(faceX, faceY);

  if (openAmount > 0.02) {
    drawDoorThickness(faceW, faceH, thickness, alpha);
  }

  drawDoorFace(faceW, faceH, alpha, lineW, openAmount);
  drawHandle(faceW, faceH, alpha, openAmount);

  pop();
}

function drawDoorThickness(faceW, faceH, thickness, alpha) {
  let sideX = thickness * 0.44;
  let sideW = faceW + thickness * 0.58;

  fill(82, alpha);
  stroke(0, alpha * 0.82);
  strokeWeight(2.1);
  ellipse(sideX, 0, sideW, faceH * 1.02);

  // A narrow white rim keeps the gray thickness separate from the black room.
  noFill();
  stroke(255, alpha * 0.9);
  strokeWeight(3.2);
  ellipse(sideX - thickness * 0.10, 0, sideW * 0.92, faceH * 0.98);
}

function drawBackRoom(hingeX, hingeY, doorSize, alpha, openAmount) {
  let roomX = hingeX + doorSize * 0.5;
  let roomY = hingeY;

  fill(0, alpha * smoothstep(0.05, 0.45, openAmount));
  noStroke();
  ellipse(roomX, roomY, doorSize, doorSize);
}

function drawDoorFace(faceW, faceH, alpha, lineW, openAmount) {
  fill(255, alpha);
  stroke(0, alpha * 0.96);
  strokeWeight(lineW);
  ellipse(0, 0, faceW, faceH);

  noFill();
  stroke(0, alpha * 0.18);
  strokeWeight(1);
  ellipse(2, 2, faceW * 0.92, faceH * 0.92);

  if (openAmount > 0.08) {
    stroke(255, alpha * 0.55);
    strokeWeight(5);
    arc(faceW * 0.20, -faceH * 0.12, faceW * 0.34, faceH * 0.54, -1.1, 1.1);
  }
}

function drawHandle(faceW, faceH, alpha, openAmount) {
  let hx = faceW * 0.27;
  let hy = -faceH * 0.03;
  let hw = 34 * lerp(1, 0.72, openAmount);
  let hh = 36 * lerp(1, 1.03, openAmount);

  fill(255, alpha);
  stroke(0, alpha);
  strokeWeight(2.2);
  ellipse(hx, hy, hw, hh);

  noFill();
  stroke(0, alpha * 0.56);
  strokeWeight(1.6);
  arc(hx - hw * 0.06, hy + hh * 0.12, hw * 0.84, hh * 0.52, 0.08, PI * 0.88);
}

function drawGuide() {
  if (started && frameCount > 105) {
    return;
  }

  let alpha = started ? max(0, 135 - frameCount * 2) : 135;
  fill(40, alpha);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(15);
  text("click / tap", width * 0.5, height - 42);
}

function smoothstep(edge0, edge1, x) {
  let t = constrain((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x) {
  return 1 - pow(1 - x, 3);
}
