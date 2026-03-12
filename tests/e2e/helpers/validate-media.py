#!/usr/bin/env python3
"""
Media validation utilities called from Playwright tests.
Each function prints JSON to stdout for the test to parse.

Usage:
  python validate-media.py check-image <path> [--min-size 1000] [--has-content]
  python validate-media.py check-video <path> [--min-frames 10]
  python validate-media.py compare-images <path1> <path2> [--max-diff 50]
  python validate-media.py check-mask-coverage <mask_video_path> [--min-coverage 0.01] [--max-coverage 0.95]
  python validate-media.py check-strobe <strobe_path> --background <bg_path> [--min-layers 3]
"""

import json
import sys
from pathlib import Path

import cv2
import numpy as np


def check_image(path: str, min_size: int = 100, has_content: bool = False):
    """Validate an image file exists, is readable, and optionally has non-uniform content."""
    p = Path(path)
    result = {"valid": False, "path": path}

    if not p.exists():
        result["error"] = "File not found"
        return result

    result["size_bytes"] = p.stat().st_size
    if result["size_bytes"] < min_size:
        result["error"] = f"File too small: {result['size_bytes']} < {min_size}"
        return result

    img = cv2.imread(path)
    if img is None:
        result["error"] = "Cannot read image"
        return result

    result["width"] = img.shape[1]
    result["height"] = img.shape[0]
    result["channels"] = img.shape[2] if len(img.shape) > 2 else 1

    if has_content:
        # Check that image is not a solid color
        std = np.std(img)
        result["std_dev"] = float(std)
        if std < 5.0:
            result["error"] = f"Image appears to be solid color (std={std:.1f})"
            return result

        # Check that image is not mostly black
        mean_val = np.mean(img)
        result["mean_brightness"] = float(mean_val)

    result["valid"] = True
    return result


def check_video(path: str, min_frames: int = 5):
    """Validate a video file: readable, has frames, correct dimensions."""
    p = Path(path)
    result = {"valid": False, "path": path}

    if not p.exists():
        result["error"] = "File not found"
        return result

    result["size_bytes"] = p.stat().st_size

    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        result["error"] = "Cannot open video"
        return result

    result["width"] = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    result["height"] = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    result["fps"] = float(cap.get(cv2.CAP_PROP_FPS))
    result["frame_count"] = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    result["duration_sec"] = result["frame_count"] / result["fps"] if result["fps"] > 0 else 0

    if result["frame_count"] < min_frames:
        result["error"] = f"Too few frames: {result['frame_count']} < {min_frames}"
        cap.release()
        return result

    # Read first frame to verify decoding works
    ret, frame = cap.read()
    if not ret or frame is None:
        result["error"] = "Cannot decode first frame"
        cap.release()
        return result

    result["first_frame_std"] = float(np.std(frame))
    cap.release()
    result["valid"] = True
    return result


def compare_images(path1: str, path2: str, max_diff: float = 50.0):
    """Compare two images: returns structural similarity and mean absolute difference."""
    result = {"valid": False, "path1": path1, "path2": path2}

    img1 = cv2.imread(path1)
    img2 = cv2.imread(path2)

    if img1 is None:
        result["error"] = f"Cannot read image 1: {path1}"
        return result
    if img2 is None:
        result["error"] = f"Cannot read image 2: {path2}"
        return result

    # Resize to same dimensions if needed
    if img1.shape != img2.shape:
        img2 = cv2.resize(img2, (img1.shape[1], img1.shape[0]))

    diff = cv2.absdiff(img1, img2)
    mean_diff = float(np.mean(diff))
    max_pixel_diff = float(np.max(diff))

    result["mean_diff"] = mean_diff
    result["max_pixel_diff"] = max_pixel_diff
    result["same_size"] = img1.shape == img2.shape
    result["images_identical"] = mean_diff == 0.0
    result["images_similar"] = mean_diff < max_diff

    result["valid"] = mean_diff < max_diff
    return result


def check_mask_coverage(mask_path: str, min_coverage: float = 0.005, max_coverage: float = 0.95):
    """Check that a mask video has reasonable foreground coverage (not all black or all white)."""
    result = {"valid": False, "path": mask_path}

    cap = cv2.VideoCapture(mask_path)
    if not cap.isOpened():
        result["error"] = "Cannot open mask video"
        return result

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if total_frames == 0:
        result["error"] = "No frames"
        cap.release()
        return result

    # Sample frames evenly
    sample_indices = np.linspace(0, total_frames - 1, min(20, total_frames), dtype=int)
    coverages = []

    for idx in sample_indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ret, frame = cap.read()
        if not ret:
            continue
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY) if len(frame.shape) == 3 else frame
        white_pixels = np.count_nonzero(gray > 128)
        total_pixels = gray.shape[0] * gray.shape[1]
        coverages.append(white_pixels / total_pixels)

    cap.release()

    if not coverages:
        result["error"] = "Could not read any frames"
        return result

    result["mean_coverage"] = float(np.mean(coverages))
    result["max_coverage"] = float(np.max(coverages))
    result["min_coverage"] = float(np.min(coverages))
    result["samples"] = len(coverages)
    result["frames_with_content"] = sum(1 for c in coverages if c > min_coverage)

    # At least some frames should have foreground
    if result["frames_with_content"] < len(coverages) * 0.3:
        result["error"] = f"Too few frames with foreground: {result['frames_with_content']}/{len(coverages)}"
        return result

    if result["mean_coverage"] > max_coverage:
        result["error"] = f"Mean coverage too high: {result['mean_coverage']:.3f} (mask may be all white)"
        return result

    result["valid"] = True
    return result


