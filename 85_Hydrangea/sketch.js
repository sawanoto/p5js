let artwork;
let drops = [];
let audioReady = false;
let lastChime = -1000;
let nextAutoChime = 0;
let lightPulse = 0;

// Dew is concentrated on the folded flower edges and the surrounding leaves.
const dewMap = [
  [.065,.432],[.108,.405],[.151,.370],[.195,.348],[.236,.315],[.282,.364],
  [.326,.413],[.371,.459],[.394,.518],[.365,.574],[.331,.632],[.286,.681],
  [.238,.724],[.188,.690],[.139,.638],[.098,.575],[.075,.505],[.225,.520],
  [.442,.327],[.486,.298],[.536,.267],[.588,.248],[.642,.240],[.688,.282],
  [.713,.338],[.733,.406],[.747,.477],[.737,.552],[.711,.613],[.665,.639],
  [.611,.653],[.556,.640],[.500,.608],[.467,.548],[.452,.474],[.592,.445],
  [.124,.112],[.242,.151],[.358,.122],[.492,.178],[.615,.166],[.760,.230],
  [.884,.298],[.916,.407],[.873,.515],[.804,.686],[.910,.778],[.773,.850],
  [.644,.777],[.590,.842],[.472,.802],[.354,.886],[.258,.820],[.140,.894]
];

function preload(){ artwork = loadImage('Hydrangea_clean.png'); }

function setup(){
  createCanvas(windowWidth,windowHeight);
  pixelDensity(1);
  frameRate(30);
  randomSeed(85);
  drops = dewMap.map((p,i)=>({nx:p[0],ny:p[1],phase:random(TWO_PI),
    speed:random(.75,1.25),size:random(3.5,7.5),tone:i%4}));
  nextAutoChime = millis()+1800;
}

function draw(){
  const box = imageBox();
  background(246,243,233);
  image(artwork,box.x,box.y,box.w,box.h);
  const t = millis()*.001;
  lightPulse *= .94;
  drawSunWash(box,t);
  const brightest = drawDew(box,t);
  if(audioReady && millis()>nextAutoChime && brightest>.86){
    playWindChime(brightest);
    nextAutoChime = millis()+random(1900,3400);
  }
}

function imageBox(){
  // Keep the complete sheet visible. Wide screens receive paper-coloured
  // margins instead of cropping and enlarging the hydrangeas.
  const s=min(width/artwork.width,height/artwork.height);
  return {w:artwork.width*s,h:artwork.height*s,
    x:(width-artwork.width*s)/2,y:(height-artwork.height*s)/2};
}

function drawSunWash(b,t){
  blendMode(SCREEN); noStroke();
  const sweep=(sin(t*.32-1.1)+1)*.5;
  for(let i=7;i>0;i--){
    const x=b.x+b.w*(.08+sweep*.50);
    const y=b.y+b.h*(.02+sweep*.18);
    fill(255,233,151,3+i*1.7+lightPulse*2);
    ellipse(x,y,b.w*(.28+i*.075),b.h*(.18+i*.055));
  }
  blendMode(BLEND);
}

function drawDew(b,t){
  let strongest=0;
  blendMode(ADD);
  for(const d of drops){
    const x=b.x+d.nx*b.w, y=b.y+d.ny*b.h;
    const travelling=max(0,sin(t*1.05-d.nx*8.5+d.ny*3.2));
    const twinkle=max(0,sin(t*d.speed*3.0+d.phase));
    // Pointer light is deliberately local. The shared sunlight pulse must not
    // raise every droplet at once; only a few drops close to the cursor react.
    const near=pointerGlow(x,y,d);
    const power=min(1.18,pow(twinkle,10)*pow(travelling,2.4)+near);
    strongest=max(strongest,power);
    if(power<.08) continue;
    const r=d.size*(.65+power*1.15)*min(b.w/1456,b.h/1086);
    noStroke(); fill(205,239,255,10+power*24); circle(x,y,r*3.2);
    fill(255,255,245,65+power*125); circle(x,y,max(1.2,r*.34));
    stroke(d.tone===0?color(190,232,255,180):color(255,248,194,190));
    strokeWeight(.55+power*1.05);
    line(x-r*1.8,y,x+r*1.8,y); line(x,y-r*1.8,x,y+r*1.8);
    if(power>.62){
      stroke(255,255,246,90*power); strokeWeight(.6);
      line(x-r,y-r,x+r,y+r); line(x+r,y-r,x-r,y+r);
    }
  }
  blendMode(BLEND);
  return strongest;
}

function pointerGlow(x,y,d){
  if(mouseX<0||mouseY<0||mouseX>width||mouseY>height) return 0;
  // A small radius plus a stable per-drop gate keeps the response sparse.
  // Roughly one third of nearby drops are eligible at any pointer position.
  const radius=min(width,height)*.105;
  const cell=floor(mouseX/90)+floor(mouseY/90)*7;
  const eligible=(floor(d.phase*1000)+cell)%3===0;
  if(!eligible) return 0;
  return pow(max(0,1-dist(mouseX,mouseY,x,y)/radius),4)*.78;
}

function enableAudio(){
  if(audioReady) return;
  const ctx=getAudioContext();
  if(ctx.state==='suspended') ctx.resume();
  audioReady=true;
  document.getElementById('hint').classList.add('started');
  playWindChime(.8);
}

// A glassy pentatonic wind chime inspired by the Lippia piece.
function playWindChime(intensity=1){
  if(!audioReady||millis()-lastChime<520) return;
  lastChime=millis();
  const ctx=getAudioContext(), now=ctx.currentTime;
  const notes=[523.25,659.25,783.99,987.77,1174.66,1318.51];
  const root=random(notes);
  [1,1.25,1.5].forEach((ratio,i)=>{
    const osc=ctx.createOscillator(), gain=ctx.createGain(), filter=ctx.createBiquadFilter();
    osc.type=i===0?'sine':'triangle'; osc.frequency.value=root*ratio;
    filter.type='highpass'; filter.frequency.value=420;
    const start=now+i*.055;
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime((.026+.016*intensity)/(i+1),start+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,start+1.55+i*.2);
    osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    osc.start(start); osc.stop(start+1.9+i*.2);
  });
}

function mouseMoved(){ lightPulse=min(1,lightPulse+.08); }
function touchMoved(){ lightPulse=min(1,lightPulse+.10); return false; }
function mousePressed(){ enableAudio(); lightPulse=1; }
function touchStarted(){ enableAudio(); lightPulse=1; return false; }
function windowResized(){ resizeCanvas(windowWidth,windowHeight); }
