from PIL import Image
from pathlib import Path

ROOT = Path('/Users/duguangjin/Projects/harness_engineering/dudu/app/public/sprites')

# 常见棋盘格颜色（根据生成图）
CHECKER_COLORS = [
    (180, 180, 180),
    (210, 210, 210),
    (190, 190, 190),
    (220, 220, 220),
]

def is_checker(px):
    r, g, b, a = px
    if a < 20:
        return True
    # 灰色且 RGB 接近
    if abs(r-g) <= 8 and abs(g-b) <= 8 and 140 <= r <= 240:
        return True
    for cr, cg, cb in CHECKER_COLORS:
        if abs(r-cr) <= 18 and abs(g-cg) <= 18 and abs(b-cb) <= 18:
            return True
    return False


def process(path: Path):
    img = Image.open(path).convert('RGBA')
    w, h = img.size
    px = img.load()

    # flood fill from edges: 只删除边缘连通的棋盘格，避免误删角色内的灰色像素
    from collections import deque
    q = deque()
    visited = set()

    for x in range(w):
        q.append((x, 0))
        q.append((x, h-1))
    for y in range(h):
        q.append((0, y))
        q.append((w-1, y))

    while q:
        x, y = q.popleft()
        if (x, y) in visited:
            continue
        visited.add((x, y))
        if not (0 <= x < w and 0 <= y < h):
            continue
        p = px[x, y]
        if is_checker(p):
            px[x, y] = (0, 0, 0, 0)
            for nx, ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in visited:
                    q.append((nx, ny))

    img.save(path)

count = 0
for p in ROOT.rglob('*.png'):
    process(p)
    count += 1

print(f'Processed {count} PNG files')
