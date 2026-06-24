let bridgeImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let playing = false;
let scanX = 0;
let lastScanX = 0;
let startedAt = 0;
let hangers = [];
let pulses = [];
let chordVoices = [];
let bridgePierEvents = [];
let birds = [];

const IMAGE_FILE = "Bridge.png";
const SCAN_SECONDS = 18;
const MIN_HANGER_GAP = 0.008;
const CHORD_GAIN = 0.055;
const WIRE_GAIN = 0.052;

const bridgePiers = [
  { x: 0.193, notes: [261.63, 329.63, 392.00, 523.25] },
  { x: 0.793, notes: [174.61, 220.00, 261.63, 349.23] }
];

const harpScale = [
  196.00, 220.00, 246.94, 261.63, 293.66, 329.63, 349.23,
  392.00, 440.00, 493.88, 523.25, 587.33, 659.25, 698.46,
  783.99, 880.00, 987.77, 1046.50
];

const canonProgression = [
  { name: "C", notes: [261.63, 329.63, 392.00] },
  { name: "G", notes: [196.00, 246.94, 392.00] },
  { name: "Am", notes: [220.00, 261.63, 329.63] },
  { name: "Em", notes: [164.81, 246.94, 329.63] },
  { name: "F", notes: [174.61, 261.63, 349.23] },
  { name: "C", notes: [196.00, 261.63, 329.63] },
  { name: "F", notes: [174.61, 220.00, 349.23] },
  { name: "G", notes: [196.00, 246.94, 392.00] }
];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  loadBridgeImage();
}

function draw() {
  background(246, 246, 243);

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawBridge();
  drawRiver();
  updateScanner();
  updateBirds();
  drawBirds();
  drawHangerGlow();
  drawPierGlow();
  drawPulses();
  drawScanner();
  drawGuide();
}

function loadBridgeImage() {
  bridgeImg = new Image();
  bridgeImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
    detectHangers();
    resetScanner();
  };
  bridgeImg.onerror = () => {
    imageLoadFailed = true;
  };
  bridgeImg.src = IMAGE_FILE;
}

