// PalmLine_V2.js - Kandinsky-inspired Therapy Session Visualization
// Organic, flowing lines with artistic composition and color harmony

let table;
let lines = [];
const CANVAS_W = 800, CANVAS_H = 600;

// Artistic color palettes inspired by Kandinsky
let COLOR_PALETTES;
let FLOW_ZONES;

// Deterministic seed for consistent output
let seed = 42; // Fixed seed for reproducible results

// -------- Organic Line Generation --------
class OrganicLine {
  constructor(rec, groupData) {
    this.id = rec.id;
    this.group = rec.group;
    this.label = rec.label || ''; // Store label for potential future use
    this.intensity = rec.width && rec.width.trim() !== '' ? parseFloat(rec.width) : 0.5; // Default to 0.5 if missing
    this.frequency = parseFloat(rec.length); // discussion frequency
    this.ambivalence = parseFloat(rec.curve); // polarity swings (0=straight, 1=circle)
    this.required = (rec.intersects || "").trim().length ? rec.intersects.split("|").map(s=>s.trim()) : [];
    
    // Use RGB values from CSV directly - ensure proper parsing
    const r = parseInt(rec.colorR) || 128;
    const g = parseInt(rec.colorG) || 128;
    const b = parseInt(rec.colorB) || 128;
    this.baseColor = color(r, g, b);
    
    // Step-based width mapping for clearly visible differences
    let widthCategory;
    if (this.intensity < 0.33) {
      widthCategory = 0; // Thin
    } else if (this.intensity < 0.66) {
      widthCategory = 1; // Medium
    } else {
      widthCategory = 2; // Thick
    }
    this.strokeWeight = [2, 8, 16][widthCategory]; // Clear width categories
    this.opacity = map(this.frequency, 0, 600, 0.4, 0.95);
    
    // Debug: log the actual values to understand the data
    console.log(`Line ${this.id}: group=${this.group}, intensity=${this.intensity}, strokeWeight=${this.strokeWeight}, color=(${r},${g},${b}), required=${this.required.join(',')}`);
    
    // Generate simple curved path with constant curvature
    this.generateSimplePath();
  }
  

  
  generateSimplePath() {
    const zone = FLOW_ZONES[this.group];
    const length = map(this.frequency, 0, 600, 60, 250);
    
    // Generate deterministic random values based on line ID
    const idHash = this.hashCode(this.id);
    const random1 = this.deterministicRandom(idHash);
    const random2 = this.deterministicRandom(idHash + 1);
    const random3 = this.deterministicRandom(idHash + 2);
    
    // Start from zone center with deterministic variation
    this.start = {
      x: zone.center.x + (random1 - 0.5) * zone.radius * 0.6,
      y: zone.center.y + (random2 - 0.5) * zone.radius * 0.6
    };
    
    // Get direction from zone
    const flow = zone.flowDirection(idHash);
    const mag = Math.hypot(flow.dx, flow.dy);
    const unitX = flow.dx / mag;
    const unitY = flow.dy / mag;
    
    // End point based on length and direction
    this.end = {
      x: constrain(this.start.x + unitX * length, 50, CANVAS_W - 50),
      y: constrain(this.start.y + unitY * length, 50, CANVAS_H - 50)
    };
    
    // Generate control point for constant curvature
    this.generateControlPoint();
    
    // Check for self-crossing and adjust if necessary
    this.preventSelfCrossing();
  }
  
  preventSelfCrossing() {
    // Check if the line crosses itself
    if (this.pathPoints && this.pathPoints.length > 3) {
      for (let i = 0; i < this.pathPoints.length - 3; i++) {
        for (let j = i + 2; j < this.pathPoints.length - 1; j++) {
          const a = this.pathPoints[i];
          const b = this.pathPoints[i + 1];
          const c = this.pathPoints[j];
          const d = this.pathPoints[j + 1];
          
          if (segmentsIntersect(a, b, c, d)) {
            // Self-crossing detected - reduce curvature
            this.ambivalence *= 0.5;
            this.generateControlPoint();
            this.preventSelfCrossing(); // Recursive check
            return;
          }
        }
      }
    }
  }
  
