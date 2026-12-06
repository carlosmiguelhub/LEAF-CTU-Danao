"""
Make LEAF's browser and app icons from the CTU seal (Design/556526279_...jpg).

    python scripts/gen-icons.py

Needs Python 3 with Pillow (pip install pillow). Writes:
  src/app/favicon.ico              browser tab (16, 32, 48 px), transparent corners
  public/icons/icon-192.png        PWA icon ("any"), transparent corners
  public/icons/icon-512.png        PWA icon ("any"), transparent corners
  public/icons/maskable-512.png    PWA icon ("maskable"): white square, seal inside Android's safe circle
  public/icons/apple-touch-icon.png  iPhone home screen, 180 px on white (iOS fills transparency with black)
The seal is cut to a circle so the photo's white corners never show.
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "Design" / "556526279_1365006452300543_2194942893004866214_n.jpg"
# Measured on the source: the seal's outer ring is centred here with this radius (px).
CENTRE = (275.5, 276.5)
RADIUS = 270.5
SUPERSAMPLE = 4


def seal(diameter: int) -> Image.Image:
    """The seal as a circle `diameter` px across, transparent outside, with a smooth edge."""
    src = Image.open(SOURCE).convert("RGBA")
    cx, cy = CENTRE
    box = (round(cx - RADIUS), round(cy - RADIUS), round(cx + RADIUS), round(cy + RADIUS))
    big = diameter * SUPERSAMPLE
    face = src.crop(box).resize((big, big), Image.Resampling.LANCZOS)
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, big - 1, big - 1), fill=255)
    face.putalpha(mask)
    return face.resize((diameter, diameter), Image.Resampling.LANCZOS)


def on_canvas(size: int, diameter: int, background: tuple[int, int, int, int]) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), background)
    s = seal(diameter)
    offset = (size - diameter) // 2
    canvas.alpha_composite(s, (offset, offset))
    return canvas


def small(img: Image.Image) -> Image.Image:
    """256 colours: a quarter of the file size, no visible change at icon sizes."""
    return img.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)


CLEAR = (0, 0, 0, 0)
WHITE = (255, 255, 255, 255)


def main() -> None:
    icons = ROOT / "public" / "icons"
    app = ROOT / "src" / "app"

    # "any" icons: the round seal nearly edge to edge, corners transparent.
    for size in (192, 512):
        small(on_canvas(size, round(size * 0.96), CLEAR)).save(icons / f"icon-{size}.png", optimize=True)

    # Maskable: Android crops to a circle or squircle of 80% of the width, so the seal stays inside it.
    small(on_canvas(512, 392, WHITE)).save(icons / "maskable-512.png", optimize=True)

    # iPhone: no transparency, rounded by iOS itself.
    small(on_canvas(180, 160, WHITE).convert("RGB")).save(icons / "apple-touch-icon.png", optimize=True)

    # Browser tab.
    on_canvas(256, 252, CLEAR).save(app / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

    print("ok")


if __name__ == "__main__":
    main()