function drawLoading() {
  noStroke();
  fill(42, 42, 39, 220);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function mousePressed() {
  togglePlayback();
}

function touchStarted() {
  togglePlayback();
  return false;
}

function keyPressed() {
  if (key === " ") {
    togglePlayback();
    return false;
  }

  if (key === "r" || key === "R") {
    startPlayback();
  }
}

function togglePlayback() {
  if (playing) {
    playing = false;
    stopChordProgression();
    return;
  }

  startPlayback();
}

function startPlayback() {
  ensureAudio();
  stopChordProgression();
  playing = true;
  startedAt = millis();
  resetScanner();
  pulses = [];
  startChordProgression();
}

function resetScanner() {
  scanX = imgBox ? imgBox.x : 0;
  lastScanX = scanX;
  bridgePierEvents = bridgePiers.map((pier) => ({ pier: pier, played: false, activeUntil: 0 }));
  resetBirds();

  for (const hanger of hangers) {
    hanger.played = false;
    hanger.activeUntil = 0;
  }
}

function resetBirds() {
  birds = [
    { x: 0.462, y: 0.547, delay: 0, direction: -1 },
    { x: 0.500, y: 0.553, delay: 130, direction: 1 },
    { x: 0.538, y: 0.547, delay: 250, direction: 1 }
  ].map((bird) => ({
    x: bird.x,
    y: bird.y,
    delay: bird.delay,
    direction: bird.direction,
    flying: false,
    startledAt: 0,
    pendingAt: 0,
    lastChimeAt: 0,
    wingSeed: bird.x * 100
  }));
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.72;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.28;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function updateScanner() {
  if (!playing) {
    return;
  }

  lastScanX = scanX;
  const elapsed = (millis() - startedAt) / 1000;
  const progress = elapsed / SCAN_SECONDS;
  scanX = lerp(imgBox.x, imgBox.x + imgBox.w, progress);

  for (const hanger of hangers) {
    const x = hangerScreenX(hanger);

    if (!hanger.played && lastScanX <= x && scanX >= x) {
      triggerHanger(hanger);
    }
  }

  for (const event of bridgePierEvents) {
    const x = imageScreenX(event.pier.x);

    if (!event.played && lastScanX <= x && scanX >= x) {
      triggerBridgePier(event);
    }
  }

  if (progress >= 1) {
    playing = false;
    scanX = imgBox.x + imgBox.w;
  }
}

function updateBirds() {
  if (!playing) {
    return;
  }

  const approachDistance = constrain(imgBox.w * 0.075, 42, 120);

  for (const bird of birds) {
    if (bird.flying) {
      const age = millis() - bird.startledAt;
      const chimeGap = 230 + bird.delay * 0.18;

      if (age < 3600 && millis() - bird.lastChimeAt > chimeGap) {
        bird.lastChimeAt = millis();
        playTriangleChime(map(bird.x, 0, 1, -0.45, 0.45), map(age, 0, 3600, 0.9, 0.25, true));
      }
      continue;
    }

    const birdX = imageScreenX(bird.x);
    const isNear = scanX >= birdX - approachDistance;

    if (isNear && bird.pendingAt === 0) {
      bird.pendingAt = millis() + bird.delay;
    }

    if (bird.pendingAt > 0 && millis() >= bird.pendingAt) {
      bird.flying = true;
      bird.startledAt = millis();
      bird.lastChimeAt = 0;
      playTriangleChime(map(bird.x, 0, 1, -0.45, 0.45), 1.0);
      continue;
    }
  }
}

function startChordProgression() {
  if (!audioContext || !masterGain) {
    return;
  }

  const startTime = audioContext.currentTime + 0.08;
  const chordDuration = SCAN_SECONDS / canonProgression.length;

  for (let i = 0; i < canonProgression.length; i++) {
    const chord = canonProgression[i];
    const time = startTime + i * chordDuration;
    const pan = map(i, 0, canonProgression.length - 1, -0.18, 0.18);

    playChordPad(chord.notes, time, chordDuration + 0.35, pan);
    playChordArpeggio(chord.notes, time + 0.08, chordDuration, pan);
  }
}

function stopChordProgression() {
  if (!audioContext) {
    chordVoices = [];
    return;
  }

  const now = audioContext.currentTime;

  for (const voice of chordVoices) {
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0.0001, now, 0.08);

    for (const osc of voice.oscillators) {
      try {
        osc.stop(now + 0.22);
      } catch (error) {
        // The oscillator may already have reached its scheduled stop time.
      }
    }
  }

  chordVoices = [];
}

function playChordPad(notes, startTime, duration, pan) {
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const panner = audioContext.createStereoPanner();
  const oscillators = [];

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1450, startTime);
  filter.frequency.exponentialRampToValueAtTime(760, startTime + duration);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(CHORD_GAIN, startTime + 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  panner.pan.setValueAtTime(pan, startTime);

  for (let i = 0; i < notes.length; i++) {
    const osc = audioContext.createOscillator();
    const detune = (i - 1) * 3.5;

    osc.type = "sine";
    osc.frequency.setValueAtTime(notes[i], startTime);
    osc.detune.setValueAtTime(detune, startTime);
    osc.connect(filter);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
    oscillators.push(osc);
  }

  filter.connect(gain);
  gain.connect(panner);
  panner.connect(masterGain);

  chordVoices.push({ oscillators: oscillators, gain: gain });

  oscillators[0].onended = () => {
    filter.disconnect();
    gain.disconnect();
    panner.disconnect();
  };
}

function playChordArpeggio(notes, startTime, duration, pan) {
  const pattern = [0, 1, 2, 1, 2, 1];
  const step = duration / pattern.length;

  for (let i = 0; i < pattern.length; i++) {
    const note = notes[pattern[i]];
    const octaveLift = i >= 3 ? 2 : 1;
    const time = startTime + i * step;

    playScheduledPluck(note * octaveLift, time, 1.35, pan + map(i, 0, pattern.length - 1, -0.10, 0.10));
  }
}

function playScheduledPluck(freq, startTime, duration, pan) {
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const filter = audioContext.createBiquadFilter();
  const body = audioContext.createOscillator();
  const bright = audioContext.createOscillator();

  body.type = "triangle";
  bright.type = "sine";
  body.frequency.setValueAtTime(freq, startTime);
  bright.frequency.setValueAtTime(freq * 2.01, startTime);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(freq * 4.5, startTime);
  output.gain.setValueAtTime(0.0001, startTime);
  output.gain.exponentialRampToValueAtTime(0.030, startTime + 0.018);
  output.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  panner.pan.setValueAtTime(constrain(pan, -0.75, 0.75), startTime);

  body.connect(filter);
  bright.connect(filter);
  filter.connect(output);
  output.connect(panner);
  panner.connect(masterGain);
  body.start(startTime);
  bright.start(startTime);
  body.stop(startTime + duration + 0.04);
  bright.stop(startTime + duration * 0.6);
  chordVoices.push({ oscillators: [body, bright], gain: output });

  body.onended = () => {
    body.disconnect();
    bright.disconnect();
    filter.disconnect();
    output.disconnect();
    panner.disconnect();
  };
}

function playTriangleChime(pan, intensity) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const filter = audioContext.createBiquadFilter();
  const partials = [
    { freq: 1567.98, level: 0.020 },
    { freq: 2349.32, level: 0.014 },
    { freq: 3135.96, level: 0.009 }
  ];
  const oscillators = [];

  filter.type = "highpass";
  filter.frequency.setValueAtTime(900, now);
  output.gain.setValueAtTime(0.0001, now);
  output.gain.exponentialRampToValueAtTime(0.95 * intensity, now + 0.010);
  output.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
  panner.pan.setValueAtTime(constrain(pan, -0.75, 0.75), now);

  for (const partial of partials) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(partial.freq * random(0.992, 1.008), now);
    gain.gain.setValueAtTime(partial.level, now);
    osc.connect(gain);
    gain.connect(filter);
    osc.start(now);
    osc.stop(now + 0.78);
    oscillators.push({ osc: osc, gain: gain });
  }

  filter.connect(output);
  output.connect(panner);
  panner.connect(masterGain);

  oscillators[0].osc.onended = () => {
    for (const partial of oscillators) {
      partial.osc.disconnect();
      partial.gain.disconnect();
    }
    filter.disconnect();
    output.disconnect();
    panner.disconnect();
  };
}

