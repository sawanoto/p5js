const IMAGE_FILE = "SpottedLaurel.png";
let leaf, box, nebula, stars = [], ripples = [];
let pointer = { x: 0, y: 0, active: false };
let audioCtx, master, audioOn = false, nextChime = 0;

function preload() { leaf = loadImage(IMAGE_FILE); }

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  nebula = createGraphics(900, 500);
  nebula.pixelDensity(1);
  for (let i = 0; i < 240; i++) stars.push({
    x: random(), y: random(), s: random(.4, 2.4), p: random(TWO_PI), v: random(.4, 1.5)
  });
  layout();
}

function draw() {
  background(4, 8, 15);
  image(leaf, box.x, box.y, box.w, box.h);
  drawNebula();
  drawHint();
  if (audioOn && millis() > nextChime) {
    chime();
    nextChime = millis() + random(650, 1800);
  }
}

function drawNebula() {
  const g = nebula, t = millis() * .000035;
  g.clear();
  g.noStroke();
  g.background(3, 5, 18, 235);
  g.blendMode(g.ADD);
  for (let y = 0; y < g.height; y += 8) {
    for (let x = 0; x < g.width; x += 8) {
      let wx = x, wy = y;
      for (const r of ripples) {
        const dx=x-r.x, dy=y-r.y, d=sqrt(dx*dx+dy*dy)+.1;
        const wave=sin(d*.068-r.age*.20)*r.power*exp(-d*.008)*exp(-r.age*.018);
        wx += dx/d*wave; wy += dy/d*wave;
      }
      const n = noise(wx*.004+t*2.2, wy*.005-t, t*8);
      const n2 = noise(wx*.009-t, wy*.008+t*1.7, 20+t*5);
      if (n > .43) {
        const a = map(n, .43, .82, 8, 90) * (0.4+n2);
        g.fill(38+100*n2, 30+55*n, 120+115*n, a);
        g.circle(x, y, 17 + n*24);
      }
    }
  }
  for (const s of stars) {
    const tw = .35 + .65 * sin(millis()*.0015*s.v+s.p)**2;
    g.fill(170, 210, 255, 80+175*tw);
    // 約3分かけて画面を横切る、水中を漂うような速度
    const drift = millis() * .0000055;
    g.circle((s.x + drift) % 1 * g.width, s.y * g.height, s.s * (1 + tw));
  }
  g.blendMode(g.BLEND);
  ripples.forEach(r => r.age++);
  ripples = ripples.filter(r => r.age < 190);

  const ctx = drawingContext;
  ctx.save();
  makeLeafPath(ctx);
  ctx.clip();
  ctx.globalAlpha = .92;
  image(g, box.x, box.y, box.w, box.h);
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = .22;
  image(leaf, box.x, box.y, box.w, box.h);
  ctx.restore();
}

// 写真の葉の輪郭に沿ったクリッピングパス
function makeLeafPath(ctx) {
  const p = [[.052,.410],[.094,.389],[.106,.326],[.151,.286],[.245,.250],[.277,.216],[.322,.232],[.364,.205],[.410,.220],[.453,.207],[.492,.235],[.551,.225],[.586,.257],[.640,.247],[.684,.286],[.738,.294],[.775,.327],[.825,.351],[.850,.387],[.894,.414],[.875,.454],[.920,.506],[.890,.529],[.860,.573],[.804,.586],[.765,.622],[.700,.626],[.661,.662],[.590,.665],[.554,.700],[.485,.694],[.445,.717],[.379,.692],[.332,.707],[.285,.666],[.226,.645],[.183,.603],[.129,.577],[.083,.527],[.066,.475]];
  ctx.beginPath(); ctx.moveTo(box.x+p[0][0]*box.w,box.y+p[0][1]*box.h);
  for(let i=1;i<p.length;i++) ctx.lineTo(box.x+p[i][0]*box.w,box.y+p[i][1]*box.h);
  ctx.closePath();
}

function disturb(x, y) {
  const lx=(x-box.x)/box.w, ly=(y-box.y)/box.h;
  if (lx>.04&&lx<.93&&ly>.19&&ly<.73) {
    ripples.push({x:lx*nebula.width,y:ly*nebula.height,age:0,power:42});
    if (ripples.length>18) ripples.shift();
  }
}

function mouseMoved(){ pointer={x:mouseX,y:mouseY,active:true}; if(frameCount%3===0) disturb(mouseX,mouseY); }
function mouseDragged(){ disturb(mouseX,mouseY); return false; }
function touchMoved(){ disturb(mouseX,mouseY); return false; }
function mousePressed(){ startAudio(); disturb(mouseX,mouseY); }
function touchStarted(){ startAudio(); disturb(mouseX,mouseY); return false; }

function startAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    master=audioCtx.createGain(); master.gain.value=.11; master.connect(audioCtx.destination);
  }
  audioCtx.resume(); audioOn=true; nextChime=millis()+100;
}

function chime() {
  if (!audioOn) return;
  const now=audioCtx.currentTime, scale=[523.25,659.25,783.99,1046.5,1318.5];
  const f=random(scale), osc=audioCtx.createOscillator(), gain=audioCtx.createGain();
  osc.type="sine"; osc.frequency.setValueAtTime(f,now);
  osc.frequency.exponentialRampToValueAtTime(f*1.006,now+.9);
  gain.gain.setValueAtTime(.0001,now); gain.gain.exponentialRampToValueAtTime(random(.025,.07),now+.018);
  gain.gain.exponentialRampToValueAtTime(.0001,now+random(.7,1.5));
  osc.connect(gain); gain.connect(master); osc.start(now); osc.stop(now+1.6);
}

function drawHint(){
  if(audioOn || millis()>9000) return;
  noStroke(); fill(255,180+50*sin(millis()*.003)); textAlign(CENTER,CENTER); textSize(13);
  text("click / tap  —  awaken the starlight",width/2,height-32);
}

function layout(){
  const a=leaf.width/leaf.height, ca=width/height;
  if(ca>a) box={w:height*a,h:height,x:(width-height*a)/2,y:0};
  else box={w:width,h:width/a,x:0,y:(height-width/a)/2};
}
function windowResized(){ resizeCanvas(windowWidth,windowHeight); layout(); }
