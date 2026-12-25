"""Bleed colour under transparent edges (no dark halos) and save web textures."""
import numpy as np, os
from PIL import Image, ImageFilter
def blur(x, r):
    for ax in (0, 1):
        p = np.pad(x, [(r+1, r) if i == ax else (0, 0) for i in range(3)], mode='edge').cumsum(axis=ax, dtype='f8'); n = x.shape[ax]
        x = ((np.take(p, range(2*r+1, 2*r+1+n), ax)-np.take(p, range(0, n), ax))/(2*r+1)).astype('f')
    return x
import sys
s, d = [x.rstrip('/') + '/' for x in sys.argv[1:3]]  # renders folder, website/tex folder
for n in ('bough_bare', 'bough_snow', 'bough_normal', 'fir0', 'fir1', 'fir2', 'cabin', 'mountain'):
    f = next((s+n+e for e in ('.png', '.webp') if os.path.exists(s+n+e)), None)  # a fresh .png render wins over the stored lossless .webp
    if not f: continue
    im = Image.open(f).convert('RGBA'); a = np.asarray(im).astype('f')/255; rgb, al = a[..., :3], a[..., 3:]; acc = rgb*al; w = al.copy(); out = rgb.copy()
    fill = np.zeros_like(rgb); done = al > .5
    cur = np.where(done, rgb, 0); mask = done.astype('f')
    for rad in (2, 5, 12, 30, 80):
        c = blur(cur*mask, rad); m = blur(mask, rad); new = (m > 1e-3) & (mask < .5); cur = np.where(new, c/np.maximum(m, 1e-3), cur); mask = np.where(new, 1, mask)
    if n == 'bough_normal': cur = np.where(mask > .5, cur, [.5, .5, 1])
    res = np.dstack([np.where(al > .9, rgb, cur), al]); Image.fromarray((res*255).clip(0, 255).astype('uint8')).save(d+n+'.webp', quality=84, method=5, exact=True); print(n, os.path.getsize(d+n+'.webp')//1024, 'KB')
