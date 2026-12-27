"""
Measure everything the site says about the network, and export the pictures the
architecture diagram uses. Needs the raw .tif files and both checkpoints.

Run from the project root directory:
  conda run -n torch-env python demo/export_site_data.py

Writes demo/frontend/src/data/measured.json and, under public/images/:
  activations/<block>_<0-3>.webp   four feature maps per block, for one tile
  bands/<0-3>.webp                 the same tile's input bands
  ablation/skip<k>.webp            its prediction with skip connection k zeroed
"""

import csv
import json
import os

import numpy as np
import rasterio
import torch
import torch.nn as nn
import torch.nn.functional as F
from scipy import ndimage

from convert_images import save_tile

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND = os.path.join(BASE, "demo", "frontend")
IMAGES = os.path.join(FRONTEND, "public", "images")
OUT_JSON = os.path.join(FRONTEND, "src", "data", "measured.json")
TILE = "ZM1717612_2021-08"      # the tile the page follows through the network
LEVELS = (1, 2, 3, 4, 5)

# Dark-to-light ramps, one per role in the diagram.
RAMPS = {
    "frozen": [(24, 42, 58), (78, 121, 156), (222, 235, 243)],
    "neck": [(64, 40, 6), (205, 142, 24), (253, 240, 205)],
    "trained": [(16, 44, 25), (52, 130, 75), (222, 241, 220)],
}


class DoubleConv(nn.Module):
    def __init__(self, i, o):
        super().__init__()
        self.conv = nn.Sequential(
            nn.Conv2d(i, o, 3, padding=1), nn.BatchNorm2d(o), nn.ReLU(inplace=True),
            nn.Conv2d(o, o, 3, padding=1), nn.BatchNorm2d(o), nn.ReLU(inplace=True),
        )

    def forward(self, x):
        return self.conv(x)


class UNet(nn.Module):
    """The notebook's UNet, returning every block's output. `skips` lists the
    skip connections left on; the others are replaced by zeros."""

    def __init__(self):
        super().__init__()
        ch = [4, 64, 128, 256, 512, 1024]
        for k in LEVELS:
            setattr(self, f"enc{k}", DoubleConv(ch[k - 1], ch[k]))
            setattr(self, f"up{k}", nn.ConvTranspose2d(ch[k] * 2, ch[k], 2, stride=2))
            setattr(self, f"dec{k}", DoubleConv(ch[k] * 2, ch[k]))
        self.bottleneck = DoubleConv(1024, 2048)
        self.final = nn.Conv2d(64, 3, 1)

    def forward(self, x, skips=LEVELS):
        out = {}
        for k in LEVELS:
            x = out[f"enc{k}"] = getattr(self, f"enc{k}")(x)
            x = F.max_pool2d(x, 2)
        x = out["bottleneck"] = self.bottleneck(x)
        for k in reversed(LEVELS):
            e = out[f"enc{k}"]
            e = e if k in skips else torch.zeros_like(e)
            x = out[f"dec{k}"] = getattr(self, f"dec{k}")(torch.cat([getattr(self, f"up{k}")(x), e], 1))
        out["final"] = self.final(x)
        return out


def load(path, device):
    model = UNet()
    model.load_state_dict(torch.load(os.path.join(BASE, path), map_location="cpu", weights_only=True))
    return model.eval().to(device)


