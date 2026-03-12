#!/usr/bin/env python3
"""
Prepare test fixtures: resize background to match video dimensions,
then run the preprocessing pipeline to generate color+mask pairs.

Outputs everything to tests/e2e/fixtures-processed/
"""

import sys
import shutil
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
FIXTURES = ROOT / "fixtures"
OUTPUT = ROOT / "tests" / "e2e" / "fixtures-processed"
PREPROCESS = ROOT / "tools" / "preprocess.py"

VIDEO_A = FIXTURES / "IMG_7138.MOV"
VIDEO_B = FIXTURES / "IMG_7138 2.MOV"
BG_RAW = FIXTURES / "Afficher les photos récentes.png"


def resize_background():
    """Resize background image to match video dimensions (1080x1920)."""
    bg = cv2.imread(str(BG_RAW))
    if bg is None:
        print(f"ERROR: Cannot read background: {BG_RAW}")
        sys.exit(1)

    # Get target size from video A
    cap = cv2.VideoCapture(str(VIDEO_A))
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()

    print(f"Resizing background from {bg.shape[1]}x{bg.shape[0]} to {w}x{h}")
    bg_resized = cv2.resize(bg, (w, h), interpolation=cv2.INTER_AREA)

    OUTPUT.mkdir(parents=True, exist_ok=True)
    out_path = OUTPUT / "background.jpg"
    cv2.imwrite(str(out_path), bg_resized, [cv2.IMWRITE_JPEG_QUALITY, 95])
    print(f"Saved: {out_path}")
    return out_path


def run_preprocess(bg_path: Path):
    """Run the preprocessing pipeline on both videos."""
    import subprocess

    cmd = [
        sys.executable, str(PREPROCESS),
        "--video", str(VIDEO_A),
        "--video2", str(VIDEO_B),
        "--background", str(bg_path),
        "--output", str(OUTPUT),
        "--threshold", "30",
        "--dilate", "2",
        "--blur", "7",
        "--scale", "1.0",
    ]

    print(f"\nRunning: {' '.join(cmd)}")
    result = subprocess.run(cmd, capture_output=False, text=True)

    if result.returncode != 0:
        print(f"ERROR: Preprocessing failed with code {result.returncode}")
        sys.exit(1)

    print("\nPreprocessing complete!")


def validate_outputs():
    """Validate that all expected output files exist and are valid."""
    expected = [
        "background.jpg",
        "IMG_7138_color.mp4",
        "IMG_7138_mask.mp4",
        "IMG_7138 2_color.mp4",
        "IMG_7138 2_mask.mp4",
    ]

    print("\n--- Output Validation ---")
    all_ok = True
    for name in expected:
        path = OUTPUT / name
        if not path.exists():
            print(f"  MISSING: {name}")
            all_ok = False
            continue

        size = path.stat().st_size
        if size == 0:
            print(f"  EMPTY: {name}")
            all_ok = False
            continue

        # Validate videos
        if name.endswith('.mp4'):
            cap = cv2.VideoCapture(str(path))
            if not cap.isOpened():
                print(f"  CORRUPT: {name} (cannot open)")
                all_ok = False
                cap.release()
                continue
            frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            fps = cap.get(cv2.CAP_PROP_FPS)
            cap.release()
            print(f"  OK: {name} ({w}x{h}, {frames} frames, {fps:.0f}fps, {size/1024:.0f}KB)")
        else:
            img = cv2.imread(str(path))
            if img is None:
                print(f"  CORRUPT: {name} (cannot read)")
                all_ok = False
                continue
            print(f"  OK: {name} ({img.shape[1]}x{img.shape[0]}, {size/1024:.0f}KB)")

    if not all_ok:
        print("\nSome outputs are missing or invalid!")
        sys.exit(1)

    print("\nAll outputs valid!")


if __name__ == "__main__":
    print("=" * 60)
    print("Preparing test fixtures")
    print("=" * 60)

    bg_path = resize_background()
    run_preprocess(bg_path)
    validate_outputs()

    print("\n" + "=" * 60)
    print("Fixtures ready at:", OUTPUT)
    print("=" * 60)
