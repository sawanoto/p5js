let flowerImg;
let notes = [];
let hits = [];

let playing = false;
let scanX = 0;
let scanSpeed = 1.45;
let lastScanX = 0;
let imgBox;
let masterDelay;

const laneCount = 13;
const scaleFreqs = [
  1046.5, 987.77, 880.0, 783.99, 698.46, 659.25, 587.33,
  523.25, 493.88, 440.0, 392.0, 349.23, 329.63
];

function preload() {
  flowerImg = loadImage("FlowerMusicBox.jpg");
}

function setup() {
  createCanvas(900, 650);
  pixelDensity(1);
  textFont("sans-serif");

  flowerImg.loadPixels();
  imgBox = coverBox(flowerImg, width, height);

  masterDelay = new p5.Delay();
  scanX = imgBox.x;
  lastScanX = scanX;
}

function draw() {
  background(20);
  image(flowerImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  drawImageShade();
  drawLanes();
  updateScanner();
  drawScanner();
  drawHits();
  drawGuide();
}

function mousePressed() {
  userStartAudio();
  playing = !playing;
}

function keyPressed() {
  if (key === " ") {
    userStartAudio();
    playing = !playing;
  }

  if (key === "r" || key === "R") {
    scanX = imgBox.x;
    lastScanX = scanX;
    hits = [];
  }
}

function updateScanner() {
  lastScanX = scanX;

  if (playing) {
    scanX += scanSpeed;
  }

  if (scanX > imgBox.x + imgBox.w + 10) {
    scanX = imgBox.x - 8;
    lastScanX = scanX;
  }

  if (playing) {
    readFlowersAtScanner();
  }
}

function readFlowersAtScanner() {
  for (let lane = 0; lane < laneCount; lane++) {
    let laneY = laneCenterY(lane);
    let amount = flowerAmountAt(scanX, laneY);

    if (amount > 0.14 && canPlayLane(lane)) {
      playMusicBoxNote(lane, amount);
      hits.push({
        x: scanX,
        y: laneY,
        lane: lane,
        life: 1,
        amount: amount
      });
    }
  }
}

function canPlayLane(lane) {
  for (let i = notes.length - 1; i >= 0; i--) {
    if (frameCount - notes[i].frame > 22) {
      notes.splice(i, 1);
      continue;
    }

    if (notes[i].lane === lane) {
      return false;
    }
  }

  return true;
}

function flowerAmountAt(screenX, screenY) {
  let imgX = floor(map(screenX, imgBox.x, imgBox.x + imgBox.w, 0, flowerImg.width));
  let imgY = floor(map(screenY, imgBox.y, imgBox.y + imgBox.h, 0, flowerImg.height));
  let sampleRadiusX = 7;
  let sampleRadiusY = 18;
  let pinkPixels = 0;
  let totalPixels = 0;

  for (let y = imgY - sampleRadiusY; y <= imgY + sampleRadiusY; y += 3) {
    for (let x = imgX - sampleRadiusX; x <= imgX + sampleRadiusX; x += 2) {
      if (x < 0 || x >= flowerImg.width || y < 0 || y >= flowerImg.height) {
        continue;
      }

      let index = 4 * (y * flowerImg.width + x);
      let r = flowerImg.pixels[index];
      let g = flowerImg.pixels[index + 1];
      let b = flowerImg.pixels[index + 2];

      totalPixels++;
      if (isFlowerPink(r, g, b)) {
        pinkPixels++;
      }
    }
  }

  return totalPixels > 0 ? pinkPixels / totalPixels : 0;
}

function isFlowerPink(r, g, b) {
  return r > 145 && r > g * 1.22 && r > b * 1.08 && b > 70;
}

function playMusicBoxNote(lane, amount) {
  let freq = scaleFreqs[lane % scaleFreqs.length];
  let osc = new p5.Oscillator("sine");
  let env = new p5.Envelope();
  let pan = map(scanX, imgBox.x, imgBox.x + imgBox.w, -0.65, 0.65);
  let amp = map(constrain(amount, 0.14, 0.45), 0.14, 0.45, 0.08, 0.18);

  osc.freq(freq);
  osc.pan(pan);
  osc.amp(0);
  osc.start();

  env.setADSR(0.004, 0.10, 0.18, 0.75);
  env.setRange(amp, 0);
  env.play(osc);

  masterDelay.process(osc, 0.18, 0.22, 1800);

  notes.push({
    lane: lane,
    frame: frameCount,
    osc: osc
  });

  setTimeout(function() {
    osc.stop();
    if (osc.dispose) {
      osc.dispose();
    }
  }, 1100);
}

function drawImageShade() {
  noStroke();
  fill(0, 54);
  rect(0, 0, width, height);
}

function drawLanes() {
  for (let lane = 0; lane < laneCount; lane++) {
    let y = laneCenterY(lane);
    let alpha = lane % 2 === 0 ? 34 : 18;

    stroke(255, alpha);
    strokeWeight(1);
    line(imgBox.x, y, imgBox.x + imgBox.w, y);
  }
}

function drawScanner() {
  let x = scanX;
  let topY = imgBox.y + 18;
  let bottomY = imgBox.y + imgBox.h - 18;
  let wobble = sin(frameCount * 0.32) * 2.2;

  noStroke();
  fill(0, 105);
  rect(x - 11, topY, 22, bottomY - topY, 9);

  stroke(0);
  strokeWeight(7);
  line(x, topY, x + wobble, bottomY);

  stroke(245);
  strokeWeight(1.4);
  line(x - 5, topY, x - 5 + wobble, bottomY);

  drawTines(x, topY, bottomY);
}

function drawTines(x, topY, bottomY) {
  let tineW = 32;

  for (let lane = 0; lane < laneCount; lane++) {
    let y = laneCenterY(lane);
    let playingLane = hits.some(function(hit) {
      return hit.lane === lane && hit.life > 0.62;
    });
    let flex = playingLane ? sin(frameCount * 0.85) * 7 : 0;

    stroke(18);
    strokeWeight(4);
    line(x - 2, y, x - tineW + flex, y);

    stroke(255, playingLane ? 230 : 120);
    strokeWeight(1);
    line(x - 3, y - 2, x - tineW + flex, y - 2);
  }

  noStroke();
  fill(0);
  rect(x - 6, topY, 12, bottomY - topY, 3);
}

function drawHits() {
  for (let i = hits.length - 1; i >= 0; i--) {
    let hit = hits[i];
    let s = map(hit.life, 1, 0, 8, 54);
    let alpha = 255 * hit.life;

    noFill();
    stroke(255, 62, 135, alpha);
    strokeWeight(3);
    ellipse(hit.x, hit.y, s, s * 0.72);

    fill(255, 230, 244, alpha);
    noStroke();
    ellipse(hit.x, hit.y, 5 + hit.amount * 24, 5 + hit.amount * 24);

    hit.life *= 0.91;
    if (hit.life < 0.04) {
      hits.splice(i, 1);
    }
  }
}

function drawGuide() {
  fill(255, 226);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(15);

  if (!playing) {
    text("click / tap : play", width * 0.5, height - 34);
  } else {
    text("space : pause    R : restart", width * 0.5, height - 34);
  }
}

function laneCenterY(lane) {
  let top = imgBox.y + imgBox.h * 0.18;
  let bottom = imgBox.y + imgBox.h * 0.86;
  return map(lane, 0, laneCount - 1, top, bottom);
}

function coverBox(img, areaW, areaH) {
  let scale = max(areaW / img.width, areaH / img.height);
  let w = img.width * scale;
  let h = img.height * scale;

  return {
    x: (areaW - w) * 0.5,
    y: (areaH - h) * 0.5,
    w: w,
    h: h
  };
}
