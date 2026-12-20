#!/usr/bin/env python3
"""Standalone Playwright + FFmpeg 45-60s 1080p submission trailer recorder.

Excluded from the production Docker image. Requires:
  pip install playwright && playwright install chromium
  ffmpeg installed on PATH

Usage:
  python3 scripts/record_demo.py --url http://127.0.0.1:8082 --out demo_trailer.mp4
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import tempfile
import time
from pathlib import Path


def record_trailer(url: str, output_mp4: Path, width: int = 1920, height: int = 1080) -> None:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as exc:
        raise SystemExit(
            "playwright is not installed. Run: pip install playwright && playwright install chromium"
        ) from exc

    if shutil.which("ffmpeg") is None:
        raise SystemExit("ffmpeg not found on PATH.")

    with tempfile.TemporaryDirectory(prefix="recall_limit_demo_") as tmp:
        raw_dir = Path(tmp)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(
                viewport={"width": width, "height": height},
                record_video_dir=str(raw_dir),
                record_video_size={"width": width, "height": height},
            )
            page = context.new_page()
            page.goto(url, wait_until="networkidle")
            time.sleep(3.5)

            # Start case
            page.get_by_role("button", name="BEGIN").click()
            time.sleep(3.5)

            # Scene A rewind toward Mental Limit
            for _ in range(15):
                page.keyboard.press("ArrowLeft")
                time.sleep(0.18)
            time.sleep(1.5)

            # Trigger Force Recall overload flash
            page.keyboard.press("f")
            time.sleep(3.2)
            cont = page.get_by_role("button", name="CONTINUE")
            if cont.is_visible():
                cont.click()
            time.sleep(1.5)

            # Switch to Scene B & rewind slightly
            page.keyboard.press("2")
            time.sleep(2.5)
            for _ in range(10):
                page.keyboard.press("ArrowLeft")
                time.sleep(0.16)
            time.sleep(1.5)

            # Switch to Scene C & open Evidence Board
            page.keyboard.press("3")
            time.sleep(2.5)
            page.keyboard.press("e")
            time.sleep(3.0)
            page.keyboard.press("e")
            time.sleep(1.0)

            # Open menu -> Submit Deduction -> Shatter & Reveal -> Truth Replay
            page.get_by_role("button", name="Open scene and investigation menu").click()
            time.sleep(0.6)
            page.get_by_role("button", name="Submit Deduction").click()
            time.sleep(1.0)
            page.get_by_role("button", name="SHATTER & REVEAL").click()
            time.sleep(1.5)
            replay_btn = page.get_by_role("button", name="▷ WATCH 0–100% TRUTH REPLAY")
            if replay_btn.is_visible():
                replay_btn.click()
            time.sleep(8.0)

            context.close()
            browser.close()

        webm_files = list(raw_dir.glob("*.webm"))
        if not webm_files:
            raise SystemExit("Playwright did not produce a .webm recording.")

        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(webm_files[0]),
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                "20",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                str(output_mp4),
            ],
            check=True,
        )
        print(f"Saved trailer: {output_mp4}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Record RECALL LIMIT demo trailer MP4")
    parser.add_argument("--url", default="http://127.0.0.1:8082")
    parser.add_argument("--out", default="demo_trailer.mp4")
    args = parser.parse_args()
    record_trailer(args.url, Path(args.out))
