const IMAGE_FILE = "AlthaeaRoseaLeaf.png";
const CYCLE_SECONDS = 22;
const ROOT = { x: 0.500, y: 0.341 };
const LEAF_CLIP_POINTS = [
  [0.270, 0.245],
  [0.360, 0.218],
  [0.456, 0.270],
  [0.500, 0.340],
  [0.552, 0.260],
  [0.648, 0.218],
  [0.738, 0.245],
  [0.780, 0.326],
  [0.812, 0.398],
  [0.770, 0.424],
  [0.805, 0.514],
  [0.738, 0.505],
  [0.718, 0.590],
  [0.654, 0.570],
  [0.620, 0.655],
  [0.560, 0.720],
  [0.500, 0.840],
  [0.448, 0.730],
  [0.398, 0.620],
  [0.345, 0.650],
  [0.324, 0.595],
  [0.236, 0.595],
  [0.236, 0.495],
  [0.192, 0.520],
  [0.226, 0.420],
  [0.188, 0.405],
  [0.226, 0.330]
];

const VEINS = [
  { tone: 74, width: 1.10, points: [[0.500, 0.341], [0.423, 0.316], [0.318, 0.295], [0.258, 0.298]] },
  { tone: 79, width: 1.05, points: [[0.500, 0.341], [0.585, 0.318], [0.673, 0.296], [0.715, 0.300]] },
  { tone: 69, width: 1.25, points: [[0.500, 0.341], [0.406, 0.363], [0.294, 0.384], [0.215, 0.414]] },
  { tone: 67, width: 1.18, points: [[0.500, 0.341], [0.598, 0.365], [0.715, 0.390], [0.792, 0.421]] },
  { tone: 64, width: 1.04, points: [[0.500, 0.341], [0.430, 0.407], [0.350, 0.505], [0.270, 0.575], [0.205, 0.622]] },
  { tone: 62, width: 1.02, points: [[0.500, 0.341], [0.570, 0.407], [0.638, 0.502], [0.698, 0.556]] },
  { tone: 57, width: 1.32, points: [[0.500, 0.341], [0.498, 0.427], [0.492, 0.535], [0.488, 0.628]] },
  { tone: 60, width: 0.86, points: [[0.492, 0.535], [0.445, 0.592], [0.416, 0.642]] },
  { tone: 55, width: 0.84, points: [[0.492, 0.535], [0.526, 0.596], [0.548, 0.638]] },
  { tone: 52, width: 0.80, points: [[0.488, 0.628], [0.463, 0.684], [0.454, 0.730]] },
  { tone: 50, width: 0.76, points: [[0.488, 0.628], [0.510, 0.686], [0.514, 0.730]] },
  { tone: 71, width: 0.72, points: [[0.350, 0.505], [0.302, 0.491], [0.252, 0.507]] },
  { tone: 76, width: 0.72, points: [[0.638, 0.502], [0.697, 0.502], [0.748, 0.511]] },
  { tone: 65, width: 0.76, points: [[0.406, 0.363], [0.338, 0.440], [0.274, 0.475], [0.212, 0.526]] },
  { tone: 72, width: 0.76, points: [[0.598, 0.365], [0.668, 0.435], [0.735, 0.483], [0.792, 0.515]] }
];

let leafImg;
let imgBox;
let playing = false;
let startedAt = 0;
let pausedProgress = 0;
let progress = 0;
let lastProgress = 0;
let audioContext;
let masterGain;
let waterBed = null;
let veinEvents = [];
let droplets = [];
let streams = [];
let maxMetricDistance = 1;

function preload() {
  leafImg = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  textFont("sans-serif");
  layoutImage();
  buildVeinEvents();
}

function draw() {
  updateProgress();
  drawBackground();
  drawLeaf();
  drawWaterVeins();
  drawExpandingCircle();
  drawDroplets();
  drawGuide();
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
    restartPiece();
  }
}

function togglePlayback() {
  ensureAudio();

  if (progress >= 1) {
    restartPiece();
    return;
  }

  if (playing) {
    pausedProgress = progress;
    playing = false;
    fadeWaterBed(false);
  } else {
    startedAt = millis() - pausedProgress * CYCLE_SECONDS * 1000;
    lastProgress = pausedProgress;
    playing = true;
    fadeWaterBed(true);
  }
}

function restartPiece() {
  ensureAudio();
  progress = 0;
  lastProgress = 0;
  pausedProgress = 0;
  startedAt = millis();
  droplets = [];
  streams = [];
  playing = true;
  fadeWaterBed(true);
}

