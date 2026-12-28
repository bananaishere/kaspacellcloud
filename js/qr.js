// QR helper: uses the vendored qrcode-generator (MIT) loaded as a classic script in the browser.
export function qrDataUrl(text, {cellSize = 4, margin = 1} = {}) {
  const qrcode = globalThis.qrcode;
  if (typeof qrcode !== 'function') throw Error('QR indisponível.');
  const qr = qrcode(0, 'M');
  qr.addData(String(text));
  qr.make();
  return qr.createDataURL(cellSize, margin);
}