function triggerBridgePier(event) {
  event.played = true;
  event.activeUntil = millis() + 1400;

  const x = imageScreenX(event.pier.x);
  const y = imgBox.y + imgBox.h * 0.37;

  pulses.push({
    x: x,
    y: y,
    bornAt: millis(),
    color: [255, 238, 178]
  });

  playPierCounterpoint(event.pier.notes, map(event.pier.x, 0, 1, -0.42, 0.42));
}

function playPierCounterpoint(notes, pan) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime + 0.015;
  const entries = [
    { offset: 0.00, note: notes[0], gain: 0.060 },
    { offset: 0.16, note: notes[1], gain: 0.052 },
    { offset: 0.32, note: notes[2], gain: 0.050 },
    { offset: 0.48, note: notes[3], gain: 0.046 },
    { offset: 0.72, note: notes[1] * 2, gain: 0.030 },
    { offset: 0.88, note: notes[2] * 2, gain: 0.028 }
  ];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    playPierVoice(entry.note, now + entry.offset, 2.2 - entry.offset * 0.35, pan + map(i, 0, entries.length - 1, -0.18, 0.18), entry.gain);
  }
}

function playPierVoice(freq, startTime, duration, pan, level) {
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const filter = audioContext.createBiquadFilter();
  const body = audioContext.createOscillator();
  const overtone = audioContext.createOscillator();

  body.type = "sine";
  overtone.type = "triangle";
  body.frequency.setValueAtTime(freq, startTime);
  overtone.frequency.setValueAtTime(freq * 1.5, startTime);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(freq * 4.2, startTime);
  filter.frequency.exponentialRampToValueAtTime(freq * 2.1, startTime + duration);
  output.gain.setValueAtTime(0.0001, startTime);
  output.gain.exponentialRampToValueAtTime(level, startTime + 0.10);
  output.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  panner.pan.setValueAtTime(constrain(pan, -0.75, 0.75), startTime);

  body.connect(filter);
  overtone.connect(filter);
  filter.connect(output);
  output.connect(panner);
  panner.connect(masterGain);
  body.start(startTime);
  overtone.start(startTime);
  body.stop(startTime + duration + 0.04);
  overtone.stop(startTime + duration * 0.7);
  chordVoices.push({ oscillators: [body, overtone], gain: output });

  body.onended = () => {
    body.disconnect();
    overtone.disconnect();
    filter.disconnect();
    output.disconnect();
    panner.disconnect();
  };
}

