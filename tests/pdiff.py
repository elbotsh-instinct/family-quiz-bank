# Compare two shot folders. Prints the files that differ, how big the difference is,
# and how many files differ by more than 2/255 in any channel (antialiasing noise is below that).
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
tot = 0
rows = []
for f in sorted(os.listdir(a)):
    if not f.endswith('.png'):
        continue
    tot += 1
    pb = os.path.join(b, f)
    if not os.path.exists(pb):
        rows.append((999, f, 'missing in second folder'))
        continue
    x = Image.open(os.path.join(a, f)).convert('RGB')
    y = Image.open(pb).convert('RGB')
    if x.size != y.size:
        rows.append((999, f, 'size %s vs %s' % (x.size, y.size)))
        continue
    d = ImageChops.difference(x, y)
    mx = max(d.getextrema()[i][1] for i in range(3))
    if mx:
        n = sum(1 for p in d.get_flattened_data() if p != (0, 0, 0))
        rows.append((mx, f, '%d px bbox %s' % (n, d.getbbox())))
rows.sort(reverse=True)
print('compared', tot, 'different', len(rows))
for r in rows[:40]:
    print('  max %3d  %-40s %s' % r)
print('files over 2/255:', sum(1 for r in rows if r[0] > 2))
