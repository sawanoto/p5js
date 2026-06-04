let song;
let amp;

let spikes = [];
let isPlaying = false;

function preload() {
  song = loadSound("PlasticBag.mp3");
}

function setup() {
  createCanvas(800, 500);

  amp = new p5.Amplitude();
  amp.setInput(song);

  for (let i = 0; i < 12; i++) {
    let ok = false;
    let x, y;

    while (!ok) {
      x = random(100, width - 100);
      y = random(100, height - 100);

      ok = true;

      for (let other of spikes) {
        let d = dist(x, y, other.x, other.y);

        if (d < 120) {
          ok = false;
          break;
        }
      }
    }

    spikes.push({
      x: x,
      y: y,
      angle: random(TWO_PI),
      baseLen: random(20, 80),
      currentLen: random(30, 80)
    });
  }

  userStartAudio();
}

function draw() {
  background(240);

  let level = 0;

  if (isPlaying) {
    level = amp.getLevel() * 8;
  }

  for (let s of spikes) {
    let target = s.baseLen;

    if (level > 0.01) {
      target =
        s.baseLen +
        random(-1, 1) * level * 120;

      s.currentLen = lerp(
        s.currentLen,
        target,
        0.25
      );
    } else {
      s.currentLen = lerp(
        s.currentLen,
        s.baseLen,
        0.2
      );
    }

    drawSpike(s, level);
  }
}

function drawSpike(s, level) {
  let x1 = s.x;
  let y1 = s.y;

  let shake = 0;

  if (level > 0.01) {
    shake = random(-0.1, 0.1);
  }

  let angle = s.angle + shake;

  let tipX =
    x1 + cos(angle) * s.currentLen;

  let tipY =
    y1 + sin(angle) * s.currentLen;

  let baseW = 60;
  let tipW = 15;

  let px = cos(angle + HALF_PI);
  let py = sin(angle + HALF_PI);

  let baseLeftX = x1 + px * baseW;
  let baseLeftY = y1 + py * baseW;

  let baseRightX = x1 - px * baseW;
  let baseRightY = y1 - py * baseW;

  let tipLeftX = tipX + px * tipW;
  let tipLeftY = tipY + py * tipW;

  let tipRightX = tipX - px * tipW;
  let tipRightY = tipY - py * tipW;

  // 影
  fill(180, 120);
  noStroke();

  quad(
    baseLeftX + 6, baseLeftY + 6,
    baseRightX + 6, baseRightY + 6,
    tipRightX + 6, tipRightY + 6,
    tipLeftX + 6, tipLeftY + 6
  );

  // 本体
  fill(255, 255, 255, 120);
  stroke(220);
  strokeWeight(1);

  quad(
    baseLeftX, baseLeftY,
    baseRightX, baseRightY,
    tipRightX, tipRightY,
    tipLeftX, tipLeftY
  );
}

function mousePressed() {
  if (song.isPlaying()) {
    song.stop();
    isPlaying = false;
  } else {
    song.play();
    isPlaying = true;
  }
}