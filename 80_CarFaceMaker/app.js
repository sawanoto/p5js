const canvas = document.querySelector("#stage");
const ctx = canvas.getContext("2d");
const emptyState = document.querySelector("#emptyState");
const statusEl = document.querySelector("#status");
const imageInput = document.querySelector("#imageInput");
const expression = document.querySelector("#expression");
const eyeSize = document.querySelector("#eyeSize");
const autoBlink = document.querySelector("#autoBlink");
const followPointer = document.querySelector("#followPointer");
const showGuides = document.querySelector("#showGuides");
const brushSize = document.querySelector("#brushSize");
const showRoad = document.querySelector("#showRoad");
const roadSpeed = document.querySelector("#roadSpeed");
const carVibration = document.querySelector("#carVibration");
const vibrationStrength = document.querySelector("#vibrationStrength");

let photo = null;
let maskCanvas = null;
let maskCtx = null;
let cutoutCanvas = null;
let cutoutCtx = null;
let maskDirty = false;
let privacyBlurRegions = [];
let face = null;
let view = { x:0, y:0, w:0, h:0, scale:1 };
let pointer = { x:0.5, y:0.5 };
let dragPart = null;
let toolMode = "face";
let painting = false;
let lastBrushPoint = null;
let nextBlink = 1800;
let blinkStart = -1;
let statusTimer;

function setStatus(message) {
  statusEl.textContent = message;
  statusEl.style.opacity = 1;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => statusEl.style.opacity = .25, 2400);
}

function resize() {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(box.width * dpr);
  canvas.height = Math.round(box.height * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
new ResizeObserver(resize).observe(canvas);

function loadSource(src, label, blurRegions = []) {
  const img = new Image();
  img.onload = () => {
    photo = img;
    privacyBlurRegions = blurRegions;
    createMask();
    emptyState.hidden = true;
    detectFace();
    setStatus(`${label}：顔の候補を見つけました`);
  };
  img.onerror = () => setStatus("画像を読み込めませんでした");
  img.src = src;
}

function createMask() {
  maskCanvas = document.createElement("canvas");
  maskCanvas.width = photo.naturalWidth;
  maskCanvas.height = photo.naturalHeight;
  maskCtx = maskCanvas.getContext("2d");
  maskCtx.fillStyle = "white";
  maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);

  cutoutCanvas = document.createElement("canvas");
  cutoutCanvas.width = photo.naturalWidth;
  cutoutCanvas.height = photo.naturalHeight;
  cutoutCtx = cutoutCanvas.getContext("2d");
  maskDirty = true;
}

function updateCutout() {
  if (!maskDirty || !photo) return;
  cutoutCtx.clearRect(0, 0, cutoutCanvas.width, cutoutCanvas.height);
  cutoutCtx.globalCompositeOperation = "source-over";
  cutoutCtx.drawImage(photo, 0, 0);
  cutoutCtx.globalCompositeOperation = "destination-in";
  cutoutCtx.drawImage(maskCanvas, 0, 0);
  cutoutCtx.globalCompositeOperation = "source-over";
  for (const region of privacyBlurRegions) blurCutoutRegion(region);
  maskDirty = false;
}

function blurCutoutRegion(region) {
  const layer = document.createElement("canvas");
  layer.width = region.w;
  layer.height = region.h;
  const layerCtx = layer.getContext("2d");
  const pad = 12;
  layerCtx.filter = "blur(10px)";
  layerCtx.drawImage(
    cutoutCanvas,
    region.x - pad, region.y - pad, region.w + pad * 2, region.h + pad * 2,
    -pad, -pad, region.w + pad * 2, region.h + pad * 2
  );
  cutoutCtx.drawImage(layer, region.x, region.y);
}

function selectTool(mode) {
  toolMode = mode;
  document.querySelectorAll(".tool").forEach(button => button.classList.remove("active"));
  const ids = { erase:"eraseButton", restore:"restoreButton", face:"faceButton" };
  document.querySelector(`#${ids[mode]}`).classList.add("active");
  canvas.style.cursor = mode === "face" ? "crosshair" : "none";
  setStatus(mode === "erase" ? "背景をなぞって消します" : mode === "restore" ? "消した部分を元に戻します" : "目と口の枠を動かせます");
}

document.querySelector("#eraseButton").addEventListener("click", () => selectTool("erase"));
document.querySelector("#restoreButton").addEventListener("click", () => selectTool("restore"));
document.querySelector("#faceButton").addEventListener("click", () => selectTool("face"));
document.querySelector("#resetMaskButton").addEventListener("click", () => {
  if (!maskCtx) return setStatus("先に写真を選んでください");
  maskCtx.fillStyle = "white";
  maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
  maskDirty = true;
  setStatus("切り抜きを元に戻しました");
});

imageInput.addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => loadSource(reader.result, file.name);
  reader.readAsDataURL(file);
});

