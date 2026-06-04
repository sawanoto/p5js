let song;
let amp;
let mouthOpen = 0;
let pg;

const textLines = [
  "般若心経",
  "般若心経",
  "般若心経",
  "般若心経",
  "般若心経",
　"般若心経",
  "般若心経",
  "般若心経",
  "般若心経",
  "般若心経",
  "般若心経",
  "般若心経",
  "般若心経",
  "般若心経"
];

function preload() {
  song = loadSound("hannya.mp3");
}

function setup() {
  createCanvas(600, 600, WEBGL);

  amp = new p5.Amplitude();

  pg = createGraphics(600, 600);
  pg.textFont("Yu Mincho");
  pg.textAlign(CENTER, TOP);

  userStartAudio();
}

function draw() {
  background(245);

  let level = amp.getLevel();
  mouthOpen = map(level, 0, 0.2, 0, 28, true);

  drawTexture();

  rotateY(frameCount * 0.01);
  rotateX(-0.15);

  noStroke();
  texture(pg);
  sphere(210, 64, 64);
}

function mousePressed() {
  if (song.isPlaying()) {
    song.pause();
  } else {
    song.loop();
  }
}

function drawTexture() {
  pg.background(245);

  let startX = pg.width / 2 + 280;
  let startY = 160;
  let colGap = 60;
  let charGap = 80;

  pg.textSize(55);
  pg.fill(25);
  pg.noStroke();

  for (let col = 0; col < textLines.length; col++) {
    let line = textLines[col];
    let x = startX - col * colGap;

    for (let i = 0; i < line.length; i++) {
      let ch = line[i];
      let y = startY + i * charGap;

      if (ch === "若") {
        drawWaka(pg, x, y);
      } else {
        pg.text(ch, x, y);
      }
    }
  }
}

function drawWaka(g, x, y) {
  g.textSize(54);
  g.fill(20);
  g.noStroke();

  g.text("艹", x, y - 5);
  g.text("ナ", x - 5, y + 15);

  g.push();
  g.translate(x + 4, y + 56);

  g.noFill();
  g.stroke(20);
  g.strokeWeight(3);

  let w = 28;
  let h = 12 + mouthOpen;

  g.rectMode(CENTER);
  g.rect(0, 0, w, h, 3);

  g.pop();
}