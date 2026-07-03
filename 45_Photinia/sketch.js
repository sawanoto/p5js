const BALL_IMAGE_FILE = "Photinia(ball).png";
const CIRCLE_IMAGE_FILE = "Photinia(Circle).png";
const DON_SOUND_FILE = "FireFlower(Don).mp3";
const CHILL_SOUND_FILE = "FireFlower(chill).mp3";
const LAUNCH_SECONDS = 1.55;
const BLOOM_SECONDS = 5.4;
const AUTO_INTERVAL = 3600;

let ballImg;
let circleImg;
let ballStamp;
let circleStamp;
let rockets = [];
let blooms = [];
let donSoundPool = [];
let chillSoundPool = [];
let started = false;
let lastAutoLaunch = 0;

function preload() {
  ballImg = loadImage(BALL_IMAGE_FILE);
  circleImg = loadImage(CIRCLE_IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  rectMode(CENTER);
  textFont("sans-serif");
  makeImageStamps();
  prepareSoundPool();
  launchRocket(width * 0.5, height * 0.38, false);
}

function draw() {
  drawNightSky();
  drawLaunchSmoke();
  updateRockets();
  updateBlooms();
  drawGuide();

  if (started && millis() - lastAutoLaunch > AUTO_INTERVAL) {
    launchRocket(width * random(0.28, 0.72), height * random(0.25, 0.47), true);
  }
}

function drawNightSky() {
  background(6, 8, 11);

  noStroke();
  for (let i = 14; i >= 0; i--) {
    const t = i / 14;
    fill(78, 76, 66, 9 * (1 - t));
    ellipse(width * 0.5, height * 0.42, width * (0.08 + t * 0.92), height * (0.08 + t * 0.72));
  }

  strokeWeight(1);
  for (let i = 0; i < 120; i++) {
    const x = (i * 131.7) % width;
    const y = (i * 73.9) % (height * 0.82);
    const alpha = 28 + sin(frameCount * 0.024 + i * 0.41) * 20;
    stroke(238, 233, 210, alpha);
    point(x, y);
  }
}

function drawLaunchSmoke() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    fill(235, 224, 190, 8 * (1 - t));
    ellipse(width * 0.5, height * (0.96 + t * 0.03), width * (0.08 + t * 0.30), height * 0.03);
  }

  drawingContext.restore();
}

function makeImageStamps() {
  ballStamp = createGraphics(96, 96);
  ballStamp.pixelDensity(1);
  ballStamp.clear();
  ballStamp.imageMode(CENTER);
  ballStamp.tint(255, 248, 226, 245);
  ballStamp.image(ballImg, 48, 48, 86, 86);
  ballStamp.noTint();

  circleStamp = createGraphics(640, 640);
  circleStamp.pixelDensity(1);
  circleStamp.clear();
  circleStamp.imageMode(CENTER);
  circleStamp.tint(255, 247, 224, 235);
  circleStamp.image(circleImg, 320, 320, 620, 620);
  circleStamp.noTint();
}

function launchRocket(targetX, targetY, withSound) {
  const startX = constrain(targetX + random(-width * 0.08, width * 0.08), width * 0.18, width * 0.82);
  const startY = height + min(width, height) * 0.10;
  const curve = random(-width * 0.07, width * 0.07);

  rockets.push({
    startX,
    startY,
    targetX,
    targetY,
    curve,
    bornAt: millis(),
    spin: random(TWO_PI),
    spinSpeed: random(-0.08, 0.08),
    withSound,
    trail: []
  });

  lastAutoLaunch = millis();
}

function updateRockets() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = rockets.length - 1; i >= 0; i--) {
    const rocket = rockets[i];
    const age = (millis() - rocket.bornAt) / 1000;
    const t = constrain(age / LAUNCH_SECONDS, 0, 1);
    const eased = 1 - pow(1 - t, 3);
    const pos = rocketPosition(rocket, eased);

    rocket.trail.push({ x: pos.x, y: pos.y, alpha: 120 });
    if (rocket.trail.length > 24) {
      rocket.trail.shift();
    }

    drawRocketTrail(rocket.trail);
    drawRocketBall(rocket, pos, t);

    if (t >= 1) {
      explodeRocket(rocket);
      rockets.splice(i, 1);
    }
  }

  drawingContext.restore();
}

function rocketPosition(rocket, t) {
  const x = lerp(rocket.startX, rocket.targetX, t) + sin(t * PI) * rocket.curve;
  const y = lerp(rocket.startY, rocket.targetY, t) - sin(t * PI) * height * 0.08;

  return { x, y };
}