function triggerHanger(hanger) {
  hanger.played = true;
  hanger.activeUntil = millis() + 760;
  pulses.push({
    x: hangerScreenX(hanger),
    y: hangerScreenY(hanger.topY),
    bornAt: millis(),
    color: noteColor(hanger.noteIndex)
  });

  playHarpNote(hanger.freq, map(hanger.x, 0, 1, -0.62, 0.62), hanger.strength);
}

function playHarpNote(freq, pan, strength) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const filter = audioContext.createBiquadFilter();
  const body = audioContext.createOscillator();
  const sparkle = audioContext.createOscillator();
  const air = audioContext.createOscillator();
  const pluck = audioContext.createGain();

  body.type = "triangle";
  sparkle.type = "sine";
  air.type = "sine";
  body.frequency.setValueAtTime(freq, now);
  sparkle.frequency.setValueAtTime(freq * 2.01, now);
  air.frequency.setValueAtTime(freq * 3.01, now);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(freq * 5.6, now);
  filter.Q.setValueAtTime(0.9, now);
  output.gain.setValueAtTime(0.0001, now);
  output.gain.exponentialRampToValueAtTime(WIRE_GAIN * strength, now + 0.018);
  output.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
  pluck.gain.setValueAtTime(0.68, now);
  pluck.gain.exponentialRampToValueAtTime(0.13, now + 0.2);
  panner.pan.setValueAtTime(pan, now);

  body.connect(pluck);
  sparkle.connect(pluck);
  air.connect(pluck);
  pluck.connect(filter);
  filter.connect(output);
  output.connect(panner);
  panner.connect(masterGain);

  body.start(now);
  sparkle.start(now);
  air.start(now);
  body.stop(now + 2.45);
  sparkle.stop(now + 1.25);
  air.stop(now + 0.55);
  body.onended = () => {
    body.disconnect();
    sparkle.disconnect();
    air.disconnect();
    pluck.disconnect();
    filter.disconnect();
    output.disconnect();
    panner.disconnect();
  };
}

function detectHangers() {
  const sourceWidth = bridgeImg.naturalWidth || bridgeImg.width;
  const sourceHeight = bridgeImg.naturalHeight || bridgeImg.height;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const columns = [];

  canvas.width = sourceWidth;
  canvas.height = sourceHeight;
  context.drawImage(bridgeImg, 0, 0);

  const imageData = context.getImageData(0, 0, sourceWidth, sourceHeight);
  const data = imageData.data;
  const minY = floor(sourceHeight * 0.20);
  const maxY = floor(sourceHeight * 0.565);

  for (let x = 0; x < sourceWidth; x++) {
    let bestRun = 0;
    let run = 0;
    let runTopY = minY;
    let topY = sourceHeight;
    let bottomY = 0;

    for (let y = minY; y <= maxY; y++) {
      const i = (y * sourceWidth + x) * 4;
      const red = data[i];
      const green = data[i + 1];
      const blue = data[i + 2];
      const isRed = isBridgeRed(red, green, blue);

      if (isRed) {
        if (run === 0) {
          runTopY = y;
        }
        run++;
      } else {
        if (run > bestRun) {
          bestRun = run;
          topY = runTopY;
          bottomY = y - 1;
        }
        run = 0;
      }
    }

    if (run > bestRun) {
      bestRun = run;
      topY = runTopY;
      bottomY = maxY;
    }

    if (bestRun >= hangerRunThreshold(x / sourceWidth)) {
      columns.push({ x: x, count: bestRun, topY: topY, bottomY: bottomY });
    }
  }

  hangers = groupHangerColumns(columns, sourceWidth, sourceHeight);
  assignHangerNotes();
}