document.querySelector("#sampleButton").addEventListener("click", () => loadSource(
  "../79_Jimny/Jimny.png",
  "Jimny",
  [{ x:438, y:787, w:125, h:70 }]
));
document.querySelector("#detectButton").addEventListener("click", () => photo ? detectFace() : setStatus("先に写真を選んでください"));

function detectFace() {
  const maxW = 420;
  const scale = Math.min(1, maxW / photo.naturalWidth);
  const w = Math.max(1, Math.round(photo.naturalWidth * scale));
  const h = Math.max(1, Math.round(photo.naturalHeight * scale));
  const scan = document.createElement("canvas");
  scan.width = w; scan.height = h;
  const sctx = scan.getContext("2d", { willReadFrequently:true });
  sctx.drawImage(photo,0,0,w,h);
  const pixels = sctx.getImageData(0,0,w,h).data;
  const lum = (x,y) => {
    const i = (Math.max(0,Math.min(h-1,y|0))*w + Math.max(0,Math.min(w-1,x|0)))*4;
    if (pixels[i+3] < 32) return 0;
    return pixels[i]*.299 + pixels[i+1]*.587 + pixels[i+2]*.114;
  };

  let best = { score:-Infinity, x:w*.28, y:h*.5, sep:w*.38 };
  const yStart = Math.floor(h*.36), yEnd = Math.floor(h*.72);
  for (let y=yStart; y<yEnd; y+=Math.max(2,Math.floor(h/90))) {
    for (let sep=w*.24; sep<w*.58; sep+=Math.max(3,w/55)) {
      const lx=w/2-sep/2, rx=w/2+sep/2;
      const r=Math.max(4,w*.027);
      const light=(lum(lx,y)+lum(rx,y))/2;
      const around=(lum(lx-r*1.8,y)+lum(rx+r*1.8,y)+lum(lx,y-r*1.8)+lum(rx,y-r*1.8))/4;
      const symmetry=255-Math.abs(lum(lx,y)-lum(rx,y));
      const score=light*.7+(light-around)*1.15+symmetry*.18-sep*.025;
      if(score>best.score) best={score,x:lx,y,sep};
    }
  }
  const sx=photo.naturalWidth/w, sy=photo.naturalHeight/h;
  const eyeR=Math.max(photo.naturalWidth*.032,best.sep*sx*.1);
  const eyeY=best.y*sy;
  const leftX=best.x*sx;
  const rightX=(best.x+best.sep)*sx;
  face={
    left:{x:leftX,y:eyeY,r:eyeR},
    right:{x:rightX,y:eyeY,r:eyeR},
    mouth:{x:(leftX+rightX)/2,y:eyeY+eyeR*2.15,w:(rightX-leftX)*.62,h:eyeR*.95}
  };
}

function computeView(cw,ch) {
  const s=Math.min(cw/photo.naturalWidth,ch/photo.naturalHeight);
  view={w:photo.naturalWidth*s,h:photo.naturalHeight*s,scale:s,x:(cw-photo.naturalWidth*s)/2,y:(ch-photo.naturalHeight*s)/2};
}
function toScreen(p){ return {x:view.x+p.x*view.scale,y:view.y+p.y*view.scale}; }
function toImage(x,y){ return {x:(x-view.x)/view.scale,y:(y-view.y)/view.scale}; }

function blinkAmount(time) {
  if (!autoBlink.checked) return 1;
  if (blinkStart < 0 && time > nextBlink) blinkStart=time;
  if (blinkStart >= 0) {
    const phase=(time-blinkStart)/190;
    if(phase>=1){ blinkStart=-1; nextBlink=time+1700+Math.random()*3000; return 1; }
    return Math.max(.05,Math.abs(phase*2-1));
  }
  return 1;
}

function drawEye(part, open) {
  const p=toScreen(part);
  const size=Number(eyeSize.value)/100;
  const r=part.r*view.scale*size;
  const dx=followPointer.checked ? (pointer.x-.5)*r*.55 : 0;
  const dy=followPointer.checked ? (pointer.y-.5)*r*.42 : 0;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(p.x,p.y,r,r*Math.max(.08,open),0,0,Math.PI*2); ctx.clip();
  ctx.fillStyle="rgba(250,248,219,.42)"; ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
  ctx.fillStyle="rgba(15,22,21,.92)"; ctx.beginPath(); ctx.ellipse(p.x+dx,p.y+dy,r*.4,r*.46,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(p.x+dx-r*.13,p.y+dy-r*.16,r*.105,0,Math.PI*2); ctx.fill();
  ctx.restore();
  if(showGuides.checked){ ctx.strokeStyle="#36c5e4";ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]); }
}

