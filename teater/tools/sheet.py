"""Development only: puts pictures side by side. sheet.py out.png a.png b.png ..."""
import sys
from PIL import Image
ims = [Image.open(p).convert('RGB') for p in sys.argv[2:]]
im = Image.new('RGB', (sum(i.width for i in ims), max(i.height for i in ims))); x = 0
for i in ims: im.paste(i, (x, 0)); x += i.width
im.save(sys.argv[1])
