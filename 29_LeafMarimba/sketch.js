let leafImg;
let imgBox;
let leafLoaded = false;
let leafLoadFailed = false;
let audioContext;
let marimbaBus;
let playing = false;
let scanProgress = 0;
let lastProgress = 0;
let startedAt = 0;
let pausedAt = 0;
let leafEvents = [];
let pulses = [];

const SCAN_SECONDS = 18;

// Each entry describes one secondary pinna: base and tip in image coordinates.
const pinnae = [
  [0.174, 0.500, 0.178, 0.306, 11],
  [0.224, 0.505, 0.267, 0.258, 13],
  [0.286, 0.507, 0.364, 0.196, 15],
  [0.355, 0.510, 0.472, 0.176, 16],
  [0.426, 0.510, 0.608, 0.184, 17],
  [0.486, 0.512, 0.671, 0.209, 16],
  [0.557, 0.512, 0.753, 0.224, 16],
  [0.627, 0.514, 0.830, 0.252, 16],
  [0.700, 0.515, 0.922, 0.309, 16],
  [0.174, 0.516, 0.266, 0.755, 12],
  [0.224, 0.517, 0.354, 0.802, 14],
  [0.286, 0.518, 0.455, 0.818, 15],
  [0.355, 0.518, 0.568, 0.820, 16],
  [0.426, 0.519, 0.665, 0.805, 16],
  [0.486, 0.520, 0.731, 0.763, 15],
  [0.557, 0.520, 0.817, 0.742, 15],
  [0.627, 0.521, 0.910, 0.680, 15]
];

const marimbaScale = [48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  buildLeafEvents();
  loadLeafImage();
}

