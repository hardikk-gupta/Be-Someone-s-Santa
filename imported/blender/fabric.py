"""Tileable surface textures (normal maps) for cloth, leather, hide, burlap, bark, paper and snow."""
import numpy as np, sys
from PIL import Image
N = 512; r = np.random.default_rng(3); fx, fy = np.meshgrid(np.fft.fftfreq(N)*N, np.fft.fftfreq(N)*N); out = sys.argv[1]
def noise(lo, hi, p=1., sx=1., sy=1.):  # band-limited, so it tiles
    f = np.hypot(fx*sx, fy*sy); amp = np.where((f >= lo) & (f <= hi), 1/np.maximum(f, 1)**p, 0); h = np.fft.ifft2(np.fft.fft2(r.normal(size=(N, N)))*amp).real; return (h-h.mean())/h.std()
def save(name, h, k, q=86):
    dx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*k; dy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*k; n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); Image.fromarray(((n*.5+.5)*255).astype('uint8')).save(f'{out}/{name}.webp', quality=q)
x, y = np.meshgrid(np.arange(N)/N, np.arange(N)/N); T = 2*np.pi
save('wool', noise(3, 200, .75)*.8+noise(60, 220, .2)*.55+noise(20, 120, .3, 1, .25)*.4, .34)
cells = np.full((N, N), 9.); pts = r.random((420, 2)); second = cells.copy()
for px, py in pts:
    dx = np.abs(x-px); dy = np.abs(y-py); d = np.hypot(np.minimum(dx, 1-dx), np.minimum(dy, 1-dy)); second = np.where(d < cells, cells, np.minimum(second, d)); cells = np.minimum(cells, d)
save('leather', np.minimum((second-cells)*60, 1)*1.6+noise(2, 90, 1.1)*.5, .5)
save('hide', noise(8, 200, .5, .16, 1)*1.1+noise(2, 20, 1)*.6, .4)
save('burlap', np.abs(np.sin(x*T*26))*1.3*(np.sin(y*T*26) > 0)+np.abs(np.sin(y*T*26))*1.3*(np.sin(x*T*26) > 0)+noise(3, 160, .6)*.45, .55)
save('bark', -np.abs(noise(3, 90, .95, 1, .22))*1.8+noise(20, 200, .6)*.4, .8)
save('paper', noise(1, 60, 1.5)*2.2+noise(60, 220, .2)*.12, .3)
save('snow', noise(2, 60, 1.05)*1.6+noise(60, 240, .15)*.55, .5)
