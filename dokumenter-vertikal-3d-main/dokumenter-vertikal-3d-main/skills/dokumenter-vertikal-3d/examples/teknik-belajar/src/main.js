import * as THREE from 'three';
import {Muxer,ArrayBufferTarget} from 'mp4-muxer';
import {buildWorld} from './world.js';
import {makeOverlay,W,H} from './overlay.js';
import {DURATION} from './script.js';
import '@fontsource/fraunces/latin-500.css';import '@fontsource/fraunces/latin-600.css';import '@fontsource/inter/latin-500.css';import '@fontsource/inter/latin-600.css';import '@fontsource/inter/latin-700.css';
const Q=new URLSearchParams(location.search),RENDER=Q.has('render'),SCALE=+(Q.get('scale')||1),RW=Math.round(W*SCALE),RH=Math.round(H*SCALE);
const canvas=document.getElementById('c');const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setPixelRatio(1);renderer.setSize(RW,RH,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();scene.background=new THREE.Color('#111a25');scene.fog=new THREE.FogExp2('#17222d',.012);
const camera=new THREE.PerspectiveCamera(42,W/H,.1,100);const hemi=new THREE.HemisphereLight('#b7cce0','#35251d',2.1);scene.add(hemi);
const key=new THREE.DirectionalLight('#ffd49a',4.2);key.position.set(-7,13,8);key.castShadow=true;key.shadow.mapSize.set(2048,2048);scene.add(key);
const rim=new THREE.DirectionalLight('#6b9db4',2.4);rim.position.set(7,8,-8);scene.add(rim);
const world=buildWorld(scene),overlay=makeOverlay();const ovTex=new THREE.CanvasTexture(overlay.canvas);ovTex.colorSpace=THREE.SRGBColorSpace;
const ovScene=new THREE.Scene(),ovCam=new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,.1,10);const ovMat=new THREE.MeshBasicMaterial({map:ovTex,transparent:true,depthTest:false});const ovMesh=new THREE.Mesh(new THREE.PlaneGeometry(W,H),ovMat);ovMesh.position.z=-1;ovScene.add(ovMesh);
const V=(x,y,z)=>new THREE.Vector3(x,y,z),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,t)=>{let x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);};
const shots=[
 [0,[9,9,16],[3.8,7.3,13],[0,3,0],[0,3.5,0],44,39],
 [6.8,[3.8,7.3,13],[1.5,5.8,10],[0,3.5,0],[0,3.5,0],39,35],
 [11.2,[1.5,5.8,10],[3.7,5.0,9],[0,3.5,0],[1.4,3.5,0],37,34],
 [23.5,[4.8,6.3,10],[5.5,6.0,9],[2,3.5,0],[4.5,4,0],39,35],
 [34,[1.5,6.2,11],[-.5,7.0,9],[0,5.2,-6],[0,5.2,-6],42,38],
 [43,[.5,6.0,11],[-1,5.6,8],[0,3.5,0],[0,3.5,0],40,35],
 [53,[5.8,6.2,12],[2.5,5.6,9],[0,3.5,0],[0,3.5,0],39,35],
 [62,[8,9,15],[10,11,18],[0,3,0],[0,3,0],42,48]
];
function renderAt(t){
 t=Math.max(0,Math.min(DURATION,t));let i=0;for(let k=0;k<shots.length;k++)if(t>=shots[k][0])i=k;
 const s=shots[i],end=shots[i+1]?.[0]??DURATION,u=smooth(s[0],end,t),p=V(...s[1]).lerp(V(...s[2]),u),target=V(...s[3]).lerp(V(...s[4]),u);
 camera.position.copy(p);camera.fov=lerp(s[5],s[6],u);camera.updateProjectionMatrix();camera.lookAt(target);
 // Deterministic object choreography keyed only to t
 const recall=smooth(11.2,13.5,t),spacing=smooth(23.5,26,t),explain=smooth(34,36,t),mix=smooth(43,45,t),feedback=smooth(53,56,t);
 world.open.visible=t<13.6||t>20.7;world.closed.visible=t>=13.6&&t<20.7;
 world.closed.position.set(4.1,3.55+Math.sin(t*2)*.035,-.2);world.closed.rotation.y= t>=13.6&&t<20.7?-.12:0;
 world.cards.forEach((o,j)=>{o.position.y=3.55+Math.sin(t*2.1+j)*.12*(recall||mix);o.position.x=[-3.4,-1.9,0][j]+(mix?Math.sin(t*2+j)*.5:0);o.visible=t>11&&t<23||t>43&&t<53;});
 world.calendar.visible=t>=23.5&&t<34;world.calendar.rotation.y=Math.sin(t*1.2)*.12;
 world.board.visible=t>=34&&t<43;world.student.rotation.y=Math.sin(t*.5)*.08;
 world.ring.rotation.z=t*.5;world.ring.scale.setScalar(1+.08*Math.sin(t*2));
 world.plant.rotation.y=Math.sin(t*.3)*.05;
 // subtle light shift between sections
 key.intensity=lerp(3.2,4.8,smooth(0,70,t));rim.intensity=2+Math.sin(t*.18)*.25;
 overlay.draw(t);ovTex.needsUpdate=true;
 renderer.setRenderTarget(null);renderer.clear();renderer.render(scene,camera);renderer.clearDepth();renderer.render(ovScene,ovCam);
}
window.renderAt=renderAt;window.DURATION=DURATION;
window.ready=document.fonts.ready.then(()=>{renderAt(+(Q.get('t')||0));return true;});
let T=0,playing=false,last=0,busy=false,voBuf=null,voEl=null;const O=0;
const $=id=>document.getElementById(id),stamp=()=>{$('time').textContent=T.toFixed(1)+' / '+DURATION+' dtk';};
async function loadVO(file){
 const bytes=await file.arrayBuffer();const ac=new AudioContext();voBuf=await ac.decodeAudioData(bytes.slice(0));await ac.close();
 if(voEl)voEl.pause();voEl=new Audio(URL.createObjectURL(file));voEl.preload='auto';
 $('status').textContent='Narasi dimuat: '+voBuf.duration.toFixed(1)+' detik'+(Math.abs(voBuf.duration-DURATION)>1.5?' — durasi berbeda dari video, timing subtitle mungkin perlu disesuaikan.':'.');
}
function setPlay(p){playing=p;$('play').textContent=p?'Jeda':'Putar';if(voEl){const v=T-O;if(p&&v>=0&&v<voEl.duration){voEl.currentTime=v;voEl.play();}else voEl.pause();}last=performance.now();}
function loop(now){requestAnimationFrame(loop);if(!playing||busy)return;T+=Math.min((now-last)/1000,.25);last=now;if(voEl){const v=T-O;if(v>=0&&v<voEl.duration){if(voEl.paused){voEl.currentTime=v;voEl.play();}else if(!voEl.seeking)T=O+voEl.currentTime;}}if(T>=DURATION){T=DURATION;setPlay(false);}renderAt(T);$('seek').value=T;stamp();}
async function exportMP4(){
 if(busy)return;if(!('VideoEncoder'in window)){$('status').textContent='Gunakan Chrome atau Edge terbaru untuk ekspor MP4.';return;}
 setPlay(false);busy=true;$('export').disabled=true;
 try{
  const fps=30,total=Math.round(DURATION*fps);let vcfg=null,vName='avc';
  for(const codec of ['avc1.640032','avc1.64002a','avc1.4d002a','avc1.42002a']){const c={codec,width:RW,height:RH,bitrate:12e6,framerate:fps};if((await VideoEncoder.isConfigSupported(c)).supported){vcfg=c;break;}}
  if(!vcfg){const c={codec:'vp09.00.40.08',width:RW,height:RH,bitrate:12e6,framerate:fps};if((await VideoEncoder.isConfigSupported(c)).supported){vcfg=c;vName='vp9';}}
  if(!vcfg)throw new Error('Encoder video tidak tersedia di browser ini.');
  let acfg=null,aName='aac';if(voBuf&&'AudioEncoder'in window){for(const [codec,name] of [['mp4a.40.2','aac'],['opus','opus']]){const c={codec,sampleRate:48000,numberOfChannels:2,bitrate:192000};if((await AudioEncoder.isConfigSupported(c)).supported){acfg=c;aName=name;break;}}}
  const withAudio=!!acfg;const muxer=new Muxer({target:new ArrayBufferTarget(),video:{codec:vName,width:RW,height:RH,frameRate:fps},...(withAudio?{audio:{codec:aName,sampleRate:48000,numberOfChannels:2}}:{}),fastStart:'in-memory'});
  let err=null;const ve=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>err=e});ve.configure(vcfg);
  if(withAudio){const off=new OfflineAudioContext(2,Math.ceil(DURATION*48000),48000),source=off.createBufferSource();source.buffer=voBuf;source.connect(off.destination);source.start(O);const mix=await off.startRendering();const ae=new AudioEncoder({output:(c,m)=>muxer.addAudioChunk(c,m),error:e=>err=e});ae.configure(acfg);for(let i=0;i<mix.length;i+=4800){const n=Math.min(4800,mix.length-i),data=new Float32Array(n*2);data.set(mix.getChannelData(0).subarray(i,i+n),0);data.set(mix.getChannelData(1).subarray(i,i+n),n);const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/48000*1e6),data});ae.encode(ad);ad.close();}await ae.flush();}
  for(let i=0;i<total;i++){if(err)throw err;renderAt(i/fps);const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});ve.encode(frame,{keyFrame:i%60===0});frame.close();while(ve.encodeQueueSize>5)await new Promise(r=>setTimeout(r,5));if(i%30===0){$('status').textContent='Merender '+Math.round(i/total*100)+'% — jangan tutup tab.';await new Promise(r=>setTimeout(r,0));}}
  await ve.flush();if(err)throw err;muxer.finalize();const url=URL.createObjectURL(new Blob([muxer.target.buffer],{type:'video/mp4'}));const a=document.createElement('a');a.href=url;a.download='Bukan-Lama-Lamaan-Tapi-Tepat-Caranya.mp4';a.click();$('status').textContent='Render selesai. MP4 '+(withAudio?'dengan narasi.':'tanpa audio (browser tidak mendukung AudioEncoder).');
 }catch(e){$('status').textContent='Ekspor gagal: '+e.message;}busy=false;$('export').disabled=false;
}
if(!RENDER){if(window.VO_B64){const raw=atob(window.VO_B64),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);loadVO(new File([bytes],'narasi.wav',{type:'audio/wav'})).catch(()=>{$('status').textContent='Audio tertanam tidak bisa dibaca; muat audio secara manual.';});}$('play').onclick=()=>{if(T>=DURATION)T=0;setPlay(!playing);};$('seek').max=DURATION;$('seek').oninput=e=>{T=+e.target.value;setPlay(false);renderAt(T);stamp();};$('vo').onchange=e=>e.target.files[0]&&loadVO(e.target.files[0]);$('export').onclick=exportMP4;requestAnimationFrame(loop);stamp();}
