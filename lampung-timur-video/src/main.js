import * as THREE from 'three';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

const W=1080,H=1920, canvas=document.querySelector('#scene'), layer=document.querySelector('#grafis');
const ctx=layer.getContext('2d');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(1); renderer.setSize(W,H,false); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.08;
const scene=new THREE.Scene(); scene.background=new THREE.Color('#172c30'); scene.fog=new THREE.Fog('#172c30',48,155);
const camera=new THREE.PerspectiveCamera(37,W/H,.1,260);
const hemi=new THREE.HemisphereLight(0xbbe1dc,0x465135,2.1);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffd29b,3.2);sun.position.set(-28,48,25);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-50;sun.shadow.camera.right=50;sun.shadow.camera.top=60;sun.shadow.camera.bottom=-50;scene.add(sun);
const fill=new THREE.DirectionalLight(0x85b8c2,1.15);fill.position.set(26,18,-25);scene.add(fill);
const mat=(color,roughness=.86)=>new THREE.MeshStandardMaterial({color,roughness});
const land=mat('#62764b'), soil=mat('#896e4c'), leafA=mat('#214f3e'),leafB=mat('#397254'),leafC=mat('#668651'), bark=mat('#604632'), water=mat('#397e82',.28), pale=mat('#dfcda7'), roof=mat('#984c36'), gold=mat('#e8b969');
const world=new THREE.Group();scene.add(world);
const ground=new THREE.Mesh(new THREE.CylinderGeometry(43,45,3.2,96),land);ground.position.y=-1.8;ground.receiveShadow=true;ground.castShadow=true;world.add(ground);
const top=new THREE.Mesh(new THREE.CylinderGeometry(43,43,1.2,96),mat('#6e8050'));top.position.y=-.1;top.receiveShadow=true;world.add(top);
// Lapisan tanah bergaris pada sisi diorama.
for(let j=0;j<3;j++){const ring=new THREE.Mesh(new THREE.TorusGeometry(43.1-j*.12,.11,6,128),j===1?soil:mat('#a98b5e'));ring.rotation.x=Math.PI/2;ring.position.y=-.82-j*.72;world.add(ring);}
// Sungai berkelok yang membelah hutan.
const riverPts=[[-22,0.32,25],[-15,.30,18],[-12,.32,8],[-4,.3,2],[3,.3,-8],[12,.31,-17],[18,.3,-27],[27,.28,-34]].map(p=>new THREE.Vector3(...p));
const river=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(riverPts),110,2.15,12,false),water);river.receiveShadow=true;world.add(river);
// Jalur tanah menuju kampung.
const pathPts=[[-30,.35,5],[-21,.35,3],[-15,.35,1],[-9,.35,-3],[-6,.35,-13]].map(p=>new THREE.Vector3(...p));
world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pathPts),48,.78,8,false),soil));
// Pepohonan, tersusun dari kelompok instans untuk efisiensi.
let seed=42;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const trunks=[],crowns=[];
for(let i=0;i<390;i++){
  const a=rand()*Math.PI*2, r=11+Math.sqrt(rand())*29,x=Math.cos(a)*r,z=Math.sin(a)*r;
  if(Math.hypot(x,z)<13 || (Math.abs(x+8)<5 && z<3&&z>-19) || (Math.abs(x-19)<8&&z>8&&z<27))continue;
  const h=3.1+rand()*5.6,s=.65+rand()*.9;
  trunks.push([x,-.05+h*.25,z,h,s]);crowns.push([x,-.05+h*.78,z,1.6*s,1.45*s,1.55*s,rand()]);
}
function instanced(geometry,material,data,setup){const im=new THREE.InstancedMesh(geometry,material,data.length);const o=new THREE.Object3D();data.forEach((d,i)=>{setup(o,d,i);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.castShadow=true;im.receiveShadow=true;world.add(im);return im;}
instanced(new THREE.CylinderGeometry(.18,.34,1,7),bark,trunks,(o,d)=>{o.position.set(d[0],d[1],d[2]);o.scale.set(d[4],d[3],d[4]);});
instanced(new THREE.IcosahedronGeometry(1,1),leafA,crowns.filter((_,i)=>i%3===0),(o,d)=>{o.position.set(d[0],d[1],d[2]);o.scale.set(d[3],d[4],d[5]);o.rotation.y=d[6]*6;});
instanced(new THREE.IcosahedronGeometry(1,1),leafB,crowns.filter((_,i)=>i%3===1),(o,d)=>{o.position.set(d[0],d[1],d[2]);o.scale.set(d[3],d[4],d[5]);o.rotation.y=d[6]*6;});
instanced(new THREE.IcosahedronGeometry(1,1),leafC,crowns.filter((_,i)=>i%3===2),(o,d)=>{o.position.set(d[0],d[1],d[2]);o.scale.set(d[3],d[4],d[5]);o.rotation.y=d[6]*6;});
// Rumah kampung dan balai kecil.
function house(x,z,s=1){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(4*s,2.2*s,3.2*s),pale);body.position.y=1.15*s;body.castShadow=true;g.add(body);const r=new THREE.Mesh(new THREE.ConeGeometry(2.9*s,1.8*s,4),roof);r.rotation.y=Math.PI/4;r.position.y=3.1*s;r.scale.z=.78;r.castShadow=true;g.add(r);for(const xx of [-1.1,1.1]){const w=new THREE.Mesh(new THREE.BoxGeometry(.62*s,.7*s,.08*s),mat('#2f5960'));w.position.set(xx*s,1.5*s,1.62*s);g.add(w);}g.position.set(x,0,z);world.add(g);return g;}
[[-23,5,.78],[-18,9,.68],[-22,-3,.62],[-14,10,.72],[-27,-2,.7]].forEach(a=>house(...a));
// Landmark Sukadana: menara penanda yang bersifat ilustratif, bukan replika bangunan tertentu.
const monument=new THREE.Group();world.add(monument);monument.position.set(16,0,18);
const plinth=new THREE.Mesh(new THREE.CylinderGeometry(3.4,4.1,.9,8),soil);plinth.position.y=.4;monument.add(plinth);
const tower=new THREE.Mesh(new THREE.BoxGeometry(2.7,7,2.7),mat('#d5bd88'));tower.position.y=4.2;tower.castShadow=true;monument.add(tower);
const cap=new THREE.Mesh(new THREE.ConeGeometry(2.1,2.4,4),roof);cap.rotation.y=Math.PI/4;cap.position.y=9;monument.add(cap);
for(let y=2;y<7;y+=1.3){const slit=new THREE.Mesh(new THREE.BoxGeometry(.35,.7,.06),mat('#385257'));slit.position.set(0,y,1.37);monument.add(slit);}
// Gajah Sumatra bergaya diorama.
const elephant=new THREE.Group();world.add(elephant);elephant.position.set(18,0,-5);elephant.rotation.y=-.48;
const gray=mat('#707b70'),grayLight=mat('#899387'),ivory=mat('#eee1c4');
function ell(parent,material,pos,scale,geo=new THREE.SphereGeometry(1,18,14)){const m=new THREE.Mesh(geo,material);m.position.set(...pos);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
ell(elephant,gray,[0,2.1,0],[2.4,1.55,1.4]);ell(elephant,grayLight,[1.45,2.65,.08],[1.18,1.25,1.18]);ell(elephant,gray,[-.2,2.85,-1.04],[.78,.92,.34]);
// Belalai terdiri atas ruas pendek, melengkung ke bawah.
for(let i=0;i<7;i++){const seg=new THREE.Mesh(new THREE.CylinderGeometry(.34-i*.025,.39-i*.025,.62,12),i%2?gray:grayLight);seg.position.set(2.25+i*.12,2.1-i*.31,.23);seg.rotation.z=-.22;seg.castShadow=true;elephant.add(seg);}
for(const x of [-1.5,-.4,1]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.39,.46,1.45,12),gray);leg.position.set(x,.76,.25);leg.castShadow=true;elephant.add(leg);}
ell(elephant,ivory,[2.05,1.95,.42],[.48,.13,.16],new THREE.ConeGeometry(.19,.84,10));
// Semak-semak dan batu-batu kecil yang memberi skala.
instanced(new THREE.DodecahedronGeometry(1,0),mat('#9b8b69'),Array.from({length:44},()=>{const a=rand()*6.28,r=14+rand()*27;return [Math.cos(a)*r,.05,Math.sin(a)*r,.3+rand()*.65];}),(o,d)=>{o.position.set(d[0],d[1],d[2]);o.scale.set(d[3],d[3]*.62,d[3]);});
// Kabut atmosfer berupa titik cahaya lembut.
const dustGeo=new THREE.BufferGeometry();const dustPositions=new Float32Array(180*3);for(let i=0;i<180;i++){dustPositions[i*3]=(rand()-.5)*72;dustPositions[i*3+1]=1+rand()*17;dustPositions[i*3+2]=(rand()-.5)*72;}dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));
const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xffd99a,size:.16,transparent:true,opacity:.56,sizeAttenuation:true}));world.add(dust);
// Batas rumput di puncak pulau.
const rim=new THREE.Mesh(new THREE.TorusGeometry(42.2,.25,9,128),mat('#a7a16a'));rim.rotation.x=Math.PI/2;rim.position.y=.48;world.add(rim);

