#!/usr/bin/env python3
"""
DiveOverlay Preprocessing CLI

Processes raw diving videos into color + mask pairs for the DiveOverlay dashboard.
Supports single-video and two-video modes, with optional homography alignment.

Dependencies: OpenCV (cv2), NumPy
Install: pip install opencv-python numpy

Usage:
  Single video:
    python preprocess.py --video session1.mp4 --background bg.jpg --output ./processed/

  Two videos:
    python preprocess.py --video session1.mp4 --video2 session2.mp4 \
      --background bg.jpg --output ./processed/

  With homography alignment:
    python preprocess.py --video session1.mp4 --video2 session2.mp4 \
      --background bg.jpg --reference-video session1.mp4 --output ./processed/

Options:
  --threshold  Background subtraction threshold (default: 25)
  --dilate     Dilation iterations for mask cleanup (default: 2)
  --blur       Gaussian blur kernel size for mask smoothing (default: 5)
  --scale      Processing scale factor, 0.5 = half-res (default: 1.0)
  --preview    Show preview window during processing
"""

import argparse
import sys
from pathlib import Path

try:
    import cv2
    import numpy as np
except ImportError:
    print("ERROR: OpenCV and NumPy are required.")
    print("Install with: pip install opencv-python numpy")
    sys.exit(1)


