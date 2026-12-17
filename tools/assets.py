# art/gen 원본 → public/art 배포용(장면 jpg, 깊이 jpg). 사용: python tools/assets.py rain snow sea
import sys
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
GEN, OUT = ROOT / "art" / "gen", ROOT / "public" / "art"


def scene(name):
    for o in "LP":
        src = GEN / f"{name}_{o}.png"
        if not src.exists():
            continue
        im = Image.open(src).convert("RGB")
        im.save(OUT / f"{name}_{o}.jpg", quality=88, optimize=True, progressive=True)
        d = GEN / f"{name}_{o}_depth.png"
        if d.exists():
            dm = Image.open(d).convert("L").resize(im.size).filter(ImageFilter.GaussianBlur(2))
            dm.save(OUT / f"{name}_{o}_depth.jpg", quality=85)
        print(name, o, im.size, "깊이" if d.exists() else "깊이 없음")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for n in sys.argv[1:]:
        scene(n)
