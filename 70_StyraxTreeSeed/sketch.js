let treeImage;
let treeWithoutMovingSeeds;
let audioContext = null;
let soundBus = null;
let metronomeBuffer = null;
let metronomeLoading = null;
let motionStart = 0;
let layout = {};
let draggedSeed = null;

// StyraxTreeSeedOnly.PNGから切り出す実。
// x/y/w/h は切り出し範囲、pivotX/pivotY は柄が枝につながる回転中心。
const groups = [
  {
    period: 3.35, phase: 0,
    seeds: [
      seed(274, 67, 63, 203, 33, 3, 33, 112, 27, 39, 9, 198),
      seed(334, 61, 57, 152, 28, 3, 28, 98, 23, 30, 28, 148),
      seed(383, 57, 73, 186, 36, 3, 36, 116, 32, 42, 36, 181),
      seed(454, 62, 77, 228, 38, 3, 38, 151, 32, 43, 25, 224)
    ]
  },
  {
    period: 3.82, phase: 1.05,
    seeds: [
      seed(532, 136, 62, 286, 31, 3, 31, 225, 27, 38, 18, 280),
      seed(573, 136, 61, 216, 31, 3, 31, 188, 22, 31, 31, 212)
    ]
  },
  {
    period: 3.55, phase: 2.10,
    seeds: [
      seed(728, 77, 83, 219, 42, 3, 42, 141, 36, 46, 42, 214),
      seed(787, 78, 73, 219, 36, 3, 36, 146, 32, 42, 36, 215)
    ]
  },
  {
    period: 4.05, phase: .52,
    seeds: [
      seed(855, 205, 61, 206, 30, 3, 30, 133, 25, 34, 30, 201),
      seed(904, 202, 69, 169, 35, 3, 35, 126, 30, 37, 35, 165)
    ]
  },
  {
    period: 3.68, phase: 1.48,
    seeds: [
      seed(995, 187, 62, 184, 31, 3, 31, 120, 23, 33, 31, 179),
      seed(1029, 185, 72, 235, 36, 3, 36, 161, 31, 43, 36, 230)
    ]
  }
];

function seed(x, y, w, h, pivotX, pivotY, fruitX, fruitY, radiusX, radiusY, tailX, tailY) {
  return {
    x, y, w, h, pivotX, pivotY,
    fruitX, fruitY, radiusX, radiusY, tailX, tailY,
    sprite: null
  };
}

function preload() {
  treeImage = loadImage('StyraxTreeSeedOnly.PNG');
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  frameRate(60);
  imageMode(CORNER);
  motionStart = millis();

  groups.forEach(group => {
    group.lastImpact = -1;
    group.motionStartMs = motionStart;
    group.dragSide = null;
    group.dragAngle = 0;
    group.currentMotion = { left: 0, right: 0 };
    group.seeds.forEach(makeSeedSprite);
  });

  makeTreeWithoutSeeds();
  updateLayout();
}

function makeTreeWithoutSeeds() {
  // 元画像を複製し、実の輪郭に沿った範囲だけを透明にする。
  treeWithoutMovingSeeds = createGraphics(treeImage.width, treeImage.height);
  treeWithoutMovingSeeds.pixelDensity(1);
  treeWithoutMovingSeeds.clear();
  treeWithoutMovingSeeds.image(treeImage, 0, 0);
  treeWithoutMovingSeeds.erase();

  for (const group of groups) {
    for (const seed of group.seeds) {
      eraseSeedShape(treeWithoutMovingSeeds, seed);
    }
  }

  treeWithoutMovingSeeds.noErase();
}

function eraseSeedShape(layer, item) {
  const px = item.x + item.pivotX;
  const py = item.y + item.pivotY;
  const fx = item.x + item.fruitX;
  const fy = item.y + item.fruitY;
  const tx = item.x + item.tailX;
  const ty = item.y + item.tailY;

  // 柄
  layer.stroke(255);
  layer.strokeCap(ROUND);
  layer.strokeWeight(max(7, item.radiusX * .34));
  layer.line(px, py, fx, fy - item.radiusY * .45);

  // 実と萼。少し余裕を持たせ、輪郭の破片を残さない。
  layer.noStroke();
  layer.fill(255);
  layer.ellipse(
    fx, fy,
    item.radiusX * 2.16,
    item.radiusY * 2.14
  );

  // 実の下の細い先端
  layer.stroke(255);
  layer.strokeWeight(max(7, item.radiusX * .28));
  layer.line(fx, fy + item.radiusY * .62, tx, ty);
}

