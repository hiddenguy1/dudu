#!/usr/bin/env python3
"""Generate Pikachu pixel-art sprite animations using Pillow."""

import os
import shutil
import math
from PIL import Image, ImageDraw

# --- Palette ---
YELLOW = (245, 212, 66)       # #F5D442 body
BLUSH = (232, 93, 117)        # #E85D75 cheek blush
EYE = (45, 45, 45)            # #2D2D2D eyes
OUTLINE = (26, 26, 26)        # #1A1A1A outline / ear tips
MOUTH = (192, 57, 43)         # #C0392B mouth
WHITE = (255, 255, 255)       # highlight
BROWN = (139, 90, 43)         # tail root
DARK_YELLOW = (200, 170, 50)  # shadow / darker yellow
EGG_WHITE = (240, 235, 220)   # egg shell
EGG_CRACK = (180, 170, 150)   # egg crack lines
STAR_COLOR = (255, 223, 100)  # star / sparkle
QM_COLOR = (100, 100, 200)    # question mark

SPRITES_DIR = "/Users/duguangjin/Projects/harness_engineering/dudu/assets/sprites"


def new_frame():
    """Create a blank 64x64 RGBA image."""
    return Image.new("RGBA", (64, 64), (0, 0, 0, 0))


# ─── Basic Pikachu drawing helpers ───

