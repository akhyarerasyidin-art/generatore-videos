/* Sengaja KOSONG: video ini visual saja.
   Tanpa subtitle, judul, teks, watermark, atau elemen tulisan apa pun di frame.
   Kanvas overlay tetap ada (alpha 0) agar rantai pasca-proses repo tetap utuh. */
export const W = 1080, H = 1920;

export function makeOverlay() {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  function draw() {
    g.clearRect(0, 0, W, H); // tidak pernah menggambar apa pun
  }
  return { canvas: cv, draw };
}
