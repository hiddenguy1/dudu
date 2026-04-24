"""Chroma-key magenta → transparent，去除粉边、自动裁剪居中。

用法：
    uv run python process_pikachu.py
"""

from __future__ import annotations

import shutil
from pathlib import Path

from PIL import Image, ImageFilter

# 输入/输出
SRC_DIR = Path("/Users/duguangjin/.cursor/projects/Users-duguangjin-Projects-harness-engineering/assets")
DST_DIR = Path("/Users/duguangjin/Projects/harness_engineering/dudu/app/public/pikachu")
ASSET_REF_DIR = Path("/Users/duguangjin/Projects/harness_engineering/dudu/assets/pikachu/source")

# 文件名映射
SOURCES = {
    "idle":     "pikachu_idle_chroma.png",
    "happy":    "pikachu_happy_chroma.png",
    "sleepy":   "pikachu_sleepy_chroma.png",
    "thinking": "pikachu_thinking_chroma.png",
    "speaking": "pikachu_speaking_chroma.png",
}

OUT_SIZE = 512


def chroma_key(img: Image.Image) -> Image.Image:
    """
    Magenta → 透明（硬阈值，避免半透明粉雾）
    - magentaness > 0.35：完全透明
    - magentaness 0.10~0.35：边缘像素，反推原色 + 高 alpha
    - else：保持原色
    """
    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size

    for y in range(h):
        for x in range(w):
            r, g, b, _a = px[x, y]
            mag = max(0.0, (r + b - 2 * g) / 510.0)

            # 偏 magenta 一律抠掉
            if mag >= 0.35 and r > 180 and b > 180 and g < 200:
                px[x, y] = (0, 0, 0, 0)
            elif 0.10 <= mag < 0.35 and r > 180 and b > 180:
                # 边缘羽化：抑制粉色，alpha 保 220+
                inv = 1.0 - mag
                nr = max(0, min(255, (r - 255 * mag) / inv))
                ng = max(0, min(255, g))
                nb = max(0, min(255, (b - 255 * mag) / inv))
                px[x, y] = (int(nr), int(ng), int(nb), 235)
            # else 保持原样
    return img


def trim_alpha(img: Image.Image, alpha_threshold: int = 100) -> Image.Image:
    """裁掉 alpha < threshold 的边缘（消除半透明残留导致的 bbox 过大）。"""
    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < alpha_threshold:
                px[x, y] = (0, 0, 0, 0)
    return img


def crop_to_content(img: Image.Image, padding: int = 16) -> Image.Image:
    bbox = img.getbbox()
    if bbox is None:
        return img
    x0, y0, x1, y1 = bbox
    x0 = max(0, x0 - padding)
    y0 = max(0, y0 - padding)
    x1 = min(img.size[0], x1 + padding)
    y1 = min(img.size[1], y1 + padding)
    return img.crop((x0, y0, x1, y1))


def fit_square(img: Image.Image, size: int, fill_ratio: float = 0.92) -> Image.Image:
    """缩放并居中嵌入到 size×size 透明画布。"""
    w, h = img.size
    scale = size * fill_ratio / max(w, h)
    new_w = max(1, int(w * scale))
    new_h = max(1, int(h * scale))
    img = img.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - new_w) // 2
    oy = (size - new_h) // 2
    canvas.paste(img, (ox, oy), img)
    return canvas


def smooth_alpha(img: Image.Image, radius: float = 0.6) -> Image.Image:
    """对 alpha 通道做轻微高斯模糊，减少锯齿。"""
    r, g, b, a = img.split()
    a = a.filter(ImageFilter.GaussianBlur(radius=radius))
    return Image.merge("RGBA", (r, g, b, a))


def process_one(src_path: Path, dst_path: Path) -> tuple[int, int]:
    img = Image.open(src_path)
    keyed = chroma_key(img)
    trimmed = trim_alpha(keyed, alpha_threshold=100)
    cropped = crop_to_content(trimmed, padding=20)
    final = fit_square(cropped, OUT_SIZE, fill_ratio=0.95)
    final = smooth_alpha(final, radius=0.5)
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    final.save(dst_path)
    return final.size


def main():
    DST_DIR.mkdir(parents=True, exist_ok=True)
    ASSET_REF_DIR.mkdir(parents=True, exist_ok=True)

    for state, fname in SOURCES.items():
        src = SRC_DIR / fname
        if not src.exists():
            print(f"⚠️  跳过：{src} 不存在")
            continue

        ref_dst = ASSET_REF_DIR / fname
        if not ref_dst.exists():
            shutil.copy2(src, ref_dst)

        dst = DST_DIR / f"{state}.png"
        sz = process_one(src, dst)
        print(f"✅ {state}.png  {sz}  → {dst}")

    print("\n全部完成。")


if __name__ == "__main__":
    main()
