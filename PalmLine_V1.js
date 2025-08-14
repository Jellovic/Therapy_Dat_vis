// Palm Reading — Session CSV Renderer (600x600)
// - Deterministic layout (randomSeed)
// - Group C start-point spread (deterministic, perpendicular offset)
// - Distinct stroke weights via min/max remap + gamma

let table;
let lines = [];
const CANVAS_W = 600, CANVAS_H = 600;

// Group anchor zones and travel directions
const GROUP_CONF = {
  "A": { // Process polarities
    startZone: () => {
      let x = random(40, 80);
      let y = random(80, CANVAS_H - 80);
      return {x, y};
    },
    dir: () => ({dx: 1, dy: random(-0.15, 0.15)}), // generally rightward
    bulgeSign: +1
  },
  "B": { // Validation polarities
    startZone: () => {
      let x = random(100, CANVAS_W - 100);
      let y = random(CANVAS_H - 80, CANVAS_H - 40);
      return {x, y};
    },
    dir: () => ({dx: random(-0.2, 0.2), dy: -1}), // generally upward
    bulgeSign: +1
  },
  "C": { // Style/Control polarities
    startZone: () => {
      let x = random(CANVAS_W - 140, CANVAS_W - 60);
      let y = random(60, 140);
      return {x, y};
    },
    dir: () => ({dx: -0.9, dy: 0.7}), // down-left diagonal
    bulgeSign: -1
  }
};

// -------- Helpers --------
function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

function makeEndpoints(group, length, startOpt){
  const {startZone, dir} = GROUP_CONF[group];
  let start = startOpt || startZone();
  let d = dir();
  let mag = Math.hypot(d.dx, d.dy);
  let ux = d.dx / mag, uy = d.dy / mag;
  let end = {
    x: clamp(start.x + ux * length, 20, CANVAS_W - 20),
    y: clamp(start.y + uy * length, 20, CANVAS_H - 20)
  };
  return {start, end, ux, uy};
}

function quadControlForBulge(p1, p2, curveMag, bulgeSign){
  let dx = p2.x - p1.x, dy = p2.y - p1.y;
  let segLen = Math.hypot(dx, dy);
  if (segLen < 1e-6) segLen = 1e-6;
  let nx = -dy / segLen, ny = dx / segLen; // unit normal
  let mx = (p1.x + p2.x) * 0.5;
  let my = (p1.y + p2.y) * 0.5;
  let cx = mx + nx * curveMag * bulgeSign;
  let cy = my + ny * curveMag * bulgeSign;
  return {x: cx, y: cy};
}

function sampleQuadratic(p0, p1, p2, n=80){
  let pts = [];
  for(let i=0;i<=n;i++){
    let t = i/n;
    let x = (1-t)*(1-t)*p0.x + 2*(1-t)*t*p1.x + t*t*p2.x;
    let y = (1-t)*(1-t)*p0.y + 2*(1-t)*t*p1.y + t*t*p2.y;
    pts.push({x,y});
  }
  return pts;
}

function segIntersects(a,b,c,d){
  function cross(p,q,r){ return (q.x-p.x)*(r.y-p.y) - (q.y-p.y)*(r.x-p.x); }
  function onSeg(p,q,r){
    return Math.min(p.x,r.x) <= q.x && q.x <= Math.max(p.x,r.x) &&
           Math.min(p.y,r.y) <= q.y && q.y <= Math.max(p.y,r.y);
  }
  let o1 = Math.sign(cross(a,b,c));
  let o2 = Math.sign(cross(a,b,d));
  let o3 = Math.sign(cross(c,d,a));
  let o4 = Math.sign(cross(c,d,b));
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSeg(a,c,b)) return true;
  if (o2 === 0 && onSeg(a,d,b)) return true;
  if (o3 === 0 && onSeg(c,a,d)) return true;
  if (o4 === 0 && onSeg(c,b,d)) return true;
  return false;
}

function polylinesIntersect(poly1, poly2){
  for(let i=0;i<poly1.length-1;i++){
    for(let j=0;j<poly2.length-1;j++){
      if (segIntersects(poly1[i], poly1[i+1], poly2[j], poly2[j+1])) return true;
    }
  }
  return false;
}

