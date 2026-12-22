/**
 * Shrink an uploaded image to a JPEG data URL small enough that four of them
 * fit comfortably inside one Firestore document (1 MiB limit).
 */
const TARGET_BYTES = 180_000;

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // Safe: decode() has finished, pixels are retained by the element.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export async function shrinkImage(file: Blob): Promise<string> {
  const img = await loadImage(file);
  let maxSide = 900;
  let quality = 0.8;

  for (let attempt = 0; attempt < 8; attempt++) {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= TARGET_BYTES) return dataUrl;
    if (quality > 0.55) quality -= 0.1;
    else maxSide = Math.round(maxSide * 0.8);
  }
  throw new Error('That image is too large to shrink. Try a different one.');
}