function isBridgeRed(red, green, blue) {
  return red > 120 && red - max(green, blue) > 18 && green < 245 && blue < 245;
}

function hangerRunThreshold(normalizedX) {
  const distanceFromCenter = abs(normalizedX - 0.5) * 2;
  return round(8 + pow(distanceFromCenter, 0.8) * 20);
}

function groupHangerColumns(columns, sourceWidth, sourceHeight) {
  const groups = [];
  let current = [];

  for (const column of columns) {
    const previous = current[current.length - 1];

    if (!previous || column.x - previous.x <= 3) {
      current.push(column);
    } else {
      groups.push(current);
      current = [column];
    }
  }

  if (current.length > 0) {
    groups.push(current);
  }

  const candidates = [];

  for (const group of groups) {
    const first = group[0];
    const last = group[group.length - 1];
    const groupWidth = last.x - first.x + 1;

    if (groupWidth > sourceWidth * 0.014) {
      continue;
    }

    let weight = 0;
    let weightedX = 0;
    let topY = sourceHeight;
    let bottomY = 0;

    for (const column of group) {
      weight += column.count;
      weightedX += column.x * column.count;
      topY = min(topY, column.topY);
      bottomY = max(bottomY, column.bottomY);
    }

    const lengthRatio = (bottomY - topY) / sourceHeight;

    if (lengthRatio < 0.010) {
      continue;
    }

    candidates.push({
      x: weightedX / weight / sourceWidth,
      topY: topY / sourceHeight,
      bottomY: bottomY / sourceHeight,
      length: lengthRatio,
      played: false,
      activeUntil: 0
    });
  }

  candidates.sort((a, b) => a.x - b.x);
  return removeCloseHangers(candidates);
}

function removeCloseHangers(candidates) {
  const filtered = [];

  for (const hanger of candidates) {
    const previous = filtered[filtered.length - 1];

    if (previous && hanger.x - previous.x < MIN_HANGER_GAP) {
      if (hanger.length > previous.length) {
        filtered[filtered.length - 1] = hanger;
      }
      continue;
    }

    filtered.push(hanger);
  }

  return filtered;
}

function assignHangerNotes() {
  for (const hanger of hangers) {
    const heightAmount = map(hanger.topY, 0.56, 0.24, 0, 1, true);
    const index = floor(heightAmount * (harpScale.length - 1));

    hanger.noteIndex = index;
    hanger.freq = harpScale[index];
    hanger.strength = map(hanger.length, 0.05, 0.30, 0.66, 1.0, true);
  }
}

