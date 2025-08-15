// PalmLine_V3.js - Inverted Triangle Therapy Session Visualization
// Kandinsky-inspired with triangular canvas layout

let table;
let lines = [];
const CANVAS_W = 800, CANVAS_H = 600;

// Triangular canvas parameters
const TRIANGLE_TOP_X = CANVAS_W / 2;  // Top vertex
const TRIANGLE_TOP_Y = 50;            // Top vertex
const TRIANGLE_BOTTOM_Y = CANVAS_H - 50;  // Bottom edge
const TRIANGLE_LEFT_X = 100;          // Bottom left corner
const TRIANGLE_RIGHT_X = CANVAS_W - 100;  // Bottom right corner

// Fixed zones for triangular layout
const FLOW_ZONES = {
    'A': {center: {x: TRIANGLE_TOP_X, y: TRIANGLE_TOP_Y}, radius: 60, name: "top-vertex"},
    'B': {center: {x: TRIANGLE_RIGHT_X, y: TRIANGLE_BOTTOM_Y}, radius: 60, name: "bottom-right"},
    'C': {center: {x: TRIANGLE_LEFT_X, y: TRIANGLE_BOTTOM_Y}, radius: 60, name: "bottom-left"}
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
        
        // Step-based width mapping
        let widthCategory;
        if (this.intensity < 0.33) {
            widthCategory = 0; // Thin
        } else if (this.intensity < 0.66) {
            widthCategory = 1; // Medium
        } else {
            widthCategory = 2; // Thick
        }
        this.strokeWeight = [2, 8, 16][widthCategory];
        this.opacity = map(this.frequency, 0, 600, 0.4, 0.95);
        
        // Generate path
        this.generatePath();
    }
    
    generatePath() {
        const zone = FLOW_ZONES[this.group];
        const length = map(this.frequency, 0, 600, 80, 300); // Longer lines for triangle
        
        // Deterministic start position
        const idHash = this.hashCode(this.id);
        const random1 = this.deterministicRandom(idHash);
        const random2 = this.deterministicRandom(idHash + 1);
        
        this.start = {
            x: zone.center.x + (random1 - 0.5) * zone.radius * 0.6,
            y: zone.center.y + (random2 - 0.5) * zone.radius * 0.6
        };
        
        // Flow direction based on group and triangular layout
        let baseAngle;
        if (this.group === "A") { // Blue group - top vertex
            // Flow downward, randomly toward left or right bottom corner
            const randomDirection = this.deterministicRandom(idHash + 3);
            if (randomDirection < 0.5) {
                baseAngle = PI * 0.75; // Toward bottom-left
            } else {
                baseAngle = PI * 0.25; // Toward bottom-right
            }
        } else if (this.group === "B") { // Orange group - bottom-right
            // Flow upward and leftward
            baseAngle = -PI * 0.75; // Toward top-left
        } else if (this.group === "C") { // Green group - bottom-left
            // Flow upward and rightward
            baseAngle = -PI * 0.25; // Toward top-right
        } else {
            baseAngle = 0;
        }
        
        // Add some variation
        const spread = PI / 8; // Tighter spread for triangle
        const randomAngle = this.deterministicRandom(idHash + 2);
        const angle = baseAngle + (randomAngle - 0.5) * spread;
        
        // Calculate end point within triangle bounds
        const endX = this.start.x + cos(angle) * length;
        const endY = this.start.y + sin(angle) * length;
        
        // Constrain to triangle bounds
        this.end = this.constrainToTriangle(endX, endY);
        
        // Generate control point for curve
        this.generateControlPoint();
    }
    
    constrainToTriangle(x, y) {
        // Check if point is inside triangle, if not, constrain it
        const isInside = this.isPointInTriangle(x, y);
        
        if (isInside) {
            return {x: x, y: y};
        }
        
        // If outside, find closest point on triangle boundary
        return this.findClosestTrianglePoint(x, y);
    }
    
    isPointInTriangle(x, y) {
        // Check if point is inside the triangle using barycentric coordinates
        const v0x = TRIANGLE_RIGHT_X - TRIANGLE_LEFT_X;
        const v0y = TRIANGLE_BOTTOM_Y - TRIANGLE_BOTTOM_Y;
        const v1x = TRIANGLE_TOP_X - TRIANGLE_LEFT_X;
        const v1y = TRIANGLE_TOP_Y - TRIANGLE_BOTTOM_Y;
        const v2x = x - TRIANGLE_LEFT_X;
        const v2y = y - TRIANGLE_BOTTOM_Y;
        
        const dot00 = v0x * v0x + v0y * v0y;
        const dot01 = v0x * v1x + v0y * v1y;
        const dot02 = v0x * v2x + v0y * v2y;
        const dot11 = v1x * v1x + v1y * v1y;
        const dot12 = v1x * v2x + v1y * v2y;
        
        const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);
        const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
        const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
        
        return (u >= 0) && (v >= 0) && (u + v <= 1);
    }
    
    findClosestTrianglePoint(x, y) {
        // Find closest point on triangle boundary
        const points = [
            {x: TRIANGLE_TOP_X, y: TRIANGLE_TOP_Y},
            {x: TRIANGLE_LEFT_X, y: TRIANGLE_BOTTOM_Y},
            {x: TRIANGLE_RIGHT_X, y: TRIANGLE_BOTTOM_Y}
        ];
        
        let closest = points[0];
        let minDist = Math.hypot(x - closest.x, y - closest.y);
        
        for (let i = 1; i < points.length; i++) {
            const dist = Math.hypot(x - points[i].x, y - points[i].y);
            if (dist < minDist) {
                minDist = dist;
                closest = points[i];
            }
        }
        
        return closest;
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
        
        const curvature = this.ambivalence;
        if (curvature < 0.1) {
            this.controlPoint = {
                x: (this.start.x + this.end.x) / 2,
                y: (this.start.y + this.end.y) / 2
            };
        } else {
            const midX = (this.start.x + this.end.x) / 2;
            const midY = (this.start.y + this.end.y) / 2;
            
            const perpX = -dy / lineLength;
            const perpY = dx / lineLength;
            
            const maxOffset = lineLength * 0.85;
            const offset = curvature * maxOffset;
            
            // Curve direction based on group
            let curveDirection;
            if (this.group === "A") { // Blue - top
                curveDirection = 1; // Outward curve
            } else if (this.group === "B") { // Orange - bottom-right
                curveDirection = -1; // Inward curve
            } else { // Green - bottom-left
                curveDirection = -1; // Inward curve
            }
            
            this.controlPoint = {
                x: midX + perpX * offset * curveDirection,
                y: midY + perpY * offset * curveDirection
            };
        }
        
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

// -------- Background with Triangle --------
function drawBackground() {
    // Gradient background
    for (let y = 0; y < CANVAS_H; y++) {
        const inter = map(y, 0, CANVAS_H, 0, 1);
        const c = lerpColor(color(255, 252, 248), color(248, 245, 240), inter);
        stroke(c);
        line(0, y, CANVAS_W, y);
    }
    
    // Draw subtle triangle outline
    stroke(200, 200, 200, 30);
    strokeWeight(1);
    noFill();
    triangle(TRIANGLE_TOP_X, TRIANGLE_TOP_Y, 
             TRIANGLE_LEFT_X, TRIANGLE_BOTTOM_Y, 
             TRIANGLE_RIGHT_X, TRIANGLE_BOTTOM_Y);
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

function draw() {
    // Simple test to ensure drawing works
    if (frameCount === 1) {
        console.log('First frame drawn');
        fill(255, 0, 0);
        noStroke();
        ellipse(50, 50, 20, 20);
        console.log('Test circle drawn');
    }
}
