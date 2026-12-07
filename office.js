/* NEXUS HQ / spatial workspace. Three.js is pinned; the 2D plan does not require WebGL. */
const $=id=>document.getElementById(id), agents=window.nexus.agents, world=$('world'), viewport=$('viewport'), map=$('map');

/* HQ clock: real device time, explicitly displayed in the Europe/Rome time zone. */
const hqTimeFormat=new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const hqDateFormat=new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'});
let hqClockSecond=-1,hqClockValue=null;
function hqClock(nowMs=Date.now()){
 const second=Math.floor(nowMs/1000);
 if(second!==hqClockSecond||!hqClockValue){const date=new Date(nowMs);hqClockValue={time:hqTimeFormat.format(date),date:hqDateFormat.format(date),second};hqClockSecond=second}
 return hqClockValue;
}

const W=18,D=14, PX=44, mx=x=>450+x*PX,mz=z=>350+z*PX;
const furniture=[
 {type:'desk',x:-4.8,z:-4,w:2.7,d:1.05,ceo:true},{type:'desk',x:2.6,z:-3,w:2.4,d:1},{type:'desk',x:6.1,z:-3,w:2.4,d:1},
 {type:'table',x:-5.2,z:3.75,w:3.5,d:1.6},{type:'sofa',x:6.6,z:5.5,w:3.1,d:1.05},{type:'coffee',x:6.1,z:3.55,w:1.6,d:.75},
 {type:'cabinet',x:-8.05,z:-4.7,w:.65,d:2.7},{type:'cabinet',x:8.1,z:-5,w:.65,d:2.4},
 {type:'reception',x:2.4,z:5.5,w:2.4,d:.85}];
