/** MP3 է, ոչ HTML/JSON սխալի էջ */
export function isLikelyMp3(bytes: ArrayBuffer | Uint8Array): boolean {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (view.length < 4) return false;
  if (view[0] === 0x3c || view[0] === 0x7b) return false;
  if (view[0] === 0x49 && view[1] === 0x44 && view[2] === 0x33) return true;
  return view[0] === 0xff && (view[1] & 0xe0) === 0xe0;
}
