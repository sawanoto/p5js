let song;
let amp;

function preload() {
  soundFormats("mp3");
  song = loadSound("kiji.mp3");
}

function setup() {
  createCanvas(600, 400);
  amp = new p5.Amplitude();
  amp.setInput(song);

  stroke(0);
  strokeWeight(15);
  noFill();
}

function draw() {
  background(255);

  let vol = amp.getLevel();

  // 音が大きいほどギザギザ
  let jag = map(vol, 0, 0.25, 0, 140);
  jag = constrain(jag, 0, 140);

  // 左下を中心にした円弧
  let cx = -40;
  let cy = height + 40;

  drawKijiArc(cx, cy, 260, jag);
  drawKijiArc(cx, cy, 420, jag);
}

function mousePressed() {
  if (song.isPlaying()) {
    song.stop();
  } else {
    song.play();
  }
}

function drawKijiArc(cx, cy, r, jag) {
  beginShape();

  // 左下から右上へ伸びる円弧
  for (let a = -95; a <= -10; a += 6) {
    let rad = radians(a);

    // ギザギザ量
    let zigzag = 0;

    if (jag > 1) {
      zigzag = sin(a * 0.7 + frameCount * 0.8) * jag;
    }

    let rr = r + zigzag;

    let x = cx + cos(rad) * rr;
    let y = cy + sin(rad) * rr;

    vertex(x, y);
  }

  endShape();
}