def compute_homography(reference_path: str, target_path: str) -> np.ndarray | None:
    """
    Compute homography matrix to align target video to reference video
    using AKAZE feature detection + BFMatcher + RANSAC.
    Focuses on structural pool features, excluding water surface and banners.
    """
    ref_cap = cv2.VideoCapture(reference_path)
    tgt_cap = cv2.VideoCapture(target_path)

    if not ref_cap.isOpened() or not tgt_cap.isOpened():
        print("WARNING: Could not open videos for homography computation")
        ref_cap.release()
        tgt_cap.release()
        return None

    # Read middle frame from each video for better feature detection
    ref_frame_count = int(ref_cap.get(cv2.CAP_PROP_FRAME_COUNT))
    tgt_frame_count = int(tgt_cap.get(cv2.CAP_PROP_FRAME_COUNT))

    ref_cap.set(cv2.CAP_PROP_POS_FRAMES, ref_frame_count // 2)
    tgt_cap.set(cv2.CAP_PROP_POS_FRAMES, tgt_frame_count // 2)

    ret_r, ref_frame = ref_cap.read()
    ret_t, tgt_frame = tgt_cap.read()

    ref_cap.release()
    tgt_cap.release()

    if not ret_r or not ret_t:
        print("WARNING: Could not read frames for homography")
        return None

    h, w = ref_frame.shape[:2]

    # Create structural mask: exclude bottom 15% (water) and top-left corner (banner)
    mask = np.ones((h, w), dtype=np.uint8) * 255
    mask[int(h * 0.85):, :] = 0  # Exclude water surface
    mask[:int(h * 0.15), :int(w * 0.3)] = 0  # Exclude banner area

    # AKAZE feature detection
    akaze = cv2.AKAZE_create()
    kp_r, desc_r = akaze.detectAndCompute(cv2.cvtColor(ref_frame, cv2.COLOR_BGR2GRAY), mask)
    kp_t, desc_t = akaze.detectAndCompute(cv2.cvtColor(tgt_frame, cv2.COLOR_BGR2GRAY), mask)

    if desc_r is None or desc_t is None or len(kp_r) < 4 or len(kp_t) < 4:
        print("WARNING: Not enough features for homography")
        return None

    # BFMatcher with cross-check
    bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
    matches = bf.match(desc_r, desc_t)
    matches = sorted(matches, key=lambda m: m.distance)

    if len(matches) < 10:
        print(f"WARNING: Only {len(matches)} matches found, need at least 10")
        return None

    # Use top 70% of matches
    good_matches = matches[:int(len(matches) * 0.7)]

    src_pts = np.float32([kp_r[m.queryIdx].pt for m in good_matches]).reshape(-1, 1, 2)
    dst_pts = np.float32([kp_t[m.trainIdx].pt for m in good_matches]).reshape(-1, 1, 2)

    H, mask_h = cv2.findHomography(dst_pts, src_pts, cv2.RANSAC, 5.0)

    if H is None:
        print("WARNING: Homography computation failed")
        return None

    inliers = mask_h.ravel().sum()
    print(f"  Homography: {inliers}/{len(good_matches)} inliers, {len(matches)} total matches")
    return H


def process_video(
    video_path: str,
    bg_path: str,
    output_dir: str,
    label: str,
    threshold: int = 25,
    dilate: int = 2,
    blur: int = 5,
    scale: float = 1.0,
    preview: bool = False,
    homography: np.ndarray | None = None,
):
    """
    Process a single video: background subtraction → color + mask outputs.
    Processes frame-by-frame to keep memory usage low.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"ERROR: Cannot open video: {video_path}")
        return False

    bg = cv2.imread(bg_path)
    if bg is None:
        print(f"ERROR: Cannot read background: {bg_path}")
        cap.release()
        return False

    fps = cap.get(cv2.CAP_PROP_FPS)
    orig_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    orig_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    proc_w = int(orig_w * scale)
    proc_h = int(orig_h * scale)

    # Resize background to match processing size
    bg_resized = cv2.resize(bg, (proc_w, proc_h))

    # Output paths
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    color_path = str(out_dir / f"{label}_color.mp4")
    mask_path = str(out_dir / f"{label}_mask.mp4")

    # Video writers — try avc1 first (macOS), fall back to mp4v
    fourcc = cv2.VideoWriter_fourcc(*'avc1')
    color_writer = cv2.VideoWriter(color_path, fourcc, fps, (proc_w, proc_h))
    if not color_writer.isOpened():
        color_writer.release()
        fourcc = cv2.VideoWriter_fourcc(*'mp4v')
        color_writer = cv2.VideoWriter(color_path, fourcc, fps, (proc_w, proc_h))
    mask_writer = cv2.VideoWriter(mask_path, fourcc, fps, (proc_w, proc_h))

    if not color_writer.isOpened() or not mask_writer.isOpened():
        print(f"ERROR: Cannot create output files in {output_dir}")
        cap.release()
        color_writer.release()
        mask_writer.release()
        return False

    # Morphology kernel
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    blur_size = blur if blur % 2 == 1 else blur + 1  # Must be odd

    print(f"  Processing: {video_path}")
    print(f"  Resolution: {orig_w}x{orig_h} → {proc_w}x{proc_h} @ {fps:.1f}fps")
    print(f"  Frames: {total_frames}")
    print(f"  Params: threshold={threshold}, dilate={dilate}, blur={blur_size}")

    frame_num = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break

        # Apply homography if provided
        if homography is not None:
            frame = cv2.warpPerspective(frame, homography, (orig_w, orig_h))

        # Resize for processing
        if scale != 1.0:
            frame = cv2.resize(frame, (proc_w, proc_h))

        # Background subtraction: absolute difference
        diff = cv2.absdiff(frame, bg_resized)
        gray_diff = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)

        # Threshold
        _, mask = cv2.threshold(gray_diff, threshold, 255, cv2.THRESH_BINARY)

        # Morphological cleanup
        if dilate > 0:
            mask = cv2.dilate(mask, kernel, iterations=dilate)
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel, iterations=2)

        # Gaussian blur for soft edges
        if blur_size > 1:
            mask = cv2.GaussianBlur(mask, (blur_size, blur_size), 0)

        # Write color frame
        color_writer.write(frame)

        # Write mask as 3-channel grayscale (video requires 3 channels)
        mask_3ch = cv2.cvtColor(mask, cv2.COLOR_GRAY2BGR)
        mask_writer.write(mask_3ch)

        # Preview
        if preview:
            # Apply mask to frame for preview
            masked = cv2.bitwise_and(frame, frame, mask=mask)
            preview_frame = np.hstack([
                cv2.resize(frame, (proc_w // 2, proc_h // 2)),
                cv2.resize(mask_3ch, (proc_w // 2, proc_h // 2)),
                cv2.resize(masked, (proc_w // 2, proc_h // 2)),
            ])
            cv2.imshow(f'Preview: {label}', preview_frame)
            if cv2.waitKey(1) & 0xFF == ord('q'):
                print("  Preview closed by user")
                break

        frame_num += 1
        if frame_num % 500 == 0:
            pct = (frame_num / total_frames * 100) if total_frames > 0 else 0
            print(f"  Progress: {frame_num}/{total_frames} ({pct:.1f}%)")

    cap.release()
    color_writer.release()
    mask_writer.release()

    if preview:
        cv2.destroyAllWindows()

    print(f"  Done: {frame_num} frames processed")
    print(f"  Output: {color_path}")
    print(f"  Output: {mask_path}")
    return True


def main():
    parser = argparse.ArgumentParser(
        description='DiveOverlay Preprocessing: generate color + mask video pairs from raw diving footage',
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument('--video', required=True, help='Path to first video (session A)')
    parser.add_argument('--video2', help='Path to second video (session B)')
    parser.add_argument('--background', required=True, help='Path to background image')
    parser.add_argument('--output', required=True, help='Output directory')
    parser.add_argument('--reference-video', help='Reference video for homography alignment (video2 will be aligned to this)')
    parser.add_argument('--threshold', type=int, default=25, help='Background subtraction threshold (default: 25)')
    parser.add_argument('--dilate', type=int, default=2, help='Dilation iterations (default: 2)')
    parser.add_argument('--blur', type=int, default=5, help='Gaussian blur kernel size (default: 5)')
    parser.add_argument('--scale', type=float, default=1.0, help='Processing scale factor (default: 1.0)')
    parser.add_argument('--preview', action='store_true', help='Show preview window')

    args = parser.parse_args()

    # Validate inputs
    if not Path(args.video).exists():
        print(f"ERROR: Video not found: {args.video}")
        sys.exit(1)
    if not Path(args.background).exists():
        print(f"ERROR: Background not found: {args.background}")
        sys.exit(1)
    if args.video2 and not Path(args.video2).exists():
        print(f"ERROR: Video2 not found: {args.video2}")
        sys.exit(1)

    out_dir = Path(args.output)
    out_dir.mkdir(parents=True, exist_ok=True)

    print("=" * 60)
    print("DiveOverlay Preprocessor")
    print("=" * 60)

    # Compute homography if reference video specified
    homography = None
    if args.reference_video and args.video2:
        print("\n[1/3] Computing homography alignment...")
        homography = compute_homography(args.reference_video, args.video2)
        if homography is not None:
            print("  Homography computed successfully")
        else:
            print("  Proceeding without homography alignment")

    # Process video A
    video_a_name = Path(args.video).stem
    print(f"\n[{'2' if args.video2 else '1'}/{'3' if args.video2 else '2'}] Processing Video A...")
    success_a = process_video(
        args.video, args.background, args.output, video_a_name,
        threshold=args.threshold, dilate=args.dilate, blur=args.blur,
        scale=args.scale, preview=args.preview,
    )
    if not success_a:
        print("ERROR: Failed to process video A")
        sys.exit(1)

    # Process video B if provided
    if args.video2:
        video_b_name = Path(args.video2).stem
        print(f"\n[3/3] Processing Video B...")
        success_b = process_video(
            args.video2, args.background, args.output, video_b_name,
            threshold=args.threshold, dilate=args.dilate, blur=args.blur,
            scale=args.scale, preview=args.preview, homography=homography,
        )
        if not success_b:
            print("ERROR: Failed to process video B")
            sys.exit(1)

    # Copy background to output (skip if already there)
    import shutil
    bg_dest = out_dir / "background.jpg"
    bg_src = Path(args.background).resolve()
    if bg_src != bg_dest.resolve():
        shutil.copy2(args.background, bg_dest)
        print(f"\nBackground copied to: {bg_dest}")
    else:
        print(f"\nBackground already at: {bg_dest}")

    print("\n" + "=" * 60)
    print("Processing complete!")
    print(f"Output directory: {args.output}")
    print("=" * 60)


if __name__ == '__main__':
    main()