function drawRocketTrail(trail) {
  noFill();
  strokeCap(ROUND);

  for (let i = 1; i < trail.length; i++) {
    const p0 = trail[i - 1];
    const p1 = trail[i];
    const t = i / trail.length;
    stroke(245, 231, 190, 86 * t);
    strokeWeight(max(1, min(width, height) * 0.0015) * t);
    line(p0.x, p0.y, p1.x, p1.y);
  }
}

function drawRocketBall(rocket, pos, t) {
  const base = min(width, height);
  const size = base * lerp(0.040, 0.070, t);
  const pulse = 1 + sin(frameCount * 0.24) * 0.035;

  push();
  translate(pos.x, pos.y);
  rotate(rocket.spin + frameCount * rocket.spinSpeed);
  tint(255, 246, 220, 235);
  image(ballImg, 0, 0, size * pulse, size * pulse);
  noTint();

  noStroke();
  fill(255, 235, 184, 44);
  circle(0, 0, size * 1.55);
  pop();
}

function explodeRocket(rocket) {
  blooms.push({
    x: rocket.targetX,
    y: rocket.targetY,
    bornAt: millis(),
    rotation: random(TWO_PI),
    spinSpeed: random(-0.006, 0.006),
    maxSize: min(width, height) * random(0.42, 0.60),
    fragments: makeFragments(),
    ballPoints: makeBallSphere()
  });

  if (rocket.withSound) {
    playFireFlower();
  }
}

function makeFragments() {
  const fragments = [];
  const count = 28;

  for (let i = 0; i < count; i++) {
    const angle = (TWO_PI * i) / count + random(-0.06, 0.06);
    fragments.push({
      angle,
      distance: random(0.40, 1.0),
      size: random(5.5, 11.0),
      delay: random(0.0, 0.25),
      drift: random(-0.34, 0.34)
    });
  }

  return fragments;
}

function makeBallSphere() {
  const points = [];
  const count = 46;
  const goldenAngle = PI * (3 - sqrt(5));

  for (let i = 0; i < count; i++) {
    const z = 1 - (2 * (i + 0.5)) / count;
    const radius = sqrt(max(0, 1 - z * z));
    const theta = i * goldenAngle + random(-0.05, 0.05);

    points.push({
      x: cos(theta) * radius,
      y: sin(theta) * radius,
      z,
      theta,
      distance: random(0.82, 1.08),
      size: random(0.014, 0.032),
      delay: random(0.00, 0.34),
      spin: random(TWO_PI),
      spinSpeed: random(-0.020, 0.020)
    });
  }

  return points;
}

function updateBlooms() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = blooms.length - 1; i >= 0; i--) {
    const bloom = blooms[i];
    const age = (millis() - bloom.bornAt) / 1000;

    if (age > BLOOM_SECONDS) {
      blooms.splice(i, 1);
      continue;
    }

    drawFlowerBloom(bloom, age);
  }

  drawingContext.restore();
}

function drawFlowerBloom(bloom, age) {
  const t = constrain(age / BLOOM_SECONDS, 0, 1);
  const burst = constrain(age / 0.82, 0, 1);
  const open = 1 - pow(1 - burst, 4);
  const fade = age < 2.35 ? 1 : constrain(1 - (age - 2.35) / 1.85, 0, 1);
  const flash = pow(1 - constrain(age / 0.32, 0, 1), 2);
  const size = bloom.maxSize * (0.12 + open * 0.62 + t * 0.10);
  const squash = 0.86 + sin(age * 2.2) * 0.015;

  noStroke();
  fill(255, 242, 202, 96 * flash);
  circle(bloom.x, bloom.y, size * 0.90);

  push();
  translate(bloom.x, bloom.y);
  rotate(bloom.rotation + frameCount * bloom.spinSpeed);
  tint(255, 247, 224, 120 * fade);
  image(circleStamp, 0, 0, size, size * squash);
  noTint();
  pop();

  drawBallSphere(bloom, age, open, fade);
  drawBloomShockRing(bloom.x, bloom.y, size, fade, flash);
  drawBloomFragments(bloom, age, open, fade);
}