function drawMouth(time) {
  const m=face.mouth,p=toScreen(m),mw=m.w*view.scale,mh=m.h*view.scale;
  ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
  if(expression.value==="surprise"){
    ctx.fillStyle="rgba(12,16,15,.82)";ctx.beginPath();ctx.ellipse(p.x,p.y,mw*.22,mh*.55,0,0,Math.PI*2);ctx.fill();
  } else if(expression.value==="talk"){
    const talk=.25+.75*(Math.sin(time*.009)*.5+.5);
    ctx.fillStyle="rgba(12,16,15,.84)";ctx.beginPath();ctx.ellipse(p.x,p.y,mw*.46,mh*(.14+.42*talk),0,0,Math.PI*2);ctx.fill();
  } else {
    ctx.strokeStyle="rgba(10,15,14,.9)";ctx.lineWidth=Math.max(5,mh*.18);ctx.beginPath();ctx.moveTo(p.x-mw/2,p.y-mh*.18);ctx.bezierCurveTo(p.x-mw*.25,p.y+mh*.56,p.x+mw*.25,p.y+mh*.56,p.x+mw/2,p.y-mh*.18);ctx.stroke();
  }
  if(showGuides.checked){ctx.strokeStyle="#ff9845";ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.strokeRect(p.x-mw/2,p.y-mh/2,mw,mh);ctx.setLineDash([]);}
  ctx.restore();
}

function drawSceneBackground(time, cw, ch) {
  if (!showRoad.checked) {
    const bg=ctx.createLinearGradient(0,0,0,ch);
    bg.addColorStop(0,"#53605e");bg.addColorStop(1,"#171c1b");
    ctx.fillStyle=bg;ctx.fillRect(0,0,cw,ch);
    return;
  }

  const horizon=ch*.39;
  const sky=ctx.createLinearGradient(0,0,0,horizon);
  sky.addColorStop(0,"#78919b");sky.addColorStop(1,"#ddd6ba");
  ctx.fillStyle=sky;ctx.fillRect(0,0,cw,horizon);

  ctx.fillStyle="#405650";
  ctx.beginPath();ctx.moveTo(0,horizon);ctx.lineTo(0,horizon-ch*.06);
  ctx.lineTo(cw*.18,horizon-ch*.12);ctx.lineTo(cw*.34,horizon-ch*.045);
  ctx.lineTo(cw*.55,horizon-ch*.14);ctx.lineTo(cw*.78,horizon-ch*.05);
  ctx.lineTo(cw,horizon-ch*.1);ctx.lineTo(cw,horizon);ctx.closePath();ctx.fill();

  const road=ctx.createLinearGradient(0,horizon,0,ch);
  road.addColorStop(0,"#666762");road.addColorStop(1,"#252827");
  ctx.fillStyle=road;ctx.beginPath();ctx.moveTo(cw*.43,horizon);ctx.lineTo(cw*.57,horizon);
  ctx.lineTo(cw,ch);ctx.lineTo(0,ch);ctx.closePath();ctx.fill();

  ctx.strokeStyle="rgba(235,230,205,.8)";ctx.lineWidth=Math.max(2,cw*.004);
  ctx.beginPath();ctx.moveTo(cw*.43,horizon);ctx.lineTo(0,ch);ctx.moveTo(cw*.57,horizon);ctx.lineTo(cw,ch);ctx.stroke();

  const speed=Number(roadSpeed.value)*.000006;
  const phase=(time*speed)%1;
  ctx.fillStyle="rgba(246,239,196,.9)";
  for(let i=0;i<10;i++){
    // 手前から奥へ向かって縮みながら流れる。
    const z1=((i/10-phase)%1+1)%1;
    const z2=Math.min(1,z1+.055+z1*.05);
    const y1=horizon+(ch*1.08-horizon)*z1*z1;
    const y2=horizon+(ch*1.08-horizon)*z2*z2;
    const w1=1+cw*.016*z1*z1,w2=1+cw*.021*z2*z2;
    ctx.beginPath();ctx.moveTo(cw/2-w1,y1);ctx.lineTo(cw/2+w1,y1);
    ctx.lineTo(cw/2+w2,y2);ctx.lineTo(cw/2-w2,y2);ctx.closePath();ctx.fill();
  }

  const roadLength=Math.max(1,ch-horizon);
  const travel=(time*Number(roadSpeed.value)*.004)%roadLength;
  ctx.strokeStyle="rgba(235,238,228,.18)";ctx.lineCap="round";
  for(let i=0;i<14;i++){
    const offset=((i*79-travel)%roadLength+roadLength)%roadLength;
    const y=horizon+offset,depth=offset/roadLength,side=i%2?-1:1;
    const x=cw/2+side*(cw*.1+cw*.38*depth);
    ctx.lineWidth=1+depth*3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+side*depth*28,y+depth*12);ctx.stroke();
  }
}

