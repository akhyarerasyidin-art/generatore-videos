import * as THREE from 'three';
const mat=(c,r=.8,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const box=(w,h,d,c,x,y,z,material=null)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material||mat(c));o.position.set(x,y+h/2,z);o.castShadow=true;o.receiveShadow=true;return o;};
const sphere=(r,c,x,y,z)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,20,16),mat(c));o.position.set(x,y,z);o.castShadow=true;return o;};
function group(parent,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;}
function book(parent,x,z,color='#d9c5a1'){
 const g=group(parent,x,.04,z);
 g.add(box(1.45,.12,1.9,color,0,0,0));g.add(box(.06,.025,1.86,'#f4ead5',-.68,.12,0));g.add(box(.06,.025,1.86,'#f4ead5',.68,.12,0));
 g.add(box(.08,.15,1.9,'#8e4b35',-.69,0,0));
 for(let i=0;i<6;i++)g.add(box(.42,.006,.025,'#b8aa91',-.28,.145,-.62+i*.2));
 return g;
}
function card(parent,x,y,z,c,label){
 const g=group(parent,x,y,z);g.add(box(.9,.055,.62,c,0,0,0));
 g.add(box(.58,.008,.035,'#fff1d5',0,.03,-.12));g.add(box(.42,.008,.035,'#fff1d5',-.08,.03,0));
 g.userData.label=label;return g;
}
export function buildWorld(scene){
 const root=group(scene);
 const floor=box(40,.3,40,'#1a2029',0,-.35,0);root.add(floor);
 // dinding ruang belajar dan jendela
 root.add(box(40,18,.35,'#202b39',0,8.5,-9));
 root.add(box(.25,18,40,'#17212c',-12,8,0));
 const windowFrame=group(root,-5,5,-8.7);
 windowFrame.add(box(5,.12,.15,'#c18a52',0,3,0));windowFrame.add(box(5,.12,.15,'#c18a52',0,-3,0));
 windowFrame.add(box(.12,6,.15,'#c18a52',-2.5,0,0));windowFrame.add(box(.12,6,.15,'#c18a52',2.5,0,0));
 windowFrame.add(box(.08,6,.16,'#c18a52',0,0,0));windowFrame.add(box(5,.08,.16,'#c18a52',0,0,0));
 const desk=group(root,0,0,0);
 desk.add(box(15,.55,8,'#785239',0,3.2,0));
 for(const x of [-6.7,6.7])for(const z of [-3.2,3.2])desk.add(box(.35,3.1,.35,'#493329',x,0,z));
 // desk lamp
 const lamp=group(desk,-5.5,3.5,-2.4);
 lamp.add(box(.8,.18,.8,'#b58b4f',0,0,0));
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,2.0,12),mat('#bd955c'));stem.position.set(0,1,0);lamp.add(stem);
 const shade=new THREE.Mesh(new THREE.ConeGeometry(.7,.7,24,1,true),new THREE.MeshStandardMaterial({color:'#d9b36e',side:THREE.DoubleSide,roughness:.6}));shade.position.set(0,2.05,0);lamp.add(shade);
 const bulb=new THREE.PointLight('#ffc878',55,13);bulb.position.set(0,1.7,0);lamp.add(bulb);
 // buku terbuka dan buku tertutup
 const open=group(desk,0,3.5,0);
 open.add(box(2.9,.12,2.0,'#eee1c8',0,0,0));open.add(box(2.9,.12,2.0,'#e7d9be',-2.9,0,0));
 for(let i=0;i<8;i++){open.add(box(2.45,.008,.025,'#b4a58b',0,.07,-.72+i*.19));open.add(box(2.45,.008,.025,'#b4a58b',-2.9,.07,-.72+i*.19));}
 const closed=book(desk,4.1,-.2,'#b56b48');closed.visible=false;
 // kartu tanya dan kalender
 const cards=[card(desk,-3.4,3.55,-2.3,'#426b78','question'),card(desk,-1.9,3.55,-2.3,'#597f72','answer'),card(desk,0,3.55,-2.3,'#a56a46','practice')];
 const calendar=group(desk,4.7,3.55,-2.7);
 calendar.add(box(2.3,.18,1.8,'#e5d9c1',0,0,0));
 for(let i=0;i<4;i++){const p=box(.38,.025,.38,['#d18b48','#5c8290','#65866b','#b46d4c'][i],-0.65+(i%2)*.9,.11,-.38+Math.floor(i/2)*.8);calendar.add(p);}
 // papan konsep
 const board=group(root,0,5.7,-6.6);board.add(box(7.5,4.3,.25,'#293d49',0,0,0));
 const nodes=[[-2,1,'#d8a75b'],[0,1,'#83a9a4'],[2,1,'#d08b63'],[-1,-.6,'#83a9a4'],[1,-.6,'#d8a75b']];
 nodes.forEach(([x,y,c])=>{const n=sphere(.27,c,x,y,.2);board.add(n);});
 const lineMat=mat('#d4c39e');
 [[-2,1,0,1],[0,1,2,1],[0,1,-1,-.6],[0,1,1,-.6]].forEach(([x,y,a,b])=>{const dx=a-x,dy=b-y;const m=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,Math.hypot(dx,dy),8),lineMat);m.position.set((x+a)/2,(y+b)/2,.16);m.rotation.z=-Math.atan2(dx,dy);board.add(m);});
 // figur mahasiswa stylized, posisi di sisi meja
 const student=group(root,-2.5,0,4.4);
 student.add(new THREE.Mesh(new THREE.CapsuleGeometry(.7,2.2,6,12),mat('#334d62'))).position.set(0,2.0,0);
 student.add(sphere(.63,'#b77c58',0,3.75,0));
 student.add(new THREE.Mesh(new THREE.CylinderGeometry(.38,.4,.16,20),mat('#20242c'))).position.set(0,4.35,0);
 const armL=group(student,-.75,2.7,.1);armL.add(box(.22,1.6,.22,'#b77c58',0,-.65,.25));armL.rotation.z=-.65;
 const armR=group(student,.75,2.7,.1);armR.add(box(.22,1.6,.22,'#b77c58',0,-.65,.25));armR.rotation.z=.65;
 // timer / focus ring
 const ring=new THREE.Mesh(new THREE.TorusGeometry(1.1,.06,10,64),new THREE.MeshStandardMaterial({color:'#e2ae61',emissive:'#6a3918',emissiveIntensity:.6}));ring.position.set(5.5,5.1,1);root.add(ring);
 // ambient props
 const plant=group(root,7,3.5,-3.5);plant.add(box(1.1,.8,1.1,'#a65f3d',0,0,0));
 for(let i=0;i<5;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.28,2.1,8),mat('#65856a'));leaf.position.set(Math.sin(i*1.3)*.4,1.4,Math.cos(i*1.3)*.4);leaf.rotation.z=(i-2)*.3;plant.add(leaf);}
 return {root,desk,open,closed,cards,calendar,board,student,ring,plant};
}
