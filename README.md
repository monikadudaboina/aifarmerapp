# 🌱 CropVision AI — Crop & Weed Detection Dashboard

An interactive web dashboard demonstrating a **YOLOv8-based computer vision system** that distinguishes sesame foliage from invasive weeds.

## Features

- **Project Overview** — Dataset stats, preprocessing pipeline, class visualizations
- **Training Simulator** — Live loss curves, mAP progression, hyperparameter controls
- **Model Evaluation** — Precision-Recall curves, confusion matrix, confidence threshold analysis
- **Live Inference** — Click sample images to run simulated detection with bounding boxes

## Tech Stack

- React 18 + Tailwind CSS
- Recharts for interactive charts
- Lucide React icons
- YOLOv8 simulation engine

## Dataset

| Metric | Value |
|--------|-------|
| Original Images | 546 |
| Augmented Dataset | 1,300 |
| Input Resolution | 512×512 px |
| Classes | Crop, Weed |
| mAP@0.5 | **94.7%** |

## Getting Started

```bash
npm install
npm start
```

## Project Structure

```
src/
  App.jsx          # Main dashboard (all 4 tabs)
  index.js         # React entry point
public/
  index.html       # HTML shell with Tailwind CDN
```

---

Built with ❤️ for precision agriculture · YOLOv8 · Transfer Learning · COCO Pretrained Weights
