const FLOWER_FILE = "Crocosmia.png";
const LEAF_FILE = "CrocosmiaLeaf.png";

let flowerSource;
let leafSource;
let flowerArt;
let leafArt;
let swimmers = [];
let leafBeds = [];
let bubbles = [];
let motes = [];
let attractor = null;
let audioContext;
let musicMaster;
let musicDelay;
let musicStarted = false;
let nextChordTime = 0;
let chordStep = 0;

// Canon in D: D - A - Bm - F#m - G - D - G - A
const CANON_CHORDS = [
  [146.83, 185.00, 220.00],
  [110.00, 138.59, 164.81],
  [123.47, 146.83, 185.00],
  [92.50, 110.00, 138.59],
  [98.00, 123.47, 146.83],
  [73.42, 92.50, 110.00],
  [98.00, 123.47, 146.83],
  [110.00, 138.59, 164.81]
];

function preload() {
  flowerSource = loadImage(FLOWER_FILE);
  leafSource = loadImage(LEAF_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  flowerArt = flowerSource.get();
  leafArt = leafSource.get();

  makeScene();
}

function makeScene() {
  swimmers = [];
  leafBeds = [];
  bubbles = [];
  motes = [];

  const creatureCount = constrain(floor(width / 310), 3, 7);
  for (let i = 0; i < creatureCount; i++) {
    swimmers.push(new AncientSwimmer(
      random(width),
      random(height * 0.16, height * 0.7),
      random(0.72, 1.18),
      -1
    ));
  }

  const bedCount = constrain(ceil(width / 210), 5, 12);
  for (let i = 0; i < bedCount; i++) {
    leafBeds.push({
      x: map(i, 0, bedCount - 1, -80, width + 80) + random(-45, 45),
      y: height + random(-18, 34),
      size: random(0.48, 0.86),
      phase: random(TWO_PI),
      speed: random(0.45, 0.8),
      alpha: random(120, 210)
    });
  }

  for (let i = 0; i < min(170, width * height / 6200); i++) {
    motes.push({
      x: random(width),
      y: random(height),
      size: random(0.7, 3.2),
      speed: random(0.08, 0.42),
      drift: random(-0.15, 0.15),
      phase: random(TWO_PI),
      alpha: random(18, 76)
    });
  }

}

function draw() {
  const t = millis() * 0.001;
  updateAmbientMusic();
  drawWater(t);
  updateMotes(t);

  for (const swimmer of swimmers) {
    swimmer.update(t);
    swimmer.display(t);
  }

  drawLeafBed(t);
  updateBubbles(t);
  drawForegroundWater(t);
}

function drawWater(t) {
  background(2, 18, 26);
  const ctx = drawingContext;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#0d5264");
  gradient.addColorStop(0.42, "#073743");
  gradient.addColorStop(0.78, "#06242d");
  gradient.addColorStop(1, "#06191d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  noStroke();
  for (let y = 0; y < height; y += 38) {
    const shimmer = noise(y * 0.018, t * 0.08);
    fill(45, 137, 148, 5 + shimmer * 8);
    rect(0, y + sin(t * 0.45 + y * 0.025) * 8, width, 18);
  }
}

class AncientSwimmer {
  constructor(x, y, size, direction) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.direction = direction;
    this.speed = random(0.28, 0.58) * size;
    this.vx = -this.speed;
    this.vy = 0;
    this.length = random(185, 270) * size;
    this.phase = random(TWO_PI);
    this.verticalPhase = random(TWO_PI);
    this.waveSpeed = random(1.5, 2.15);
    this.waveAmount = random(13, 23) * size;
    this.depthAlpha = random(165, 250);
    this.finPhase = random(TWO_PI);
    this.turnTimer = random(450, 900);
    this.points = [];
  }

  update(t) {
    // 通常時は右から左へ。クリック後は左向きを保ちながら少しだけ引き寄せる。
    let desiredVX = -this.speed;
    let desiredVY = sin(t * 0.55 + this.verticalPhase) * 0.12;

    if (attractor && millis() < attractor.until) {
      const dx = attractor.x - this.x;
      const dy = attractor.y - this.y;
      const d = max(80, sqrt(dx * dx + dy * dy));
      const pull = map(attractor.until - millis(), 0, 2400, 0, 1, true);
      desiredVY += constrain(dy / d, -1, 1) * this.speed * 0.72 * pull;

      // 右側をクリックしても逆走はせず、少し減速するだけにする。
      if (dx < 0) desiredVX -= min(this.speed * 0.34, abs(dx) * 0.0008) * pull;
      else desiredVX += min(this.speed * 0.42, dx * 0.0007) * pull;
      desiredVX = min(desiredVX, -0.09);
    }

    this.vx = lerp(this.vx, desiredVX, 0.028);
    this.vy = lerp(this.vy, desiredVY, 0.035);
    this.x += this.vx;
    this.y += this.vy;

    if (this.x < -this.length) {
      this.x = width + this.length;
      this.y = random(height * 0.12, height * 0.7);
    }
    if (this.y < 55) this.vy += 0.045;
    if (this.y > height * 0.76) this.vy -= 0.045;

    if (random() < 0.004) {
      bubbles.push(new Bubble(
        this.x - this.direction * this.length * 0.48,
        this.y + random(-8, 8),
        random(2, 5)
      ));
    }

  }

  display(t) {
    const flowerH = this.length;
    const flowerW = flowerH * flowerArt.width / flowerArt.height;
    // 元画像の上端（花穂の先）を左へ向け、速度に合わせてわずかに傾ける。
    const swimTilt = atan2(this.vy, this.vx) + HALF_PI +
      sin(t * 0.7 + this.phase) * 0.035;

    push();
    translate(this.x, this.y);
    rotate(swimTilt);
    this.drawFlowerFins(t, flowerW, flowerH);

    drawingContext.shadowColor = "rgba(255,70,28,0.38)";
    drawingContext.shadowBlur = 15;
    tint(255, this.depthAlpha);
    // Crocosmia は変形・分割せず、元画像の全形をそのまま描く。
    image(flowerArt, 0, 0, flowerW, flowerH);
    noTint();

    // 花穂の先に小さな眼だけを添え、古代生物らしさを出す。
    noStroke();
    fill(255, 210, 92, this.depthAlpha * 0.9);
    ellipse(3, -flowerH * 0.315, 4.4 * this.size);
    fill(5, 19, 22, this.depthAlpha);
    ellipse(3.4, -flowerH * 0.315, 2.1 * this.size);
    pop();
  }

  drawFlowerFins(t, flowerW, flowerH) {
    const flap = t * 2.7 + this.finPhase;
    const fins = [
      { side: -1, y: -0.08, reach: 0.22, phase: 0.0 },
      { side:  1, y: -0.05, reach: 0.24, phase: 0.8 },
      { side: -1, y:  0.10, reach: 0.19, phase: 1.6 },
      { side:  1, y:  0.16, reach: 0.22, phase: 2.3 }
    ];

    noStroke();
    for (const fin of fins) {
      const wave = sin(flap + fin.phase);
      const anchorX = fin.side * flowerW * 0.055;
      const anchorY = flowerH * fin.y;
      const tipX = fin.side * flowerW * (fin.reach + wave * 0.025);
      const tipY = anchorY + wave * flowerH * 0.055;

      fill(244, 67, 31, this.depthAlpha * 0.24);
      beginShape();
      vertex(anchorX, anchorY - flowerH * 0.022);
      bezierVertex(
        fin.side * flowerW * 0.11, anchorY - flowerH * 0.05,
        tipX, tipY - flowerH * 0.035,
        tipX, tipY
      );
      bezierVertex(
        tipX, tipY + flowerH * 0.025,
        fin.side * flowerW * 0.10, anchorY + flowerH * 0.04,
        anchorX, anchorY + flowerH * 0.022
      );
      endShape(CLOSE);

      stroke(255, 132, 70, this.depthAlpha * 0.38);
      strokeWeight(0.8);
      line(anchorX, anchorY, tipX, tipY);
      noStroke();
    }
  }
}

function drawLeafBed(t) {
  const ctx = drawingContext;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, height * 0.54, width, height * 0.46);
  ctx.clip();

  for (const leaf of leafBeds) {
    const sway = sin(t * leaf.speed + leaf.phase);
    const w = leafArt.width * leaf.size * 0.43;
    const h = leafArt.height * leaf.size * 0.43;
    push();
    translate(leaf.x, leaf.y);
    rotate(sway * 0.075);
    shearX(sway * 0.09);
    tint(92, 160, 132, leaf.alpha);
    image(leafArt, 0, -h * 0.43, w, h);
    noTint();
    pop();
  }
  ctx.restore();

  noStroke();
  fill(6, 20, 18, 155);
  beginShape();
  vertex(0, height);
  for (let x = 0; x <= width; x += 30) {
    vertex(x, height * 0.94 + noise(x * 0.008) * 38);
  }
  vertex(width, height);
  endShape(CLOSE);
}