function updateProgress() {
  lastProgress = progress;

  if (playing) {
    progress = constrain((millis() - startedAt) / (CYCLE_SECONDS * 1000), 0, 1);
    for (const event of veinEvents) {
      if (lastProgress < event.progress && progress >= event.progress) {
        touchVein(event);
      }
    }

    if (progress >= 1) {
      playing = false;
      pausedProgress = 0;
      fadeWaterBed(false);
    }
  }
}

function touchVein(event) {
  const point = imagePoint(event.x, event.y);
  playWaterTouch(event);
  droplets.push({
    x: event.x,
    y: event.y,
    tone: event.tone,
    bornAt: millis(),
    size: random(0.65, 1.30)
  });
  streams.push({
    veinIndex: event.veinIndex,
    until: event.along,
    bornAt: millis(),
    speed: random(0.7, 1.25)
  });

  if (droplets.length > 90) {
    droplets.shift();
  }
  if (streams.length > 80) {
    streams.shift();
  }
}

function buildVeinEvents() {
  const raw = [];
  maxMetricDistance = 0;

  for (let veinIndex = 0; veinIndex < VEINS.length; veinIndex++) {
    const vein = VEINS[veinIndex];
    let travelled = 0;
    const segmentLengths = [];
    const total = polylineLength(vein.points);

    for (let s = 0; s < vein.points.length - 1; s++) {
      const a = pointObject(vein.points[s]);
      const b = pointObject(vein.points[s + 1]);
      const segment = metricDistance(a.x, a.y, b.x, b.y);
      segmentLengths.push(segment);
      const count = max(2, floor(segment / 0.018));

      for (let i = 0; i < count; i++) {
        const t = i / count;
        const x = lerp(a.x, b.x, t);
        const y = lerp(a.y, b.y, t);
        const dist = metricDistance(ROOT.x, ROOT.y, x, y);
        maxMetricDistance = max(maxMetricDistance, dist);
        raw.push({
          x,
          y,
          distance: dist,
          along: constrain((travelled + segment * t) / total, 0, 1),
          pan: map(x, 0.16, 0.84, -0.72, 0.72),
          tone: vein.tone,
          veinIndex,
          weight: vein.width
        });
      }

      travelled += segmentLengths[s];
    }
  }

  veinEvents = raw
    .map((event) => ({
      ...event,
      progress: constrain(event.distance / maxMetricDistance, 0, 1)
    }))
    .sort((a, b) => a.progress - b.progress);
}

function drawBackground() {
  background(20, 31, 28);
  noStroke();

  const root = imagePoint(ROOT.x, ROOT.y);
  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    fill(126, 172, 105, 11 * (1 - t));
    ellipse(root.x, root.y + imgBox.h * 0.145, imgBox.w * (0.18 + t * 1.05), imgBox.h * (0.08 + t * 0.62));
  }

}

