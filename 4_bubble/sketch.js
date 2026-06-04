let song;
let fft;
let bubbles = [];

function preload() {
  song = loadSound("bubble.mp3");
}

function setup() {
  createCanvas(400, 400);

  fft = new p5.FFT(0.8);

  userStartAudio();
}
function draw() {
  background(20, 120, 180);

  fft.analyze();

  let bass = fft.getEnergy("bass");
  let treble = fft.getEnergy("treble");

if (bass > 120 && random() < 0.1) {
    bubbles.push({
      x: random(width),
      y: height + 20,
      size: random(30, 60),
      speed: random(1, 2),
      alpha: 180
    });
  }

if (treble > 100 && random() < 0.05) {
    bubbles.push({
      x: random(width),
      y: height + 20,
      size: random(5, 10),
      speed: random(2, 4),
      alpha: 120
    });
  }

  noFill();

  for (let i = bubbles.length - 1; i >= 0; i--) {
    let b = bubbles[i];

    b.y -= b.speed;

    let wobble = sin(frameCount * 0.05 + b.y * 0.03) * 2;

    stroke(255, b.alpha);
    strokeWeight(2);
    circle(b.x + wobble, b.y, b.size);

    b.alpha -= 1.0;

    if (b.y < -50 || b.alpha <= 0) {
      bubbles.splice(i, 1);
    }
  }
}

function mousePressed() {

  if (!song.isPlaying()) {
    song.play();
  }
}