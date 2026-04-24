#!/usr/bin/env python3
"""Cut pikachu sprite sheets into individual frames for animation engine."""

from pathlib import Path
from PIL import Image

BASE = Path(__file__).resolve().parent.parent
REF_DIR = BASE / "assets" / "sprites" / "reference"
OUT_DIR = BASE / "assets" / "sprites" / "frames"
TARGET = 128  # @2x, displays as 64x64


def cut_grid(img: Image.Image, rows: int, cols: int) -> list[Image.Image]:
    """Cut image into grid cells, crop to square, resize to TARGET."""
    w, h = img.size
    cw, ch = w // cols, h // rows
    cells = []
    for r in range(rows):
        for c in range(cols):
            box = (c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)
            cell = img.crop(box)
            # crop to square (center)
            side = min(cw, ch)
            ox, oy = (cw - side) // 2, (ch - side) // 2
            cell = cell.crop((ox, oy, ox + side, oy + side))
            # ensure RGBA
            cell = cell.convert("RGBA")
            cell = cell.resize((TARGET, TARGET), Image.LANCZOS)
            cells.append(cell)
    return cells


def save(frame: Image.Image, subdir: str, name: str):
    d = OUT_DIR / subdir
    d.mkdir(parents=True, exist_ok=True)
    frame.save(d / name, "PNG")


def shift(img: Image.Image, dx: int, dy: int) -> Image.Image:
    """Shift image content by (dx, dy) pixels on transparent canvas."""
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.paste(img, (dx, dy))
    return out


def slight_scale(img: Image.Image, factor: float) -> Image.Image:
    """Scale image slightly and center on same-size canvas."""
    w, h = img.size
    nw, nh = int(w * factor), int(h * factor)
    scaled = img.resize((nw, nh), Image.LANCZOS)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(scaled, ((w - nw) // 2, (h - nh) // 2))
    return out


def main():
    count = 0
    summary = {}

    # --- Sheet 1: 2x2 ---
    img = Image.open(REF_DIR / "pikachu_sprites_sheet.png")
    cells = cut_grid(img, 2, 2)
    idle_base, happy_base, thinking_base, sleepy_base = cells

    # idle: 4-frame breathing
    for i, f in enumerate([idle_base, shift(idle_base, 0, -1), idle_base, shift(idle_base, 0, 1)]):
        save(f, "idle", f"idle_{i+1:02d}.png"); count += 1
    summary["idle"] = 4

    # happy: 2-frame bounce
    for i, f in enumerate([happy_base, shift(happy_base, 0, -3)]):
        save(f, "happy", f"happy_{i+1:02d}.png"); count += 1
    summary["happy"] = 2

    # thinking: 1 frame
    save(thinking_base, "thinking", "thinking_01.png"); count += 1
    summary["thinking"] = 1

    # sleepy: 1 frame
    save(sleepy_base, "sleepy", "sleepy_01.png"); count += 1
    summary["sleepy"] = 1

    # --- Sheet 2: 2x2 ---
    img2 = Image.open(REF_DIR / "pikachu_sprites_sheet_2.png")
    cells2 = cut_grid(img2, 2, 2)
    walk_base, speaking_base, confused_base, run_base = cells2

    # walk: 2-frame left/right foot
    for i, f in enumerate([walk_base, walk_base.transpose(Image.FLIP_LEFT_RIGHT)]):
        save(f, "walk", f"walk_{i+1:02d}.png"); count += 1
    summary["walk"] = 2

    # speaking: 2-frame mouth open/close
    for i, f in enumerate([speaking_base, slight_scale(speaking_base, 1.03)]):
        save(f, "speaking", f"speaking_{i+1:02d}.png"); count += 1
    summary["speaking"] = 2

    # confused: 1 frame
    save(confused_base, "confused", "confused_01.png"); count += 1
    summary["confused"] = 1

    # run: 1 frame
    save(run_base, "run", "run_01.png"); count += 1
    summary["run"] = 1

    # --- Hatch: 2x3 (2 rows, 3 cols) ---
    img3 = Image.open(REF_DIR / "pikachu_hatch_sequence.png")
    cells3 = cut_grid(img3, 2, 3)
    for i, cell in enumerate(cells3):
        save(cell, "hatch", f"hatch_{i+1:02d}.png"); count += 1
    summary["hatch"] = 6

    # --- Sheet 3: 2x2 ---
    img4 = Image.open(REF_DIR / "pikachu_sprites_sheet_3.png")
    cells4 = cut_grid(img4, 2, 2)
    chase_base, point_base, listen_base, sit_dock = cells4

    save(chase_base, "chase_butterfly", "chase_butterfly_01.png"); count += 1
    summary["chase_butterfly"] = 1

    save(point_base, "point", "point_01.png"); count += 1
    summary["point"] = 1

    save(listen_base, "listen", "listen_01.png"); count += 1
    summary["listen"] = 1

    # sit_dock as idle variant
    save(sit_dock, "idle", "idle_05.png"); count += 1
    summary["idle"] = summary.get("idle", 0) + 1  # now 5

    print(f"\n✅ Done! Generated {count} frames total.\n")
    for k, v in sorted(summary.items()):
        print(f"  {k:20s} → {v} frame(s)")
    print()


if __name__ == "__main__":
    main()
