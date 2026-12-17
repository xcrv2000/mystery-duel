"""Build lightweight web copies; preserve the approved full-size PNG masters."""
import json
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
cards = json.loads((root / 'visual/cards-v06.json').read_text(encoding='utf-8'))['cards']
people = json.loads((root / 'visual/characters.json').read_text(encoding='utf-8'))['characters']
paths = [root / card['card_path'] for card in cards]
paths += [root / 'visual' / person['concept_image'] for person in people]
before = after = 0
for source in paths:
    target = source.with_suffix('.webp')
    with Image.open(source) as image:
        image.save(target, 'WEBP', quality=94, method=6)
    before += source.stat().st_size
    after += target.stat().st_size
print(f'{len(paths)} images: {before / 1024**2:.2f} MiB -> {after / 1024**2:.2f} MiB ({100 * (1 - after / before):.1f}% smaller)')
