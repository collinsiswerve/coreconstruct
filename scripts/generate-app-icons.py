"""Create opaque install icons from the existing three-bar favicon geometry.

Run with Python and Pillow when the mark changes. Generated PNGs are committed;
the application build and runtime do not require Python.
"""
from pathlib import Path
from PIL import Image, ImageDraw

destination = Path(__file__).resolve().parents[1] / 'public' / 'icons'
destination.mkdir(parents=True, exist_ok=True)

for filename, size, mark_scale in [('app-192.png', 192, 1), ('app-512.png', 512, 1), ('app-maskable-512.png', 512, .82)]:
    scale = size * 4 / 64
    image = Image.new('RGB', (size * 4, size * 4), '#193631')
    draw = ImageDraw.Draw(image)
    for bounds, color in [((14, 29, 23, 51), '#a8d9bf'), ((28, 13, 37, 51), '#a8d9bf'), ((42, 20, 51, 51), '#ffffff')]:
        transformed = [(32 + (coordinate - 32) * mark_scale) * scale for coordinate in bounds]
        draw.rectangle(transformed, fill=color)
    image.resize((size, size), Image.Resampling.LANCZOS).save(destination / filename, optimize=True)
