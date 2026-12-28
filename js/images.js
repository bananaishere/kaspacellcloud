// Browser-side photo optimisation for albums: resize to maxSide and re-encode as JPEG so each photo
// stays small (fewer cells, lower fee). Falls back to the original bytes when optimisation is not useful.
export async function optimizeImage(fileLike, {maxSide = 1600, quality = 0.82, force = false} = {}) {
  const originalBytes = new Uint8Array(await fileLike.arrayBuffer());
  const name = fileLike.name || 'foto.jpg';
  const type = (fileLike.type || '').toLowerCase();
  const passthrough = {bytes: originalBytes, mime: type || 'application/octet-stream', name, originalBytes: originalBytes.length, optimized: false};
  const raster = /^image\/(jpeg|jpg|png|webp|bmp)$/.test(type) || /\.(jpe?g|png|webp|bmp)$/i.test(name);
  if (!raster || typeof createImageBitmap !== 'function' || typeof document === 'undefined') return passthrough;
  let bitmap;
  try { bitmap = await createImageBitmap(new Blob([originalBytes], {type: type || 'image/jpeg'})); } catch { return passthrough; }
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    if (!force && scale === 1 && originalBytes.length <= 180 * 1024 && /jpeg|png/.test(type)) {
      return {...passthrough, width: bitmap.width, height: bitmap.height};
    }
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) return {...passthrough, width: bitmap.width, height: bitmap.height};
    const optimised = new Uint8Array(await blob.arrayBuffer());
    const base = name.replace(/\.(png|webp|bmp|jpe?g)$/i, '');
    return {
      bytes: optimised, mime: 'image/jpeg', name: base + '.jpg', width, height,
      originalBytes: originalBytes.length, optimized: optimised.length < originalBytes.length || scale < 1,
    };
  } catch {
    return passthrough;
  } finally {
    try { bitmap.close?.(); } catch {}
  }
}