function draw() {
  background(17, 20, 15);

  if (!leafLoaded) {
    drawLoading();
    return;
  }

  drawBackdrop();
  drawingContext.drawImage(leafImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  updateScanner();
  drawPulses();
  drawScanner();
  drawGuide();
}

function loadLeafImage() {
  leafImg = new Image();
  leafImg.onload = () => {
    leafLoaded = true;
    leafLoadFailed = false;
    layoutImage();
  };
  leafImg.onerror = () => {
    leafLoadFailed = true;
  };
  leafImg.src = "Leaf.png";
}

function drawLoading() {
  noStroke();
  fill(244, 239, 218, 210);
  textAlign(CENTER, CENTER);
  textSize(14);

  const message = leafLoadFailed
    ? "Leaf.png could not be loaded"
    : "Loading Leaf.png...";

  text(message, width * 0.5, height * 0.5);
}

function mousePressed() {
  togglePlayback();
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

  if (scanProgress >= 1) {
    restartPiece();
    return;
  }

  if (playing) {
    pausedAt = scanProgress;
    playing = false;
  } else {
    scanProgress = pausedAt;
    lastProgress = scanProgress;
    startedAt = millis() - scanProgress * SCAN_SECONDS * 1000;
    playing = true;
  }
}

function restartPiece() {
  ensureAudio();
  scanProgress = 0;
  lastProgress = 0;
  pausedAt = 0;
  startedAt = millis();
  pulses = [];
  playing = true;
}

function buildLeafEvents() {
  leafEvents = [];

  for (const pinna of pinnae) {
    const [bx, by, tx, ty, count] = pinna;
    const dx = tx - bx;
    const dy = ty - by;
    const length = sqrt(dx * dx + dy * dy);
    const nx = -dy / length;
    const ny = dx / length;

    for (let i = 0; i < count; i++) {
      const t = map(i, 0, count - 1, 0.13, 0.91);
      const spread = map(t, 0, 1, 0.025, 0.012);

      for (const side of [-1, 1]) {
        const taper = sin(t * PI) * 0.7 + 0.3;
        const x = bx + dx * t + nx * spread * side * taper;
        const y = by + dy * t + ny * spread * side * taper;
        leafEvents.push({
          x: x,
          y: y,
          progress: map(x, 0.12, 0.94, 0, 1),
          pan: map(x, 0.12, 0.94, -0.72, 0.72)
        });
      }
    }
  }

  leafEvents.sort((a, b) => a.progress - b.progress);
}

function updateScanner() {
  lastProgress = scanProgress;

  if (!playing) {
    return;
  }

  scanProgress = (millis() - startedAt) / (SCAN_SECONDS * 1000);

  for (const event of leafEvents) {
    if (lastProgress < event.progress && scanProgress >= event.progress) {
      playLeaf(event);
    }
  }

  if (scanProgress >= 1) {
    scanProgress = 1;
    pausedAt = 0;
    playing = false;
  }
}

function playLeaf(event) {
  const note = pitchForLeaf(event.y);
  const level = random(0.055, 0.082);
  playMarimbaVoice(midiToFrequency(note), event.pan, level);
  pulses.push({ x: event.x, y: event.y, life: 1 });
}

function pitchForLeaf(y) {
  const normalizedY = constrain(map(y, 0.82, 0.17, 0, 1), 0, 1);
  const index = round(normalizedY * (marimbaScale.length - 1));
  return marimbaScale[index];
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    marimbaBus = audioContext.createGain();
    const compressor = audioContext.createDynamicsCompressor();
    const delay = audioContext.createDelay(1);
    const feedback = audioContext.createGain();
    const wet = audioContext.createGain();

    marimbaBus.gain.value = 0.72;
    compressor.threshold.value = -16;
    compressor.knee.value = 16;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;
    delay.delayTime.value = 0.16;
    feedback.gain.value = 0.18;
    wet.gain.value = 0.19;

    marimbaBus.connect(compressor);
    marimbaBus.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function midiToFrequency(note) {
  return 440 * pow(2, (note - 69) / 12);
}

function playMarimbaVoice(freq, pan, level) {
  if (!audioContext || !marimbaBus) {
    return;
  }

  const now = audioContext.currentTime;
  const body = audioContext.createOscillator();
  const overtone = audioContext.createOscillator();
  const bodyGain = audioContext.createGain();
  const overtoneGain = audioContext.createGain();
  const panner = audioContext.createStereoPanner();

  body.type = "sine";
  body.frequency.setValueAtTime(freq * random(0.997, 1.003), now);
  overtone.type = "sine";
  overtone.frequency.setValueAtTime(freq * 3.98, now);
  panner.pan.setValueAtTime(constrain(pan, -1, 1), now);

  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.exponentialRampToValueAtTime(level, now + 0.004);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

  overtoneGain.gain.setValueAtTime(0.0001, now);
  overtoneGain.gain.exponentialRampToValueAtTime(level * 0.38, now + 0.002);
  overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

  body.connect(bodyGain);
  overtone.connect(overtoneGain);
  bodyGain.connect(panner);
  overtoneGain.connect(panner);
  panner.connect(marimbaBus);

  body.start(now);
  overtone.start(now);
  body.stop(now + 0.75);
  overtone.stop(now + 0.16);

  body.onended = () => {
    body.disconnect();
    overtone.disconnect();
    bodyGain.disconnect();
    overtoneGain.disconnect();
    panner.disconnect();
  };
}

function drawPulses() {
  for (let i = pulses.length - 1; i >= 0; i--) {
    const pulse = pulses[i];
    const point = imagePoint(pulse.x, pulse.y);
    const diameter = map(pulse.life, 1, 0, 5, 42);

    noFill();
    stroke(255, 226, 126, 220 * pulse.life);
    strokeWeight(1.4);
    ellipse(point.x, point.y, diameter, diameter);
    noStroke();
    fill(255, 244, 180, 190 * pulse.life);
    circle(point.x, point.y, 5 * pulse.life);

    pulse.life *= 0.91;
    if (pulse.life < 0.025) {
      pulses.splice(i, 1);
    }
  }
}

function drawScanner() {
  const x = imgBox.x + imgBox.w * map(scanProgress, 0, 1, 0.12, 0.94);
  const top = imgBox.y + imgBox.h * 0.13;
  const bottom = imgBox.y + imgBox.h * 0.86;
  const glow = playing ? 0.72 + sin(frameCount * 0.15) * 0.12 : 0.48;

  stroke(255, 213, 106, 28 * glow);
  strokeWeight(18);
  line(x, top, x, bottom);
  stroke(255, 225, 145, 68 * glow);
  strokeWeight(5);
  line(x, top, x, bottom);
  stroke(255, 246, 205, 220 * glow);
  strokeWeight(1.2);
  line(x, top, x, bottom);

  noStroke();
  fill(114, 68, 28);
  rectMode(CENTER);
  rect(x, top - 9, 23, 13, 4);
  fill(221, 166, 76);
  circle(x, top - 14, 13);
  rectMode(CORNER);
}

function drawBackdrop() {
  noStroke();
  for (let i = 7; i > 0; i--) {
    fill(78, 102, 48, 4);
    ellipse(width * 0.5, height * 0.5, width * i / 5, height * i / 5);
  }
}

function drawGuide() {
  noStroke();
  fill(244, 239, 218, 205);
  textAlign(CENTER, CENTER);
  textSize(13);

  const message = playing
    ? "space : pause    R : restart"
    : scanProgress >= 1
      ? "click / tap : replay"
      : "click / tap : play";

  text(message, width * 0.5, height - 26);
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  const imageWidth = leafImg.naturalWidth || leafImg.width;
  const imageHeight = leafImg.naturalHeight || leafImg.height;
  const scaleAmount = min(width / imageWidth, height / imageHeight);
  const w = imageWidth * scaleAmount;
  const h = imageHeight * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w: w,
    h: h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (leafLoaded) {
    layoutImage();
  }
}
