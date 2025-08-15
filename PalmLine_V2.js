// PalmLine_V2.js - Kandinsky-inspired Therapy Session Visualization
// Simplified version for p5.js IDE compatibility

let table;
let lines = [];
const CANVAS_W = 800, CANVAS_H = 600;
let curvatureRange = { min: 0, max: 1 }; // Will be calculated per CSV
let widthRange = { min: 0, max: 1 }; // Will be calculated per CSV

// Fixed zones for consistent group placement
const FLOW_ZONES = {
  'A': {center: {x: 160, y: 20}, radius: 80, name: "top-left"},
  'B': {center: {x: 640, y: 20}, radius: 80, name: "top-right"},
  'C': {center: {x: 160, y: 580}, radius: 80, name: "bottom-left"}
};

// -------- Organic Line Class --------
class OrganicLine {
  constructor(rec) {
    this.id = rec.id;
    this.group = rec.group;
    this.intensity = rec.width && rec.width.trim() !== '' ? parseFloat(rec.width) : 0.5;
    this.frequency = parseFloat(rec.length);
    this.ambivalence = parseFloat(rec.curve);
    this.required = (rec.intersects || "").trim().length ? rec.intersects.split("|").map(s=>s.trim()) : [];
    
    // Use RGB values from CSV directly
    const r = parseInt(rec.colorR) || 128;
    const g = parseInt(rec.colorG) || 128;
    const b = parseInt(rec.colorB) || 128;
    this.baseColor = color(r, g, b);
    
    // Normalize intensity to 0-1 range based on CSV's actual range
    const normalizedIntensity = map(this.intensity, widthRange.min, widthRange.max, 0, 1);
    
    // Step-based width mapping
    let widthCategory;
    if (normalizedIntensity < 0.33) {
      widthCategory = 0; // Thin
    } else if (normalizedIntensity < 0.66) {
      widthCategory = 1; // Medium
    } else {
      widthCategory = 2; // Thick
    }
    this.strokeWeight = [1.5, 6, 20][widthCategory];
    this.opacity = map(this.frequency, 0, 600, 0.2, 0.475);
    
    // Generate path
    this.generatePath();
  }
  
  generatePath() {
    const zone = FLOW_ZONES[this.group];
    const length = map(this.frequency, 0, 600, 200, 600);
    
    // Deterministic start position
    const idHash = this.hashCode(this.id);
    const random1 = this.deterministicRandom(idHash);
    const random2 = this.deterministicRandom(idHash + 1);
    
    this.start = {
      x: zone.center.x + (random1 - 0.5) * zone.radius * 1.2,
      y: zone.center.y + (random2 - 0.5) * zone.radius * 1.2
    };
    
    // Flow direction based on group
    let baseAngle;
    if (this.group === "A") { // Top-left to bottom-right
      baseAngle = PI * 0.25;
    } else if (this.group === "B") { // Top-right to bottom-center
      baseAngle = PI * 0.6;
    } else if (this.group === "C") { // Bottom-left to top-right
      baseAngle = -PI * 0.25;
    } else {
      baseAngle = 0;
    }
    
    // Add some variation
    const spread = PI / 6;
    const randomAngle = this.deterministicRandom(idHash + 2);
    const angle = baseAngle + (randomAngle - 0.5) * spread;
    
    this.end = {
      x: constrain(this.start.x + cos(angle) * length, 50, CANVAS_W - 50),
      y: constrain(this.start.y + sin(angle) * length, 50, CANVAS_H - 50)
    };
    
    // Generate control point for curve
    this.generateControlPoint();
  }
  
  generateControlPoint() {
    const dx = this.end.x - this.start.x;
    const dy = this.end.y - this.start.y;
    const lineLength = Math.hypot(dx, dy);
    
    if (lineLength < 10) {
      this.controlPoint = {
        x: (this.start.x + this.end.x) / 2,
        y: (this.start.y + this.end.y) / 2
      };
      return;
    }
    
    // Normalize ambivalence to 0-1 range based on CSV's actual range
    const normalizedAmbivalence = map(this.ambivalence, curvatureRange.min, curvatureRange.max, 0, 1);
    
    let curveOffsetMultiplier;
    if (normalizedAmbivalence < 0.33) {
      curveOffsetMultiplier = 0.1; // Small curve
    } else if (normalizedAmbivalence < 0.66) {
      curveOffsetMultiplier = 0.4; // Medium curve
    } else {
      curveOffsetMultiplier = 0.8; // Large curve
    }
    
    if (normalizedAmbivalence < 0.1) {
      curveOffsetMultiplier = 0; // Effectively straight
    }
    
    const midX = (this.start.x + this.end.x) / 2;
    const midY = (this.start.y + this.end.y) / 2;
    
    const perpX = -dy / lineLength;
    const perpY = dx / lineLength;
    
    const offset = lineLength * curveOffsetMultiplier;
      
      // Default curve direction
      const curveDirection = this.group === "B" ? -1 : 1;
      
      this.controlPoint = {
        x: midX + perpX * offset * curveDirection,
        y: midY + perpY * offset * curveDirection
      };
    
    this.generateSmoothPath();
  }
  