function makeSeedSprite(item) {
  const sprite = createGraphics(item.w, item.h);
  sprite.pixelDensity(1);
  sprite.clear();

  const context = sprite.drawingContext;
  context.save();
  context.beginPath();

  // 柄のマスク
  context.moveTo(item.pivotX, item.pivotY);
  context.lineTo(item.fruitX, item.fruitY - item.radiusY * .42);
  context.lineWidth = max(7, item.radiusX * .34);
  context.lineCap = 'round';
  context.stroke();

  // 実のマスク
  context.beginPath();
  context.ellipse(
    item.fruitX, item.fruitY,
    item.radiusX * 1.08, item.radiusY * 1.07,
    0, 0, TWO_PI
  );
  context.fill();

  // 下側の先端のマスク
  context.beginPath();
  context.moveTo(item.fruitX, item.fruitY + item.radiusY * .58);
  context.lineTo(item.tailX, item.tailY);
  context.lineWidth = max(7, item.radiusX * .28);
  context.lineCap = 'round';
  context.stroke();

  // 描いた形状だけを残す。
  context.globalCompositeOperation = 'source-in';
  sprite.image(treeImage, -item.x, -item.y);
  context.restore();
  item.sprite = sprite;
}

function draw() {
  const elapsed = max(0, (millis() - motionStart) * .001);
  drawBackground();

  // 実を取り除いた枝葉を先に表示する。
  image(
    treeWithoutMovingSeeds,
    layout.x, layout.y,
    layout.w, layout.h
  );

  drawCutoutSeeds(elapsed);
  drawLightDust(elapsed);
}

function drawBackground() {
  background(157, 153, 91);
  const gradient = drawingContext.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#9d995d');
  gradient.addColorStop(.58, '#c4bb72');
  gradient.addColorStop(1, '#d6c987');
  drawingContext.fillStyle = gradient;
  drawingContext.fillRect(0, 0, width, height);
}

function drawCutoutSeeds(elapsed) {
  for (const group of groups) {
    const groupElapsed = max(0, (millis() - group.motionStartMs) * .001);
    const motion = cradleMotion(group, groupElapsed);
    group.currentMotion = motion;

    if (group.dragSide === 'left') {
      motion.left = group.dragAngle;
      motion.right = 0;
    } else if (group.dragSide === 'right') {
      motion.left = 0;
      motion.right = group.dragAngle;
    }

    for (let i = 0; i < group.seeds.length; i++) {
      let angle = 0;
      if (i === 0) angle = motion.left;
      if (i === group.seeds.length - 1) angle = motion.right;
      drawOneCutout(group.seeds[i], angle, motion.flash);
    }

    if (!group.dragSide && motion.impactId !== group.lastImpact) {
      group.lastImpact = motion.impactId;
      if (audioContext && groupElapsed > .15) {
        const center = groupCenterX(group);
        const pan = constrain(map(center, 0, treeImage.width, -.76, .76), -.76, .76);
        playCollision(pan);
      }
    } else if (group.dragSide) {
      group.lastImpact = motion.impactId;
    }
  }
}

function drawOneCutout(seed, angle, flash) {
  const pivotSourceX = seed.x + seed.pivotX;
  const pivotSourceY = seed.y + seed.pivotY;
  const pivotX = layout.x + pivotSourceX * layout.scale;
  const pivotY = layout.y + pivotSourceY * layout.scale;
  const drawW = seed.w * layout.scale;
  const drawH = seed.h * layout.scale;
  const localPivotX = seed.pivotX * layout.scale;
  const localPivotY = seed.pivotY * layout.scale;

  push();
  translate(pivotX, pivotY);
  rotate(angle);

  if (flash > .01 && abs(angle) < .055) {
    noStroke();
    fill(255, 246, 193, 26 * flash);
    ellipse(
      0,
      drawH * .72,
      drawW * 1.22,
      drawW * 1.12
    );
  }

  // 輪郭マスクで切り出した、元PNGの実そのものを描画する。
  image(
    seed.sprite,
    -localPivotX, -localPivotY,
    drawW, drawH
  );
  pop();
}

function cradleMotion(group, elapsed) {
  const shifted = elapsed + group.phase;
  const t = shifted % group.period;
  const q = group.period / 4;
  const maxAngle = .43;
  let left = 0;
  let right = 0;
  let flash = 0;

  // 本来のニュートンのゆりかご：
  // 左端が落下 → 接触 → 右端だけが外側へ上がる。
  // 右端が戻る → 接触 → 左端だけが外側へ上がる。
  // CanvasのY軸は下向きなので、左外側が正、右外側が負の回転。
  if (t < q) {
    const u = t / q;
    left = maxAngle * pow(cos(u * HALF_PI), 2);
  } else if (t < q * 2) {
    const u = (t - q) / q;
    right = -maxAngle * sin(u * HALF_PI);
    flash = exp(-u * 16);
  } else if (t < q * 3) {
    const u = (t - q * 2) / q;
    right = -maxAngle * cos(u * HALF_PI);
  } else {
    const u = (t - q * 3) / q;
    left = maxAngle * sin(u * HALF_PI);
    flash = exp(-u * 16);
  }

  return {
    left,
    right,
    flash,
    impactId: floor((shifted + q) / (group.period * .5))
  };
}

function groupCenterX(group) {
  let total = 0;
  for (const seed of group.seeds) {
    total += seed.x + seed.pivotX;
  }
  return total / group.seeds.length;
}