def rows(path):
    with open(os.path.join(BASE, path), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def read_tile(row):
    with rasterio.open(os.path.join(BASE, row["window_b"])) as src:
        img = src.read().astype(np.float32)
    with rasterio.open(os.path.join(BASE, row["mask"])) as src:
        label = src.read(1).astype(int)
    lo, hi = img.min((1, 2), keepdims=True), img.max((1, 2), keepdims=True)
    return (img - lo) / (hi - lo), label


def confusion(label, pred):
    return np.bincount((3 * label + pred).ravel(), minlength=9).reshape(3, 3)


def stretch(a):
    lo, hi = np.percentile(a, (1, 99))
    return np.clip((a - lo) / (hi - lo + 1e-8), 0, 1)


def tint(a, ramp):
    stops = np.array(RAMPS[ramp], float)
    return np.stack([np.interp(a, (0, 0.5, 1), stops[:, c]) for c in range(3)], -1).astype(np.uint8)


def points(rs):
    """Tile locations on a quarter-degree grid, duplicates dropped."""
    return sorted({(round(float(r["x"]) * 4) / 4, round(float(r["y"]) * 4) / 4) for r in rs})


def median_field_ha(rs):
    """Median area of the labelled fields that lie wholly inside a tile."""
    areas = []
    for r in rs:
        with rasterio.open(os.path.join(BASE, r["mask"])) as src:
            blobs, n = ndimage.label(src.read(1) == 1)
            metres = 111_320 * abs(src.transform.a), 111_320 * abs(src.transform.e)
            pixel_ha = metres[0] * np.cos(np.radians(float(r["y"]))) * metres[1] / 1e4
        cut = np.unique(np.concatenate([blobs[0], blobs[-1], blobs[:, 0], blobs[:, -1]]))
        sizes = np.bincount(blobs.ravel(), minlength=n + 1)
        areas += [sizes[i] * pixel_ha for i in range(1, n + 1) if i not in cut]
    return float(np.median(areas))


def main():
    device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
    test = [r for r in rows("finetune_mappingafrica_256/catalog_fixed.csv") if r["split"] == "test"]
    tiles = [(os.path.basename(r["window_b"])[:-4], *read_tile(r)) for r in test]
    tuned, base = load("checkpoints/unet_finetuned.pth", device), load("unet_model.pth", device)

    def evaluate(model, skips=LEVELS):
        cm, top_boundary = np.zeros((3, 3), int), 0.0
        for _, img, label in tiles:
            p = model(torch.from_numpy(img)[None].to(device), skips)["final"][0].softmax(0).cpu().numpy()
            cm += confusion(label, p.argmax(0))
            top_boundary = max(top_boundary, float(p[2].max()))
        return cm.tolist(), round(top_boundary, 3)

    # The published scores come from the saved predictions, which are what the
    # site ships; check_consistency.py recounts them from those images.
    # Per tile: 9 pixel counts, rows = labelled class, columns = predicted class.
    published = {}
    for sid, _, label in tiles:
        with rasterio.open(os.path.join(BASE, "predictions", "HardScore", f"{sid}_pred.tif")) as src:
            published[sid] = confusion(label, src.read(1).astype(int)).ravel().tolist()

    img = next(t[1] for t in tiles if t[0] == TILE)
    x = torch.from_numpy(img)[None].to(device)
    acts = tuned(x)
    for name in [f"enc{k}" for k in LEVELS] + ["bottleneck"] + [f"dec{k}" for k in LEVELS]:
        a = acts[name][0].cpu()
        if a.shape[-1] > 128:
            a = F.avg_pool2d(a[None], 2)[0]
        a = a.numpy()
        ramp = "frozen" if name.startswith("enc") else "neck" if name == "bottleneck" else "trained"
        for i, c in enumerate(np.argsort(-a.std((1, 2)))[:4]):
            save_tile(tint(stretch(a[c]), ramp), os.path.join(IMAGES, "activations", f"{name}_{i}.webp"), True)
    for b in range(4):
        grey = (stretch(img[b]) * 255).astype(np.uint8)
        save_tile(np.stack([grey] * 3, -1), os.path.join(IMAGES, "bands", f"{b}.webp"), False)

    palette = np.array([[60, 60, 60], [34, 139, 34], [30, 144, 255]], np.uint8)
    ablation = {}
    for k in (*LEVELS, 0):       # 0 = every skip off
        on = tuple(j for j in LEVELS if k and j != k)
        ablation[k] = evaluate(tuned, on)[0]
        pred = tuned(x, on)["final"][0].argmax(0).cpu().numpy()
        save_tile(palette[pred], os.path.join(IMAGES, "ablation", f"skip{k}.webp"), True)

    params = {}
    for name, p in tuned.named_parameters():
        block = name.split(".")[0].replace("up", "dec")
        params[block] = params.get(block, 0) + p.numel()

    train = [r for r in rows("mappingafrica-256/catalog.csv") if r["split"] == "train"]
    data = {
        "tile": TILE,
        "tileCounts": published,
        "confusionBase": evaluate(base)[0],
        "maxBoundaryProb": evaluate(tuned)[1],
        "ablation": ablation,
        "params": params,
        "medianFieldHa": round(median_field_ha(test), 2),
        "baseTrainTiles": len(train),
        "baseCountries": len({r["country"] for r in train if r["country"]}),
        "basePoints": points(train),
        "tunePoints": points(rows("finetune_mappingafrica_256/catalog_fixed.csv")),
    }
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"))
        f.write("\n")
    print({k: v for k, v in data.items() if not k.endswith("Points")}, len(data["basePoints"]), len(data["tunePoints"]))


if __name__ == "__main__":
    with torch.no_grad():
        main()