const beats=[
 {at:0,chapter:'LANSKAP DI TIMUR LAMPUNG',line:'Hutan, sungai, dan permukiman bertaut.'},
 {at:.15,chapter:'JEJAK KEHIDUPAN',line:'Kehidupan tumbuh bersama tanah dan air.'},
 {at:.32,chapter:'WAY KAMBAS',line:'Hutan dataran rendah, rumah bagi satwa liar.'},
 {at:.51,chapter:'BABAK PEMERINTAHAN',line:'1999 · Kabupaten Lampung Timur dibentuk.'},
 {at:.72,chapter:'SUKADANA',line:'Ibu kota kabupaten dan pusat pemerintahan.'},
 {at:.86,chapter:'MASA DEPAN',line:'Merawat alam, kehidupan warga, dan warisan lokal.'}
];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let DURATION=60, playing=false, busy=false, t=0, last=0, audioEl=null,audioBuf=null;
window.__loadVO=async b64=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const ac=new AudioContext();audioBuf=await ac.decodeAudioData(bytes.buffer.slice(0));ac.close();DURATION=audioBuf.duration+3;document.querySelector('#seek').max=DURATION;document.querySelector('#total').textContent=DURATION.toFixed(1);audioEl=new Audio(URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'})));audioEl.preload='auto';document.querySelector('#state').textContent=`Narasi bahasa Indonesia siap · ${audioBuf.duration.toFixed(1)} detik`;paint(0);};
function stateAt(time){const p=clamp(time/DURATION,0,.99999);let k=0;for(let i=1;i<beats.length;i++)if(p>=beats[i].at)k=i;const a=beats[k],b=beats[Math.min(k+1,beats.length-1)];return {p,k,a,b,u:(p-a.at)/(Math.max(.001,b.at-a.at))};}
function drawText(time){ctx.clearRect(0,0,W,H);const {p,a,k}=stateAt(time);const top=ctx.createLinearGradient(0,0,0,560);top.addColorStop(0,'rgba(7,17,19,.75)');top.addColorStop(1,'rgba(7,17,19,0)');ctx.fillStyle=top;ctx.fillRect(0,0,W,560);const bottom=ctx.createLinearGradient(0,1320,0,H);bottom.addColorStop(0,'rgba(6,13,13,0)');bottom.addColorStop(.45,'rgba(6,13,13,.68)');bottom.addColorStop(1,'rgba(6,13,13,.92)');ctx.fillStyle=bottom;ctx.fillRect(0,1320,W,H-1320);
ctx.textAlign='left';ctx.fillStyle='#edc77e';ctx.font='700 25px Arial,sans-serif';ctx.letterSpacing='5px';ctx.fillText('DOKUMENTER SEJARAH 3D',76,122);ctx.textAlign='right';ctx.fillStyle='rgba(255,246,226,.74)';ctx.font='600 22px Arial,sans-serif';ctx.letterSpacing='2px';ctx.fillText('LAMPUNG · INDONESIA',1004,122);
const intro=1-smooth((p-.22)/.07);if(intro>.01){ctx.globalAlpha=intro;ctx.textAlign='center';ctx.fillStyle='#f2c879';ctx.font='700 25px Arial,sans-serif';ctx.letterSpacing='7px';ctx.fillText('SEBUAH KISAH TENTANG ALAM DAN MANUSIA',540,390);ctx.fillStyle='#fff3dd';ctx.font='600 106px Georgia,serif';ctx.letterSpacing='-2px';ctx.fillText('Lampung Timur',540,520);ctx.fillStyle='rgba(255,244,224,.86)';ctx.font='400 34px Arial,sans-serif';ctx.letterSpacing='1px';ctx.fillText('Hutan · sejarah · kehidupan',540,578);ctx.globalAlpha=1;}
ctx.textAlign='left';ctx.fillStyle='#edc77e';ctx.font='700 25px Arial,sans-serif';ctx.letterSpacing='4px';ctx.fillText(`0${k+1}  /  06`,78,1510);ctx.fillStyle='#fff2db';ctx.font='600 51px Georgia,serif';ctx.letterSpacing='0px';ctx.fillText(a.chapter,78,1590);ctx.fillStyle='rgba(255,244,224,.91)';ctx.font='400 30px Arial,sans-serif';ctx.fillText(a.line,78,1650);
const prog=clamp(p,0,1);ctx.fillStyle='rgba(255,255,255,.24)';ctx.fillRect(78,1710,924,4);ctx.fillStyle='#e9bd70';ctx.fillRect(78,1710,924*prog,4);
ctx.textAlign='center';ctx.fillStyle='rgba(255,243,221,.62)';ctx.font='500 21px Arial,sans-serif';ctx.letterSpacing='0px';ctx.fillText('Visualisasi ilustratif, bukan rekonstruksi berskala.',540,1815);
}
function paint(time){t=clamp(time,0,DURATION);const {p,k,u}=stateAt(t);const smoothU=smooth(u);const targetX=THREE.MathUtils.lerp(-5,6,p);const targetZ=THREE.MathUtils.lerp(8,-3,p);const orbit=.18*Math.sin(p*Math.PI*2);camera.position.set(targetX+36*Math.sin(p*5.7+1.2)+orbit*18,34+13*Math.sin(p*3.2),targetZ+49*Math.cos(p*5.7+1.2));camera.lookAt(targetX,2,targetZ);camera.fov=THREE.MathUtils.lerp(40,34,smoothU);camera.updateProjectionMatrix();world.rotation.y=.025*Math.sin(p*6.28);elephant.position.x=18+.42*Math.sin(t*.45);dust.rotation.y=t*.012;
const twilight=Math.max(0,(p-.78)/.22);scene.background.setRGB(THREE.MathUtils.lerp(.09,.035,twilight),THREE.MathUtils.lerp(.17,.10,twilight),THREE.MathUtils.lerp(.18,.14,twilight));scene.fog.color.copy(scene.background);sun.intensity=THREE.MathUtils.lerp(3.2,2.4,twilight);hemi.intensity=THREE.MathUtils.lerp(2.1,1.45,twilight);renderer.render(scene,camera);drawText(t);document.querySelector('#seek').value=t;document.querySelector('#now').textContent=t.toFixed(1);}
function tick(now){requestAnimationFrame(tick);if(!playing||busy)return;const dt=Math.min(.12,(now-last)/1000);last=now;if(audioEl){if(t>=audioBuf.duration){t+=dt;}else if(!audioEl.paused){t=audioEl.currentTime;}}else t+=dt;if(t>=DURATION){t=DURATION;setPlaying(false);}paint(t);}
function setPlaying(v){playing=v;document.querySelector('#play').textContent=v?'Jeda':'Putar';last=performance.now();if(audioEl){if(v){if(t>=DURATION-.1)t=0;audioEl.currentTime=Math.min(t,audioBuf.duration);audioEl.play().catch(()=>{});}else audioEl.pause();}}
async function exportMP4(){if(busy)return;if(!('VideoEncoder'in window)){document.querySelector('#state').textContent='Ekspor MP4 memerlukan Chrome atau Edge terbaru di komputer.';return;}busy=true;setPlaying(false);document.querySelector('#export').disabled=true;try{const fps=30,dur=DURATION,total=Math.ceil(dur*fps),vw=1080,vh=1920;let config;for(const codec of ['avc1.640032','avc1.4d0032','avc1.420032']){const c={codec,width:vw,height:vh,bitrate:14_000_000,framerate:fps};if((await VideoEncoder.isConfigSupported(c)).supported){config=c;break;}}if(!config)throw new Error('Enkoder H.264 tidak tersedia pada peramban ini.');const mux=new Muxer({target:new ArrayBufferTarget(),video:{codec:'avc',width:vw,height:vh,frameRate:fps},...(audioBuf?{audio:{codec:'aac',sampleRate:48000,numberOfChannels:2}}:{}),fastStart:'in-memory'});let err=null;const ve=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>{err=e;}});ve.configure(config);if(audioBuf&&'AudioEncoder'in window){const acfg={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000};if((await AudioEncoder.isConfigSupported(acfg)).supported){const off=new OfflineAudioContext(2,Math.ceil(dur*48000),48000);const src=off.createBufferSource();src.buffer=audioBuf;src.connect(off.destination);src.start(0);const mix=await off.startRendering();const ae=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error:e=>{err=e;}});ae.configure(acfg);for(let i=0;i<mix.length;i+=4800){const n=Math.min(4800,mix.length-i),data=new Float32Array(n*2);data.set(mix.getChannelData(0).subarray(i,i+n),0);data.set(mix.getChannelData(1).subarray(i,i+n),n);const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/48000*1e6),data});ae.encode(ad);ad.close();}await ae.flush();}}
const out=document.createElement('canvas');out.width=vw;out.height=vh;const ox=out.getContext('2d');for(let i=0;i<total;i++){if(err)throw err;paint(i/fps);ox.drawImage(canvas,0,0,vw,vh);ox.drawImage(layer,0,0,vw,vh);const vf=new VideoFrame(out,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});ve.encode(vf,{keyFrame:i%60===0});vf.close();while(ve.encodeQueueSize>5)await new Promise(r=>setTimeout(r,10));if(i%15===0){document.querySelector('#state').textContent=`Merender video · ${Math.round(i/total*100)}% · jangan tutup halaman`;await new Promise(r=>setTimeout(r,0));}}await ve.flush();if(err)throw err;mux.finalize();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([mux.target.buffer],{type:'video/mp4'}));a.download='Dokumenter-Sejarah-Lampung-Timur.mp4';a.click();document.querySelector('#state').textContent='Selesai · video MP4 1080 × 1920 dengan narasi';}catch(e){document.querySelector('#state').textContent='Ekspor gagal: '+e.message;}finally{busy=false;document.querySelector('#export').disabled=false;paint(t);}}
document.querySelector('#play').onclick=()=>setPlaying(!playing);document.querySelector('#export').onclick=exportMP4;document.querySelector('#seek').oninput=e=>{setPlaying(false);paint(+e.target.value);};window.addEventListener('resize',()=>{});document.querySelector('#total').textContent=DURATION.toFixed(1);paint(0);requestAnimationFrame(tick);
