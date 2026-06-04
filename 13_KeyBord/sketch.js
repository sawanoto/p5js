let song;
let amp;

let keys = [];
let lastHitTime = 0;
let hitInterval = 120;

function preload() {
  song = loadSound("KeyBord.mp3");
}

function setup() {
  createCanvas(1050, 450);

  amp = new p5.Amplitude();
  amp.setInput(song);

  keys = [
    { down: 0 },
    { down: 0 },
    { down: 0 }
  ];
}

function draw() {
  background(250);

  let level = amp.getLevel();

  if (level > 0.03 && millis() - lastHitTime > hitInterval) {
    let index = floor(random(keys.length));
    keys[index].down = 1;
    lastHitTime = millis();
  }

  // 徐々に戻る
  for (let k of keys) {
    k.down *= 0.82;
  }

  drawConnectedKeys();

  fill(80);
  noStroke();
  textSize(14);
}

function drawConnectedKeys() {

  let p0 = keys[0].down * 45;
  let p1 = keys[1].down * 45;
  let p2 = keys[2].down * 45;

  noFill();
  stroke(20);
  strokeWeight(4);
  strokeJoin(ROUND);
  strokeCap(ROUND);

  beginShape();

  vertex(50, 350);

  // =====================
  // 1つ目
  // =====================

  vertex(120, 350);

  vertex(135, 200 + p0);

  quadraticVertex(
    210,
    208 + p0,
    285,
    200 + p0
  );

  vertex(300, 350);

  // =====================
  // つなぎ
  // =====================

  vertex(370, 350);

  // =====================
  // 2つ目
  // =====================

  vertex(380, 200 + p1);

  quadraticVertex(
    455,
    208 + p1,
    530,
    200 + p1
  );

  vertex(550, 350);

  // =====================
  // つなぎ
  // =====================

  vertex(620, 350);

  // =====================
  // 3つ目
  // =====================

  vertex(630, 200 + p2);

  quadraticVertex(
    705,
    208 + p2,
    780,
    200 + p2
  );

  vertex(800, 350);

  vertex(1000, 350);

  endShape();
}

function mousePressed() {

  userStartAudio();

  if (!song.isPlaying()) {
    song.play();
  }
}