  extendForIntersection(targetLine) {
    // Artificially extend this line to reach the target line for required intersection
    const zone = FLOW_ZONES[this.group];
    const flow = zone.flowDirection(this.hashCode(this.id));
    const mag = Math.hypot(flow.dx, flow.dy);
    const unitX = flow.dx / mag;
    const unitY = flow.dy / mag;
    
    // Calculate distance to target line's center
    const targetCenter = {
      x: (targetLine.start.x + targetLine.end.x) / 2,
      y: (targetLine.start.y + targetLine.end.y) / 2
    };
    
    const distanceToTarget = Math.hypot(
      targetCenter.x - this.start.x,
      targetCenter.y - this.start.y
    );
    
    // Extend by 1.5x the distance to ensure intersection
    const extendedLength = distanceToTarget * 1.5;
    
    this.end = {
      x: constrain(this.start.x + unitX * extendedLength, 50, CANVAS_W - 50),
      y: constrain(this.start.y + unitY * extendedLength, 50, CANVAS_H - 50)
    };
    
    // Regenerate path with new end point
    this.generateControlPoint();
    this.preventSelfCrossing();
  }
  
  generateControlPoint() {
    const dx = this.end.x - this.start.x;
    const dy = this.end.y - this.start.y;
    const lineLength = Math.hypot(dx, dy);
    
    if (lineLength < 10) {
      // Very short line - make it straight
      this.controlPoint = {
        x: (this.start.x + this.end.x) / 2,
        y: (this.start.y + this.end.y) / 2
      };
      return;
    }
    
    // Calculate curvature based on ambivalence (0=straight, 1=circle)
    const curvature = this.ambivalence;
    
    if (curvature < 0.1) {
      // Nearly straight line
      this.controlPoint = {
        x: (this.start.x + this.end.x) / 2,
        y: (this.start.y + this.end.y) / 2
      };
    } else {
      // Curved line - calculate perpendicular offset
      const midX = (this.start.x + this.end.x) / 2;
      const midY = (this.start.y + this.end.y) / 2;
      
      // Perpendicular unit vector
      const perpX = -dy / lineLength;
      const perpY = dx / lineLength;
      
      // Offset magnitude based on curvature and line length (85% max)
      const maxOffset = lineLength * 0.85; // Maximum 85% of line length
      const offset = curvature * maxOffset;
      
      // Get default curve direction for this group
      const defaultDirection = this.getGroupDefaultCurveDirection();
      
      // Use default direction unless overridden by intersection constraints
      const curveDirection = this.curveDirectionOverride !== undefined ? 
                           this.curveDirectionOverride : defaultDirection;
      
      this.controlPoint = {
        x: midX + perpX * offset * curveDirection,
        y: midY + perpY * offset * curveDirection
      };
    }
    
    // Generate smooth path points
    this.generateSmoothPath();
  }
  
  getGroupDefaultCurveDirection() {
    // Group-level default curve orientation based on flow direction
    const zone = FLOW_ZONES[this.group];
    const flow = zone.flowDirection(this.hashCode(this.id));
    
    // Determine default curve direction based on group's flow
    if (this.group === "A") { // Red group (top-left)
      return 1; // Default upward curve
    } else if (this.group === "B") { // Blue group (top-right)
      return -1; // Default downward curve
    } else if (this.group === "C") { // Green group (bottom-left)
      return 1; // Default upward curve
    } else {
      // For other groups, determine based on flow direction
      const angle = atan2(flow.dy, flow.dx);
      if (angle > 0 && angle < PI) {
        return 1; // Upward curve for upward flow
      } else {
        return -1; // Downward curve for downward flow
      }
    }
  }
  
  flipCurveDirection() {
    // Invert the curve direction for intersection management
    this.curveDirectionOverride = this.curveDirectionOverride !== undefined ? 
                                 -this.curveDirectionOverride : 
                                 -this.getGroupDefaultCurveDirection();
    this.generateControlPoint();
  }
  
