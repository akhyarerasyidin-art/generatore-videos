import {PHRASES,CHAPTERS,DURATION} from './script.js';
export const W=1080,H=1920;
export function makeOverlay(){
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const c=canvas.getContext('2d');
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 function draw(t){
  c.clearRect(0,0,W,H);
  let g=c.createLinearGradient(0,0,0,460);g.addColorStop(0,'rgba(5,9,14,.82)');g.addColorStop(1,'rgba(5,9,14,0)');c.fillStyle=g;c.fillRect(0,0,W,460);
  g=c.createLinearGradient(0,1280,0,H);g.addColorStop(0,'rgba(5,9,14,0)');g.addColorStop(.4,'rgba(5,9,14,.78)');g.addColorStop(1,'rgba(5,9,14,.94)');c.fillStyle=g;c.fillRect(0,1280,W,H-1280);
  c.textAlign='left';c.fillStyle='#e5b66e';c.font='700 25px Inter';c.fillText('DOKUMENTER EDUKASI · PSIKOLOGI BELAJAR',70,105);
  c.fillStyle='#f4eee2';c.font='600 64px Fraunces';c.fillText('BELAJAR LEBIH CERDAS',70,195);
  const ch=[...CHAPTERS].reverse().find(x=>t>=x.at)||CHAPTERS[0];
  c.fillStyle='#e5b66e';c.font='700 34px Inter';c.fillText(ch.title,70,300);
  c.fillStyle='#eee6d8';c.font='500 28px Inter';c.fillText(ch.sub,70,348);
  // subtitle active words; wrap two lines
  const phrase=PHRASES.find((p,i)=>t>=p.s && t<(PHRASES[i+1]?.s??DURATION));
  if(phrase){
   const words=phrase.words;const line1=[],line2=[];let width=0;
   c.font='700 49px Inter';
   for(const w of words){const ww=c.measureText(w.w+' ').width;if(width+ww>930&&line1.length){line2.push(w);}else{line1.push(w);width+=ww;}}
   const lines=[line1,line2].filter(x=>x.length);
   lines.forEach((line,i)=>{let total=line.reduce((a,w)=>a+c.measureText(w.w+' ').width,0),x=(W-total)/2,y=1550+i*76;
    line.forEach(w=>{c.fillStyle=t>=w.s?'#f6efe3':'#8c877e';if(t>=w.s&&t<=w.e)c.fillStyle='#efb85f';c.fillText(w.w,x,y);x+=c.measureText(w.w+' ').width;});
   });
  }
  // ending callout
  if(t>66){c.textAlign='center';c.fillStyle='#f3c078';c.font='700 50px Inter';c.fillText('TUTUP BUKU. COBA INGAT KEMBALI.',W/2,1250);}
  c.fillStyle='rgba(255,255,255,.22)';c.fillRect(70,1810,940,4);c.fillStyle='#e5b66e';c.fillRect(70,1810,940*Math.min(1,t/DURATION),4);
 }
 return {canvas,draw};
}
