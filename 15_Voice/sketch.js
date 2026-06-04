let song;
let fft;
let amp;

let songStarted = false;
let currentVowel = "o";
let targetMouth = {};
let mouth = {};
let confidence = 0;
let smoothedLevel = 0;
let holdUntil = 0;
let blinkStart = -1000;
let blinkDuration = 150;
let nextBlinkAt = 0;

let manualVowel = "";

const vowels = {
  a: { kana: "\u3042", w: 150, h: 95, round: 0.35 },
  i: { kana: "\u3044", w: 170, h: 28, round: 0.10 },
  u: { kana: "\u3046", w: 62, h: 58, round: 0.95 },
  e: { kana: "\u3048", w: 142, h: 48, round: 0.20 },
  o: { kana: "\u304A", w: 98, h: 98, round: 1.00 }
};

function preload() {
  song = loadSound("SampleVoice.mp3");
}

function setup() {
  createCanvas(900, 700);
  textFont("sans-serif");

  fft = new p5.FFT(0.82, 1024);
  amp = new p5.Amplitude(0.82);
  fft.setInput(song);
  amp.setInput(song);

  mouth = { ...vowels[currentVowel] };
  targetMouth = { ...mouth };
  scheduleNextBlink();
}

function draw() {
  background(255);

  if (song.isPlaying()) {
    updateVoice();
  } else {
    smoothedLevel *= 0.94;
    confidence = lerp(confidence, 0, 0.08);
  }

  updateMouth();
  updateBlink();
  drawFace();
  drawMeter();
  drawGuide();
}

function updateBlink() {
  if (millis() > nextBlinkAt) {
    blinkStart = millis();
    scheduleNextBlink();
  }
}

function scheduleNextBlink() {
  nextBlinkAt = millis() + random(1800, 5600);
}

function updateVoice() {
  let level = amp.getLevel();
  smoothedLevel = lerp(smoothedLevel, level, 0.25);

  if (manualVowel && millis() < holdUntil) {
    currentVowel = manualVowel;
    confidence = 1;
    return;
  }

  manualVowel = "";

  if (level < 0.018) {
    confidence = lerp(confidence, 0, 0.12);
    return;
  }

  let spectrum = fft.analyze();
  let low = fft.getEnergy(90, 450);
  let mid = fft.getEnergy(450, 1200);
  let high = fft.getEnergy(1200, 3600);
  let centroid = getSpectralCentroid(spectrum);
  let nextVowel = guessVowel(low, mid, high, centroid);

  currentVowel = nextVowel;
  confidence = constrain(map(level, 0.018, 0.16, 0.35, 1), 0, 1);
}

function guessVowel(low, mid, high, centroid) {
  let total = max(1, low + mid + high);
  let lowRatio = low / total;
  let midRatio = mid / total;
  let highRatio = high / total;

  // This is a simple visual heuristic, not laboratory-grade speech recognition.
  if (highRatio > 0.34 || centroid > 1550) {
    return "i";
  }

  if (lowRatio > 0.52 && centroid < 850) {
    return "u";
  }

  if (lowRatio > 0.46 && midRatio > 0.31 && centroid < 1120) {
    return "o";
  }

  if (midRatio > 0.38 && highRatio > 0.20) {
    return "e";
  }

  return "a";
}

function getSpectralCentroid(spectrum) {
  let weightedSum = 0;
  let total = 0;

  for (let i = 0; i < spectrum.length; i++) {
    let frequency = map(i, 0, spectrum.length - 1, 0, sampleRate() / 2);
    let energy = spectrum[i];
    weightedSum += frequency * energy;
    total += energy;
  }

  if (total === 0) {
    return 0;
  }

  return weightedSum / total;
}

function updateMouth() {
  let base = vowels[currentVowel];
  let openAmount = map(smoothedLevel, 0.015, 0.18, 0.72, 1.35, true);

  targetMouth = {
    w: base.w * lerp(0.88, 1.08, confidence),
    h: base.h * openAmount,
    round: base.round
  };

  mouth.w = lerp(mouth.w, targetMouth.w, 0.18);
  mouth.h = lerp(mouth.h, targetMouth.h, 0.18);
  mouth.round = lerp(mouth.round, targetMouth.round, 0.18);
}

function drawFace() {
  push();
  translate(width / 2, height / 2 + 18);

  stroke(16);
  strokeWeight(4);
  strokeCap(ROUND);
  strokeJoin(ROUND);
  noFill();

  drawEyebrows();
  drawEyes();
  drawNose();
  drawMouth();

  pop();
}