function drawLightDust(t) {
  noStroke();
  randomSeed(70);
  for (let i = 0; i < 34; i++) {
    const baseX = random(width);
    const baseY = random(height);
    const phase = random(TWO_PI);
    const size = random(1, 2.6);
    const x = (baseX + t * random(1, 4)) % width;
    const y = baseY + sin(t * .35 + phase) * 5;
    fill(255, 247, 192, 7 + 10 * (sin(t + phase) * .5 + .5));
    circle(x, y, size);
  }
}

function startSoundAndReset() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    soundBus = audioContext.createGain();
    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 4;
    soundBus.gain.value = .52;
    soundBus.connect(compressor).connect(audioContext.destination);
  }

  audioContext.resume();
  loadMetronomeSound();
  document.getElementById('guide').classList.add('started');
}

function loadMetronomeSound() {
  if (metronomeBuffer || metronomeLoading) return;
  metronomeLoading = fetch('Metronome.mp3')
    .then(response => {
      if (!response.ok) throw new Error('Metronome.mp3 could not be loaded');
      return response.arrayBuffer();
    })
    .then(arrayBuffer => audioContext.decodeAudioData(arrayBuffer))
    .then(buffer => {
      metronomeBuffer = buffer;
    })
    .catch(error => {
      console.error(error);
      metronomeLoading = null;
    });
}

function playCollision(pan) {
  if (!audioContext || audioContext.state !== 'running' || !metronomeBuffer) return;
  const now = audioContext.currentTime;
  const source = audioContext.createBufferSource();
  const gain = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  source.buffer = metronomeBuffer;
  panner.pan.value = pan;
  gain.gain.value = .72;
  source.connect(gain).connect(panner).connect(soundBus);
  source.start(now);
}

function mousePressed() {
  startSoundAndReset();
  beginDrag(mouseX, mouseY);
}

function mouseDragged() {
  updateDrag(mouseX, mouseY);
  return false;
}

function mouseReleased() {
  finishDrag();
}

function touchStarted() {
  startSoundAndReset();
  beginDrag(mouseX, mouseY);
  return false;
}

function touchMoved() {
  updateDrag(mouseX, mouseY);
  return false;
}

function touchEnded() {
  finishDrag();
  return false;
}

function beginDrag(x, y) {
  let nearest = null;
  let nearestDistance = Infinity;

  for (const group of groups) {
    const candidates = [
      { side: 'left', seed: group.seeds[0], angle: group.currentMotion.left },
      {
        side: 'right',
        seed: group.seeds[group.seeds.length - 1],
        angle: group.currentMotion.right
      }
    ];

    for (const candidate of candidates) {
      const position = seedFruitScreenPosition(candidate.seed, candidate.angle);
      const distance = dist(x, y, position.x, position.y);
      const grabRadius = max(32, candidate.seed.radiusX * layout.scale * 1.55);
      if (distance < grabRadius && distance < nearestDistance) {
        nearestDistance = distance;
        nearest = { group, side: candidate.side, seed: candidate.seed };
      }
    }
  }

  if (!nearest) return;
  draggedSeed = nearest;
  nearest.group.dragSide = nearest.side;
  updateDrag(x, y);
  document.body.style.cursor = 'grabbing';
}

function updateDrag(x, y) {
  if (!draggedSeed) return;
  const item = draggedSeed.seed;
  const pivot = {
    x: layout.x + (item.x + item.pivotX) * layout.scale,
    y: layout.y + (item.y + item.pivotY) * layout.scale
  };

  // 下向きの柄を基準にした角度。左外側は正、右外側は負。
  const rawAngle = atan2(-(x - pivot.x), y - pivot.y);
  if (draggedSeed.side === 'left') {
    draggedSeed.group.dragAngle = constrain(rawAngle, 0, .72);
  } else {
    draggedSeed.group.dragAngle = constrain(rawAngle, -.72, 0);
  }
}

function finishDrag() {
  if (!draggedSeed) return;
  const group = draggedSeed.group;

  // 離した側を持ち上げた状態から、自動運動を再開する。
  const desiredPhase = draggedSeed.side === 'left' ? 0 : group.period * .5;
  group.phase = desiredPhase;
  group.dragSide = null;
  group.dragAngle = 0;
  group.lastImpact = -1;
  group.motionStartMs = millis();
  draggedSeed = null;
  document.body.style.cursor = 'default';
}

function seedFruitScreenPosition(item, angle) {
  const pivotX = layout.x + (item.x + item.pivotX) * layout.scale;
  const pivotY = layout.y + (item.y + item.pivotY) * layout.scale;
  const localX = (item.fruitX - item.pivotX) * layout.scale;
  const localY = (item.fruitY - item.pivotY) * layout.scale;
  return {
    x: pivotX + localX * cos(angle) - localY * sin(angle),
    y: pivotY + localX * sin(angle) + localY * cos(angle)
  };
}

function updateLayout() {
  const margin = min(width, height) * .045;
  layout.scale = min(
    (width - margin * 2) / treeImage.width,
    (height - margin * 2) / treeImage.height
  );
  layout.w = treeImage.width * layout.scale;
  layout.h = treeImage.height * layout.scale;
  layout.x = (width - layout.w) * .5;
  layout.y = (height - layout.h) * .5;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateLayout();
}
