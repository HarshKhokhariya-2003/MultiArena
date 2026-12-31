"""Golf ball equirectangular skin 512x256 (white, 332 dimples, equator band). Procedural numpy/Pillow. Outputs ball/ball_skin.png (albedo) and ball/ball_dimple_height.png (height, for bump)."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from golf2_lib import *

W, H = 512, 256
N = 332
i = np.arange(N) + 0.5
phi = np.arccos(1 - 2 * i / N); th = math.pi * (1 + 5 ** 0.5) * i
P = np.stack([np.cos(th) * np.sin(phi), np.sin(th) * np.sin(phi), np.cos(phi)], 1)     # unit vectors
u = (np.arange(W) + 0.5) / W; v = (np.arange(H) + 0.5) / H
lon = (u - 0.5) * 2 * math.pi; lat = (0.5 - v) * math.pi
LON, LAT = np.meshgrid(lon, lat)
D = np.stack([np.cos(LAT) * np.cos(LON), np.cos(LAT) * np.sin(LON), np.sin(LAT)], -1).reshape(-1, 3)
best = np.full(D.shape[0], -1.0)
for k in range(0, N, 64):
    best = np.maximum(best, (D @ P[k:k + 64].T).max(1))
ang = np.arccos(np.clip(best, -1, 1)).reshape(H, W)
rho = 0.088                                     # dimple radius (rad)
t = np.clip(ang / rho, 0, 1.3)
depth = np.where(t < 1, 1 - t ** 2, 0.0)         # 0..1 cavity
rim = np.exp(-((t - 1.02) / 0.12) ** 2) * 0.5
base = 0.97 - depth * 0.24 + rim * 0.04
# equator band (soft blue-grey stripe, shows the rolling) + two dots on the poles of the roll axis
band = np.exp(-((v[:, None] - 0.5) * H) ** 2 / (2 * 5.0 ** 2)) * np.ones((1, W))
rgb = np.dstack([base, base, base * 1.01])
band_col = np.array([0.55, 0.62, 0.78])
rgb = rgb * (1 - band[..., None] * 0.55) + (band_col * base[..., None]) * band[..., None] * 0.55
img = to_img(rgb); save(img, "ball/ball_skin.png")
hgt = np.clip(1 - depth, 0, 1)
save(to_img(np.dstack([hgt, hgt, hgt])), "ball/ball_dimple_height.png")
print("skin ok")