function drawEyebrows() {
  arc(-145, -195, 130, 150, PI * 1.08, PI * 1.86);
  arc(145, -195, 130, 150, PI * 1.14, PI * 1.92);
}

function drawEyes() {
  let blinkProgress = constrain((millis() - blinkStart) / blinkDuration, 0, 1);
  let blinkAmount = sin(blinkProgress * PI);
  let leftH = lerp(78, 8, blinkAmount);
  let rightH = lerp(78, 8, blinkAmount);
  let eyeY = -120 + blinkAmount * 4;

  fill(0);
  noStroke();
  roundedBlob(-145, eyeY, 38, leftH, 12);
  roundedBlob(145, eyeY, 42, rightH, 12);

  if (blinkAmount > 0.72) {
    stroke(16);
    strokeWeight(4);
    strokeCap(ROUND);
    line(-164, eyeY, -126, eyeY + 1);
    line(124, eyeY + 1, 166, eyeY);
  }
}

function drawNose() {
  noFill();
  stroke(16);
  strokeWeight(4);
  beginShape();
  vertex(-20, -20);
  bezierVertex(-32, 0, -40, 23, -32, 40);
  vertex(18, 39);
  endShape();
}

function drawMouth() {
  let y = 150;
  let wobble = sin(frameCount * 0.07) * 2.0;
  let w = mouth.w + wobble;
  let h = mouth.h + wobble * 0.6;

  noFill();
  stroke(16);
  strokeWeight(4);

  if (mouth.round > 0.78) {
    handDrawnEllipse(0, y, w, h, 1.8);
    return;
  }

  if (currentVowel === "i") {
    beginShape();
    vertex(-w / 2, y);
    bezierVertex(-w * 0.25, y + h * 0.35, w * 0.25, y + h * 0.35, w / 2, y);
    endShape();
    return;
  }

  beginShape();
  vertex(-w / 2, y - h * 0.15);
  bezierVertex(-w * 0.30, y + h * 0.58, w * 0.30, y + h * 0.58, w / 2, y - h * 0.15);
  bezierVertex(w * 0.18, y - h * 0.50, -w * 0.18, y - h * 0.50, -w / 2, y - h * 0.15);
  endShape(CLOSE);
}

function roundedBlob(x, y, w, h, r) {
  rectMode(CENTER);
  rect(x, y, w, h, r);
}

function handDrawnEllipse(x, y, w, h, jitter) {
  beginShape();
  for (let a = 0; a < TWO_PI; a += TWO_PI / 54) {
    let n = noise(cos(a) * 0.9 + 20, sin(a) * 0.9 + 20, frameCount * 0.01);
    let offset = map(n, 0, 1, -jitter, jitter);
    vertex(x + cos(a) * (w / 2 + offset), y + sin(a) * (h / 2 + offset));
  }
  endShape(CLOSE);
}

function drawMeter() {
  let panelX = 28;
  let panelY = 28;
  let meterW = 190;
  let meterH = 12;

  noStroke();
  fill(45);
  textSize(15);
  text("voice vowel face", panelX, panelY);

  fill(235);
  rect(panelX, panelY + 16, meterW, meterH, 6);
  fill(20);
  rect(panelX, panelY + 16, meterW * constrain(smoothedLevel * 8, 0, 1), meterH, 6);

  fill(45);
  textSize(14);
  text("detected: " + vowels[currentVowel].kana + "   confidence: " + nf(confidence, 1, 2), panelX, panelY + 54);
}

function drawGuide() {
  fill(90);
  noStroke();
  textSize(14);

  if (!songStarted) {
    text("click to play SampleVoice.mp3", 28, height - 34);
  } else if (song.isPlaying()) {
    text("click to pause / press A I U E O to test mouth shapes", 28, height - 34);
  } else {
    text("click to resume / press A I U E O to test mouth shapes", 28, height - 34);
  }
}

function vowelList() {
  return vowels.a.kana + " " + vowels.i.kana + " " + vowels.u.kana + " " + vowels.e.kana + " " + vowels.o.kana;
}

function mousePressed() {
  toggleSong();
}

function keyPressed() {
  let k = key.toLowerCase();
  let mapKey = { a: "a", i: "i", u: "u", e: "e", o: "o" };

  if (mapKey[k]) {
    userStartAudio();
    manualVowel = mapKey[k];
    currentVowel = manualVowel;
    smoothedLevel = 0.12;
    holdUntil = millis() + 700;
  }
}

function toggleSong() {
  userStartAudio();
  songStarted = true;

  if (song.isPlaying()) {
    song.pause();
  } else {
    song.play();
  }
}