function drawLeaf() {
  tint(232, 246, 203, 238);
  image(leafImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  fill(0, 22, 14, 30);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawWaterVeins() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  applyLeafClip();
  strokeCap(ROUND);
  noFill();

  for (let i = 0; i < VEINS.length; i++) {
    const vein = VEINS[i];
    const visible = constrain(map(progress, 0.02, 0.18, 0, 1), 0, 1);

    stroke(79, 219, 232, 24 * visible);
    strokeWeight(max(1, imgBox.w * 0.0046 * vein.width));
    drawPolyline(vein.points, 1, 0);

    stroke(183, 250, 244, 42 * visible);
    strokeWeight(max(1, imgBox.w * 0.0014 * vein.width));
    drawPolyline(vein.points, 1, 0);
  }

  for (let i = streams.length - 1; i >= 0; i--) {
    const stream = streams[i];
    const age = (millis() - stream.bornAt) / 1000;
    const life = 1 - age / 1.35;
    if (life <= 0) {
      streams.splice(i, 1);
      continue;
    }

    const vein = VEINS[stream.veinIndex];
    const head = constrain(stream.until + age * 0.18 * stream.speed, 0, 1);
    const tail = constrain(stream.until - 0.23 + age * 0.10, 0, 1);
    stroke(177, 252, 255, 92 * life);
    strokeWeight(max(1, imgBox.w * 0.0030 * vein.width));
    drawPolyline(vein.points, head, tail);
    stroke(255, 255, 242, 92 * life);
    strokeWeight(max(1, imgBox.w * 0.0009));
    drawPolyline(vein.points, head, tail + 0.035);
  }

  drawingContext.restore();
}

function drawExpandingCircle() {
  const root = imagePoint(ROOT.x, ROOT.y);
  const radius = waveRadius();
  const pulse = playing ? 1 + sin(frameCount * 0.12) * 0.014 : 1;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();

  stroke(92, 235, 238, 30);
  strokeWeight(max(1, imgBox.w * 0.014));
  circle(root.x, root.y, radius * 2.0 * pulse);

  stroke(181, 255, 246, playing ? 150 : 78);
  strokeWeight(max(1.2, imgBox.w * 0.0023));
  circle(root.x, root.y, radius * 2.0);

  stroke(255, 255, 240, 42);
  strokeWeight(max(1, imgBox.w * 0.0009));
  circle(root.x, root.y, radius * 2.0 + sin(frameCount * 0.09) * imgBox.w * 0.006);

  noStroke();
  for (let i = 5; i >= 0; i--) {
    const t = i / 5;
    fill(167, 255, 228, 12 * (1 - t));
    circle(root.x, root.y, imgBox.w * (0.028 + t * 0.105));
  }

  drawingContext.restore();
}

function drawDroplets() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  applyLeafClip();

  for (let i = droplets.length - 1; i >= 0; i--) {
    const drop = droplets[i];
    const age = (millis() - drop.bornAt) / 1000;
    const life = 1 - age / 1.45;
    if (life <= 0) {
      droplets.splice(i, 1);
      continue;
    }

    const p = imagePoint(drop.x, drop.y);
    const ring = imgBox.w * (0.010 + age * 0.055) * drop.size;

    noFill();
    stroke(182, 252, 255, 140 * life);
    strokeWeight(max(1, imgBox.w * 0.0014 * life));
    circle(p.x, p.y, ring);

    noStroke();
    fill(230, 255, 247, 185 * pow(life, 0.7));
    circle(p.x, p.y, max(2, imgBox.w * 0.0052 * life * drop.size));

    fill(94, 213, 236, 70 * life);
    circle(p.x + sin(age * 13) * 3, p.y - age * imgBox.h * 0.012, max(1.5, imgBox.w * 0.0035 * life));
  }

  drawingContext.restore();
}

function applyLeafClip() {
  const first = imagePoint(LEAF_CLIP_POINTS[0][0], LEAF_CLIP_POINTS[0][1]);

  drawingContext.beginPath();
  drawingContext.moveTo(first.x, first.y);
  for (let i = 1; i < LEAF_CLIP_POINTS.length; i++) {
    const p = imagePoint(LEAF_CLIP_POINTS[i][0], LEAF_CLIP_POINTS[i][1]);
    drawingContext.lineTo(p.x, p.y);
  }
  drawingContext.closePath();
  drawingContext.clip();
}

function drawGuide() {
  const label = playing
    ? "space : pause    R : restart"
    : progress >= 1
      ? "click / tap : replay"
      : "click / tap : spread water";

  noStroke();
  fill(226, 244, 222, 218);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, 282, 28, 6);
  rectMode(CORNER);

  fill(18, 34, 31, 238);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(label, width * 0.5, height - 30);

  const barW = 282;
  noStroke();
  fill(79, 219, 232, 140);
  rect(width * 0.5 - barW * 0.5, height - 49, barW * progress, 3);
}

