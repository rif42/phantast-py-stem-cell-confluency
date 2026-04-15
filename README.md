# PhantastLab

**Desktop application for automated stem cell confluency detection using computer vision.**

Built for biologists working with mesenchymal stem cell microscopy. PhantastLab provides an intuitive interface for image analysis, pipeline construction, and batch processing of microscopy data.

![PhantastLab Screenshot](./docs/screenshot.png)

## Features

- **Image Navigation & Inspection**: Browse directories, view images with adjustable contrast (CLAHE)
- **Pipeline Construction**: Build and configure image processing pipelines with a visual node editor
- **Batch Execution**: Process multiple images with automated analysis
- **Confluency Detection**: Automated stem cell confluency measurement using the PHANTAST algorithm
- **Export & Reporting**: Save results and generate analysis reports

## Tech Stack

- **PyQt6** - Desktop GUI framework
- **OpenCV** - Computer vision and image processing
- **NumPy/SciPy** - Numerical computing
- **scikit-image** - Image processing algorithms

## Installation

### Requirements

- Python 3.9+
- Windows, macOS, or Linux

### Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/phantastlab.git
cd phantastlab

# Install dependencies
pip install -r requirements.txt

# Run the application
python src/main.py
```

### Build (PyInstaller)

```bash
pyinstaller SimplePhantast_Optimized.spec
```

## Usage

1. **Open Image Folder**: Click "Open Folder" to load your microscopy images
2. **Build Pipeline**: Add processing steps (CLAHE, segmentation, analysis) to the pipeline
3. **Run Analysis**: Execute the pipeline on individual images or batch process an entire folder
4. **View Results**: See confluency percentages and area metrics in the results panel

## Architecture

```
src/
├── main.py              # Application entry point
├── ui/                  # PyQt6 widgets (views)
│   ├── main_window.py
│   ├── image_navigation.py
│   ├── image_canvas.py
│   ├── pipeline_view.py
│   └── batch_execution_view.py
├── models/              # Data models and logic
│   ├── image_model.py
│   └── pipeline_model.py
├── controllers/         # Glue between UI and models
│   ├── image_controller.py
│   └── pipeline_controller.py
└── core/                # Image processing algorithms
    ├── steps/
    └── phantast.py
```

## The PHANTAST Algorithm

PhantastLab implements the **PHANTAST** (Phase contrast microscopy ANalysis and Segmentation Tool) algorithm for automated cell confluency detection. This algorithm is specifically designed for phase-contrast microscopy images of adherent cells.

See [PHANTAST Cell Confluency Detection Explained.md](./PHANTAST%20Cell%20Confluency%20Detection%20Explained.md) for detailed algorithm documentation.

## Development

### Running Tests

```bash
pytest tests/ -v
```

### Code Style

```bash
ruff check src/
ruff format src/
```

## Project Structure

```
phantastlab/
├── src/                    # Source code
├── tests/                  # Test suite
├── docs/                   # Documentation
├── requirements.txt        # Runtime dependencies
├── requirements_build.txt  # Build dependencies
└── README.md              # This file
```

## License

[Your License Here]

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Acknowledgments

- PHANTAST algorithm implementation based on [original research]
- Built with PyQt6 and OpenCV