  generateSmoothPath() {
    this.pathPoints = [];
    const steps = 50; // Fewer points for simpler curves
    
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const point = this.getPointOnQuadratic(t);
      this.pathPoints.push(point);
    }
  }
  
  getPointOnQuadratic(t) {
    // Simple quadratic Bezier curve
    const x = (1-t)*(1-t)*this.start.x + 2*(1-t)*t*this.controlPoint.x + t*t*this.end.x;
    const y = (1-t)*(1-t)*this.start.y + 2*(1-t)*t*this.controlPoint.y + t*t*this.end.y;
    return {x, y};
  }
  
  draw() {
    // Draw with constant stroke weight and opacity
    stroke(red(this.baseColor), green(this.baseColor), blue(this.baseColor), this.opacity * 255);
    strokeWeight(this.strokeWeight);
    noFill();
    
    // Draw the curve
    beginShape();
    for (let i = 0; i < this.pathPoints.length; i++) {
      vertex(this.pathPoints[i].x, this.pathPoints[i].y);
    }
    endShape();
  }
  
  adjustForIntersection(otherLine) {
    // Simple adjustment - move control point to encourage intersection
    const midPoint = {
      x: (this.end.x + otherLine.end.x) / 2,
      y: (this.end.y + otherLine.end.y) / 2
    };
    
    // Adjust control point toward the midpoint
    this.controlPoint.x = lerp(this.controlPoint.x, midPoint.x, 0.2);
    this.controlPoint.y = lerp(this.controlPoint.y, midPoint.y, 0.2);
    this.generateSmoothPath();
  }

  // Deterministic random number generator
  deterministicRandom(seed) {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }
  
  // Simple hash function for string IDs
  hashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }
}

// -------- Dynamic Zone Generation --------
function createDynamicZones(groups) {
  const zones = {};
  const groupArray = Array.from(groups);
  const numGroups = groupArray.length;
  
  // Create color palettes for each group
  COLOR_PALETTES = {};
  const baseColors = [
    [color(255, 87, 51), color(255, 189, 51), color(255, 140, 0)], // Warm oranges/yellows
    [color(51, 153, 255), color(102, 204, 255), color(0, 102, 204)], // Cool blues
    [color(102, 204, 102), color(153, 255, 153), color(51, 153, 51)], // Greens
    [color(255, 102, 178), color(255, 153, 204), color(204, 51, 153)], // Pink/magenta
    [color(153, 102, 255), color(204, 153, 255), color(102, 51, 204)], // Purple/violet
    [color(255, 204, 102), color(255, 178, 102), color(204, 153, 51)] // Warm browns
  ];
  
  // Assign colors to groups
  groupArray.forEach((group, index) => {
    COLOR_PALETTES[group] = baseColors[index % baseColors.length];
  });
  
  // Fixed origination zones from canvas edges
  const edgeZones = [
    // Top edge zones
    {center: {x: CANVAS_W * 0.2, y: 20}, radius: 80, name: "top-left"},
    {center: {x: CANVAS_W * 0.8, y: 20}, radius: 80, name: "top-right"},
    // Bottom edge zones
    {center: {x: CANVAS_W * 0.2, y: CANVAS_H - 20}, radius: 80, name: "bottom-left"},
    {center: {x: CANVAS_W * 0.8, y: CANVAS_H - 20}, radius: 80, name: "bottom-right"},
    // Left edge zones
    {center: {x: 20, y: CANVAS_H * 0.3}, radius: 80, name: "left-top"},
    {center: {x: 20, y: CANVAS_H * 0.7}, radius: 80, name: "left-bottom"},
    // Right edge zones
    {center: {x: CANVAS_W - 20, y: CANVAS_H * 0.3}, radius: 80, name: "right-top"},
    {center: {x: CANVAS_W - 20, y: CANVAS_H * 0.7}, radius: 80, name: "right-bottom"}
  ];
  
  // Assign groups to edge zones - ensure consistent mapping
  const groupZoneMapping = {
    'A': 0, // Group A -> top-left
    'B': 1, // Group B -> top-right  
    'C': 2  // Group C -> bottom-left
  };
  
  groupArray.forEach((group) => {
    // Use predefined mapping if available, otherwise fall back to index-based
    const zoneIndex = groupZoneMapping[group] !== undefined ? 
                     groupZoneMapping[group] : 
                     (groupArray.indexOf(group) % edgeZones.length);
    const edgeZone = edgeZones[zoneIndex];
    
    zones[group] = {
      center: edgeZone.center,
      radius: edgeZone.radius,
      flowDirection: (seed) => {
        // Flow direction based on zone position and group-specific directions
        let baseAngle;
        
        if (edgeZone.name.includes("top")) {
          if (edgeZone.name.includes("left")) {
            // Top-left: flow towards bottom-right area
            baseAngle = PI * 0.25; // 45 degrees - down and right
          } else {
            // Top-right: flow towards bottom-center
            baseAngle = PI * 0.6; // 108 degrees - down and slightly left
          }
        } else if (edgeZone.name.includes("bottom")) {
          if (edgeZone.name.includes("left")) {
            // Bottom-left: flow towards top-right area
            baseAngle = -PI * 0.25; // -45 degrees - up and right
          } else {
            // Bottom-right: flow towards top-center
            baseAngle = -PI * 0.5; // -90 degrees - straight up
          }
        } else if (edgeZone.name.includes("left")) {
          // Left zones: flow towards right
          baseAngle = 0; // 0 degrees - straight right
        } else if (edgeZone.name.includes("right")) {
          // Right zones: flow towards left
          baseAngle = PI; // 180 degrees - straight left
        } else {
          baseAngle = 0;
        }
        
        // Add deterministic variation within the zone
        const spread = PI / 6; // 30-degree spread for more controlled flow
        const randomAngle = (Math.sin(seed) * 10000) % 1; // Deterministic random
        const angle = baseAngle + (randomAngle - 0.5) * spread;
        return {dx: cos(angle), dy: sin(angle)};
      }
    };
  });
  
  return zones;
}

