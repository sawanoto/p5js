let leafImg;
let imgBox;
let reverb;
let playing = false;
let scanProgress = 0;
let lastProgress = 0;
let startedAt = 0;
let pausedAt = 0;
let pulses = [];
let voices = [];

const SCAN_SECONDS = 14;

// height is the distance reached from the central vein (0 = center, 1 = edge).
const veinEvents = [
  { x: 0.00, side: 0, height: 0.00 },
  { x: 0.047, side: 1, height: 0.72 },
  { x: 0.071, side: -1, height: 0.88 },
  { x: 0.111, side: 1, height: 0.86 },
  { x: 0.117, side: -1, height: 1.00 },
  { x: 0.177, side: 1, height: 0.91 },
  { x: 0.207, side: -1, height: 0.82 },
  { x: 0.269, side: 1, height: 0.84 },
  { x: 0.353, side: -1, height: 0.72 },
  { x: 0.438, side: 1, height: 0.72 },
  { x: 0.503, side: -1, height: 0.58 },
  { x: 0.550, side: 1, height: 0.57 },
  { x: 0.629, side: 1, height: 0.42 },
  { x: 0.644, side: -1, height: 0.43 },
  { x: 0.761, side: 1, height: 0.27 },
  { x: 0.776, side: -1, height: 0.24 }
];

function preload() {
  leafImg = loadImage("Leaf.png");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  reverb = new p5.Reverb();
  layoutImage();
}