// Simple deterministic hash -> [0,1]
function hash01(str){
  let h = 2166136261 >>> 0; // FNV-1a base
  for (let i=0;i<str.length;i++){
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // scramble & normalize
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967295;
}

// -------- Data model --------
class PalmLine {
  constructor(rec, widthMap){
    this.id = rec.id;
    this.group = rec.group;
    this.label = rec.label;
    this.wRaw = parseFloat(rec.width);                // raw 0..1
    this.len = clamp(parseFloat(rec.length), 20, 560);// pixels
    this.curve = parseFloat(rec.curve);               // 0..1
    this.col = color(int(rec.r), int(rec.g), int(rec.b));
    this.required = (rec.intersects || "").trim().length ? rec.intersects.split("|").map(s=>s.trim()) : [];

    // ---- stroke weight mapping with min/max + gamma ----
    let t;
    if (widthMap.max > widthMap.min){
      t = (this.wRaw - widthMap.min) / (widthMap.max - widthMap.min);
      t = constrain(t, 0, 1);
    } else {
      t = 0.5; // all equal -> neutral thickness
    }
    const gamma = 0.7;
    const tGamma = Math.pow(t, gamma);
    this.strokeW = lerp(2.0, 14.0, tGamma); // 2..14 px

    // ---- curvature magnitude (stronger separation) ----
    this.curveMag = Math.pow(this.curve, 0.6) * (this.len * 0.45);

    // ---- anchors, with Group C deterministic perpendicular offset ----
    // first compute nominal endpoints and direction
    let {start, end, ux, uy} = makeEndpoints(this.group, this.len);

    if (this.group === "C"){
      // perpendicular unit to travel direction
      let nx = -uy, ny = ux;
      // stable offset from id in [-1..1], scaled
      const a = hash01(this.id) * 2 - 1;          // -1..1
      const spread = 18 + 12 * Math.abs(a);       // 18..30 px (vary magnitude a bit)
      const sx = start.x + nx * spread * Math.sign(a || 1);
      const sy = start.y + ny * spread * Math.sign(a || 1);
      // recompute endpoints from the shifted start to keep direction/length consistent
      ({start, end, ux, uy} = makeEndpoints(this.group, this.len, {x:sx, y:sy}));
    }

    this.p0 = start;
    this.p2 = end;
    this.bulgeSign = GROUP_CONF[this.group].bulgeSign;

    this.recompute();
  }

  recompute(){
    this.p1 = quadControlForBulge(this.p0, this.p2, this.curveMag, this.bulgeSign);
    this.samples = sampleQuadratic(this.p0, this.p1, this.p2, 100);
  }

  flipBulge(){
    this.bulgeSign *= -1;
    this.recompute();
  }
}

function preload(){
  table = loadTable('session1.csv', 'csv', 'header');
}

function setup(){
  createCanvas(CANVAS_W, CANVAS_H);
  pixelDensity(2);
  noFill();
  randomSeed(12345); // deterministic layout

  // ---- first pass: read rows + collect width stats ----
  const recs = [];
  let wMin = Infinity, wMax = -Infinity;
  for (let r=0; r<table.getRowCount(); r++){
    const row = table.getRow(r);
    const rec = {
      id: row.getString('id'),
      group: row.getString('group'),
      label: row.getString('label'),
      width: row.getString('width'),
      length: row.getString('length'),
      curve: row.getString('curve'),
      r: row.getString('colorR'),
      g: row.getString('colorG'),
      b: row.getString('colorB'),
      intersects: row.getString('intersect_ids')
    };
    recs.push(rec);
    const wv = parseFloat(rec.width);
    if (!isNaN(wv)){ wMin = Math.min(wMin, wv); wMax = Math.max(wMax, wv); }
  }
  const widthMap = {min: isFinite(wMin)?wMin:0, max: isFinite(wMax)?wMax:1};

  // ---- second pass: build line objects ----
  for (const rec of recs){
    lines.push(new PalmLine(rec, widthMap));
  }

  // Build fast lookup
  const byId = {};
  lines.forEach(l => byId[l.id] = l);

  // ---- Ensure required intersections (flip bulge minimally) ----
  for (let i=0; i<lines.length; i++){
    const L = lines[i];
    L.required.forEach(reqId => {
      const R = byId[reqId];
      if (!R) return;
      if (L.id > R.id) return; // handle pair once

      let intersects = polylinesIntersect(L.samples, R.samples);
      if (!intersects){
        const impactL = L.len * L.strokeW;
        const impactR = R.len * R.strokeW;
        const first = impactL <= impactR ? L : R;
        const second = first === L ? R : L;

        first.flipBulge();
        intersects = polylinesIntersect(L.samples, R.samples);
        if (!intersects){
          second.flipBulge();
          intersects = polylinesIntersect(L.samples, R.samples);
          if (!intersects){
            second.flipBulge();
            first.flipBulge();
          }
        }
      }
    });
  }

  // ---- Reduce spurious intersections (not guaranteed elimination) ----
  for (let i=0;i<lines.length;i++){
    for (let j=i+1;j<lines.length;j++){
      const A = lines[i], B = lines[j];
      const needed = A.required.includes(B.id) || B.required.includes(A.id);
      if (needed) continue;

      if (polylinesIntersect(A.samples, B.samples)){
        const impactA = A.len * A.strokeW;
        const impactB = B.len * B.strokeW;
        const small = impactA <= impactB ? A : B;

        small.flipBulge();
        if (polylinesIntersect(A.samples, B.samples)){
          small.flipBulge(); // revert if still intersecting
        }
      }
    }
  }

  background(248);
  drawLines();
}

function drawLines(){
  noFill();
  lines.forEach(L => {
    stroke(L.col);
    strokeWeight(L.strokeW);
    beginShape();
    vertex(L.p0.x, L.p0.y);
    quadraticVertex(L.p1.x, L.p1.y, L.p2.x, L.p2.y);
    endShape();
  });
}