// -------- Artistic Background --------
function drawArtisticBackground() {
  // Create subtle gradient background
  for (let y = 0; y < CANVAS_H; y++) {
    const inter = map(y, 0, CANVAS_H, 0, 1);
    const c = lerpColor(color(255, 252, 248), color(248, 245, 240), inter);
    stroke(c);
    line(0, y, CANVAS_W, y);
  }
  
  // Add subtle organic shapes in background
  noStroke();
  for (let i = 0; i < 5; i++) {
    const x = random(CANVAS_W);
    const y = random(CANVAS_H);
    const size = random(50, 150);
    const alpha = random(0.02, 0.05);
    
    fill(200, 220, 255, alpha * 255);
    ellipse(x, y, size, size);
  }
}

// -------- Intersection Detection --------
function linesIntersect(line1, line2) {
  for (let i = 0; i < line1.pathPoints.length - 1; i++) {
    for (let j = 0; j < line2.pathPoints.length - 1; j++) {
      const a = line1.pathPoints[i];
      const b = line1.pathPoints[i + 1];
      const c = line2.pathPoints[j];
      const d = line2.pathPoints[j + 1];
      
      if (segmentsIntersect(a, b, c, d)) {
        return true;
      }
    }
  }
  return false;
}

function segmentsIntersect(a, b, c, d) {
  const det = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (abs(det) < 0.001) return false;
  
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / det;
  const u = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / det;
  
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

// -------- Main Functions --------
function preload() {
  table = loadTable('session1.csv', 'csv', 'header');
}

function setup() {
  createCanvas(CANVAS_W, CANVAS_H);
  pixelDensity(2);
  
  // Load and process data
  const recs = [];
  const groups = new Set();
  
  console.log(`Loading ${table.getRowCount()} rows from CSV...`);
  
  for (let r = 0; r < table.getRowCount(); r++) {
    const tableRow = table.getRow(r);
    const rec = {
      id: tableRow.getString('id'),
      group: tableRow.getString('group'),
      label: tableRow.getString('label') || '', // Handle missing label column gracefully
      width: tableRow.getString('width'),
      length: tableRow.getString('length'),
      curve: tableRow.getString('curve'),
      colorR: tableRow.getString('colorR'),
      colorG: tableRow.getString('colorG'),
      colorB: tableRow.getString('colorB'),
      intersects: tableRow.getString('intersect_ids')
    };
    recs.push(rec);
    groups.add(rec.group);
    console.log(`Row ${r}: id=${rec.id}, group=${rec.group}, width=${rec.width}, length=${rec.length}, curve=${rec.curve}, color=(${rec.colorR},${rec.colorG},${rec.colorB}), intersects=${rec.intersects}`);
  }
  
  console.log(`Found groups: ${Array.from(groups).join(', ')}`);
  
  // Create dynamic zones and color palettes based on actual groups
  FLOW_ZONES = createDynamicZones(groups);
  
  console.log('Zone assignments:');
  Object.keys(FLOW_ZONES).forEach(group => {
    const zone = FLOW_ZONES[group];
    console.log(`Group ${group}: center=(${zone.center.x}, ${zone.center.y}), radius=${zone.radius}`);
  });
  
  // Create organic lines
  for (const rec of recs) {
    lines.push(new OrganicLine(rec));
  }
  
  // Handle intersection constraints with priority-based resolution
  const byId = {};
  lines.forEach(l => byId[l.id] = l);
  
  // Step 1: Prevent forbidden crossings (highest priority)
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const lineA = lines[i];
      const lineB = lines[j];
      
      // Check if these lines should NOT intersect
      const shouldNotIntersect = !lineA.required.includes(lineB.id) && 
                                !lineB.required.includes(lineA.id);
      
      if (shouldNotIntersect && linesIntersect(lineA, lineB)) {
        // Try to resolve by flipping curve direction
        const impactA = lineA.frequency * lineA.strokeWeight;
        const impactB = lineB.frequency * lineB.strokeWeight;
        
        // Flip the line with smaller impact first
        if (impactA <= impactB) {
          lineA.flipCurveDirection();
          if (linesIntersect(lineA, lineB)) {
            lineA.flipCurveDirection(); // Revert if still intersecting
            lineB.flipCurveDirection(); // Try the other line
          }
        } else {
          lineB.flipCurveDirection();
          if (linesIntersect(lineA, lineB)) {
            lineB.flipCurveDirection(); // Revert if still intersecting
            lineA.flipCurveDirection(); // Try the other line
          }
        }
      }
    }
  }
  
  // Step 2: Ensure required crossings (second priority)
  console.log('\nProcessing required intersections:');
  const processedIntersections = new Set(); // Track processed intersections
  
  for (const line of lines) {
    line.required.forEach(reqId => {
      // Create a unique key for this intersection pair (sorted to avoid duplicates)
      const pairKey = [line.id, reqId].sort().join('|');
      
      if (processedIntersections.has(pairKey)) {
        console.log(`Skipping duplicate intersection: ${line.id} ↔ ${reqId}`);
        return; // Skip if already processed
      }
      
      processedIntersections.add(pairKey);
      
      const otherLine = byId[reqId];
      console.log(`Line ${line.id} requires intersection with ${reqId}: ${otherLine ? 'found' : 'NOT FOUND'}`);
      if (otherLine && !linesIntersect(line, otherLine)) {
        console.log(`  -> Creating intersection between ${line.id} and ${reqId}`);
        // Try to create intersection by flipping curve direction first
        const impactLine = line.frequency * line.strokeWeight;
        const impactOther = otherLine.frequency * otherLine.strokeWeight;
        
        // Flip the line with smaller impact first
        if (impactLine <= impactOther) {
          line.flipCurveDirection();
          if (!linesIntersect(line, otherLine)) {
            line.flipCurveDirection(); // Revert if still not intersecting
            otherLine.flipCurveDirection(); // Try the other line
            if (!linesIntersect(line, otherLine)) {
              otherLine.flipCurveDirection(); // Revert
              // If curve flipping didn't work, extend line length
              console.log(`  -> Extending ${line.id} to reach ${reqId}`);
              line.extendForIntersection(otherLine);
            }
          }
        } else {
          otherLine.flipCurveDirection();
          if (!linesIntersect(line, otherLine)) {
            otherLine.flipCurveDirection(); // Revert if still not intersecting
            line.flipCurveDirection(); // Try the other line
            if (!linesIntersect(line, otherLine)) {
              line.flipCurveDirection(); // Revert
              // If curve flipping didn't work, extend line length
              console.log(`  -> Extending ${otherLine.id} to reach ${line.id}`);
              otherLine.extendForIntersection(line);
            }
          }
        }
      }
    });
  }
  
  // Draw everything
  drawArtisticBackground();
  drawLines();
}

function drawLines() {
  // Draw lines in layers for depth
  for (let layer = 0; layer < 3; layer++) {
    lines.forEach(line => {
      if (line.strokeWeight > 8 && layer === 0) line.draw(); // Thick lines first
      else if (line.strokeWeight > 4 && layer === 1) line.draw(); // Medium lines
      else if (line.strokeWeight <= 4 && layer === 2) line.draw(); // Thin lines last
    });
  }
}