function drawPolyline(points, head, tail) {
  const total = polylineLength(points);
  let travelled = 0;
  let drawing = false;

  beginShape();
  for (let i = 0; i < points.length - 1; i++) {
    const a = pointObject(points[i]);
    const b = pointObject(points[i + 1]);
    const seg = metricDistance(a.x, a.y, b.x, b.y);
    const startT = constrain((tail * total - travelled) / seg, 0, 1);
    const endT = constrain((head * total - travelled) / seg, 0, 1);

    if (endT > 0 && startT < 1) {
      const sx = lerp(a.x, b.x, startT);
      const sy = lerp(a.y, b.y, startT);
      const ex = lerp(a.x, b.x, endT);
      const ey = lerp(a.y, b.y, endT);
      const sp = imagePoint(sx, sy);
      const ep = imagePoint(ex, ey);

      if (!drawing) {
        vertex(sp.x, sp.y);
        drawing = true;
      } else {
        vertex(sp.x, sp.y);
      }
      vertex(ep.x, ep.y);
    }

    travelled += seg;
  }
  endShape();
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    const compressor = audioContext.createDynamicsCompressor();

    masterGain.gain.value = 0.0001;
    compressor.threshold.value = -20;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.28;
    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
    startWaterBed();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function startWaterBed() {
  const now = audioContext.currentTime;
  const noise = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  const pan = audioContext.createStereoPanner();

  noise.buffer = makeNoiseBuffer(2.0);
  noise.loop = true;
  filter.type = "bandpass";
  filter.frequency.value = 720;
  filter.Q.value = 0.55;
  gain.gain.setValueAtTime(0.0001, now);
  pan.pan.value = 0;

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(pan);
  pan.connect(masterGain);
  noise.start(now);

  waterBed = { noise, filter, gain, pan };
}

function fadeWaterBed(on) {
  if (!audioContext || !masterGain || !waterBed) {
    return;
  }

  const now = audioContext.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setTargetAtTime(on ? 0.72 : 0.0001, now, on ? 0.18 : 0.30);
  waterBed.gain.gain.cancelScheduledValues(now);
  waterBed.gain.gain.setTargetAtTime(on ? 0.032 : 0.0001, now, on ? 0.24 : 0.22);
}

function playWaterTouch(event) {
  if (!audioContext || !masterGain || !playing) {
    return;
  }

  const now = audioContext.currentTime;
  const freq = midiToFrequency(event.tone + random([-12, 0, 0, 7]));
  const dropGain = audioContext.createGain();
  const resonator = audioContext.createBiquadFilter();
  const panner = audioContext.createStereoPanner();
  const noise = audioContext.createBufferSource();
  const osc = audioContext.createOscillator();
  const oscGain = audioContext.createGain();

  panner.pan.setValueAtTime(constrain(event.pan, -0.9, 0.9), now);
  resonator.type = "bandpass";
  resonator.frequency.setValueAtTime(freq * random(1.8, 2.8), now);
  resonator.Q.setValueAtTime(random(5.0, 8.5), now);
  dropGain.gain.setValueAtTime(0.0001, now);
  dropGain.gain.exponentialRampToValueAtTime(random(0.045, 0.082) * event.weight, now + 0.006);
  dropGain.gain.exponentialRampToValueAtTime(0.0001, now + random(0.22, 0.42));

  noise.buffer = makeNoiseBuffer(0.45);
  noise.connect(resonator);
  resonator.connect(dropGain);
  dropGain.connect(panner);

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq * random(0.992, 1.008), now);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 0.38);
  oscGain.gain.setValueAtTime(0.0001, now);
  oscGain.gain.exponentialRampToValueAtTime(random(0.018, 0.034), now + 0.012);
  oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
  osc.connect(oscGain);
  oscGain.connect(panner);

  panner.connect(masterGain);
  noise.start(now);
  noise.stop(now + 0.46);
  osc.start(now);
  osc.stop(now + 0.66);

  osc.onended = () => {
    noise.disconnect();
    osc.disconnect();
    oscGain.disconnect();
    resonator.disconnect();
    dropGain.disconnect();
    panner.disconnect();
  };
}

function makeNoiseBuffer(seconds) {
  const length = floor(audioContext.sampleRate * seconds);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    const t = i / length;
    data[i] = random(-1, 1) * pow(1 - t, 2.8);
  }

  return buffer;
}

function midiToFrequency(note) {
  return 440 * pow(2, (note - 69) / 12);
}

function waveRadius() {
  const root = imagePoint(ROOT.x, ROOT.y);
  const far = metricPointFromRoot(maxMetricDistance);
  return dist(root.x, root.y, far.x, far.y) * progress;
}

function metricPointFromRoot(metric) {
  return {
    x: imgBox.x + imgBox.w * (ROOT.x + metric),
    y: imgBox.y + imgBox.h * ROOT.y
  };
}

function polylineLength(points) {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = pointObject(points[i]);
    const b = pointObject(points[i + 1]);
    total += metricDistance(a.x, a.y, b.x, b.y);
  }
  return total;
}

function metricDistance(ax, ay, bx, by) {
  const imageRatio = leafImg ? leafImg.height / leafImg.width : 1.5;
  const dx = bx - ax;
  const dy = (by - ay) * imageRatio;
  return sqrt(dx * dx + dy * dy);
}

function pointObject(point) {
  return { x: point[0], y: point[1] };
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  const margin = min(width, height) * 0.012;
  const scaleAmount = min((width - margin * 2) / leafImg.width, (height - margin * 2) / leafImg.height);
  const w = leafImg.width * scaleAmount;
  const h = leafImg.height * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w,
    h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