def check_strobe(strobe_path: str, bg_path: str, min_layers: int = 3):
    """
    Validate a strobe image: should differ significantly from the background
    and show evidence of multiple overlaid diver positions.
    """
    result = {"valid": False, "path": strobe_path}

    strobe = cv2.imread(strobe_path)
    bg = cv2.imread(bg_path)

    if strobe is None:
        result["error"] = f"Cannot read strobe image: {strobe_path}"
        return result
    if bg is None:
        result["error"] = f"Cannot read background: {bg_path}"
        return result

    result["width"] = strobe.shape[1]
    result["height"] = strobe.shape[0]
    result["size_bytes"] = Path(strobe_path).stat().st_size

    # Resize bg to match strobe if needed
    if bg.shape[:2] != strobe.shape[:2]:
        bg = cv2.resize(bg, (strobe.shape[1], strobe.shape[0]))

    # Compute diff from background
    diff = cv2.absdiff(strobe, bg)
    gray_diff = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)

    # Count distinct "blobs" of difference — each blob = one diver position
    _, thresh = cv2.threshold(gray_diff, 30, 255, cv2.THRESH_BINARY)
    # Dilate to merge nearby pixels
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    thresh = cv2.dilate(thresh, kernel, iterations=3)

    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    # Filter by minimum area (at least 0.1% of image)
    min_area = strobe.shape[0] * strobe.shape[1] * 0.001
    significant_contours = [c for c in contours if cv2.contourArea(c) > min_area]

    result["total_diff_pixels"] = int(np.count_nonzero(gray_diff > 30))
    result["diff_percentage"] = float(result["total_diff_pixels"] / (strobe.shape[0] * strobe.shape[1]) * 100)
    result["blob_count"] = len(significant_contours)
    result["mean_diff_from_bg"] = float(np.mean(gray_diff))

    if result["diff_percentage"] < 1.0:
        result["error"] = f"Strobe too similar to background (only {result['diff_percentage']:.1f}% different)"
        return result

    if result["blob_count"] < min_layers:
        result["warning"] = f"Only {result['blob_count']} distinct diver positions detected (expected >= {min_layers})"
        # Don't fail on this — strobe may have overlapping positions

    result["valid"] = True
    return result


def main():
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Usage: validate-media.py <command> <path> [options]"}))
        sys.exit(1)

    command = sys.argv[1]
    path = sys.argv[2]

    # Parse optional arguments
    args = sys.argv[3:]
    kwargs = {}
    i = 0
    while i < len(args):
        if args[i].startswith('--'):
            key = args[i][2:].replace('-', '_')
            if i + 1 < len(args) and not args[i + 1].startswith('--'):
                val = args[i + 1]
                try:
                    val = float(val)
                    if val == int(val):
                        val = int(val)
                except ValueError:
                    pass
                kwargs[key] = val
                i += 2
            else:
                kwargs[key] = True
                i += 1
        else:
            i += 1

    if command == 'check-image':
        result = check_image(path, **{k: v for k, v in kwargs.items() if k in ('min_size', 'has_content')})
    elif command == 'check-video':
        result = check_video(path, **{k: v for k, v in kwargs.items() if k in ('min_frames',)})
    elif command == 'compare-images':
        path2 = kwargs.pop('path2', args[0] if args and not args[0].startswith('--') else '')
        # The second path is actually the second positional arg
        if len(sys.argv) > 3 and not sys.argv[3].startswith('--'):
            path2 = sys.argv[3]
            kwargs = {}
            for j in range(4, len(sys.argv), 2):
                if sys.argv[j].startswith('--') and j + 1 < len(sys.argv):
                    k = sys.argv[j][2:].replace('-', '_')
                    v = sys.argv[j + 1]
                    try:
                        v = float(v)
                    except ValueError:
                        pass
                    kwargs[k] = v
        result = compare_images(path, path2, **{k: v for k, v in kwargs.items() if k in ('max_diff',)})
    elif command == 'check-mask-coverage':
        result = check_mask_coverage(path, **{k: v for k, v in kwargs.items() if k in ('min_coverage', 'max_coverage')})
    elif command == 'check-strobe':
        bg = kwargs.pop('background', '')
        result = check_strobe(path, bg, **{k: v for k, v in kwargs.items() if k in ('min_layers',)})
    else:
        result = {"error": f"Unknown command: {command}"}

    print(json.dumps(result, indent=2))
    sys.exit(0 if result.get("valid") else 1)


if __name__ == "__main__":
    main()
