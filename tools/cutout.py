# 회색 단색 배경 음료 사진 → 투명 배경 webp. 유리처럼 배경이 비쳐 보이는 곳은 반투명으로 남긴다.
# 같은 음료의 상태(full/empty)는 같은 상자로 잘라 겹쳐도 어긋나지 않게 한다.
# 사용: python tools/cutout.py ame latte vanilla choco pager
import sys
import numpy as np
import cv2
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GEN, OUT = ROOT / "art" / "gen", ROOT / "public" / "art" / "d"
SIDE = 512


def matte(path):
    img8 = cv2.imread(str(path), cv2.IMREAD_COLOR)
    img = img8.astype(np.float32)
    h, w = img.shape[:2]
    # 1) 대략 상자: 가장자리(Canny)가 몰린 곳
    e = cv2.Canny(cv2.GaussianBlur(img8, (5, 5), 0), 40, 110)
    e[:12] = e[-12:] = 0; e[:, :12] = e[:, -12:] = 0
    ys, xs = np.where(e > 0)
    x0, x1 = np.percentile(xs, [0.5, 99.5]).astype(int); y0, y1 = np.percentile(ys, [0.5, 99.5]).astype(int)
    rect = (max(1, x0 - 14), max(1, y0 - 14), min(w - 2, x1 + 14) - max(1, x0 - 14), min(h - 2, y1 + 14) - max(1, y0 - 14))
    # 2) GrabCut으로 물건 모양
    m = np.zeros((h, w), np.uint8); bgd = np.zeros((1, 65)); fgd = np.zeros((1, 65))
    cv2.grabCut(img8, m, rect, bgd, fgd, 6, cv2.GC_INIT_WITH_RECT)
    obj = np.isin(m, [1, 3]).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(obj)
    if n > 1: obj = (lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    obj = cv2.morphologyEx(obj, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    # 3) 물건 뒤 배경 추정(지우고 메우기) → 유리 너머로 비친 곳은 투명하게
    small = cv2.resize(img8, (w // 4, h // 4)); sm = cv2.resize(cv2.dilate(obj, np.ones((15, 15), np.uint8)), (w // 4, h // 4), interpolation=cv2.INTER_NEAREST)
    bg = cv2.resize(cv2.inpaint(small, sm * 255, 9, cv2.INPAINT_TELEA), (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    bg = cv2.GaussianBlur(bg, (0, 0), 6)
    return img, bg, obj


def finish(img, bg, obj, opaque=False):
    d = np.sqrt(((img - bg) ** 2).sum(-1))
    a_in = np.clip((d - 5) / 32, 0.1, 1.0)
    if opaque:
        # 불투명한 잔: 배경보다 어둡고 색 없는 곳(바닥 그림자)은 지운다
        hsv = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
        shadow = (hsv[..., 1] < 34) & (d < 38)
        n, lab, st, _ = cv2.connectedComponentsWithStats(shadow.astype(np.uint8))
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] > 400: a_in[lab == i] = 0
    soft = cv2.GaussianBlur(obj.astype(np.float32), (0, 0), 1.0)
    alpha = np.clip(soft * a_in, 0, 1)
    a3 = np.maximum(alpha, 1e-3)[..., None]
    fg = np.clip((img - (1 - a3) * bg) / a3, 0, 255)
    return fg, alpha


def save_group(name, states):
    raw = {s: matte(GEN / f"{name}_{s}.png" if s else GEN / f"{name}.png") for s in states}
    union = np.maximum.reduce([r[2] for r in raw.values()])
    op = name in ("latte", "choco", "pager")
    mats = {s: finish(r[0], r[1], r[2] if op else union, opaque=op) for s, r in raw.items()}
    al = np.maximum.reduce([m[1] for m in mats.values()])
    ys, xs = np.where(al > 0.04)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    side = max(y1 - y0, x1 - x0)
    cx = (x0 + x1) // 2
    OUT.mkdir(parents=True, exist_ok=True)
    for s, (fg, a) in mats.items():
        rgba = np.dstack([fg, a * 255]).astype(np.uint8)
        canvas = np.zeros((side, side, 4), np.uint8)
        sx0 = cx - side // 2
        # 바닥 맞춤, 가로 가운데
        src = rgba[y0:y1, max(0, sx0):min(rgba.shape[1], sx0 + side)]
        ox = max(0, -sx0)
        canvas[side - (y1 - y0):, ox:ox + src.shape[1]] = src
        small = cv2.resize(canvas, (SIDE, SIDE), interpolation=cv2.INTER_AREA)
        fn = OUT / (f"{name}_{s}.webp" if s else f"{name}.webp")
        cv2.imwrite(str(fn), small, [cv2.IMWRITE_WEBP_QUALITY, 90])
        print(fn.name, f"상자 {x1 - x0}x{y1 - y0}", f"액체 참고: 위 {y0} 아래 {y1}")


if __name__ == "__main__":
    for n in sys.argv[1:]:
        if n == "pager":
            save_group("pager", [""])
        else:
            save_group(n, ["full", "empty"])