function draw() {
  background(243, 244, 239);
  image(leafImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  drawSoftShade();

  updateScanner();
  drawPulses();
  drawBow();
  drawGuide();
  cleanVoices();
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
  userStartAudio();

  if (playing) {
    pausedAt = scanProgress;
    playing = false;
  } else {
    scanProgress = pausedAt;
    lastProgress = scanProgress;
    startedAt = millis() - scanProgress * SCAN_SECONDS * 1000;
    playing = true;

    if (scanProgress === 0) {
      playVeinEvent(veinEvents[0]);
    }
  }
}

function restartPiece() {
  userStartAudio();
  scanProgress = 0;
  lastProgress = 0;
  pausedAt = 0;
  startedAt = millis();
  pulses = [];
  playing = true;
  playVeinEvent(veinEvents[0]);
}

function updateScanner() {
  lastProgress = scanProgress;

  if (!playing) {
    return;
  }

  scanProgress = (millis() - startedAt) / (SCAN_SECONDS * 1000);

  for (const event of veinEvents) {
    if (event === veinEvents[0]) {
      continue;
    }

    if (lastProgress < event.x && scanProgress >= event.x) {
      playVeinEvent(event);
    }
  }

  if (scanProgress >= 1) {
    scanProgress = 1;
    pausedAt = 0;
    playing = false;
  }
}

function playVeinEvent(event) {
  const pan = map(event.x, 0, 1, -0.62, 0.62);
  const level = event.side < 0 ? 0.105 : 0.12;
  const midiNote = pitchForVein(event);
  playViolinVoice(midiToFreq(midiNote), pan, level);

  pulses.push({ event: event, life: 1 });
}

function pitchForVein(event) {
  if (event.side === 0) {
    return 57;
  }

  const semitones = round(map(event.height, 0, 1, 2, 14));
  return event.side < 0 ? 57 + semitones : 57 - semitones;
}

function playViolinVoice(freq, pan, level) {
  const filter = new p5.LowPass();
  const carrier = new p5.Oscillator("sawtooth");
  const warmth = new p5.Oscillator("triangle");
  const env = new p5.Envelope();
  const warmEnv = new p5.Envelope();

  carrier.disconnect();
  warmth.disconnect();
  carrier.connect(filter);
  warmth.connect(filter);
  carrier.pan(constrain(pan, -1, 1));
  warmth.pan(constrain(pan, -1, 1));
  filter.freq(min(3000, freq * 5.5));
  filter.res(2.2);

  carrier.freq(freq);
  warmth.freq(freq * 0.5);

  carrier.amp(0);
  warmth.amp(0);
  carrier.start();
  warmth.start();

  env.setADSR(0.16, 0.34, 0.62, 1.45);
  env.setRange(level, 0);
  warmEnv.setADSR(0.22, 0.42, 0.5, 1.3);
  warmEnv.setRange(level * 0.34, 0);
  env.play(carrier, 0, 1.25);
  warmEnv.play(warmth, 0, 1.15);
  reverb.process(filter, 2.6, 1.7);

  voices.push({
    carrier: carrier,
    warmth: warmth,
    filter: filter,
    baseFreq: freq,
    vibratoRate: random(4.7, 5.4),
    bornAt: millis(),
    stopAt: millis() + 3200
  });
}

function cleanVoices() {
  for (let i = voices.length - 1; i >= 0; i--) {
    const voice = voices[i];
    const age = (millis() - voice.bornAt) / 1000;
    const bend = sin(TWO_PI * voice.vibratoRate * age) * 0.006;

    voice.carrier.freq(voice.baseFreq * (1 + bend));
    voice.warmth.freq(voice.baseFreq * 0.5 * (1 + bend * 0.55));

    if (millis() < voice.stopAt) {
      continue;
    }

    voice.carrier.stop();
    voice.warmth.stop();
    voice.carrier.dispose();
    voice.warmth.dispose();
    voice.filter.dispose();
    voices.splice(i, 1);
  }
}

function drawPulses() {
  for (let i = pulses.length - 1; i >= 0; i--) {
    const pulse = pulses[i];
    const point = leafPoint(pulse.event.x, 0);
    const diameter = map(pulse.life, 1, 0, 12, 100);

    noFill();
    stroke(239, 255, 187, 220 * pulse.life);
    strokeWeight(2);
    ellipse(point.x, point.y, diameter, diameter * 0.52);

    pulse.life *= 0.965;
    if (pulse.life < 0.025) {
      pulses.splice(i, 1);
    }
  }
}

function drawBow() {
  const point = leafPoint(scanProgress, 0);
  const bowHeight = min(imgBox.h * 0.72, height * 0.67);
  const top = point.y - bowHeight * 0.5;
  const bottom = point.y + bowHeight * 0.5;
  const flex = playing ? sin(frameCount * 0.26) * 2.5 : 0;

  noStroke();
  fill(15, 25);
  rect(point.x - 10, top + 7, 20, bowHeight, 10);

  stroke(65, 42, 26);
  strokeWeight(8);
  line(point.x, top, point.x + flex, bottom);

  stroke(242, 226, 192, 235);
  strokeWeight(2);
  line(point.x - 6, top + 5, point.x - 6 + flex, bottom - 5);

  noStroke();
  fill(42, 28, 19);
  rect(point.x - 11, top - 9, 22, 18, 4);
  rect(point.x - 12 + flex, bottom - 7, 24, 16, 4);
}

function drawSoftShade() {
  noStroke();
  fill(18, 28);
  rect(0, 0, width, height);
}

function drawGuide() {
  noStroke();
  fill(255, 235);
  textAlign(CENTER, CENTER);
  textSize(14);

  const message = playing
    ? "space : pause    R : restart"
    : scanProgress >= 1
      ? "click / tap : replay"
      : "click / tap : play";

  text(message, width * 0.5, height - 28);
}

function leafPoint(progressValue, yOffset) {
  // The photographed central vein runs from about 10% to 97% of the image.
  const x = imgBox.x + imgBox.w * map(progressValue, 0, 1, 0.105, 0.965);
  const centerY = imgBox.y + imgBox.h * (0.489 + progressValue * 0.035);
  return {
    x: x,
    y: centerY + imgBox.h * yOffset
  };
}

function layoutImage() {
  const scaleAmount = min(width / leafImg.width, height / leafImg.height);
  const w = leafImg.width * scaleAmount;
  const h = leafImg.height * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w: w,
    h: h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