def draw_body(draw, cx=32, cy=38, w=22, h=18):
    """Draw the yellow elliptical body with outline."""
    draw.ellipse([cx - w // 2 - 1, cy - h // 2 - 1, cx + w // 2 + 1, cy + h // 2 + 1], fill=OUTLINE)
    draw.ellipse([cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2], fill=YELLOW)


def draw_ears(draw, cx=32, cy=38, left_angle=0, right_angle=0):
    """Draw two long ears with black tips."""
    # Left ear
    lx, ly = cx - 8 + left_angle, cy - 18
    draw.polygon([(lx, ly), (lx - 5, ly - 16), (lx + 4, ly - 2)], fill=YELLOW, outline=OUTLINE)
    draw.polygon([(lx - 4, ly - 14), (lx - 5, ly - 16), (lx - 2, ly - 12)], fill=OUTLINE)
    # Right ear
    rx, ry = cx + 8 + right_angle, cy - 18
    draw.polygon([(rx, ry), (rx + 5, ry - 16), (rx - 4, ry - 2)], fill=YELLOW, outline=OUTLINE)
    draw.polygon([(rx + 4, ry - 14), (rx + 5, ry - 16), (rx + 2, ry - 12)], fill=OUTLINE)


def draw_eyes(draw, cx=32, cy=38, closed=False, happy=False):
    """Draw eyes. closed=flat line, happy=curved smile eyes."""
    lx, ly = cx - 6, cy - 5
    rx, ry = cx + 5, cy - 5
    if closed:
        draw.line([(lx - 1, ly), (lx + 2, ly)], fill=EYE, width=1)
        draw.line([(rx - 1, ry), (rx + 2, ry)], fill=EYE, width=1)
    elif happy:
        draw.arc([lx - 2, ly - 2, lx + 3, ly + 2], 0, 180, fill=EYE, width=1)
        draw.arc([rx - 2, ry - 2, rx + 3, ry + 2], 0, 180, fill=EYE, width=1)
    else:
        draw.ellipse([lx - 1, ly - 2, lx + 2, ly + 2], fill=EYE)
        draw.ellipse([rx - 1, ry - 2, rx + 2, ry + 2], fill=EYE)
        # White highlight
        draw.point((lx, ly - 1), fill=WHITE)
        draw.point((rx, ry - 1), fill=WHITE)


def draw_blush(draw, cx=32, cy=38, size=3):
    """Draw red cheek blush circles."""
    lx, ly = cx - 10, cy
    rx, ry = cx + 9, cy
    draw.ellipse([lx - size, ly - size + 1, lx + size, ly + size + 1], fill=BLUSH)
    draw.ellipse([rx - size, ry - size + 1, rx + size, ry + size + 1], fill=BLUSH)


def draw_mouth(draw, cx=32, cy=38, open_mouth=False, smile=False):
    """Draw mouth."""
    mx, my = cx, cy + 3
    if open_mouth:
        draw.ellipse([mx - 2, my - 1, mx + 2, my + 3], fill=MOUTH)
    elif smile:
        draw.arc([mx - 3, my - 2, mx + 3, my + 2], 0, 180, fill=MOUTH, width=1)
    else:
        draw.line([(mx - 2, my), (mx + 2, my)], fill=MOUTH, width=1)


def draw_feet(draw, cx=32, cy=38, left_off=0, right_off=0):
    """Draw two small feet."""
    ly = cy + 9 + left_off
    ry = cy + 9 + right_off
    draw.ellipse([cx - 7, ly, cx - 2, ly + 3], fill=YELLOW, outline=OUTLINE)
    draw.ellipse([cx + 1, ry, cx + 6, ry + 3], fill=YELLOW, outline=OUTLINE)


def draw_arms(draw, cx=32, cy=38, left_up=False, right_up=False):
    """Draw small arms."""
    la_y = cy - 2 if left_up else cy + 2
    ra_y = cy - 2 if right_up else cy + 2
    draw.ellipse([cx - 13, la_y, cx - 10, la_y + 4], fill=YELLOW, outline=OUTLINE)
    draw.ellipse([cx + 9, ra_y, cx + 12, ra_y + 4], fill=YELLOW, outline=OUTLINE)


def draw_tail(draw, cx=32, cy=38, angle=0):
    """Draw lightning-bolt tail."""
    tx = cx + 12
    ty = cy - 4 + angle
    points = [
        (tx, ty),
        (tx + 6, ty - 8),
        (tx + 3, ty - 5),
        (tx + 9, ty - 14),
        (tx + 5, ty - 8),
        (tx + 8, ty - 11),
        (tx + 2, ty - 2),
    ]
    draw.polygon(points, fill=YELLOW, outline=OUTLINE)
    # Brown root
    draw.line([(tx, ty), (tx + 2, ty - 2)], fill=BROWN, width=2)


def draw_full_pikachu(draw, cx=32, cy=38, ear_l=0, ear_r=0, tail_angle=0,
                       eyes_closed=False, eyes_happy=False, mouth_open=False,
                       mouth_smile=False, blush_size=3, left_foot=0, right_foot=0,
                       left_arm_up=False, right_arm_up=False):
    """Draw a complete Pikachu with all configurable parts."""
    draw_tail(draw, cx, cy, tail_angle)
    draw_body(draw, cx, cy)
    draw_ears(draw, cx, cy, ear_l, ear_r)
    draw_eyes(draw, cx, cy, closed=eyes_closed, happy=eyes_happy)
    draw_blush(draw, cx, cy, size=blush_size)
    draw_mouth(draw, cx, cy, open_mouth=mouth_open, smile=mouth_smile)
    draw_feet(draw, cx, cy, left_foot, right_foot)
    draw_arms(draw, cx, cy, left_arm_up, right_arm_up)


# ─── Animation generators ───

def save(img, directory, name, index):
    os.makedirs(os.path.join(SPRITES_DIR, directory), exist_ok=True)
    path = os.path.join(SPRITES_DIR, directory, f"{name}_{index:02d}.png")
    img.save(path)
    return path


def gen_idle():
    """Idle: 6 frames, tail sway + ear twitch."""
    frames = []
    tail_offsets = [0, 1, 2, 1, 0, -1]
    ear_tweaks = [0, 0, 1, 0, 0, -1]
    for i in range(6):
        img = new_frame()
        d = ImageDraw.Draw(img)
        draw_full_pikachu(
            d, tail_angle=tail_offsets[i],
            ear_l=ear_tweaks[i], ear_r=-ear_tweaks[i],
        )
        frames.append(save(img, "idle", "idle", i + 1))
    return frames
def gen_walk():
    """Walk: 8 frames, alternating feet, body bob."""
    frames = []
    for i in range(8):
        img = new_frame()
        d = ImageDraw.Draw(img)
        phase = i / 8.0 * 2 * math.pi
        lf = int(2 * math.sin(phase))
        rf = int(2 * math.sin(phase + math.pi))
        bob = int(1.5 * abs(math.sin(phase)))
        draw_full_pikachu(
            d, cy=38 - bob,
            left_foot=lf, right_foot=rf,
            tail_angle=int(2 * math.sin(phase)),
        )
        frames.append(save(img, "walk", "walk", i + 1))
    return frames
def gen_happy():
    """Happy: 6 frames, bounce + smile eyes + bigger blush."""
    frames = []
    bounces = [0, -3, -5, -3, 0, -2]
    blush = [3, 4, 5, 5, 4, 3]
    for i in range(6):
        img = new_frame()
        d = ImageDraw.Draw(img)
        draw_full_pikachu(
            d, cy=38 + bounces[i],
            eyes_happy=True, mouth_smile=True,
            blush_size=blush[i],
            tail_angle=i % 3 - 1,
            left_arm_up=(i % 2 == 0),
            right_arm_up=(i % 2 == 1),
        )
        frames.append(save(img, "happy", "happy", i + 1))
    return frames
def draw_question_mark(draw, x, y, frame):
    """Draw a pixel question mark above head."""
    alpha = 180 + int(75 * math.sin(frame * 0.8))
    color = (*QM_COLOR, alpha)
    # Simple ? shape
    draw.rectangle([x, y, x + 5, y + 1], fill=color)
    draw.rectangle([x + 4, y + 1, x + 5, y + 3], fill=color)
    draw.rectangle([x + 1, y + 3, x + 4, y + 4], fill=color)
    draw.rectangle([x + 1, y + 4, x + 2, y + 6], fill=color)
    draw.rectangle([x + 1, y + 7, x + 2, y + 8], fill=color)


def gen_thinking():
    """Thinking: 4 frames, head tilt + question mark."""
    frames = []
    tilts = [0, -2, -2, -1]
    for i in range(4):
        img = new_frame()
        d = ImageDraw.Draw(img)
        cx = 32 + tilts[i]
        draw_full_pikachu(d, cx=cx, ear_l=tilts[i])
        draw_question_mark(d, 40, 8, i)
        frames.append(save(img, "thinking", "thinking", i + 1))
    return frames
def gen_speaking():
    """Speaking: 4 frames, mouth open/close cycle."""
    frames = []
    mouth_states = [False, True, False, True]
    for i in range(4):
        img = new_frame()
        d = ImageDraw.Draw(img)
        draw_full_pikachu(
            d, mouth_open=mouth_states[i],
            tail_angle=(1 if i % 2 else -1),
        )
        frames.append(save(img, "speaking", "speaking", i + 1))
    return frames
def draw_star(draw, x, y, size=3):
    """Draw a small 4-point star / sparkle."""
    draw.line([(x - size, y), (x + size, y)], fill=STAR_COLOR, width=1)
    draw.line([(x, y - size), (x, y + size)], fill=STAR_COLOR, width=1)
    draw.point((x - 1, y - 1), fill=STAR_COLOR)
    draw.point((x + 1, y - 1), fill=STAR_COLOR)
    draw.point((x - 1, y + 1), fill=STAR_COLOR)
    draw.point((x + 1, y + 1), fill=STAR_COLOR)


def gen_confused():
    """Confused: 4 frames, slight spin + stars."""
    frames = []
    offsets = [0, 2, 0, -2]
    star_pos = [(20, 10), (42, 8), (18, 12), (44, 10)]
    for i in range(4):
        img = new_frame()
        d = ImageDraw.Draw(img)
        draw_full_pikachu(
            d, cx=32 + offsets[i],
            tail_angle=offsets[i],
            ear_l=offsets[i], ear_r=-offsets[i],
        )
        draw_star(d, *star_pos[i], size=3)
        if i % 2 == 0:
            draw_star(d, star_pos[i][0] + 15, star_pos[i][1] + 3, size=2)
        frames.append(save(img, "confused", "confused", i + 1))
    return frames
def draw_zzz(draw, x, y, count=1):
    """Draw Zzz text as pixel letters."""
    for k in range(count):
        zx = x + k * 8
        zy = y - k * 6
        # Z shape: top bar, diagonal, bottom bar
        draw.line([(zx, zy), (zx + 5, zy)], fill=WHITE, width=1)
        draw.line([(zx + 5, zy), (zx, zy + 5)], fill=WHITE, width=1)
        draw.line([(zx, zy + 5), (zx + 5, zy + 5)], fill=WHITE, width=1)


def gen_sleepy():
    """Sleepy: 4 frames, closed eyes, Zzz growing."""
    frames = []
    for i in range(4):
        img = new_frame()
        d = ImageDraw.Draw(img)
        bob = 1 if i >= 2 else 0
        draw_full_pikachu(
            d, cy=38 + bob,
            eyes_closed=True, mouth_smile=False,
            tail_angle=0,
        )
        draw_zzz(d, 40, 14, count=min(i + 1, 3))
        frames.append(save(img, "sleepy", "sleepy", i + 1))
    return frames
def draw_egg(draw, cx, cy, crack_level=0, split=0.0):
    """Draw an egg, optionally cracked/splitting."""
    ew, eh = 16, 22
    # Outline
    draw.ellipse([cx - ew, cy - eh, cx + ew, cy + eh], fill=OUTLINE)
    draw.ellipse([cx - ew + 1, cy - eh + 1, cx + ew - 1, cy + eh - 1], fill=EGG_WHITE)
    # Spots
    draw.ellipse([cx - 5, cy - 8, cx - 2, cy - 5], fill=YELLOW)
    draw.ellipse([cx + 3, cy - 3, cx + 6, cy], fill=YELLOW)
    # Cracks
    if crack_level >= 1:
        draw.line([(cx - 3, cy - 4), (cx + 2, cy - 1), (cx - 1, cy + 3)], fill=EGG_CRACK, width=1)
    if crack_level >= 2:
        draw.line([(cx + 1, cy - 6), (cx + 5, cy - 2), (cx + 2, cy + 2)], fill=EGG_CRACK, width=1)
    if crack_level >= 3:
        draw.line([(cx - 5, cy), (cx, cy + 4), (cx + 4, cy + 1)], fill=EGG_CRACK, width=1)


def draw_half_egg_bottom(draw, cx, cy):
    """Draw bottom half of broken egg shell."""
    draw.arc([cx - 14, cy - 6, cx + 14, cy + 16], 0, 180, fill=OUTLINE, width=2)
    draw.chord([cx - 13, cy - 5, cx + 13, cy + 15], 0, 180, fill=EGG_WHITE, outline=OUTLINE)
    # Jagged top edge
    for x in range(cx - 10, cx + 10, 4):
        draw.polygon([(x, cy - 2), (x + 2, cy - 5), (x + 4, cy - 2)], fill=EGG_WHITE, outline=OUTLINE)


def gen_hatch():
    """Hatch: 12 frames — egg wobble, crack, split, pikachu emerges."""
    frames = []
    for i in range(12):
        img = new_frame()
        d = ImageDraw.Draw(img)
        if i < 3:
            # Wobble egg
            wobble = [-1, 1, -2][i]
            draw_egg(d, 32 + wobble, 32, crack_level=0)
        elif i < 6:
            # Cracking
            crack = i - 2
            wobble = [1, -1, 0][i - 3]
            draw_egg(d, 32 + wobble, 32, crack_level=crack)
        elif i < 9:
            # Splitting open, pikachu head peeks
            progress = (i - 6) / 3.0
            # Bottom shell
            draw_half_egg_bottom(d, 32, 42)
            # Pikachu rising
            pcy = int(50 - progress * 16)
            draw_body(d, 32, pcy, w=18, h=14)
            draw_ears(d, 32, pcy)
            draw_eyes(d, 32, pcy, happy=True)
            draw_blush(d, 32, pcy, size=3)
            draw_mouth(d, 32, pcy, smile=True)
        else:
            # Fully hatched, standing with shell pieces
            progress = (i - 9) / 3.0
            shell_y = int(50 + progress * 6)
            if shell_y < 58:
                draw_half_egg_bottom(d, 32, shell_y)
            pcy = int(38 - (1 - progress) * 2)
            draw_full_pikachu(
                d, cy=pcy,
                eyes_happy=(i < 11),
                mouth_smile=True,
                blush_size=4,
                tail_angle=i % 3 - 1,
            )
        frames.append(save(img, "hatch", "hatch", i + 1))
    return frames
def clean_old_sprites():
    """Remove old placeholder PNGs from target directories."""
    dirs = ["idle", "walk", "happy", "thinking", "speaking", "confused", "sleepy", "hatch"]
    for d in dirs:
        dirpath = os.path.join(SPRITES_DIR, d)
        if os.path.exists(dirpath):
            for f in os.listdir(dirpath):
                if f.endswith(".png"):
                    os.remove(os.path.join(dirpath, f))
            print(f"  Cleaned {dirpath}")


def main():
    print("=== Pikachu Pixel Sprite Generator ===\n")
    print("Cleaning old sprites...")
    clean_old_sprites()

    all_frames = []
    generators = [
        ("idle", gen_idle),
        ("walk", gen_walk),
        ("happy", gen_happy),
        ("thinking", gen_thinking),
        ("speaking", gen_speaking),
        ("confused", gen_confused),
        ("sleepy", gen_sleepy),
        ("hatch", gen_hatch),
    ]
    for name, gen_fn in generators:
        print(f"Generating {name}...")
        result = gen_fn()
        all_frames.extend(result)
        print(f"  -> {len(result)} frames")

    print(f"\nDone! Total frames generated: {len(all_frames)}")
    for f in all_frames:
        print(f"  {f}")


if __name__ == "__main__":
    main()