class Bubble {
  constructor(x, y, size) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.speed = random(0.35, 0.9);
    this.phase = random(TWO_PI);
  }

  update(t) {
    this.y -= this.speed;
    this.x += sin(t * 1.7 + this.phase) * 0.25;
  }

  display() {
    noFill();
    stroke(167, 231, 232, 105);
    strokeWeight(0.8);
    circle(this.x, this.y, this.size);
    point(this.x - this.size * 0.18, this.y - this.size * 0.18);
  }
}

function updateBubbles(t) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    bubbles[i].update(t);
    bubbles[i].display();
    if (bubbles[i].y < -10) bubbles.splice(i, 1);
  }
  if (bubbles.length < 85 && random() < 0.14) {
    bubbles.push(new Bubble(random(width), height + 8, random(2, 7)));
  }
}

function updateMotes(t) {
  noStroke();
  for (const mote of motes) {
    mote.y -= mote.speed;
    mote.x += mote.drift + sin(t * 0.55 + mote.phase) * 0.09;
    if (mote.y < -5) {
      mote.y = height + 5;
      mote.x = random(width);
    }
    if (mote.x < -5) mote.x = width + 5;
    if (mote.x > width + 5) mote.x = -5;
    fill(161, 220, 202, mote.alpha);
    circle(mote.x, mote.y, mote.size);
  }
}

