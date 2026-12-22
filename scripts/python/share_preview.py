"""Render an entire public product photo on a square, metadata-free JPEG."""
import io
import sys
from PIL import Image, ImageOps

MAX_BYTES = 8 * 1024 * 1024
SIDE = 900


def main():
    source = sys.stdin.buffer.read(MAX_BYTES + 1)
    if len(source) > MAX_BYTES:
        raise ValueError("Oversize input")
    with Image.open(io.BytesIO(source)) as image:
        if image.format not in {"JPEG", "PNG", "WEBP", "GIF", "AVIF"} or image.width * image.height > 25_000_000:
            raise ValueError("Unsupported input")
        image.thumbnail((SIDE, SIDE), Image.Resampling.LANCZOS)
        unit = ImageOps.exif_transpose(image).convert("RGBA")
    frame = Image.new("RGB", (SIDE, SIDE), "white")
    frame.paste(unit, ((SIDE - unit.width) // 2, (SIDE - unit.height) // 2), unit)
    for quality in (86, 75, 58):
        output = io.BytesIO()
        frame.save(output, format="JPEG", optimize=True, quality=quality)
        if output.tell() < 500_000:
            sys.stdout.buffer.write(output.getvalue())
            return
    raise ValueError("Oversize preview")


if __name__ == "__main__":
    main()