function drawBridge() {
  drawingContext.drawImage(bridgeImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  noStroke();
  fill(255, 255, 255, 36);
  rect(0, 0, width, height);
}

function drawRiver() {
  const riverTop = imgBox.y + imgBox.h * 0.615;
  const riverBottom = min(height, imgBox.y + imgBox.h * 0.97);
  const riverHeight = riverBottom - riverTop;

  if (riverHeight <= 0) {
    return;
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";

  noStroke();
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const y = lerp(riverTop, riverBottom, t);
    const alpha = lerp(22, 64, t);

    fill(112, 184, 218, alpha);
    rect(0, y, width, riverHeight / 16 + 2);
  }

  drawingContext.restore();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();
  strokeCap(ROUND);

  for (let layer = 0; layer < 9; layer++) {
    const t = layer / 8;
    const yBase = lerp(riverTop + riverHeight * 0.10, riverBottom - riverHeight * 0.08, t);
    const speed = frameCount * (0.0022 + layer * 0.00042);
    const waveHeight = lerp(5, 16, t);
    const waveLength = lerp(140, 260, t);
    const alpha = lerp(34, 86, t);

    stroke(198, 238, 255, alpha);
    strokeWeight(lerp(1.0, 2.4, t));
    beginShape();

    for (let x = -30; x <= width + 30; x += 18) {
      const drift = x / waveLength + speed;
      const y = yBase
        + sin(drift * TWO_PI) * waveHeight
        + sin(drift * PI * 1.7 + layer) * waveHeight * 0.28;

      vertex(x, y);
    }

    endShape();
  }

  for (let i = 0; i < 34; i++) {
    const x = (i * 97 + frameCount * (0.10 + (i % 5) * 0.015)) % (width + 120) - 60;
    const y = riverTop + riverHeight * noise(i * 0.7, frameCount * 0.0015);
    const sparkle = sin(frameCount * 0.009 + i) * 0.5 + 0.5;

    stroke(255, 255, 255, 24 + sparkle * 55);
    strokeWeight(1);
    line(x, y, x + 20 + sparkle * 28, y - 1);
  }

  drawingContext.restore();
}

function drawBirds() {
  for (const bird of birds) {
    const position = getBirdPosition(bird);

    if (isBirdOffscreen(position)) {
      continue;
    }

    const scaleAmount = constrain(imgBox.w * 0.010, 8, 17);
    const flap = bird.flying
      ? sin((millis() - bird.startledAt) * 0.028 + bird.wingSeed) * 0.7
      : sin(frameCount * 0.05 + bird.wingSeed) * 0.12;
    const tilt = bird.flying ? bird.direction * 0.18 : 0;

    drawBirdSilhouette(position.x, position.y, scaleAmount, bird.direction, flap, tilt);
  }
}

function getBirdPosition(bird) {
  const baseX = imageScreenX(bird.x);
  const baseY = hangerScreenY(bird.y);

  if (!bird.flying) {
    return { x: baseX, y: baseY };
  }

  const age = (millis() - bird.startledAt) / 1000;
  const lift = easeOutCubic(constrain(age / 1.2, 0, 1)) * imgBox.h * 0.16;
  const drift = pow(age, 1.18) * imgBox.w * 0.34 * bird.direction;
  const climb = age * imgBox.h * 0.18;
  const flutter = sin(age * 15 + bird.wingSeed) * imgBox.h * 0.014;

  return {
    x: baseX + drift,
    y: baseY - lift - climb + flutter
  };
}

function isBirdOffscreen(position) {
  const margin = 90;
  return position.x < -margin || position.x > width + margin || position.y < -margin || position.y > height + margin;
}

function drawBirdSilhouette(x, y, size, direction, flap, tilt) {
  push();
  translate(x, y);
  rotate(tilt);
  scale(direction, 1);

  noStroke();
  fill(18, 18, 17, 235);
  ellipse(0, 0, size * 1.12, size * 0.72);
  ellipse(size * 0.48, -size * 0.10, size * 0.48, size * 0.42);

  triangle(size * 0.72, -size * 0.10, size * 1.04, -size * 0.02, size * 0.72, size * 0.06);
  triangle(-size * 0.58, -size * 0.10, -size * 1.02, -size * 0.28, -size * 0.78, size * 0.18);

  push();
  rotate(-0.42 - flap * 0.45);
  ellipse(-size * 0.18, -size * 0.30, size * 1.15, size * 0.34);
  pop();

  push();
  rotate(0.38 + flap * 0.35);
  ellipse(-size * 0.08, size * 0.16, size * 0.88, size * 0.28);
  pop();

  stroke(18, 18, 17, 210);
  strokeWeight(max(1, size * 0.08));
  line(-size * 0.10, size * 0.34, -size * 0.16, size * 0.58);
  line(size * 0.12, size * 0.32, size * 0.18, size * 0.56);

  pop();
}

function easeOutCubic(t) {
  return 1 - pow(1 - t, 3);
}

function drawScanner() {
  const x = playing ? scanX : imgBox.x;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  fill(40, 45, 46, 34);
  rect(x - 2, imgBox.y, 4, imgBox.h);
  drawingContext.restore();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  stroke(255, 246, 214, 220);
  strokeWeight(constrain(width * 0.004, 3, 8));
  line(x, imgBox.y + imgBox.h * 0.12, x, imgBox.y + imgBox.h * 0.72);
  stroke(255, 40, 33, 160);
  strokeWeight(1.4);
  line(x + 5, imgBox.y + imgBox.h * 0.12, x + 5, imgBox.y + imgBox.h * 0.72);
  drawingContext.restore();
}

function drawPierGlow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (const event of bridgePierEvents) {
    const active = constrain((event.activeUntil - millis()) / 1400, 0, 1);

    if (active <= 0) {
      continue;
    }

    const x = imageScreenX(event.pier.x);
    const topY = imgBox.y + imgBox.h * 0.26;
    const bottomY = imgBox.y + imgBox.h * 0.68;

    noFill();
    stroke(255, 228, 152, 130 * active);
    strokeWeight(10 + active * 18);
    line(x, topY, x, bottomY);
    stroke(255, 255, 255, 170 * active);
    strokeWeight(2 + active * 4);
    line(x, topY, x, bottomY);
  }

  drawingContext.restore();
}

