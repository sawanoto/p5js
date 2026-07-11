const IMAGE_FILE = "BlockWall.png";
const NOTES = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25, 587.33, 659.25];
const LIGHT_COLORS = [
  [255, 42, 38], [255, 118, 24], [255, 220, 24], [65, 220, 82],
  [35, 210, 220], [45, 115, 255], [165, 70, 255],
  [255, 55, 95], [255, 145, 25], [255, 235, 55]
];
// 遠い穴から手前の穴へ、開口部に合わせて発光面を段階的に拡大する
const GLOW_SCALES = [1, 1, 1.02, 1.03, 1.05, 1.08, 1.12, 1.17, 1.23, 1.30];
const HOLES = [
  { x:.0395, y:.418, w:.013, h:.026 }, { x:.0638, y:.454, w:.014, h:.027 },
  { x:.1133, y:.428, w:.019, h:.033 }, { x:.1310, y:.469, w:.020, h:.035 },
  { x:.1770, y:.441, w:.029, h:.043 }, { x:.2360, y:.494, w:.032, h:.046 },
  { x:.3190, y:.456, w:.039, h:.050 }, { x:.4370, y:.540, w:.055, h:.058 },
  { x:.6010, y:.498, w:.079, h:.066 }, { x:.8275, y:.644, w:.105, h:.080 }
];

let wall, fitBox, lights = [];
let pointer = { x:0, y:0, active:false };
let audioContext, master, audioReady = false;

function preload() { wall = loadImage(IMAGE_FILE); }

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  layout();
  lights = HOLES.map(() => ({ glow:0, pulse:0, inside:false }));
}

function draw() {
  background(16, 23, 22);
  image(wall, fitBox.x, fitBox.y, fitBox.w, fitBox.h);
  updateLights();
  drawLights();
  drawMessage();
}

function holeScreen(h) {
  return { x:fitBox.x + h.x * fitBox.w, y:fitBox.y + h.y * fitBox.h,
    w:h.w * fitBox.w, h:h.h * fitBox.h };
}

function updateLights() {
  HOLES.forEach((h, i) => {
    const p = holeScreen(h);
    const d = pointer.active ? dist(pointer.x, pointer.y, p.x, p.y) : Infinity;
    const range = max(75, fitBox.w * .095);
    const target = constrain(1 - d / range, 0, 1);
    const active = target > .15;
    if (active && !lights[i].inside) { chime(i); lights[i].pulse = 1; }
    lights[i].inside = active;
    lights[i].glow = lerp(lights[i].glow, target, target > lights[i].glow ? .18 : .08);
    lights[i].pulse *= .9;
  });
}

function drawLights() {
  blendMode(ADD);
  HOLES.forEach((h, i) => {
    const a = lights[i].glow;
    if (a < .008) return;
    const p = holeScreen(h), pulse = lights[i].pulse;
    const glowW = p.w * GLOW_SCALES[i];
    const glowH = p.h * GLOW_SCALES[i];
    const c = LIGHT_COLORS[i];
    drawingContext.shadowColor = `rgba(${c[0]},${c[1]},${c[2]},${.78 * a})`;
    drawingContext.shadowBlur = (18 + glowW * .45 + pulse * 20) * a;
    noStroke(); fill(c[0], c[1], c[2], 220 * a);
    // X字の桟を避け、四つの三角形の開口だけを発光させる
    const l=p.x-glowW/2, r=p.x+glowW/2, t=p.y-glowH/2, b=p.y+glowH/2;
    // 手前ほど縁の余白も小さくして、大きな開口の隅まで光を満たす
    const inset = lerp(.14, .055, i / (HOLES.length - 1));
    const ix=glowW*inset, iy=glowH*(inset + .02);
    triangle(l+ix,t+iy, r-ix,t+iy, p.x,p.y-iy*.25);
    triangle(l+ix,b-iy, r-ix,b-iy, p.x,p.y+iy*.25);
    triangle(l+ix,t+iy, l+ix,b-iy, p.x-ix*.25,p.y);
    triangle(r-ix,t+iy, r-ix,b-iy, p.x+ix*.25,p.y);
    drawingContext.shadowBlur = 0;
  });
  blendMode(BLEND);
}

function chime(i) {
  if (!audioReady || !audioContext) return;
  const now=audioContext.currentTime, osc=audioContext.createOscillator(), gain=audioContext.createGain();
  osc.type="sine"; osc.frequency.setValueAtTime(NOTES[i], now);
  const overtone=audioContext.createOscillator(), overtoneGain=audioContext.createGain();
  overtone.type="sine"; overtone.frequency.value=NOTES[i]*2; overtoneGain.gain.value=.035;
  gain.gain.setValueAtTime(.0001,now); gain.gain.exponentialRampToValueAtTime(.15,now+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,now+.75);
  osc.connect(gain); overtone.connect(overtoneGain); overtoneGain.connect(gain); gain.connect(master);
  osc.start(now); overtone.start(now); osc.stop(now+.8); overtone.stop(now+.8);
}

function startAudio() {
  if (!audioContext) { const AC=window.AudioContext||window.webkitAudioContext; audioContext=new AC();
    master=audioContext.createGain(); master.gain.value=.55; master.connect(audioContext.destination); }
  if (audioContext.state==="suspended") audioContext.resume(); audioReady=true;
}

function drawMessage() {
  noStroke(); fill(10,16,15,185); rectMode(CENTER); rect(width/2,height-28,320,32,16); rectMode(CORNER);
  fill(245,238,217); textAlign(CENTER,CENTER); textSize(13);
  text(audioReady ? "穴にマウスを近づけてください" : "クリックして音をスタート", width/2,height-28);
}

function setPointer(x,y) { pointer={x,y,active:true}; }
function mouseMoved(){setPointer(mouseX,mouseY)} function mouseDragged(){setPointer(mouseX,mouseY)}
function mousePressed(){startAudio();setPointer(mouseX,mouseY)} function mouseOut(){pointer.active=false}
function touchStarted(){startAudio();const t=touches[0];setPointer(t?t.x:mouseX,t?t.y:mouseY);return false}
function touchMoved(){const t=touches[0];if(t)setPointer(t.x,t.y);return false}

function layout() {
  const scale=min(width/wall.width,height/wall.height);
  fitBox={w:wall.width*scale,h:wall.height*scale}; fitBox.x=(width-fitBox.w)/2; fitBox.y=(height-fitBox.h)/2;
}
function windowResized(){resizeCanvas(windowWidth,windowHeight);layout()}
