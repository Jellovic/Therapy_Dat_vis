# Therapy Session Visualization - PalmLine

An artistic, Kandinsky-inspired visualization that transforms therapy session data into expressive organic line art. This project creates a "palm-reading" aesthetic where semantic analysis results are mapped to flowing curved lines with varying properties.

## 🎨 What It Does

This visualization takes CSV data from LLM semantic analysis of therapy transcripts and creates an abstract representation where:

- **Each line** represents a semantic spectrum or theme from the session
- **Line width** = emotional intensity around that theme
- **Line length** = frequency of discussion in the session  
- **Line curvature** = polarity swings (ambivalence/switchbacks)
- **Line color** = thematic grouping (semantically related themes)
- **Line intersections** = relationships between themes discussed together

## 🚀 How to Use

### Quick Start
1. **Clone the repository**
2. **Start the local server:**
   ```bash
   python -m http.server 8000
   ```
3. **Open your browser** to `http://localhost:8000`
4. **Upload your CSV** or use the built-in test data

### CSV Format
Your CSV should have these columns:
```csv
id,group,width,length,curve,colorR,colorG,colorB,intersect_ids
A1,A,0.82,420,0.58,40,120,220,B1|A2
A2,A,0.7,360,0.46,55,150,230,A1|A3|C1
```

- `id`: Unique identifier for each theme
- `group`: Thematic group (A, B, C, etc.)
- `width`: Emotional intensity (0.0-1.0)
- `length`: Frequency in session (0-600 range)
- `curve`: Polarity swings (0.0-1.0)
- `colorR/G/B`: RGB values for line color
- `intersect_ids`: Pipe-separated IDs of lines this should intersect

## ✨ Features

### Dynamic Remapping
- **Width remapping**: Adapts to each CSV's actual range for optimal visual contrast
- **Curvature remapping**: Ensures full visual spectrum usage regardless of data range
- **Step-based differentiation**: Clear thin/medium/thick lines and straight/gentle/dramatic curves

### Visual Design
- **Kandinsky-inspired aesthetic**: Organic, flowing lines
- **Consistent background**: Solid cream color perfect for screenshots
- **Layered drawing**: Thick lines drawn first, thin lines on top
- **Spatial organization**: Each group originates from specific canvas zones
- **Cross-group intersections**: Lines from different themes can intersect

### Technical Features
- **CSV upload**: Drag-and-drop or file picker
- **Error handling**: Graceful fallback to test data
- **Deterministic output**: Same CSV always produces same visualization
- **Responsive design**: Works on different screen sizes

## 🎯 Visual Mapping

### Line Properties
- **Width categories**: [1.5px, 6px, 20px] based on normalized intensity
- **Curvature levels**: [0x, 0.1x, 0.4x, 0.8x] based on normalized ambivalence
- **Opacity**: 20%-47.5% based on frequency
- **Length**: 200-600px based on frequency

### Spatial Layout
- **Group A (Blue)**: Originates top-left, flows down-right
- **Group B (Orange)**: Originates top-right, flows down-center  
- **Group C (Green)**: Originates bottom-left, flows up-right

## 🔧 Technical Details

### Files
- `PalmLine_V2.js`: Main p5.js visualization code
- `index.html`: Web interface with CSV upload
- `session1.csv`: Example data file
- `PalmLine_V1.js`: Original version (archived)

### Dependencies
- p5.js (loaded via CDN)
- No other external dependencies

### Browser Compatibility
- Modern browsers with ES6 support
- Tested on Chrome, Firefox, Safari

## 📊 Example Output

The visualization creates an abstract composition where:
- Lines flow organically across the canvas
- Color groups cluster in their designated zones
- Intersections show thematic relationships
- Line properties encode session characteristics
- Overall aesthetic resembles palm reading or abstract art

## 🎨 Artistic Philosophy

This project bridges data visualization and abstract art, creating a therapeutic tool that:
- Preserves the emotional nuance of therapy sessions
- Provides an intuitive visual language for complex data
- Maintains privacy while revealing patterns
- Creates beautiful, meaningful representations

## 🤝 Contributing

Feel free to:
- Submit issues for bugs or feature requests
- Fork and experiment with different visual styles
- Adapt the code for other types of semantic data
- Share your visualizations and insights

## 📝 License

Open source - feel free to use and modify for your own projects!

---

*Created for transforming therapy session insights into beautiful, meaningful visual art.*