function frame(time) {
  const cw=canvas.clientWidth,ch=canvas.clientHeight;
  ctx.clearRect(0,0,cw,ch);
  drawSceneBackground(time,cw,ch);
  if(photo&&face){
    computeView(cw,ch);
    if(carVibration.checked){
      const strength=Number(vibrationStrength.value)/100;
      view.x+=Math.sin(time*.027)*strength*1.3+Math.sin(time*.043)*strength*.55;
      view.y+=Math.sin(time*.033)*strength*2.1+Math.sin(time*.019)*strength*.75;
    }
    updateCutout();
    ctx.drawImage(cutoutCanvas,view.x,view.y,view.w,view.h);
    const open=blinkAmount(time);drawEye(face.left,open);drawEye(face.right,open);drawMouth(time);
    if((toolMode==="erase"||toolMode==="restore")&&Number.isFinite(pointer.canvasX)) drawBrushCursor();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function pointerPosition(event){const r=canvas.getBoundingClientRect();return{x:event.clientX-r.left,y:event.clientY-r.top};}
canvas.addEventListener("pointerdown",event=>{
  if(!face)return; const p=pointerPosition(event),ip=toImage(p.x,p.y);
  if(toolMode!=="face"){
    painting=true;lastBrushPoint=ip;paintMask(ip,ip);canvas.setPointerCapture(event.pointerId);return;
  }
  const parts=["left","right","mouth"];
  let best=Infinity;
  for(const name of parts){const q=face[name],d=Math.hypot(ip.x-q.x,ip.y-q.y);if(d<best){best=d;dragPart=name;}}
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove",event=>{
  const p=pointerPosition(event);pointer.x=p.x/canvas.clientWidth;pointer.y=p.y/canvas.clientHeight;pointer.canvasX=p.x;pointer.canvasY=p.y;
  if(painting&&toolMode!=="face"){
    const ip=toImage(p.x,p.y);paintMask(lastBrushPoint,ip);lastBrushPoint=ip;return;
  }
  if(dragPart&&face){const ip=toImage(p.x,p.y);face[dragPart].x=ip.x;face[dragPart].y=ip.y;}
});
canvas.addEventListener("pointerup",()=>{if(dragPart)setStatus("顔の位置を調整しました");dragPart=null;painting=false;lastBrushPoint=null;});
canvas.addEventListener("pointerleave",()=>{if(!painting){pointer.canvasX=NaN;pointer.canvasY=NaN;}});

function paintMask(from,to) {
  if(!maskCtx)return;
  const radius=Number(brushSize.value)/view.scale;
  maskCtx.save();
  maskCtx.globalCompositeOperation=toolMode==="erase"?"destination-out":"source-over";
  maskCtx.strokeStyle="white";
  maskCtx.fillStyle="white";
  maskCtx.lineWidth=radius*2;
  maskCtx.lineCap="round";
  maskCtx.beginPath();maskCtx.moveTo(from.x,from.y);maskCtx.lineTo(to.x,to.y);maskCtx.stroke();
  maskCtx.beginPath();maskCtx.arc(to.x,to.y,radius,0,Math.PI*2);maskCtx.fill();
  maskCtx.restore();
  maskDirty=true;
}

function drawBrushCursor() {
  ctx.save();
  ctx.strokeStyle=toolMode==="erase"?"#ff6b56":"#59e19c";
  ctx.fillStyle=toolMode==="erase"?"#ff6b5626":"#59e19c26";
  ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(pointer.canvasX,pointer.canvasY,Number(brushSize.value),0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.restore();
}

document.querySelector("#saveButton").addEventListener("click",()=>{
  if(!photo){setStatus("先に写真を選んでください");return;}
  const guides=showGuides.checked;showGuides.checked=false;
  requestAnimationFrame(()=>{const link=document.createElement("a");link.download="car-face.png";link.href=canvas.toDataURL("image/png");link.click();showGuides.checked=guides;setStatus("PNG画像を保存しました");});
});

document.querySelector("#saveCutoutButton").addEventListener("click",()=>{
  if(!photo){setStatus("先に写真を選んでください");return;}
  updateCutout();
  const link=document.createElement("a");link.download="car-cutout.png";link.href=cutoutCanvas.toDataURL("image/png");link.click();
  setStatus("透明PNGを保存しました");
});

const dialog=document.querySelector("#aboutDialog");
document.querySelector("#aboutButton").addEventListener("click",()=>dialog.showModal());
document.querySelector("#closeAbout").addEventListener("click",()=>dialog.close());
