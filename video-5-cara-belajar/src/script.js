/* Naskah & timing: hasil rakitan build_audio.py (detik video absolut, sudah termasuk VO_OFFSET). */
export const VO_OFFSET = 0.1;
export const DURATION = 40.0;
export const SEG = { hook: 0.0, m1: 3.0, m2: 8.388, m3: 12.926, m4: 20.6, m5: 28.671, cta: 36.0 };
const RAW = `Otak,0.10,0.56|lu,0.56,0.79|bukan,0.79,1.36|lemot.,1.69,2.06/Nih,2.06,2.24|lima,2.24,2.49|caranya.,2.49,2.98/Pertama,,3.00,3.49/active,3.72,4.42|recall.,4.89,5.33/Tutup,5.33,5.64|catatan,,6.01,6.46/paksa,6.46,6.75|otak,6.75,6.98|lu,6.98,7.09|nginget,,7.31,7.63/bukan,7.63,7.83|baca,7.83,7.99|ulang.,7.99,8.23/Kedua,,8.39,8.90/spaced,9.08,9.42|repetition.,9.42,10.06/Belajar,10.49,10.87|dikit,10.87,11.14|tiap,11.14,11.36|hari,11.36,11.57|ngalahin,11.57,12.01|ngebut,12.01,12.33/semalam.,12.33,12.77/Ketiga,,12.93,13.43/interleaving.,13.67,14.53/Campur,14.75,15.09|topiknya,,15.09,15.61/jangan,15.79,16.22|satu,16.22,16.52|bab,16.52,16.74|doang.,17.04,17.50/Hasilnya?,17.87,18.33/Enam,18.33,18.53|puluh,18.53,18.79|satu,18.79,19.00|persen,19.00,19.30|lawan,19.30,19.56|tiga,19.56,19.77/puluh,19.77,20.02|delapan.,20.02,20.44/Keempat,,20.60,21.05/elaboration.,21.27,21.94/Tiap,22.37,22.65|fakta,,22.65,23.07/tanya,23.28,23.48|kenapa.,23.48,23.75/Yang,23.75,23.91|ngejelasin,24.34,24.90|sendiri,24.90,25.29|nilainya,25.29,25.74|sembilan,25.74,26.19|puluh,26.19,26.47/persen,,26.47,26.86/yang,27.20,27.40|enggak,27.40,27.70|cuma,27.89,28.07|tiga,28.07,28.24|puluh.,28.24,28.51/Kelima,,28.67,29.17/dual,29.43,29.71|coding.,29.71,30.20/Baca,30.57,30.83|sambil,30.83,31.23|bikin,31.23,31.56|gambar,31.56,31.96|atau,31.96,32.22|diagram.,32.22,32.75/Materi,33.13,33.45|yang,33.45,33.66|lewat,33.66,33.93|dua,33.93,34.09|jalur,,34.09,34.41/nempelnya,34.61,35.09|jauh,35.09,35.30|lebih,35.30,35.57|lama.,35.57,35.83/Nomor,36.00,36.35|berapa,36.35,36.76|yang,36.76,37.04|belum,37.04,37.38|lu,37.38,37.52|coba?,37.93,38.24/Tulis,38.24,38.54|di,38.54,38.67|komen,,38.67,39.04/gue,39.04,39.22|baca,39.22,39.47|semua!,39.47,39.84`;
export const PHRASES = RAW.split('/').map(p => {
  const words = p.split('|').map(w => {
    const m = w.match(/^(.*?),([\d.]+),([\d.]+)$/);
    return { w: m[1], s: +m[2], e: +m[3] };
  });
  return { words, s: words[0].s, e: words[words.length - 1].e };
});