const walls=[{x:-1.55,z:-4.7,w:.14,d:4.6},{x:-1.55,z:-.05,w:.14,d:1.15},{x:-6.35,z:.6,w:5.3,d:.14},{x:-2.3,z:.6,w:1.5,d:.14}];
const plants=[[-8.1,-6.1],[-2.35,-6.1],[.1,-6.1],[8.1,-6.1],[-8.0,6.0],[8.05,1.4],[8.0,6.1]];
const seats=[{x:-4.8,z:-3.14},{x:2.6,z:-2.14}];const obstacles=[...walls,...furniture,...plants.map(([x,z])=>({x,z,w:.6,d:.6}))];
let mode=3,entered=false,ready=false,failed=false,locked=false,near=-1;
const player={x:0,z:5.1,yaw:0,pitch:0},keys=new Set();
function free(x,z,r=.29){return Math.abs(x)<W/2-r&&Math.abs(z)<D/2-r&&!obstacles.some(o=>Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r)}
function escapePointer(){if(document.pointerLockElement)document.exitPointerLock?.();keys.clear()}
function zone(x,z){return z<.6?(x<-1.55?'UFFICIO CEO':x>4.35?'NEXUS PUBLISHING':'OPERATIONS'):(x<-1.55?'SALA RIUNIONI':x>4.5?'LOUNGE':'RECEPTION')}
function reset(){player.x=0;player.z=5.1;player.yaw=0;player.pitch=0;keys.clear();document.activeElement?.blur()}
function switchView(v){mode=v;escapePointer();world.hidden=v!==3;$('plan').hidden=v!==2;$('view3').classList.toggle('active',v===3);$('view2').classList.toggle('active',v===2);$('enter').hidden=v===2||entered;$('crosshair').hidden=true;$('interact').hidden=true;$('touch').hidden=v!==3||!entered||!matchMedia('(pointer:coarse)').matches;$('help').textContent=v===3?'WASD / frecce · mouse o trascina · E interagisci · ESC libera il mouse':'Seleziona un agente sulla planimetria per accedere al suo pannello.';$('room').textContent=v===2?'PIANO 01 / PLANIMETRIA':zone(player.x,player.z);$('sceneStatus').textContent=v===2?'Stato del team in tempo reale':failed?'WebGL non disponibile':ready?'Prima persona · workspace':'Caricamento ambiente 3D…';if(v===3&&failed)switchView(2)}
$('view3').onclick=()=>switchView(3);$('view2').onclick=()=>switchView(2);$('home').onclick=reset;$('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else viewport.requestFullscreen?.().catch(()=>{})};
function interact(i=near){if(i<0)return;window.nexus.select(i);escapePointer();if(i===2){window.nexus.openReception();return}if(i===3){window.nexus.openMuse();return}if(i===1){window.nexus.openNova();return}if(document.fullscreenElement)document.exitFullscreen?.().then(()=>window.nexus.openCEO()).catch(()=>window.nexus.openCEO());else window.nexus.openCEO()}
$('touchE').onclick=()=>interact();
function begin(){if(!ready)return;document.activeElement?.blur();entered=true;$('enter').hidden=true;$('crosshair').hidden=false;if(matchMedia('(pointer:coarse)').matches)$('touch').hidden=false;else lockPointer()}
function lockPointer(){try{const p=world.querySelector('canvas')?.requestPointerLock?.();p?.catch?.(()=>{})}catch{}}
$('start').onclick=begin;
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===world.querySelector('canvas');if(!locked)keys.clear();$('crosshair').hidden=mode!==3||!entered;});
function look(dx,dy){player.yaw-=dx*.0023;player.pitch=Math.max(-1.18,Math.min(1.18,player.pitch-dy*.0023))}
document.addEventListener('mousemove',e=>{if(locked&&mode===3)look(e.movementX,e.movementY)});
const moveCodes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
document.addEventListener('keydown',e=>{if(mode!==3||!entered||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|BUTTON|SELECT/.test(document.activeElement?.tagName)&&!locked)return;if(moveCodes.has(e.code)){keys.add(e.code);e.preventDefault()}if(e.code==='KeyE'&&!e.repeat)interact();if(e.code==='Escape'){keys.clear();escapePointer()}});
document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
document.querySelectorAll('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)});for(let n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>keys.delete(b.dataset.key))});
let drag=null;
world.addEventListener('pointerdown',e=>{if(!entered||mode!==3||locked)return;world.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,moved:false};if(document.activeElement instanceof HTMLElement)document.activeElement.blur()});
world.addEventListener('pointermove',e=>{if(drag&&!locked){let dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved||=Math.abs(dx)+Math.abs(dy)>2;look(dx,dy);drag.x=e.clientX;drag.y=e.clientY}});
world.addEventListener('pointerup',()=>{if(drag&&!drag.moved&&!matchMedia('(pointer:coarse)').matches)lockPointer();drag=null});world.addEventListener('pointercancel',()=>drag=null);
function movePlayer(dt){let f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),s=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));let len=Math.hypot(f,s)||1,step=(keys.has('ShiftLeft')||keys.has('ShiftRight')?3.3:2.05)*dt/len,dx=(-Math.sin(player.yaw)*f+Math.cos(player.yaw)*s)*step,dz=(-Math.cos(player.yaw)*f-Math.sin(player.yaw)*s)*step;if(free(player.x+dx,player.z))player.x+=dx;if(free(player.x,player.z+dz))player.z+=dz;return f||s}
function rect(x,z,w,d,fill,stroke='#c6cfc5',r=1){return '<rect x="'+(mx(x)-w*PX/2)+'" y="'+(mz(z)-d*PX/2)+'" width="'+w*PX+'" height="'+d*PX+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1"/>'}
function chairPlan(x,z){return rect(x,z,.54,.56,'#465b59','#f5f5ee',7)}
function buildMap(){let out='<defs><pattern id="wood" width="13" height="70" patternUnits="userSpaceOnUse"><rect width="13" height="70" fill="#d9c9ad"/><path d="M0 0V70M0 35H13" stroke="#c1aa89" stroke-width=".6"/><path d="M5 0V70M9 10V60" stroke="#e1d3bb" stroke-width=".6"/></pattern><pattern id="carpet" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#d1dad1"/><path d="M0 0L6 6M6 0L0 6" stroke="#c4cfc5" stroke-width=".35"/></pattern></defs>';
out+=rect(0,0,W,D,'url(#wood)','#58645e',2)+rect(-5.3,-3.3,6.6,6.5,'url(#carpet)','#b9c9bc')+rect(3.65,-3.25,8.7,5.6,'url(#carpet)','#b9c9bc')+rect(-5,3.8,6.9,4.7,'#c7d0cd','#b2bfb7',8)+rect(6.0,4.1,5,4.4,'#e4dfd1','#cabfa7',8);
for(let f of furniture){let col=f.type==='sofa'?'#9caea6':f.type==='cabinet'?'#72695d':'#b28e64';out+=rect(f.x,f.z,f.w,f.d,col,'#7f7869',6);if(f.type==='desk'){out+=rect(f.x,f.z-.20,.9,.13,'#263b41','#526c75',2)+rect(f.x,f.z+.08,.62,.22,'#f4f4ef','#9ba89f',2)+chairPlan(f.x,f.z+.86);out+=rect(f.x+.8,f.z+.05,.19,.26,'#e4e6d9','#a3ad9c',2)}if(f.type==='table'){for(let x of [-1.25,0,1.25]){out+=chairPlan(f.x+x,f.z-1.17)+chairPlan(f.x+x,f.z+1.17)}out+=rect(f.x,f.z,.75,.32,'#eee8d7','#9ba59a',3)}if(f.type==='sofa'){out+=rect(f.x,f.z+.35,f.w,.3,'#768e86','#677d75',5);for(let a of [-1,0,1])out+=rect(f.x+a,f.z-.1,.90,.63,'#adbbb1','#8c9d93',5)}}
for(let [x,z] of plants){out+='<circle cx="'+mx(x)+'" cy="'+mz(z)+'" r="13" fill="#766d5e" stroke="#f7f6ec" stroke-width="2"/>';for(let i=0;i<6;i++)out+='<ellipse cx="'+(mx(x)+Math.cos(i*Math.PI/3)*8)+'" cy="'+(mz(z)+Math.sin(i*Math.PI/3)*8)+'" rx="8" ry="5" transform="rotate('+(i*60)+' '+(mx(x)+Math.cos(i*Math.PI/3)*8)+' '+(mz(z)+Math.sin(i*Math.PI/3)*8)+')" fill="'+(i%2?'#567e58':'#6d9564')+'"/>'}
for(let o of walls)out+=rect(o.x,o.z,o.w,o.d,'#6e8584','#6e8584');
out+='<rect x="'+mx(-9)+'" y="'+mz(-7)+'" width="'+18*PX+'" height="'+14*PX+'" fill="none" stroke="#596c67" stroke-width="7"/>';
for(let x=-8;x<9;x+=2)out+=rect(x,-7,1.7,.12,'#91bac6','#d8e6e5',1);
for(let [x,z,s] of [[-5,-5.75,'EXECUTIVE'],[2.2,-5.75,'OPERATIONS'],[6.15,-5.75,'PUBLISHING'],[-5,1.7,'MEETING ROOM'],[6.1,1.7,'LOUNGE'],[.7,6.25,'RECEPTION']])out+='<text x="'+mx(x)+'" y="'+mz(z)+'" text-anchor="middle" fill="#3c5950" font-family="system-ui" font-size="12" font-weight="700" letter-spacing="2">'+s+'</text>';
out+='<g id="playerMap"><circle r="8" fill="#f3f5ef" stroke="#264e42" stroke-width="2"/><path d="M0 -7L4 2L0 0L-4 2Z" fill="#264e42"/></g>';
agents.forEach((a,i)=>{out+='<g class="map-agent" id="map-agent-'+i+'" role="button" tabindex="0" aria-label="'+a.name+'"><circle r="15" fill="'+(i===3?'#796286':i===2?'#9a7359':i?'#436b80':'#285c4d')+'" stroke="white" stroke-width="2.5"/><text y="4" text-anchor="middle" font-size="12" font-family="system-ui" font-weight="700" fill="white">'+a.name[0]+'</text><rect x="-53" y="21" width="106" height="34" rx="7" fill="#ffffffed" stroke="#b8c8bd"/><text y="34" text-anchor="middle" font-size="10" font-weight="700" font-family="system-ui" fill="#203f34">'+a.name+'</text><text class="mapstate" y="47" text-anchor="middle" font-size="9" font-family="system-ui" fill="#5b7066">In attesa</text></g>'});
out+='<text x="54" y="675" font-family="system-ui" font-size="10" fill="#61776b" letter-spacing="1.5">NEXUS / HQ-01  ·  PLANIMETRIA OPERATIVA</text><path d="M830 663v-22l-5 7m5-7 5 7" fill="none" stroke="#496359" stroke-width="2"/><text x="830" y="635" text-anchor="middle" font-size="10" fill="#496359">N</text>';
out+='<text id="hq-map-clock" x="760" y="675" text-anchor="end" font-family="monospace" font-size="13" font-weight="700" fill="#294d42">ORA ITALIA</text>';map.innerHTML=out;agents.forEach((a,i)=>{let g=$('map-agent-'+i);g.onclick=()=>interact(i);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();interact(i)}}})}
buildMap();
function updateMap(){const clock=$('hq-map-clock'),value='ROMA · '+hqClock().time;if(clock&&clock.textContent!==value)clock.textContent=value;agents.forEach((a,i)=>{const g=$('map-agent-'+i);g.setAttribute('transform','translate('+mx(a.x)+' '+mz(a.z)+')');g.querySelector('.mapstate').textContent=i===1&&a.state==='In attesa'?(a.cloudState||'Non collegato').replace('Auren · ',''):a.state;g.querySelector('circle').setAttribute('stroke',window.nexus.selected===i?'#dca95e':'#ffffff')});$('playerMap').setAttribute('transform','translate('+mx(player.x)+' '+mz(player.z)+') rotate('+(-player.yaw*180/Math.PI)+')')}
// Grid-based path planning for agents, shared by both views.
const step=.35,nx=51,nz=40,gx=i=>-8.75+i*step,gz=i=>-6.825+i*step,idx=(i,j)=>j*nx+i;
function closest(x,z){let a=-1,b=1e9;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let px=gx(i),pz=gz(j);if(!free(px,pz,.22))continue;let d=(px-x)**2+(pz-z)**2;if(d<b){b=d;a=idx(i,j)}}return a}
function pathTo(x,z,tx,tz){const s=closest(x,z),g=closest(tx,tz);if(s<0||g<0)return[];const q=[s],prev=new Int32Array(nx*nz).fill(-1);prev[s]=s;for(let n=0;n<q.length;n++){let id=q[n];if(id===g)break;let i=id%nx,j=Math.floor(id/nx);for(let [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){let a=i+di,b=j+dj,k=idx(a,b);if(a<0||a>=nx||b<0||b>=nz||prev[k]!==-1||!free(gx(a),gz(b),.22))continue;prev[k]=id;q.push(k)}}if(prev[g]===-1)return[];let p=[];for(let k=g;k!==s;k=prev[k])p.unshift([gx(k%nx),gz(Math.floor(k/nx))]);return p}
seats.forEach((p,i)=>{Object.assign(agents[i],{x:p.x,z:p.z,tx:p.x,tz:p.z,heading:Math.PI,seated:true})});Object.assign(agents[2],{x:2.4,z:6.37,tx:2.4,tz:6.37,heading:Math.PI,seated:false});Object.assign(agents[3],{x:6.1,z:-2.14,tx:6.1,tz:-2.14,heading:Math.PI,seated:true});
function updateAgents(dt){for(let i=0;i<2;i++){let a=agents[i],seat=seats[i],atSeat=Math.hypot(a.tx-seat.x,a.tz-seat.z)<.06,dest=a.tx+','+a.tz;if(a.dest!==dest){a.dest=dest;a.path=Math.hypot(a.x-a.tx,a.z-a.tz)<.05?[]:pathTo(a.x,a.z,a.tx,a.tz);if(a.path.length&&free(a.tx,a.tz,.18))a.path.push([a.tx,a.tz]);}let target=a.path?.[0];a.walking=false;if(target){let dx=target[0]-a.x,dz=target[1]-a.z,d=Math.hypot(dx,dz),v=Math.min(d,1.45*dt);if(d<.045){a.x=target[0];a.z=target[1];a.path.shift()}else{a.x+=dx/d*v;a.z+=dz/d*v;a.heading=Math.atan2(dx,dz);a.walking=true}}a.seated=atSeat&&!a.path?.length&&Math.hypot(a.x-seat.x,a.z-seat.z)<.10;if(a.seated){a.x=seat.x;a.z=seat.z;a.heading=Math.PI}}}

let renderScene=null;
async function load3D(){try{
const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');
const scene=new T.Scene();scene.background=new T.Color('#c7dce5');scene.fog=new T.Fog('#c7dce5',35,110);
const camera=new T.PerspectiveCamera(65,1,.08,120);camera.rotation.order='YXZ';
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;renderer.outputColorSpace=T.SRGBColorSpace;world.appendChild(renderer.domElement);
const hemi=new T.HemisphereLight('#e7f2ff','#92836e',1.65);scene.add(hemi);let sun=new T.DirectionalLight('#fff0d4',2.2);sun.position.set(-5,11,-11);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:38});sun.shadow.normalBias=.035;sun.shadow.bias=-.0002;scene.add(sun);sun.target.position.set(0,0,0);scene.add(sun.target);
function mat(c,rough=.75,metal=0){return new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal})}
const white=mat('#f2f1e8'),dark=mat('#283b40',.42,.25),frame=mat('#4b5757',.36,.45),cream=mat('#c5c6b7'),fabric=mat('#819b91',.98),gray=mat('#4b615c',.95),steel=mat('#a3a9a5',.34,.62),black=mat('#202d31',.5),paper=mat('#f4f4e9'),leafm=mat('#477344',.9),leaf2=mat('#658f55',.9),pot=mat('#82786b');
function texture(kind){const c=document.createElement('canvas');c.width=c.height=512;let k=c.getContext('2d');let seed=18;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};if(kind==='wood'){for(let i=0;i<8;i++){let x=i*64,t=160+Math.floor(rng()*29);k.fillStyle='rgb('+ (t+38)+','+(t+16)+','+(t-13)+')';k.fillRect(x,0,64,512);k.strokeStyle='#7d633d55';k.lineWidth=1;k.strokeRect(x,0,64,512);for(let j=0;j<90;j++){let sx=x+rng()*64;k.strokeStyle=rng()>.5?'#80613e16':'#fff4d91c';k.beginPath();k.moveTo(sx,0);k.bezierCurveTo(sx+5,180,sx-4,350,sx+3,512);k.stroke()}k.fillStyle='#775c382f';k.fillRect(x,(i*133)%512,64,1)}}else{k.fillStyle='#b5c3b9';k.fillRect(0,0,512,512);for(let i=0;i<24000;i++){k.fillStyle=rng()>.5?'#ffffff20':'#354d4020';k.fillRect(rng()*512,rng()*512,1+rng()*2,1)}}const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex}
const woodTex=texture('wood'),floorTex=woodTex.clone();floorTex.repeat.set(8,5);floorTex.needsUpdate=true;
const wood=new T.MeshStandardMaterial({map:woodTex,color:'#e8d0b1',roughness:.7}),floorMat=new T.MeshStandardMaterial({map:floorTex,color:'#efe4cf',roughness:.82});const rugTex=texture('rug');rugTex.repeat.set(3,3);const carpet=new T.MeshStandardMaterial({map:rugTex,color:'#d0d5cc',roughness:1});
function box(x,y,z,w,h,d,m,parent=scene,shadow=true){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
function cyl(x,y,z,rt,rb,h,m,parent=scene,seg=20){let o=new T.Mesh(new T.CylinderGeometry(rt,rb,h,seg),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function sphere(x,y,z,rx,ry,rz,m,p=scene){let o=new T.Mesh(new T.SphereGeometry(1,16,12),m);o.scale.set(rx,ry,rz);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o}
function capsule(x,y,z,r,len,m,p){const o=new T.Mesh(new T.CapsuleGeometry(r,len,4,10),m);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o}
box(0,-.10,0,W,.18,D,floorMat);
for(let [x,z,w,d] of [[-5.3,-3.3,6.6,6.5],[3.65,-3.25,8.7,5.6],[-5,3.8,6.9,4.7],[6,4.1,5,4.4]])box(x,.013,z,w,.018,d,carpet,scene,false);
const glass=new T.MeshPhysicalMaterial({color:'#b8d5d9',transparent:true,opacity:.13,roughness:.12,metalness:.05,depthWrite:false,side:T.DoubleSide});
const sill=mat('#d7d9d4',.5);const wallmat=mat('#e7e5dc',.95);
box(0,1.55,7,18,3.1,.18,wallmat);box(-9,1.55,0,.18,3.1,14,wallmat);box(9,1.55,0,.18,3.1,14,wallmat);
box(0,.35,-7,18,.7,.18,white);box(0,2.95,-7,18,.3,.18,white);box(0,.72,-6.95,18,.09,.3,sill);
for(let i=0;i<9;i++){let x=-8+i*2;box(x,1.78,-7,1.92,2.0,.045,glass,scene,false);box(x-1,1.8,-7,.065,2.18,.12,frame);box(x,2.2,-7,1.96,.045,.10,frame)}box(9,1.8,-7,.065,2.18,.12,frame);
for(let o of walls){box(o.x,1.58,o.z,o.w,2.95,o.d,glass,scene,false);if(o.w<o.d){box(o.x,.1,o.z,.15,.2,o.d,frame);box(o.x,2.96,o.z,.15,.12,o.d,frame);for(let q=-o.d/2;q<=o.d/2+.01;q+=Math.max(.4,o.d/Math.ceil(o.d/1.1)))box(o.x,1.53,o.z+q,.065,2.86,.055,frame)}else{box(o.x,.1,o.z,o.w,.2,.15,frame);box(o.x,2.96,o.z,o.w,.12,.15,frame);for(let q=-o.w/2;q<=o.w/2+.01;q+=o.w/Math.ceil(o.w/1.1))box(o.x+q,1.53,o.z,.055,2.86,.065,frame)}}
for(let x of [-8.87,8.87])box(x,.07,0,.045,.14,13.8,cream);box(0,.07,6.87,17.8,.14,.045,cream);
box(0,3.13,0,18,.18,14,white,scene,false);
const lampmat=new T.MeshStandardMaterial({color:'#fff8eb',emissive:'#fff2d6',emissiveIntensity:1.5,roughness:.45});
for(let x of [-6,-2,2,6])for(let z of [-4,0,4]){box(x,3.02,z,1.8,.055,.34,lampmat,scene,false);if(z!==0){const l=new T.PointLight('#fff5df',4.2,6.5,1.8);l.position.set(x,2.87,z);scene.add(l)}}
function sign(txt,sub,bg='#213d37',fg='#ffffff'){let c=document.createElement('canvas');c.width=768;c.height=192;let k=c.getContext('2d');k.fillStyle=bg;k.fillRect(0,0,768,192);k.font='600 54px Arial';k.fillStyle=fg;k.fillText(txt,35,80);k.font='24px Arial';k.fillStyle='#c8ded4';k.fillText(sub,38,132);let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return new T.MeshBasicMaterial({map:tex})}
function plaque(txt,sub,x,y,z,rot=0,w=2){let o=new T.Mesh(new T.PlaneGeometry(w,w/4),sign(txt,sub));o.position.set(x,y,z);o.rotation.y=rot;scene.add(o)}
plaque('NEXUS HQ','VIRTUAL WORKSPACE',.1,2.08,6.89,Math.PI,3.2);plaque('ATLAS','CHIEF EXECUTIVE OFFICER',-6.5,1.95,-6.86,0,2.5);plaque('OPERATIONS','RESEARCH & STRATEGY',2.3,1.95,-6.86,0,2.8);plaque('NEXUS PUBLISHING','CREATIVE PRODUCTION',6.25,1.95,-6.86,0,2.8);

// Double-sided digital clock suspended above the central aisle, visible from reception.
const clockCanvas=document.createElement('canvas');clockCanvas.width=1024;clockCanvas.height=320;
const clockCtx=clockCanvas.getContext('2d'),clockTex=new T.CanvasTexture(clockCanvas);
clockTex.colorSpace=T.SRGBColorSpace;
const clockMaterial=new T.MeshBasicMaterial({map:clockTex,toneMapped:false});
const clockFrame=mat('#202d31',.36,.25);
box(0,2.64,-.16,1.92,.60,.13,clockFrame);
for(const x of [-.67,.67])box(x,2.98,-.16,.045,.16,.045,steel);
for(const side of [-1,1]){
 const face=new T.Mesh(new T.PlaneGeometry(1.82,.50),clockMaterial);
 face.position.set(0,2.64,-.16+side*.067);face.rotation.y=side===1?0:Math.PI;scene.add(face);
}
let clockPainted=-1;
function paintHQClock(){
 const value=hqClock();if(value.second===clockPainted)return;clockPainted=value.second;
 const k=clockCtx;k.fillStyle='#0c191c';k.fillRect(0,0,1024,320);
 k.fillStyle='#17322f';k.fillRect(0,0,1024,57);
 k.textBaseline='middle';k.textAlign='center';k.font='600 25px Arial';k.fillStyle='#a5d6c6';k.fillText('NEXUS HQ   /   ORA ITALIANA',512,29);
 k.font='bold 174px monospace';k.fillStyle='#82efc3';k.fillText(value.time,512,155,960);
 k.font='600 32px Arial';k.fillStyle='#c9dcd5';k.fillText(value.date.toUpperCase(),512,272);
 clockTex.needsUpdate=true;
}
paintHQClock();

// Read-only CanvasTexture inspired by the real Auren interface; never fetch the market API here.
function screenTexture(kind){let c=document.createElement('canvas');c.width=1024;c.height=576;let k=c.getContext('2d');let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;let material=new T.MeshBasicMaterial({map:tex,toneMapped:false});let lastKey='';
function paint(){let snap=window.nexus.lab?.snapshot,connection=window.nexus.lab?.status,rec=snap?.recent?.[0],tot=snap?.totals,ceo=agents[0],muse=window.nexus.muse?.summary,key=JSON.stringify([kind,kind==='muse'||kind==='musePreview'?muse:null,snap?.asOf,connection,ceo.state,agents[1].cloudState,document.getElementById('activeCount')?.textContent,document.getElementById('doneCount')?.textContent]);if(key===lastKey)return;lastKey=key;
const txt=(v,x,y,size,color='#eeeeeb',weight='400')=>{k.font=weight+' '+size+'px Arial';k.fillStyle=color;k.fillText(String(v),x,y)};
const tile=(x,y,w,h)=>{k.fillStyle=kind==='nova'?'#191814':'#1c3734';k.beginPath();k.roundRect(x,y,w,h,12);k.fill();k.strokeStyle=kind==='nova'?'#66552f':'#45635a';k.lineWidth=1.5;k.stroke()};
const num=n=>typeof n==='number'&&Number.isFinite(n)?n.toFixed(2):'—';
k.fillStyle=kind==='nova'?'#0b0b0b':'#102622';k.fillRect(0,0,1024,576);
k.fillStyle=kind==='nova'?'#1e1b13':'#18352e';k.fillRect(0,0,1024,64);
if(kind==='nova'){txt('AUREN',32,44,32,'#d7b76b','700');txt('XAU / USD   ·   ANALISI M30',220,42,18,'#c7ae70','600');txt('www.aurenxau.it',790,40,17,'#aaaaa0');
txt('SCENARIO OPERATIVO',35,110,24,'#c6a85a','700');txt(rec?new Date(rec.slot).toISOString().slice(0,16).replace('T',' ')+' UTC':'Monitor privato · collega NOVA',35,145,19,'#9b9b93');
tile(32,169,462,192);tile(510,169,482,192);
txt('PREZZO XAU/USD',54,211,20,'#bcaa80');txt(num(rec?.price),54,284,58,'#f5f5f5','700');txt('ULTIMO SEGNALE',532,211,20,'#bcaa80');
const signal=rec?.action?.toUpperCase()||'—';txt(signal,532,284,60,signal==='BUY'?'#79d98b':signal==='SELL'?'#e66b6b':'#ffd978','700');txt('Qualità: '+(rec?.quality??'—')+'/100',534,332,22,'#b4b4ac');
tile(32,380,462,121);tile(510,380,482,121);txt('PAPER TRADING · SALDO USD',54,417,19,'#bcaa80');txt(num(tot?.balance),54,473,40,'#eee8d8','700');txt('CICLI / OPERAZIONI CHIUSE',532,417,19,'#bcaa80');txt((tot?.cycles??'—')+' / '+(tot?.closed??'—'),532,473,40,'#eee8d8','700');
txt(connection==='collegato'?'Dati dal registro NOVA · quote indicative':connection==='errore'?'Connessione non riuscita · dati non aggiornati':'Vista Auren ricostruita · nessun dato collegato',35,548,19,'#b0a387');
}else if(kind==='muse'||kind==='musePreview'){txt('NEXUS / PUBLISHING',32,44,31,'#d7c6e7','700');txt(kind==='muse'?'MUSE · CREATIVE PRODUCTION':'LITTLE EXPLORERS · BOZZA',35,110,24,'#cbdcca','700');tile(32,144,960,142);txt((muse?.name||'Nessun progetto').slice(0,48),54,197,30,'#f5f5f0','700');txt(muse?.stage||'Pronta',54,251,26,'#d8c8e5');tile(32,305,462,169);tile(510,305,482,169);txt(kind==='muse'?'ATTIVITÀ PREVISTE':'TEMI / LIBRI',54,350,21,'#b2c9bd');txt(kind==='muse'?(muse?.count??0):(muse?.projects??0),54,429,60,'#ffffff','700');txt('GIOCHI VERIFICATI',532,350,21,'#b2c9bd');txt(muse?.verified??0,532,429,60,'#ffffff','700');txt('Produzione locale · revisione editoriale richiesta',35,548,20,'#a2b9af')}else{txt(kind==='ceo'?'NEXUS / EXECUTIVE':'NEXUS / WORKSTATION',32,43,29,'#c8ead7','700');txt(kind==='ceo'?'ATLAS · CONTROL CENTER':'POSTAZIONE DISPONIBILE',35,117,24,'#9bd8bd','700');
tile(32,160,462,175);tile(510,160,482,175);txt('MISSIONI IN CORSO',54,204,21,'#b2c9bd');txt(kind==='ceo'?(document.getElementById('activeCount')?.textContent||'0'):'—',54,289,60,'#ffffff','700');txt('COMPLETATE',532,204,21,'#b2c9bd');txt(kind==='ceo'?(document.getElementById('doneCount')?.textContent||'0'):'—',532,289,60,'#ffffff','700');tile(32,355,960,142);txt(kind==='ceo'?'STATO · '+ceo.state:'Pronta per il prossimo dipendente',54,404,28,'#bce3d0','700');txt(kind==='ceo'?'Auren: '+(agents[1].cloudState||'non collegato'):'Nessuna attività assegnata',54,458,22,'#c4d4ca');txt('NEXUS HQ / SESSIONE LOCALE',35,548,18,'#a2b9af')}
tex.needsUpdate=true}
paint();return {material,paint}}
const screens={ceo:screenTexture('ceo'),nova:screenTexture('nova'),muse:screenTexture('muse'),musePreview:screenTexture('musePreview')};
function chair(x,z,rot=0){let g=new T.Group();g.position.set(x,0,z);g.rotation.y=rot;scene.add(g);cyl(0,.23,0,.045,.055,.4,steel,g);for(let i=0;i<5;i++){let a=i*Math.PI*2/5;let o=box(Math.sin(a)*.16,.06,Math.cos(a)*.16,.06,.055,.36,black,g);o.rotation.y=a;sphere(Math.sin(a)*.30,.04,Math.cos(a)*.30,.05,.05,.05,black,g)}box(0,.49,0,.58,.13,.55,gray,g);let back=box(0,.83,.25,.58,.57,.10,gray,g);back.rotation.x=-.08;for(let s of [-1,1]){box(s*.33,.64,0,.055,.27,.065,steel,g);box(s*.33,.78,0,.085,.065,.37,gray,g)}return g}
function desk(f){let {x,z,w,d}=f;box(x,.78,z,w,.09,d,wood);for(let a of [-1,1])for(let b of [-1,1])box(x+a*(w/2-.15),.365,z+b*(d/2-.13),.07,.73,.07,frame);box(x,.52,z-d*.44,w-.18,.35,.035,cream);let screenX=x===6.1?x-.51:x;box(screenX,.855,z-.25,.32,.055,.20,steel);box(screenX,1.03,z-.27,.045,.31,.06,steel);box(screenX,1.23,z-.27,.94,.55,.055,black);let m=new T.Mesh(new T.PlaneGeometry(.88,.49),screens[f.ceo?'ceo':x===2.6?'nova':'muse'].material);m.position.set(x===6.1?x-.51:x,1.23,z-.239);if(x===6.1){/* two displays on Publishing desk */box(x+.51,1.23,z-.27,.94,.55,.055,black);box(x+.51,.855,z-.25,.32,.055,.20,steel);box(x+.51,1.03,z-.27,.045,.31,.06,steel);let m2=new T.Mesh(new T.PlaneGeometry(.88,.49),screens.musePreview.material);m2.position.set(x+.51,1.23,z-.239);scene.add(m2);}scene.add(m);box(x,.839,z+.35,.6,.025,.15,black);box(x+.5,.845,z+.35,.11,.035,.15,black);box(x-.78,.84,z+.10,.34,.018,.25,paper);box(x-.76,.857,z+.10,.17,.018,.025,frame);cyl(x+.87,.91,z-.11,.065,.052,.17,paper);chair(x,z+.86)}
for(let f of furniture){let {x,z,w,d}=f;if(f.type==='desk'){desk(f);continue}if(f.type==='table'||f.type==='coffee'){let h=f.type==='table'?.75:.43;box(x,h,z,w,.1,d,wood);for(let a of [-1,1])for(let b of [-1,1])box(x+a*(w/2-.2),h/2,z+b*(d/2-.17),.09,h,.09,frame);if(f.type==='table'){for(let dx of [-1.15,0,1.15]){chair(x+dx,z+1.17);chair(x+dx,z-1.17,Math.PI)}box(x,h+.07,z,.64,.035,.30,black);for(let dx of [-1.1,1.1])box(x+dx,h+.065,z+.2,.30,.015,.21,paper)}else{box(x,.495,z,.34,.03,.24,paper);cyl(x+.35,.54,z,.06,.055,.10,pot)}}if(f.type==='sofa'){box(x,.23,z,w,.35,d,fabric);box(x,.70,z+.38,w,.7,.24,fabric);for(let a of [-1,1])box(x+a*(w/2-.14),.57,z,.28,.48,d,fabric);for(let i=-1;i<=1;i++)box(x+i*.91,.46,z-.07,.86,.19,.73,mat('#a1b4ab',.95));for(let a of [-1,1]){let p=box(x+a*1.04,.75,z+.17,.40,.39,.18,mat(a<0?'#d0b897':'#e0e2d6'));p.rotation.z=a*.13}}if(f.type==='cabinet'){box(x,.66,z,w,1.32,d,wood);for(let i=0;i<4;i++){let zz=z-d/2+(i+.5)*d/4;box(x+(x<0?1:-1)*w/2,.67,zz,.025,1.24,d/4-.028,cream);box(x+(x<0?1:-1)*(w/2+.03),.78,zz,.035,.045,.13,steel)}}if(f.type==='reception'){box(x,.54,z,w,1.08,d,wood);box(x,1.1,z,w+.14,.12,d+.12,white);box(x,.64,z-.44,w*.76,.24,.04,frame);plaque('RECEPTION','EVA · FRONT DESK',x,.64,z-.466,Math.PI,1.68);cyl(x+.8,1.23,z,.09,.08,.15,white);box(x-.75,1.19,z,.36,.025,.22,paper)}}
function plant(x,z){cyl(x,.24,z,.31,.235,.48,pot);cyl(x,.49,z,.275,.27,.022,mat('#645344'));for(let i=0;i<12;i++){let a=i*2.39996,h=.7+(i%5)*.11,r=.18+(i%3)*.07;let p=sphere(x+Math.cos(a)*r,h,z+Math.sin(a)*r,.115,.26,.055,i%2?leafm:leaf2);p.rotation.z=Math.sin(a)*.65;p.rotation.x=Math.cos(a)*.65}cyl(x,.73,z,.025,.036,.52,mat('#6a6645'))}
for(let [x,z] of plants)plant(x,z);
// skyline, visible through full-height windows
const city=[mat('#8b9fa6'),mat('#a1b1b5'),mat('#bac9cc'),mat('#70878d')],windows=[];for(let i=0;i<30;i++){let x=-38+(i%15)*5.4,z=-17-Math.floor(i/15)*13,h=3+((i*73)%14);box(x,h/2-3,z,3.2+(i%4)*.5,h,3.3,city[i%4],scene,false);for(let j=0;j<Math.floor(h/1.2);j++)for(let q=-1;q<=1;q++)windows.push([x+q*.85,j*1.2-2.2,z+1.66])}let winmesh=new T.InstancedMesh(new T.BoxGeometry(.47,.54,.035),mat('#bed3db',.5),windows.length),wm=new T.Matrix4();windows.forEach((v,i)=>{wm.makeTranslation(...v);winmesh.setMatrixAt(i,wm)});winmesh.instanceMatrix.needsUpdate=true;scene.add(winmesh)
// Sculpted procedural avatars: rounded anatomy, distinct outfits, facial details.
function human(a,i){const g=new T.Group();scene.add(g);let female=i>=2;const suit=mat(i===3?'#796286':female?'#566c59':i?'#527485':'#293f52',.8),pants=mat(female?'#384440':i?'#354652':'#25343f',.82),skin=mat(a.skin,.82),hair=mat(i===3?'#674332':female?'#54392b':i?'#493b34':'#302a27',.97),shoe=mat('#262b2c',.55),shirt=mat('#f0efeb'),tie=mat('#567c6c');
let body=new T.Group();g.add(body);let torso=capsule(0,1.23,0,female?.185:.22,.28,suit,body);torso.scale.set(1.15,1,.70);sphere(0,.96,0,female?.205:.23,.17,.14,pants,body);box(0,1.39,.14,.15,.25,.02,shirt,body);if(i===0)box(0,1.35,.163,.042,.25,.022,tie,body);cyl(0,1.54,0,.065,.073,.12,skin,body);
const head=new T.Group();head.position.y=1.70;body.add(head);sphere(0,0,0,.135,.18,.124,skin,head);sphere(0,.10,-.018,.14,.105,.126,hair,head);sphere(0,.035,-.085,.129,.125,.065,hair,head);
if(female){sphere(0,-.045,-.104,.145,.20,.075,hair,head);sphere(0,-.18,-.135,.095,.15,.065,hair,head);for(let s of [-1,1]){let l=sphere(s*.117,-.008,.016,.042,.145,.065,hair,head);l.rotation.z=-s*.12;sphere(s*.132,-.068,.022,.012,.017,.012,mat('#c6a85a',.35,.6),head)}}
for(let s of [-1,1]){sphere(s*.132,-.01,0,.023,.04,.031,skin,head);sphere(s*.052,.014,.114,.015,.008,.007,black,head);box(s*.052,.036,.119,.037,.008,.006,hair,head)}sphere(0,-.015,.124,.022,.03,.027,skin,head);box(0,-.066,.112,.055,.009,.009,mat(female?'#a56c65':'#aa7867'),head);
let legs=[],arms=[];for(let s of [-1,1]){let thigh=new T.Group();thigh.position.set(s*.115,.94,0);body.add(thigh);capsule(0,-.20,0,.083,.27,pants,thigh);let shin=new T.Group();shin.position.y=-.40;thigh.add(shin);capsule(0,-.18,0,.069,.25,pants,shin);sphere(0,-.40,.045,.086,.07,.15,shoe,shin);legs.push({thigh,shin});let upper=new T.Group();upper.position.set(s*(female?.235:.28),1.42,0);body.add(upper);capsule(0,-.14,0,.063,.20,suit,upper);let fore=new T.Group();fore.position.y=-.29;upper.add(fore);capsule(0,-.115,0,.052,.13,suit,fore);sphere(0,-.25,0,.055,.065,.046,skin,fore);arms.push({upper,fore})}
let shadow=new T.Mesh(new T.CircleGeometry(.35,24),new T.MeshBasicMaterial({color:'#25362e',transparent:true,opacity:.12,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.024;g.add(shadow);
const cn=document.createElement('canvas');cn.width=512;cn.height=128;const ct=cn.getContext('2d');const tex=new T.CanvasTexture(cn);tex.colorSpace=T.SRGBColorSpace;let sp=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:true,toneMapped:false}));sp.scale.set(1.65,.41,1);sp.position.set(0,2.12,0);g.add(sp);return {g,body,head,legs,arms,sp,cn,ct,tex,tag:'',phase:0,seatBlend:0}}
const models=agents.map(human);models.forEach((m,i)=>{m.g.rotation.y=agents[i].heading||0;m.seatBlend=agents[i].seated?1:0});
function resize(){let r=world.getBoundingClientRect();if(r.width<2||r.height<2)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix()}new ResizeObserver(resize).observe(world);resize();
let walkTime=0;
renderScene=(dt,moving)=>{if(mode!==3)return;if(moving)walkTime+=dt*8;camera.position.set(player.x,1.67+(moving?Math.sin(walkTime)*.016:0),player.z);camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
models.forEach((m,i)=>{const a=agents[i],lerp=Math.min(1,dt*9);m.g.position.set(a.x,.015,a.z);let delta=Math.atan2(Math.sin((a.heading||0)-m.g.rotation.y),Math.cos((a.heading||0)-m.g.rotation.y));m.g.rotation.y+=delta*(1-Math.exp(-dt*12));if(a.walking)m.phase+=dt*8;else m.phase+=dt*2.7;let wave=a.walking?Math.sin(m.phase)*.38:0;m.seatBlend+=((a.seated?1:0)-m.seatBlend)*lerp;let sit=m.seatBlend;m.body.position.y=-.40*sit;m.sp.position.y=2.12-.40*sit;m.head.rotation.x=.075*sit+Math.sin(m.phase*.45)*.014;
m.legs.forEach(({thigh,shin},j)=>{thigh.rotation.x+=(wave*(j?1:-1)*(1-sit)-Math.PI/2*sit-thigh.rotation.x)*lerp;shin.rotation.x+=(Math.PI/2*sit+Math.max(0,-wave*(j?1:-1))*.6*(1-sit)-shin.rotation.x)*lerp});
m.arms.forEach(({upper,fore},j)=>{const sign=j?1:-1;let work=i===2?.18:0;upper.rotation.x+=(-wave*sign*(1-sit)-.84*sit-work-upper.rotation.x)*lerp;upper.rotation.z+=(sign*.06-upper.rotation.z)*lerp;fore.rotation.x+=(-.73*sit+Math.sin(m.phase*3+j)*.035*sit-.24*(1-sit)-fore.rotation.x)*lerp});
const state=i===1&&a.state==='In attesa'?(a.cloudState||'Auren · non collegato'):a.state,tag=a.name+'|'+state;if(tag!==m.tag){m.tag=tag;const k=m.ct;k.clearRect(0,0,512,128);k.fillStyle='#16362dea';k.beginPath();k.roundRect(15,12,482,104,18);k.fill();k.fillStyle='#fff';k.textAlign='center';k.font='bold 34px Arial';k.fillText(a.name,256,54);k.fillStyle='#b8e3d3';k.font='23px Arial';k.fillText(state,256,90,454);m.tex.needsUpdate=true}});
paintHQClock();
for(const screen of Object.values(screens))screen.paint();
renderer.render(scene,camera)};
ready=true;$('start').disabled=false;if(mode===3)$('sceneStatus').textContent='Prima persona · workspace';renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;ready=false;renderScene=null;switchView(2);$('help').textContent='Contesto WebGL perso: continua in 2D o ricarica la pagina.'});
}catch(e){console.error('NEXUS 3D:',e);failed=true;ready=false;switchView(2);$('help').textContent='Il motore 3D non è disponibile. La planimetria e il centro operativo restano utilizzabili.';$('view3').disabled=true}}
let last=performance.now();function loop(now){let dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;updateAgents(dt);let moving=false;if(mode===3&&entered&&ready&&!document.querySelector('dialog[open]'))moving=movePlayer(dt);if(mode===3){$('room').textContent=zone(player.x,player.z);near=-1;let best=2.45;agents.forEach((a,i)=>{let d=Math.hypot(a.x-player.x,a.z-player.z);if(d<best){best=d;near=i}});$('interact').hidden=!entered||near<0;$('interact').textContent=near<0?'':(near===2?'E · Parla con EVA — Receptionist':'E · Interagisci con '+agents[near].name);renderScene?.(dt,moving)}if(mode===2)updateMap();requestAnimationFrame(loop)}updateMap();requestAnimationFrame(loop);load3D();
