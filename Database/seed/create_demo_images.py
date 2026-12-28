"""Create clearly labeled, synthetic JPEG placeholders for seed 010."""

from pathlib import Path
from PIL import Image, ImageDraw


output = Path(__file__).with_name("assets")
output.mkdir(exist_ok=True)

for body_part, color in (("arm", "#9B6A61"), ("abdomen", "#5D7880")):
    image = Image.new("RGB", (640, 480), "#F4F0EA")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((45, 45, 595, 435), radius=28, fill="#FFFFFF", outline=color, width=5)
    draw.ellipse((220, 126, 420, 326), fill="#E8DDD7", outline=color, width=6)
    draw.text((74, 76), "DEMO IMAGE", fill="#24343C")
    draw.text((74, 362), f"{body_part.upper()} - NOT A CLINICAL PHOTO", fill="#24343C")
    image.save(output / f"lesion-{body_part}.jpg", quality=88)