function drawBallSphere(bloom, age, open, fade) {
  const sphereRadius = bloom.maxSize * (0.10 + open * 0.57);
  const spin = age * 0.18 + bloom.rotation;
  const sorted = [];

  for (const point of bloom.ballPoints) {
    const localT = constrain((age - point.delay) / 1.15, 0, 1);
    if (localT <= 0) {
      continue;
    }

    const out = 1 - pow(1 - localT, 3);
    const c = cos(spin);
    const s = sin(spin);
    const rotatedX = point.x * c - point.z * s;
    const rotatedZ = point.x * s + point.z * c;
    const rotatedY = point.y;
    const perspective = map(rotatedZ, -1, 1, 0.58, 1.28);

    sorted.push({
      x: bloom.x + rotatedX * sphereRadius * point.distance * out,
      y: bloom.y + rotatedY * sphereRadius * point.distance * out * 0.82 + max(0, age - 2.0) * max(0, age - 2.0) * 10,
      z: rotatedZ,
      scale: perspective * point.size * bloom.maxSize * (0.52 + out * 0.88),
      alpha: fade * map(rotatedZ, -1, 1, 70, 245),
      spin: point.spin + frameCount * point.spinSpeed
    });
  }

  sorted.sort((a, b) => a.z - b.z);

  for (const ball of sorted) {
    push();
    translate(ball.x, ball.y);
    rotate(ball.spin);
    tint(255, 248, 226, ball.alpha);
    image(ballStamp, 0, 0, ball.scale, ball.scale);
    noTint();
    pop();
  }
}

function drawBloomShockRing(x, y, size, fade, flash) {
  noFill();
  strokeCap(ROUND);
  stroke(255, 242, 204, 54 * fade + 80 * flash);
  strokeWeight(max(1, min(width, height) * 0.0014));
  ellipse(x, y, size * 1.04, size * 0.90);

  stroke(255, 249, 224, 34 * fade);
  ellipse(x, y, size * 1.30, size * 1.08);
}

function drawBloomFragments(bloom, age, open, fade) {
  noStroke();

  for (const fragment of bloom.fragments) {
    const localT = constrain((age - fragment.delay) / 1.9, 0, 1);
    if (localT <= 0) {
      continue;
    }

    const out = 1 - pow(1 - localT, 3);
    const radius = bloom.maxSize * 0.50 * fragment.distance * (0.42 + open * 0.82);
    const fall = max(0, age - 1.25);
    const x = bloom.x + cos(fragment.angle) * radius * out;
    const y = bloom.y + sin(fragment.angle) * radius * out * 0.82 + fall * fall * 9 + fragment.drift * fall * 18;
    const alpha = 155 * fade * pow(1 - localT, 0.35);
    const size = fragment.size * (0.8 + localT * 0.75);

    push();
    translate(x, y);
    rotate(fragment.angle + frameCount * 0.015);
    tint(255, 248, 226, alpha);
    image(ballStamp, 0, 0, size, size);
    noTint();
    pop();
  }
}

function prepareSoundPool() {
  donSoundPool = [];
  chillSoundPool = [];

  for (let i = 0; i < 5; i++) {
    const donAudio = new Audio(DON_SOUND_FILE);
    donAudio.preload = "auto";
    donAudio.volume = 0.92;
    donSoundPool.push(donAudio);

    const chillAudio = new Audio(CHILL_SOUND_FILE);
    chillAudio.preload = "auto";
    chillAudio.volume = 0.78;
    chillSoundPool.push(chillAudio);
  }
}

function playFireFlower() {
  playSoundFromPool(donSoundPool);
  setTimeout(() => {
    playSoundFromPool(chillSoundPool);
  }, 260);
}

function playSoundFromPool(pool) {
  const available = pool.find((audio) => audio.paused || audio.ended) || pool[0];

  available.pause();
  available.currentTime = 0;
  available.play().catch(() => {
    // Browser autoplay policies can still reject audio before a user gesture.
  });
}

function drawGuide() {
  noStroke();
  fill(246, 239, 216, 220);
  rect(width * 0.5, height - 30, 310, 28, 6);

  fill(16, 18, 17, 232);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(started ? "click / tap : launch photinia ball" : "click / tap : start photinia fireflower", width * 0.5, height - 30);
}

function mousePressed() {
  started = true;
  launchRocket(mouseX, constrain(mouseY, height * 0.18, height * 0.62), true);
}

function touchStarted() {
  started = true;
  launchRocket(width * 0.5, height * 0.36, true);
  return false;
}

function keyPressed() {
  if (key === " ") {
    started = true;
    launchRocket(width * random(0.34, 0.66), height * random(0.26, 0.48), true);
    return false;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
