#!/usr/bin/env python3
"""为 Dudu 桌面宠物生成占位 sprite 帧。

每帧为 64×64 PNG，皮卡丘黄底色 + 白色帧号文字，透明圆角。
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ASSETS_DIR = Path(__file__).resolve().parent.parent / "assets" / "sprites"
SIZE = 64
BG_COLOR = (245, 212, 66, 255)  # #F5D442
TEXT_COLOR = (26, 26, 26, 255)  # #1A1A1A
OUTLINE_COLOR = (26, 26, 26, 255)

# 动画定义：(目录名, 帧数, 文件名前缀列表)
# 如果前缀列表为 None，则用目录名作前缀
ANIMATIONS = [
    ("idle", 8, None),
    ("walk", 8, ["walk_left", "walk_right"]),
    ("happy", 6, None),
    ("thinking", 4, None),
    ("speaking", 4, None),
    ("confused", 4, None),
    ("sleepy", 4, None),
    ("hatch", 12, None),
    ("listen", 4, None),
    ("run", 6, None),
    ("point", 4, None),
    ("chase_butterfly", 8, None),
]


def make_frame(label: str, frame_num: int) -> Image.Image:
    """生成单帧占位图。"""
    img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # 圆角矩形背景
    draw.rounded_rectangle([2, 2, SIZE - 3, SIZE - 3], radius=8, fill=BG_COLOR, outline=OUTLINE_COLOR, width=2)

    # 帧号（大字）
    frame_text = f"{frame_num:02d}"
    try:
        font_large = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 20)
        font_small = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 9)
    except (OSError, IOError):
        font_large = ImageFont.load_default()
        font_small = font_large

    # 动作名缩写（顶部）
    short = label[:6]
    bbox_s = draw.textbbox((0, 0), short, font=font_small)
    tw_s = bbox_s[2] - bbox_s[0]
    draw.text(((SIZE - tw_s) / 2, 8), short, fill=TEXT_COLOR, font=font_small)

    # 帧号（居中偏下）
    bbox_l = draw.textbbox((0, 0), frame_text, font=font_large)
    tw_l = bbox_l[2] - bbox_l[0]
    th_l = bbox_l[3] - bbox_l[1]
    draw.text(((SIZE - tw_l) / 2, (SIZE - th_l) / 2 + 4), frame_text, fill=TEXT_COLOR, font=font_large)

    return img


def main():
    total = 0
    for dir_name, frame_count, prefixes in ANIMATIONS:
        out_dir = ASSETS_DIR / dir_name
        out_dir.mkdir(parents=True, exist_ok=True)

        if prefixes is None:
            prefixes = [dir_name]

        for prefix in prefixes:
            for i in range(1, frame_count + 1):
                filename = f"{prefix}_{i:02d}.png"
                img = make_frame(prefix, i)
                img.save(out_dir / filename)
                total += 1

    print(f"✅ 生成完成！共 {total} 帧占位图")
    # 按目录统计
    for dir_name, frame_count, prefixes in ANIMATIONS:
        actual_prefixes = prefixes or [dir_name]
        n = frame_count * len(actual_prefixes)
        print(f"   {dir_name}/: {n} 帧")


if __name__ == "__main__":
    main()
