const IMAGE_FILE = "Salvia.png";

// x, y は画像上の中心位置、r は切り抜く半径、note は音程です。
// すべて画像サイズに対する割合なので、画面サイズが変わっても追従します。
const FLOWERS = [
  // 左側の花房（先端から中央）
  { x: 0.550, y: 0.269, r: 0.044, note: 74 },
  { x: 0.541, y: 0.325, r: 0.047, note: 72 },
  { x: 0.504, y: 0.382, r: 0.052, note: 69 },
  { x: 0.535, y: 0.413, r: 0.048, note: 67 },
  // 右側の花房（先端から中央）
  { x: 0.941, y: 0.295, r: 0.043, note: 76 },
  { x: 0.924, y: 0.344, r: 0.047, note: 74 },
  { x: 0.899, y: 0.376, r: 0.050, note: 71 },
  // 左右の花房（中央から下）
  { x: 0.534, y: 0.451, r: 0.046, note: 62 },
  { x: 0.536, y: 0.489, r: 0.048, note: 65 },
  { x: 0.519, y: 0.550, r: 0.050, note: 67 },
  { x: 0.520, y: 0.603, r: 0.050, note: 69 },
  { x: 0.503, y: 0.640, r: 0.048, note: 72 },
  { x: 0.887, y: 0.391, r: 0.046, note: 64 },
  { x: 0.886, y: 0.430, r: 0.050, note: 67 },
  { x: 0.865, y: 0.474, r: 0.052, note: 71 },
  { x: 0.851, y: 0.515, r: 0.049, note: 74 }
];

let salvia;
let flowerImages = [];
let layout;
let audioContext;
let masterGain;
let voices = [];
let audioReady = false;
let hintAlpha = 255;

function preload() {
  salvia = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  makeFlowerImages();
  layoutImage();
}

function makeFlowerImages() {
  for (const flower of FLOWERS) {
    const diameter = floor(salvia.width * flower.r * 2);
    const piece = salvia.get(
      floor(salvia.width * flower.x - diameter / 2),
      floor(salvia.height * flower.y - diameter / 2),
      diameter,
      diameter
    );

    // 周囲が自然に写真へ溶け込む、ぼかした円形マスク
    const mask = createGraphics(diameter, diameter);
    mask.pixelDensity(1);
    mask.clear();
    const ctx = mask.drawingContext;
    const gradient = ctx.createRadialGradient(
      diameter / 2, diameter / 2, diameter * 0.27,
      diameter / 2, diameter / 2, diameter * 0.5
    );
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.72, "rgba(255,255,255,1)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, diameter, diameter);
    piece.mask(mask.get());
    mask.remove();
    flowerImages.push(piece);
  }
}

function layoutImage() {
  const scale = min(width / salvia.width, height / salvia.height) * 0.94;
  layout = {
    x: width / 2,
    y: height / 2,
    w: salvia.width * scale,
    h: salvia.height * scale,
    scale
  };
}

function draw() {
  background(18, 11, 8);
  image(salvia, layout.x, layout.y, layout.w, layout.h);

  let nearestStrength = 0;
  for (let i = 0; i < FLOWERS.length; i++) {
    const point = flowerScreenPosition(FLOWERS[i]);
    const triggerRadius = max(70, layout.w * 0.13);
    const distance = dist(mouseX, mouseY, point.x, point.y);
    const strength = pointerIsInside() ?
      pow(constrain(1 - distance / triggerRadius, 0, 1), 1.7) : 0;

    nearestStrength = max(nearestStrength, strength);
    drawFlowerResponse(i, point, strength);
    updateVoice(i, strength);
  }

  drawPointerAura(nearestStrength);
  drawHint();
}

function flowerScreenPosition(flower) {
  return {
    x: layout.x - layout.w / 2 + flower.x * layout.w,
    y: layout.y - layout.h / 2 + flower.y * layout.h
  };
}

function drawFlowerResponse(index, point, strength) {
  if (strength <= 0.005) return;

  const baseSize = salvia.width * FLOWERS[index].r * 2 * layout.scale;
  const vibration = sin(frameCount * (0.65 + index * 0.025)) * 3.2 * strength;
  const wobbleX = cos(frameCount * 0.91 + index) * 2.4 * strength;
  const wobbleY = sin(frameCount * 1.13 + index * 2) * 1.8 * strength;
  const swell = 1 + strength * 0.19 + sin(frameCount * 0.18) * strength * 0.025;

  push();
  translate(point.x + wobbleX, point.y + wobbleY);
  rotate(radians(vibration));

  // 音の広がりを表す薄いリング
  noFill();
  stroke(255, 226, 170, 105 * strength);
  strokeWeight(1.5);
  const ring = baseSize * (0.72 + (frameCount % 42) / 42 * 0.65);
  ellipse(0, 0, ring, ring);

  noStroke();
  tint(255, 220 + 35 * strength);
  image(flowerImages[index], 0, 0, baseSize * swell, baseSize * swell);
  noTint();
  pop();
}

function drawPointerAura(strength) {
  if (!pointerIsInside() || strength <= 0.01) return;
  noFill();
  stroke(255, 244, 205, 45 + strength * 90);
  strokeWeight(1);
  const pulse = 22 + sin(frameCount * 0.18) * 4 + strength * 15;
  ellipse(mouseX, mouseY, pulse, pulse);
}

function pointerIsInside() {
  return mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height;
}

function startAudio() {
  if (audioReady) {
    audioContext.resume();
    return;
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  audioContext = new AudioCtx();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.42;
  masterGain.connect(audioContext.destination);

  voices = FLOWERS.map((flower, index) => createTrumpetVoice(flower.note, index));
  audioReady = true;
  hintAlpha = 0;
}

function createTrumpetVoice(midiNote, index) {
  const frequency = 440 * pow(2, (midiNote - 69) / 12);
  const oscillator = audioContext.createOscillator();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  const vibrato = audioContext.createOscillator();
  const vibratoDepth = audioContext.createGain();

  oscillator.type = "sawtooth";
  oscillator.frequency.value = frequency;
  filter.type = "lowpass";
  filter.frequency.value = 850;
  filter.Q.value = 5.5;
  gain.gain.value = 0.0001;
  vibrato.frequency.value = 5.2 + index * 0.08;
  vibratoDepth.gain.value = 2.2;

  vibrato.connect(vibratoDepth);
  vibratoDepth.connect(oscillator.detune);
  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  oscillator.start();
  vibrato.start();

  return { oscillator, filter, gain, strength: 0 };
}

function updateVoice(index, targetStrength) {
  if (!audioReady) return;
  const voice = voices[index];
  voice.strength = lerp(voice.strength, targetStrength, targetStrength > voice.strength ? 0.18 : 0.09);
  const now = audioContext.currentTime;
  const audible = voice.strength > 0.025 ? voice.strength : 0.0001;

  voice.gain.gain.setTargetAtTime(audible * 0.115, now, 0.035);
  voice.filter.frequency.setTargetAtTime(650 + voice.strength * 1900, now, 0.045);
}

function drawHint() {
  if (hintAlpha <= 0) return;
  push();
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(constrain(width * 0.025, 15, 23));
  fill(255, 248, 220, hintAlpha);
  noStroke();
  text("クリックして音をON → 赤い花にマウスを近づけてください", width / 2, height - 35);
  pop();
}

function mousePressed() {
  startAudio();
  return false;
}

function touchStarted() {
  startAudio();
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