function drawForegroundWater(t) {
  noFill();
  stroke(77, 185, 188, 18);
  strokeWeight(1);
  for (let y = 22; y < height; y += 63) {
    beginShape();
    for (let x = -30; x <= width + 30; x += 30) {
      vertex(x, y + noise(x * 0.012, y * 0.01, t * 0.08) * 14);
    }
    endShape();
  }
}

function mousePressed() {
  ensureAmbientAudio();
  attractor = {
    x: mouseX,
    y: mouseY,
    until: millis() + 2400
  };

  for (let i = 0; i < 10; i++) {
    bubbles.push(new Bubble(
      mouseX + random(-20, 20),
      mouseY + random(-12, 12),
      random(2, 8)
    ));
  }
}

function touchStarted() {
  mousePressed();
  return false;
}

function ensureAmbientAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    musicMaster = audioContext.createGain();
    musicMaster.gain.value = 0.115;

    const filter = audioContext.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1250;
    filter.Q.value = 0.65;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -28;
    compressor.knee.value = 20;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.02;
    compressor.release.value = 0.8;

    musicDelay = audioContext.createDelay(2);
    musicDelay.delayTime.value = 0.62;
    const feedback = audioContext.createGain();
    feedback.gain.value = 0.22;
    const wet = audioContext.createGain();
    wet.gain.value = 0.24;

    musicMaster.connect(filter);
    filter.connect(compressor);
    compressor.connect(audioContext.destination);
    filter.connect(musicDelay);
    musicDelay.connect(feedback);
    feedback.connect(musicDelay);
    musicDelay.connect(wet);
    wet.connect(compressor);
  }

  if (audioContext.state === "suspended") audioContext.resume();

  if (!musicStarted) {
    musicStarted = true;
    nextChordTime = audioContext.currentTime + 0.08;
    chordStep = 0;
  }
}

function updateAmbientMusic() {
  if (!musicStarted || !audioContext || audioContext.state !== "running") return;

  // 少し先まで予約することで、描画負荷があっても音の間隔を滑らかに保つ。
  while (nextChordTime < audioContext.currentTime + 0.35) {
    playCanonChord(CANON_CHORDS[chordStep], nextChordTime, chordStep);
    nextChordTime += 3.6;
    chordStep = (chordStep + 1) % CANON_CHORDS.length;
  }
}

function playCanonChord(frequencies, startTime, step) {
  for (let i = 0; i < frequencies.length; i++) {
    const osc = audioContext.createOscillator();
    const voiceGain = audioContext.createGain();
    const panner = audioContext.createStereoPanner();
    const detune = i === 1 ? -3 : i === 2 ? 3 : 0;

    osc.type = i === 0 ? "triangle" : "sine";
    osc.frequency.value = frequencies[i];
    osc.detune.value = detune;
    panner.pan.value = map(i, 0, frequencies.length - 1, -0.28, 0.28);

    voiceGain.gain.setValueAtTime(0.0001, startTime);
    voiceGain.gain.exponentialRampToValueAtTime(
      i === 0 ? 0.095 : 0.07,
      startTime + 1.25
    );
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 5.8);

    osc.connect(voiceGain);
    voiceGain.connect(panner);
    panner.connect(musicMaster);
    osc.start(startTime);
    osc.stop(startTime + 6);
  }

  // 花の発光を思わせる、1音だけの淡い倍音。
  const bell = audioContext.createOscillator();
  const bellGain = audioContext.createGain();
  const bellPan = audioContext.createStereoPanner();
  bell.type = "sine";
  bell.frequency.value = frequencies[step % frequencies.length] * 4;
  bellPan.pan.value = sin(step * 1.7) * 0.48;
  bellGain.gain.setValueAtTime(0.0001, startTime + 1.8);
  bellGain.gain.exponentialRampToValueAtTime(0.026, startTime + 1.86);
  bellGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 4.2);
  bell.connect(bellGain);
  bellGain.connect(bellPan);
  bellPan.connect(musicMaster);
  bell.start(startTime + 1.8);
  bell.stop(startTime + 4.3);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  makeScene();
}