function drawHangerGlow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  strokeCap(ROUND);

  for (const hanger of hangers) {
    const active = constrain((hanger.activeUntil - millis()) / 760, 0, 1);

    if (active <= 0) {
      continue;
    }

    const x = hangerScreenX(hanger);
    const y1 = hangerScreenY(hanger.topY);
    const y2 = hangerScreenY(hanger.bottomY);
    const c = noteColor(hanger.noteIndex);

    stroke(c[0], c[1], c[2], 120 * active);
    strokeWeight(2 + active * 7);
    line(x, y1, x, y2);
    stroke(255, 255, 255, 150 * active);
    strokeWeight(1.2 + active * 2.2);
    line(x, y1, x, y2);
  }

  drawingContext.restore();
}

function drawPulses() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();

  for (let i = pulses.length - 1; i >= 0; i--) {
    const pulse = pulses[i];
    const age = (millis() - pulse.bornAt) / 1000;
    const life = 1 - age / 1.25;

    if (life <= 0) {
      pulses.splice(i, 1);
      continue;
    }

    stroke(pulse.color[0], pulse.color[1], pulse.color[2], 150 * life);
    strokeWeight(1.4 + life * 2.6);
    circle(pulse.x, pulse.y, 18 + age * 130);
    stroke(255, 255, 255, 115 * life);
    circle(pulse.x, pulse.y, 5 + age * 44);
  }

  drawingContext.restore();
}

function drawGuide() {
  const message = playing
    ? `playing bridge harp : ${countRemainingHangers()} strings left`
    : `click / tap : scan ${hangers.length} bridge strings`;

  noStroke();
  fill(255, 255, 255, 225);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, playing ? 260 : 285, 30, 7);
  rectMode(CORNER);

  fill(46, 46, 43, 230);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(message, width * 0.5, height - 30);
}

function countRemainingHangers() {
  return hangers.filter((hanger) => !hanger.played).length;
}

function noteColor(index) {
  const t = index / max(1, harpScale.length - 1);
  return [
    lerp(255, 128, t),
    lerp(212, 220, sin(t * PI)),
    lerp(112, 255, t)
  ];
}

function imageScreenX(normalizedX) {
  return imgBox.x + imgBox.w * normalizedX;
}

function hangerScreenX(hanger) {
  return imageScreenX(hanger.x);
}

function hangerScreenY(y) {
  return imgBox.y + imgBox.h * y;
}

function layoutImage() {
  const imageWidth = bridgeImg.naturalWidth || bridgeImg.width;
  const imageHeight = bridgeImg.naturalHeight || bridgeImg.height;
  const margin = min(width, height) * 0.025;
  const scaleAmount = min((width - margin * 2) / imageWidth, (height - margin * 2) / imageHeight);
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

  if (imageLoaded) {
    layoutImage();
    resetScanner();
  }
}