  generateSmoothPath() {
    this.pathPoints = [];
    const steps = 30;
    
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const point = this.getPointOnQuadratic(t);
      this.pathPoints.push(point);
    }
  }
  
  getPointOnQuadratic(t) {
    const x = (1-t)*(1-t)*this.start.x + 2*(1-t)*t*this.controlPoint.x + t*t*this.end.x;
    const y = (1-t)*(1-t)*this.start.y + 2*(1-t)*t*this.controlPoint.y + t*t*this.end.y;
    return {x, y};
  }
  
  draw() {
    stroke(red(this.baseColor), green(this.baseColor), blue(this.baseColor), this.opacity * 255);
    strokeWeight(this.strokeWeight);
    noFill();
    
    beginShape();
    for (let i = 0; i < this.pathPoints.length; i++) {
      vertex(this.pathPoints[i].x, this.pathPoints[i].y);
    }
    endShape();
  }
  
  deterministicRandom(seed) {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }
  
  hashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
}

// -------- Background --------
function drawBackground() {
  // Solid background for consistent screenshots
  background(255, 252, 248); // Light cream color
}

// -------- Data Loading --------
function createTestData() {
  console.log('Creating test data...');
  table = new p5.Table();
  table.addColumn('id');
  table.addColumn('group');
  table.addColumn('width');
  table.addColumn('length');
  table.addColumn('curve');
  table.addColumn('colorR');
  table.addColumn('colorG');
  table.addColumn('colorB');
  table.addColumn('intersect_ids');
  
  const data = [
    ['A1', 'A', '0.82', '420', '0.58', '40', '120', '220', 'B1|A2'],
    ['A2', 'A', '0.7', '360', '0.46', '55', '150', '230', 'A1|A3|C1'],
    ['A3', 'A', '0.76', '340', '0.62', '30', '100', '210', 'A2|C2'],
    ['B1', 'B', '0.88', '440', '0.66', '240', '150', '40', 'A1|B2'],
    ['B2', 'B', '0.9', '410', '0.54', '230', '130', '30', 'B1|C2'],
    ['B3', 'B', '0.64', '300', '0.38', '255', '170', '70', ''],
    ['C1', 'C', '0.68', '350', '0.5', '60', '170', '80', 'A2'],
    ['C2', 'C', '0.92', '430', '0.74', '50', '150', '60', 'A3|B2']
  ];
  
  data.forEach(row => {
    const newRow = table.addRow();
    newRow.setString('id', row[0]);
    newRow.setString('group', row[1]);
    newRow.setString('width', row[2]);
    newRow.setString('length', row[3]);
    newRow.setString('curve', row[4]);
    newRow.setString('colorR', row[5]);
    newRow.setString('colorG', row[6]);
    newRow.setString('colorB', row[7]);
    newRow.setString('intersect_ids', row[8]);
  });
  
  console.log('Test data created with', table.getRowCount(), 'rows');
}

// -------- Main Functions --------
function preload() {
  console.log('Starting preload...');
  
  // Try to load the CSV file - you can change this filename
  const csvFileName = 'session1.csv'; // Change this to match your CSV filename
  
  try {
    table = loadTable(csvFileName, 'csv', 'header');
    console.log(`CSV file '${csvFileName}' loaded successfully`);
  } catch (error) {
    console.error(`Error loading CSV file '${csvFileName}':`, error);
    console.log('Creating test data instead...');
    createTestData();
  }
}

function setup() {
  console.log('Starting setup...');
  createCanvas(CANVAS_W, CANVAS_H);
  console.log('Canvas created:', CANVAS_W, 'x', CANVAS_H);
  
  if (!table) {
    console.log('No table found, creating test data...');
    createTestData();
  }
  
  console.log('Processing', table.getRowCount(), 'rows...');
  
  // Calculate curvature and width ranges from CSV data
  let minCurve = Infinity;
  let maxCurve = -Infinity;
  let minWidth = Infinity;
  let maxWidth = -Infinity;
  
  for (let r = 0; r < table.getRowCount(); r++) {
    const tableRow = table.getRow(r);
    const curveValue = parseFloat(tableRow.getString('curve'));
    const widthValue = parseFloat(tableRow.getString('width'));
    
    if (!isNaN(curveValue)) {
      minCurve = Math.min(minCurve, curveValue);
      maxCurve = Math.max(maxCurve, curveValue);
    }
    
    if (!isNaN(widthValue)) {
      minWidth = Math.min(minWidth, widthValue);
      maxWidth = Math.max(maxWidth, widthValue);
    }
  }
  
  curvatureRange = { min: minCurve, max: maxCurve };
  widthRange = { min: minWidth, max: maxWidth };
  console.log('Curvature range:', curvatureRange);
  console.log('Width range:', widthRange);
  
  // Process data
  for (let r = 0; r < table.getRowCount(); r++) {
    const tableRow = table.getRow(r);
    const rec = {
      id: tableRow.getString('id'),
      group: tableRow.getString('group'),
      width: tableRow.getString('width'),
      length: tableRow.getString('length'),
      curve: tableRow.getString('curve'),
      colorR: tableRow.getString('colorR'),
      colorG: tableRow.getString('colorG'),
      colorB: tableRow.getString('colorB'),
      intersects: tableRow.getString('intersect_ids')
    };
    
    console.log(`Creating line ${rec.id} (group ${rec.group})`);
    lines.push(new OrganicLine(rec));
  }
  
  console.log('Created', lines.length, 'lines');
  
  // Draw everything
  drawBackground();
  drawLines();
  console.log('Setup complete!');
}

function drawLines() {
  console.log('Drawing lines...');
  for (let layer = 0; layer < 3; layer++) {
    lines.forEach(line => {
      if (line.strokeWeight > 8 && layer === 0) line.draw();
      else if (line.strokeWeight > 4 && layer === 1) line.draw();
      else if (line.strokeWeight <= 4 && layer === 2) line.draw();
    });
  }
  console.log('Lines drawn!');
}


