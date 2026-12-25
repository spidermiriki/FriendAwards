/**
 * Browser-side photo processing: background removal (AI model downloaded on
 * first use, then cached) and a square crop framed on the head.
 */

const SIZE = 640;
const MAX_INPUT = 1024;

function loadImage(src: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(src);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image illisible."));
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export impossible."))), "image/webp", 0.85),
  );
}

/** Downscales big phone photos (and applies EXIF rotation) before processing. */
async function normalize(file: File): Promise<Blob> {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_INPUT / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Image illisible."))), "image/jpeg", 0.92),
  );
}

/** Square crop: head and shoulders for cut-outs, centred for plain photos. */
async function squareCrop(src: Blob, cutout: boolean): Promise<Blob> {
  const img = await loadImage(src);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  // Default: centred square on the whole photo.
  let side = Math.min(w, h);
  let x = (w - side) / 2;
  let y = (h - side) / 2;

  if (cutout) {
    const probe = document.createElement("canvas");
    probe.width = w;
    probe.height = h;
    const ctx = probe.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const alpha = ctx.getImageData(0, 0, w, h).data;
    // Horizontal extent of the subject on each row. Rows with only a few stray
    // pixels (leftovers of the cut-out) are ignored so they don't widen the frame.
    const rowMin = new Int32Array(h).fill(w);
    const rowMax = new Int32Array(h).fill(-1);
    const minCount = Math.max(3, Math.round(w * 0.02 / 2));
    let top = -1, bottom = -1;
    const xs: number[] = [];
    for (let yy = 0; yy < h; yy++) {
      xs.length = 0;
      for (let xx = 0; xx < w; xx += 2) {
        if (alpha[(yy * w + xx) * 4 + 3] > 128) xs.push(xx);
      }
      const count = xs.length;
      if (count >= minCount) {
        // Trim the outermost 2 % on each side: isolated specks don't count.
        rowMin[yy] = xs[Math.floor(count * 0.02)];
        rowMax[yy] = xs[Math.ceil(count * 0.98) - 1];
        if (top < 0) top = yy;
        bottom = yy;
      }
    }
    if (top >= 0) {
      // Head = the top part of the silhouette: measure its width and centre.
      const headEnd = top + Math.max(8, Math.round((bottom - top) * 0.15));
      let hMin = w, hMax = -1;
      for (let yy = top; yy <= headEnd; yy++) {
        if (rowMax[yy] >= 0) {
          hMin = Math.min(hMin, rowMin[yy]);
          hMax = Math.max(hMax, rowMax[yy]);
        }
      }
      const headW = Math.max(hMax - hMin, 1);
      // Head and shoulders: about 1.7 head widths, head near the top.
      side = Math.min(headW * 1.7, Math.max(w, h));
      x = (hMin + hMax) / 2 - side / 2;
      y = top - side * 0.06;
    }
  }

  const out = document.createElement("canvas");
  out.width = SIZE;
  out.height = SIZE;
  out.getContext("2d")!.drawImage(img, x, y, side, side, 0, 0, SIZE, SIZE);
  return canvasToBlob(out);
}

export type Progress = (label: string, ratio: number) => void;

/** Cut-out version (transparent background) and plain version of the same photo. */
export async function preparePhoto(file: File, onProgress: Progress) {
  onProgress("Préparation…", 0);
  const normalized = await normalize(file);
  const plain = await squareCrop(normalized, false);

  const { removeBackground } = await import("@imgly/background-removal");
  const removed = await removeBackground(normalized, {
    model: "isnet_quint8", // smallest model (~40 Mo, downloaded once): fine on phones
    output: { format: "image/png" },
    progress: (key, current, total) => {
      if (key.startsWith("fetch")) onProgress("Téléchargement du détoureur (une seule fois)…", total ? current / total : 0);
      else onProgress("Détourage en cours…", total ? current / total : 0.5);
    },
  });
  onProgress("Cadrage…", 1);
  const cutout = await squareCrop(removed, true);
  return { cutout, plain };
}
