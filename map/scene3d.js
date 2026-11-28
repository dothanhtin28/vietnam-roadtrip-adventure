'use strict';
globalThis.TripScene3D = (() => {
const E=TripEngine, D=TripData, full=E.profile(0,D.places.length-1);
const cap=(n,a,b)=>Math.min(b,Math.max(a,n)), mix=(a,b,t)=>a+(b-a)*t, TAU=2*Math.PI;
const rand=n=>((Math.sin(n*81.28+91.4)*43581.781)%1+1)%1;
const fog=[191,214,203], prairie=[111,143,79], rock=[113,128,109];
const add=(p,x,y,z)=>({x:p.x+x,h:p.h+y,z:p.z+z});
const pathV=(x,h,z)=>({x,h,z});
const trailStart=E.profile(0,7).at(-1).d,ridgeEnd=E.profile(0,8).at(-1).d;
const river=D.riverPath.map(([x,z])=>({x,z,h:18}));
const canyonBlend=x=>cap((x-1115)/67,0,1);
const smooth=t=>t*t*(3-2*t);
function terrainNoise(x,z){
 const a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b),seed=a*193+b*719;
 return mix(mix(rand(seed),rand(seed+193),u),mix(rand(seed+719),rand(seed+912),u),v)*2-1;
}
const humanScale=WindHiker.worldScale;
const guestOutfits={an:'anMay',bao:'indigo',duy:'indigo',khoi:'indigo','camera-hiker':'indigo',thao:'plum',
 quynh:'azure',linhnghe:'fern',yenchi:'gold',nhi:'gold','teal-hiker':'azure',
 'basket-maker':'elder','field-hand':'indigo','tea-grower':'woman',weaver:'woman'};
function stepGuest(distance,target,pace,dt){
 const gap=target-distance,maxStep=pace*dt;
 return distance+cap(gap,-maxStep,maxStep);
}
const roadEdge=d=>d>=trailStart?1.28+Math.sin(d*.16)*.10+Math.sin(d*.52)*.045:3.48+Math.sin(d*.16)*.18+Math.sin(d*.49)*.07;
const vergeWidth=d=>d>=trailStart?.26+.08*Math.sin(d*.37):.52;
function riverPoint(x,z){
 let closest=Infinity,point=river[0];
 for(let i=1;i<river.length;i++){
  const a=river[i-1],b=river[i],dx=b.x-a.x,dz=b.z-a.z;
  const t=cap(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
  const q={x:a.x+t*dx,z:a.z+t*dz},distance=(x-q.x)**2+(z-q.z)**2;
  if(distance<closest){closest=distance;point=q;}
 }
 return {...point,distance:Math.sqrt(closest)};
}
function nearest(x,z){
 let best=Infinity,height=0,distance=0;
 for(let i=1;i<full.length;i++){
  const a=full[i-1],b=full[i],dx=b.x-a.x,dz=b.z-a.z;
  const t=cap(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1),d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
  if(d<best){best=d;height=mix(a.h,b.h,t);distance=mix(a.d,b.d,t);}
 }
 return {dist:Math.sqrt(best),height,distance};
}
const routeOrigins=new WeakMap();
function routeOrigin(route){
 if(!routeOrigins.has(route)){
  const start=route[0],end=route.at(-1);
  const origin=nearest(start.x,start.z).distance,destination=nearest(end.x,end.z).distance;
  routeOrigins.set(route,{origin,sign:Math.sign(destination-origin)||1});
 }
 return routeOrigins.get(route);
}
function companionTrail(route,d,viewDirection,previous,dt,playerOffset=0){
 const {origin,sign}=routeOrigin(route),end=full.at(-1).d;
 const player=cap(origin+sign*d,0,end),facing=sign*viewDirection,gap=3.15;
 const behind=player-facing*gap;
 // At a terminal the companion waits a few steps inside the connected road.
 const target=behind<0?-behind:behind>end?2*end-behind:behind;
 const first=!previous||Math.abs(player-previous.distance)>16;
 const distance=first?target:stepGuest(previous.distance,target,2.65+Math.min(3,Math.abs(target-previous.distance)*.7),dt);
 const step=first?0:distance-previous.distance;
 // Leave room for the player only while passing, within the narrowest trail.
 const clearance=.64*(1-smooth(cap(Math.abs(distance-player)/1.45,0,1)));
 const lateral=clearance*(playerOffset<-.2?1:-1);
 const ground=E.roadPoint(full,distance,lateral);
 const a=E.sample(full,distance-.65),b=E.sample(full,distance+.65);
 const forward=Math.abs(step)>.002?Math.sign(step):facing;
 const bearing=Math.atan2(b.x-a.x,b.z-a.z);
 const yaw=bearing+(forward<0?Math.PI:0);
 const turn=first?0:Math.atan2(Math.sin(yaw-previous.yaw),Math.cos(yaw-previous.yaw))*(1-Math.exp(-dt*10));
 const heading=first?yaw:previous.yaw+turn;
 return {ground,distance,yaw:heading,turn,step:Math.abs(step),grade:E.grade(full,distance)*Math.cos(heading-bearing)};
}
function land(x,z){
 const p=nearest(x,z), beyond=Math.max(0,p.dist-7);
 const region=cap((765-z)/590,0,1);
 const folds=.52+.20*Math.sin(x*.018+z*.012)+.18*Math.cos(z*.03-x*.007)+.1*Math.sin(x*.056-z*.05);
 const sides=cap(beyond/125,0,1);
 const terrace=(z+x*.22+Math.sin(x*.034)*8)/10;
 const shelf=(Math.floor(terrace)+cap((terrace%1+1)%1*3-1.65,0,1)-terrace)*4.1;
 const rolling=p.height-.29+Math.sin(x*.048+z*.026)*sides*6+sides*sides*(folds*(47+region*122)-15)+shelf*sides*(1-region);
 const canyon=canyonBlend(x);
 if(canyon===0)return rolling;
 const water=riverPoint(x,z).distance;
 const ridge=p.distance>=trailStart&&p.distance<ridgeEnd;
 const cuts=terrainNoise(x*.046,z*.062)*5+terrainNoise(x*.129+19,z*.11)*1.6;
 const wall=smooth(cap((water-10+(Math.sin(z*.09)+Math.cos(x*.18))*2.9+cuts)/53,0,1));
 const rockHeight=135+folds*43+Math.sin(z*.075-x*.12)*8+terrainNoise(x*.042-12,z*.049)*6;
 const weathering=(terrainNoise(x*.14,z*.12)*2.8+terrainNoise(x*.39,z*.36)*.72)*wall;
 const valley=mix(12,rockHeight,wall)+weathering;
 const shoulder=1-smooth(cap((p.dist-(ridge?1.25:4))/(ridge?11:18),0,1));
 const ridgeCut=ridge?Math.min(valley,Math.max(12,p.height-8-Math.max(0,p.dist-2)*1.55+weathering)):valley;
 return mix(rolling,mix(ridgeCut,p.height-.31,shoulder),canyon);
}
const campSites=new WeakMap();
function campSite(route){
 if(campSites.has(route))return campSites.get(route);
 let best;
 for(const d of [6.5,8.5,11,14])for(const side of [1,-1]){
  const road=E.sample(route,d),a=E.sample(route,d-2),b=E.sample(route,d+2);
  const yaw=Math.atan2(b.x-a.x,b.z-a.z),sn=Math.sin(yaw),cs=Math.cos(yaw);
  const edge=roadEdge(nearest(road.x,road.z).distance)+.12;
  const point=(x,y,z)=>add(road,side*x*cs+z*sn,y, z*cs-side*x*sn);
  const bounds=[[-.20,-2.65],[3.72,-2.65],[3.72,3.5],[-.20,3.5]];
  const heights=bounds.map(([x,z])=>point(edge+x,0,z)).map(p=>land(p.x,p.z)-p.h);
  const level=Math.max(.19,Math.max(...heights)+.065);
  const deck=(x,y,z)=>point(edge+x,level+y,z);
  const corners=bounds.map(([x,z])=>deck(x,0,z));
  const drops=corners.map(p=>p.h-land(p.x,p.z));
  const score=Math.max(...drops.map(n=>Math.abs(n)))+Math.max(0,-Math.min(...drops))*1.8+(d-6.5)*.34
   +(route[0].x<1100&&side<0?1.2:0);
  if(!best||score<best.score)best={score,side,yaw,road,deck,corners,
   approach:E.sample(route,d-2.45),door:deck(1.45,0,-.50),inside:deck(1.45,0,.92)};
 }
 campSites.set(route,best);
 return best;
}
const tentWake=6.35, tentSleepDuration=10;
function tentSleepPose(time){
 const stage=time<2.6?'approach':time<3.55?'enter':time<tentWake?'asleep':time<7.35?'exit':'return';
 const progress=(start,end)=>smooth(cap((time-start)/(end-start),0,1));
 const enter=progress(2.6,3.55),exit=progress(tentWake,7.35);
 return {stage,walk:time<3.55||time>=tentWake,
  near:time<2.6?progress(0,2.6):time<7.35?1:1-progress(7.35,tentSleepDuration),
  inside:enter*(1-exit),crouch:progress(2.37,3.1)*(1-progress(6.95,7.55)),
  night:progress(2.6,4.15)*(1-progress(tentWake,7.55))};
}
const STEP=17, samples=new Map();
function grid(x,z){
 const k=x+':'+z;if(!samples.has(k))samples.set(k,pathV(x,land(x,z),z));return samples.get(k);
}
const shoulders=[];
let routeOffset=0;
for(let i=0;i<D.roads.length;i++){
 const route=E.profile(i,i+1),len=route.at(-1).d,segments=Math.ceil(len/3);
 for(let step=0;step<=segments;step++){
  const d=len*step/segments;
  const p=E.sample(route,d),a=E.sample(route,d-3),b=E.sample(route,d+3);
  const n=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=(b.z-a.z)/n,nz=(a.x-b.x)/n;
  shoulders.push({p,nx,nz,d:d+routeOffset});
 }
 routeOffset+=len;
}
const extend=(s,t)=>{
 return {p:add(s.p,-s.nz*t,0,s.nx*t),nx:s.nx,nz:s.nz,d:s.d+t};
};
shoulders.unshift(extend(shoulders[0],-18));
shoulders.push(extend(shoulders.at(-1),16));
for(const row of shoulders){
 if(row.p.x<=1145)continue;
 const edge=roadEdge(row.d);
 row.ledge=[-1,1].map(side=>{
  const point=(w,h)=>add(row.p,row.nx*w*side,h,row.nz*w*side);
  const top=point(edge+vergeWidth(row.d),.082),low=point(edge+3.4,-4);
  low.h=Math.min(low.h,land(low.x,low.z)-1.3);
  return {top,low};
 });
}
const waterRows=[];
for(let i=1;i<river.length;i++){
 const a=river[i-1],b=river[i],before=river[i-2]??a,after=river[i+1]??b;
 const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/5);
 for(let j=0;j<n;j++){
  const t=j/n;
  const interpolate=k=>.5*((2*a[k])+(-before[k]+b[k])*t+
   (2*before[k]-5*a[k]+4*b[k]-after[k])*t*t+(-before[k]+3*a[k]-3*b[k]+after[k])*t*t*t);
  waterRows.push({x:interpolate('x'),z:interpolate('z'),h:a.h});
 }
}
waterRows.push(river.at(-1));
const waterEdges=waterRows.map((p,i)=>{
 const a=waterRows[i-1]??p,b=waterRows[i+1]??p,n=Math.hypot(b.x-a.x,b.z-a.z)||1;
 const nx=(b.z-a.z)/n,nz=(a.x-b.x)/n,width=9+Math.sin(i*.24)*1.35;
 return [add(p,-nx*width,0,-nz*width),add(p,nx*width,0,nz*width)];
});
const plants=[];
for(let i=0;i<480;i++){
 const t=full.at(-1).d*rand(i*7+1),p=E.sample(full,t);
 const x=p.x+(rand(i*5+4)-.5)*230,z=p.z+(rand(i*5+6)-.5)*230;
 if(nearest(x,z).dist<10||D.places.some(v=>Math.hypot(x-v.x,z-v.y)<15))continue;
 const h=land(x,z),karst=canyonBlend(x)>.55;
 if(karst&&(h<21||Math.hypot(land(x+2,z)-land(x-2,z),land(x,z+2)-land(x,z-2))>6.1))continue;
 const scrub=karst&&rand(i*17+1)<.66;
 plants.push({x,z,h,size:scrub?1.5+rand(i+7)*3.8:2.8+rand(i+7)*7,shade:i%4,scrub});
}
const verge=[];
for(let i=0;i<shoulders.length;i++){
 const {p,nx,nz,d}=shoulders[i],karst=d>=trailStart&&p.x>1150;
 for(const side of [-1,1]){
  const width=side*(karst?roadEdge(d)+.69+rand(i*19+side)*2.3:5.1+rand(i*19+side)*5.5);
  const x=p.x+nx*width,z=p.z+nz*width;
  const near=nearest(x,z);
  if(near.dist<(karst?roadEdge(near.distance)+.54:4.8))continue;
  const seed=i+side;
  const stone=rand(seed*3)>(karst?.56:.84),scrub=karst&&!stone&&rand(seed*13)>.43;
  verge.push({x,z,h:land(x,z),size:karst?.26+rand(i*5+side)*.87:.42+rand(i*5+side)*.95,seed,stone,scrub,karst});
 }
}
const houses=D.places.flatMap((p,i)=>{
 const village=p.services?.includes('shop')||p.id==='dog'||p.id==='cat';
 if(!village)return [];
 const route=E.profile(i, i<D.places.length-1?i+1:i-1),a=E.sample(route,10), b=route[0], len=Math.hypot(a.x-b.x,a.z-b.z)||1, nx=(a.z-b.z)/len,nz=(b.x-a.x)/len;
 const town=p.id==='start'||p.id==='yen'||p.id==='dong',count=town?6:3;
 return [-1,1].flatMap((sign,k)=>Array.from({length:count},(_,j)=>{
  const step=(j-(count-1)*.5)*(town?9:8);
  const x=p.x+sign*nx*(12+(j%2)*5)-nz*step,z=p.y+sign*nz*(12+(j%2)*5)+nx*step;
  if(nearest(x,z).dist<7)return null;
  const yaw=Math.atan2(nx*sign,nz*sign);
  return {x,z,h:land(x,z),w:(town?4.1:3.2)+rand(i+j+sign)*1.5,tint:(i+k+j)%3,yaw,shop:town&&j%3===1};
 }).filter(Boolean));
});
const residents=[
 [0,23,-8,'woman'],[0,36,9,'elder'],[0,39,11,'child'],[2,14,-8,'child'],
 [2,37,-11,'woman'],[4,12,9,'elder'],[4,22,10,'woman'],[4,35,-9,'child'],
 [6,9,10,'woman'],[6,17,8,'child'],[6,27,-9,'elder']
].map(([stop,d,offset,outfit])=>{
 const route=E.profile(stop,stop+1),p=E.sample(route,d),q=E.sample(route,d+2);
 const angle=Math.atan2(q.x-p.x,q.z-p.z),x=p.x+Math.cos(angle)*offset,z=p.z-Math.sin(angle)*offset;
 const size=humanScale[outfit];
 return {x,z,angle,size,outfit,phase:d*.79,rig:WindHiker.create(d%5)};
});
const farms=[
 [0,40,1,'tea'],[0,82,-1,'rice'],[1,79,1,'tea'],[2,50,-1,'rice'],
 [3,88,1,'rice'],[4,62,-1,'tea'],[5,54,1,'rice']
].map(([stop,d,side,kind])=>{
 const route=E.profile(stop,stop+1),p=E.sample(route,d),q=E.sample(route,d+4);
 const length=Math.hypot(q.x-p.x,q.z-p.z)||1,ax=(q.x-p.x)/length,az=(q.z-p.z)/length;
 const surface=(along,across)=>{
  const curve=across+Math.sin(along*.095)*2.6+along*along*.006;
  const x=p.x+ax*along+az*side*curve,z=p.z+az*along-ax*side*curve;
  return {x,z,h:land(x,z)+.12};
 };
 const rows=[];
 for(let row=0;row<7;row++){
  const across=13+row*4.3;
  for(let j=0;j<12;j++){
   const t=(j-6)*4.7,a=surface(t,across),b=surface(t+4.7,across);
   const c=surface(t+4.7,across+3.5),d=surface(t,across+3.5);
   if([a,b,c,d].some(v=>nearest(v.x,v.z).dist<8))continue;
   const crop=surface(t+2.35,across+1.55);
   rows.push({a,b,c,d,crop,tint:(row+j)%4});
  }
 }
 return {x:p.x,z:p.z,kind,rows};
});
function attach(canvas){
 let ctx=null;
 try{ctx=canvas.getContext('2d',{alpha:false});}catch{}
 if(!ctx)return null;
 let angle=null,camera=null,cameraLook=null,lastFrame=null,actorYaw=null,actorPosition=null,yawVelocity=0,zoom=1,lens=null,wheelAngle=0,wet=null,rain=null,heat=null,dark=null;
 let densityScale=1,frameAverage=.025,qualityCheck=null;
 const actor=WindHiker.create(),follower=WindHiker.create(Math.PI*.63);
 let companionWalk=null;
 const cafeGuest=WindHiker.create(Math.PI*.55);
 let cafeGuestPrevious=null;
 const hikerMotion=globalThis.TrailHikerMotion?.create();
 let webglWasDrawn=false;
 const npcRoutes=new Map(),roadActors=new Map(),stopActors=new Map();
 let guestHits=[];
 const image=src=>{
  if(typeof Image==='undefined')return null;
  const bitmap=new Image();bitmap.src=src;return bitmap;
 };
 const panorama=image('assets/ha-giang-panorama.webp'),terraces=image('assets/rice-terraces.webp'),tree=image('assets/cypress.webp'),gorge=image('assets/nho-que-gorge.webp');
 const house=image('assets/village-house.webp');
 const guestSeeds=new Map(Object.keys(globalThis.TripSocial?.creators??{}).map(id=>[id,Array.from(id).reduce((seed,char)=>(seed*31+char.charCodeAt(0))%65521,0)]));
 const farmRigs=farms.map((_,i)=>WindHiker.create(i));
 const grass=image('assets/ground-grass.webp'),dirt=image('assets/ground-trail.webp'),limestone=image('assets/karst-limestone.webp'),cliffShrub=image('assets/karst-shrub.webp');
 const heroImages=Object.fromEntries(['shell','canvas','leather','cordura'].map(kind=>[kind,image('assets/hiker-'+kind+'.webp')]));
 const portraitImages={anFace:image('assets/an-may-face.webp'),heroFace:image('assets/hero-face.jpg')};
 for(const id of Object.keys(D.companions))portraitImages[id+'Face']=image('assets/companion-'+id+'-face.webp');
 const heroPatterns={},portraitPatterns={},portraitLayers={};
 let grassPattern,dirtPattern,stonePattern;
 const render=({route,d,mode='walk',moving=false,seconds=0,orbit=0,look=0,viewpoint=false,cameraZoom=1,camping=false,pickup=null,hazard=null,damage=false,pets=[],companion,clothing='trail',clothingPreview=false,socialGuests=null,roadGuests=[],shoreVisitors=[],romanceGuest=null,talkGuest=null,detained=false,bathSite=null,cafeSite=false,offset=0,speed=0,actualSpeed=0,viewDirection=actualSpeed<0?-1:1,jump=null,action='',actionTime=0,actionDuration=8,steer=0,reduced=false,clock=450,weather=E.weather(clock)})=>{
  if(action||clothingPreview)mode='walk';
  guestHits=[];
  const frameGap=lastFrame===null?.033:seconds-lastFrame,dt=cap(frameGap,0,.08);lastFrame=seconds;
  if(frameGap>0&&frameGap<.18)frameAverage=mix(frameAverage,frameGap,.09);
  if(qualityCheck===null)qualityCheck=seconds;
  if(!clothingPreview&&seconds-qualityCheck>.7){
   if(frameAverage>.051)densityScale=Math.max(.77,densityScale-.07);
   else if(frameAverage<.029)densityScale=Math.min(1,densityScale+.04);
   qualityCheck=seconds;
  }
  const size=canvas.getBoundingClientRect(),density=cap(globalThis.devicePixelRatio||1,1,1.35)*(clothingPreview?1:densityScale);
  const W=cap(Math.round(size.width*density),280,1150),H=cap(Math.round(size.height*density),220,850);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  const base=E.sample(route,d), a=E.sample(route,d-4),b=E.sample(route,d+9);
  const direction=Math.atan2(b.x-a.x,b.z-a.z);
  const pos=E.roadPoint(route,d,offset);
  if(Math.abs(offset)>3.5)pos.h=Math.max(base.h-.2,land(pos.x,pos.z));
  const site=camping?campSite(route):null;
  const sleep=site&&action==='sleepTent'?tentSleepPose(actionTime):null;
  const tentFacing=site?.yaw??direction;
  const insideTent=sleep?.stage==='asleep'||sleep?.inside>.88;
  if(sleep){
   const pathPart=cap((sleep.near-.64)/.36,0,1),onRoad=cap(sleep.near/.64,0,1);
   const approach=add(E.sample(route,mix(d,site.approach.d,onRoad)),0,.10,0);
   const from=pathPart===0?approach:add(site.approach,0,.10,0),to=site.door;
   for(const axis of ['x','z','h'])pos[axis]=mix(mix(from[axis],to[axis],pathPart),site.inside[axis],sleep.inside);
   moving=sleep.walk;
  }
  const campStage=sleep?.stage??(site?'pitched':'');
  if(canvas.dataset&&canvas.dataset.campStage!==campStage)canvas.dataset.campStage=campStage;
  const cafe=cafeSite?globalThis.TripCafe:null,cafeScene=action==='cafe'&&cafe?cafe.sample(actionTime):null;
  const cafePoint=(x,z,h=0)=>add(base,x*Math.cos(direction)+z*Math.sin(direction),h,z*Math.cos(direction)-x*Math.sin(direction));
  const terraceCorners=cafe?[[-7.78,5.05],[-2.96,5.05],[-2.96,8.42],[-7.78,8.42]].map(([x,z])=>{
   const corner=cafePoint(x,z);corner.h=land(corner.x,corner.z);return corner;
  }):[];
  const terraceY=cafe?Math.max(...terraceCorners.map(p=>p.h))+.07:0;
  function cafePosition(step){
   const point=cafePoint(step.x,step.z),blend=smooth(cap((step.z-4.38)/.86,0,1));
   point.h=mix(land(point.x,point.z),terraceY,blend);
   return point;
  }
  if(cafeScene)Object.assign(pos,cafePosition(cafeScene.player));
  else if(cafeGuestPrevious){cafeGuestPrevious=null;cafeGuest.reset();}
  const shower=action==='shower',washing=shower||action==='bath';
  const washSite=shower?'shower':bathSite;
  const basin=washSite?E.roadPoint(route,d,shower?-5.1:7.4):null;
  if(basin)basin.h=land(basin.x,basin.z)+.15;
  let steppingToWater=false,washTime=0;
  if(washing&&basin){
   const approach=2.4, remaining=actionDuration-actionTime;
   const entry=smooth(cap(actionTime/approach,0,1))*smooth(cap(remaining/approach,0,1));
   steppingToWater=actionTime<approach||remaining<approach;
   washTime=Math.max(0,actionTime-approach);
   const shallow=E.roadPoint(route,d,shower?-5.1:5.85);
   pos.x=mix(pos.x,shallow.x,entry);pos.z=mix(pos.z,shallow.z,entry);
   pos.h=mix(pos.h,basin.h-(shower?0:.28),entry);
  }
  const dx=actorPosition?pos.x-actorPosition.x:0,dz=actorPosition?pos.z-actorPosition.z:0,distance=Math.hypot(dx,dz);
  actorPosition=pos;
  const weatherMix=(current,next)=>current===null?next:mix(current,next,1-Math.exp(-dt*2.4));
  const minute=clock%1440,dusk=Math.max(1-cap((minute-300)/125,0,1),cap((minute-1020)/125,0,1),sleep?.night??0);
  wet=weatherMix(wet,weather.mud);rain=weatherMix(rain,weather.kind==='rain'?1:0);
  heat=weatherMix(heat,weather.kind==='heat'?1:0);dark=weatherMix(dark,dusk);
  const gust=weather.kind==='wind'?1.85:.65+rain*.8;
  const angular=(old,want,alpha)=>old===null?want:old+Math.atan2(Math.sin(want-old),Math.cos(want-old))*alpha;
  const travelBearing=direction+(viewDirection<0?Math.PI:0);
  const framing=cafeScene?.framing??0;
  const portrait=cafeScene?.portrait??0;
  const target=sleep?tentFacing-site.side*.39:
   mix(travelBearing+orbit+(clothingPreview?0:mode==='walk'?.32:mode==='cart'?.24:0),direction+.08-portrait*.57,framing);
  angle=angular(angle,target,1-Math.exp(-dt*5.5));
  const facing=mode==='walk'&&(moving||steppingToWater)&&distance>.001?Math.atan2(dx,dz):travelBearing;
  const courting=action==='romance'&&socialGuests?.includes(romanceGuest);
  const approach=courting?smooth(cap(actionTime/.95,0,1))*smooth(cap((actionDuration-actionTime)/.7,0,1)):0;
  const wantedYaw=sleep&&sleep.stage!=='approach'&&sleep.stage!=='return'?tentFacing:
   cafeScene?direction+cafeScene.player.yaw:courting?direction+.62*approach:facing+(mode==='walk'?0:steer*.31);
  let turnDelta=0;
  if(actorYaw===null)actorYaw=wantedYaw;
  else{
   const difference=Math.atan2(Math.sin(wantedYaw-actorYaw),Math.cos(wantedYaw-actorYaw));
   const targetYawRate=cap(difference*10,-5.8,5.8);
   yawVelocity=mix(yawVelocity,targetYawRate,1-Math.exp(-dt*18));
   turnDelta=yawVelocity*dt;
   if(Math.sign(turnDelta)===Math.sign(difference)&&Math.abs(turnDelta)>Math.abs(difference)){
    turnDelta=difference;yawVelocity=0;
   }
   actorYaw+=turnDelta;
  }
  const heading=actorYaw,fx=Math.sin(angle),fz=Math.cos(angle),rx=fz,rz=-fx;
  const follow=mix(clothingPreview?3.65:viewpoint?-27:mode==='cart'?13:mode==='car'?10.1:mode==='walk'?7.65:8.6,6.25-portrait*1.14,framing);
  const focus=cafeScene?cafePoint(cafe.table.x-portrait*.41,cafe.table.z-.42):pos;
  const want={x:mix(pos.x,focus.x,framing)-fx*follow+rx*.29,h:mix(pos.h,terraceY,framing)+mix(clothingPreview?1.62:viewpoint?11:mode==='cart'?4.25:mode==='car'?3.65:2.68,3.06,framing),z:mix(pos.z,focus.z,framing)-fz*follow+rz*.29};
  if(sleep){
   const campFocus=(sleep.stage==='approach'||sleep.stage==='return')?.68:.86;
   want.x=mix(pos.x,site.door.x,campFocus)-fx*7.4;
   want.z=mix(pos.z,site.door.z,campFocus)-fz*7.4;
   want.h=mix(pos.h,site.door.h,campFocus)+3.30;
  }
  want.h=Math.max(want.h,land(want.x,want.z)+1.8);
  if(!camera||Math.hypot(want.x-camera.x,want.z-camera.z)>24)camera=want;
  else{const a=1-Math.exp(-dt*12);camera={x:mix(camera.x,want.x,a),h:mix(camera.h,want.h,a*.82),z:mix(camera.z,want.z,a)};}
  zoom=mix(zoom,reduced?1:1-cap(Math.abs(actualSpeed)/100,0,.5)*.14,1-Math.exp(-dt*3));
  lens=lens===null||reduced?cameraZoom:mix(lens,cameraZoom,1-Math.exp(-dt*12));
  wheelAngle+=actualSpeed*dt/.42;
  const cam=camera,focal=Math.min(W*.91,H*1.07)*zoom*lens,horizon=H*.43;
  let baseLook=clothingPreview?-.10:0;
  if(mode==='walk'&&!viewpoint&&!sleep&&!cafeScene){
   // Keep the character in frame as the lens narrows, while preserving manual tilt.
   const forward=(pos.x-cam.x)*fx+(pos.z-cam.z)*fz;
   const height=pos.h+(clothingPreview?1.43:1.04);
   const centered=.08-Math.atan2(cam.h-height,Math.max(2,forward))+Math.atan(.09*H/focal);
   baseLook=mix(baseLook,centered,smooth(cap((lens-1)/.8,0,1)));
  }
  const lookTarget=sleep?-.14:mix(look+baseLook,-.182,framing);
  cameraLook=cameraLook===null||reduced?lookTarget:mix(cameraLook,lookTarget,1-Math.exp(-dt*9));
  const pitch=.08-cameraLook,cp=Math.cos(pitch),sp=Math.sin(pitch);
  const skyShift=cameraLook*focal*.94;
  const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#5b9fae');bg.addColorStop(.38,'#b3d0c3');bg.addColorStop(.62,'#f3e8bb');bg.addColorStop(1,'#9eb389');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  if(panorama?.naturalWidth){
   const plate=(bitmap,opacity,y)=>{
    const span=Math.max(W*1.52,H*1.9)*lens,height=span*bitmap.naturalHeight/bitmap.naturalWidth;
    const shift=(angle-2.25)*span/Math.PI+span*.23+(lens-1)*W*.5;
    for(let i=Math.floor(shift/span);i*span-shift<W;i++){
     const x=i*span-shift,mirrored=i%2!==0;
     ctx.save();ctx.globalAlpha=opacity;
     if(mirrored){ctx.translate(x+span,0);ctx.scale(-1,1);}
     ctx.drawImage(bitmap,mirrored?0:x,H*y-height*.48+skyShift,span+1,height);
     ctx.restore();
    }
   };
   plate(panorama,1,.15);
   if(terraces?.naturalWidth){
    const distance=Math.min(...farms.filter(f=>f.kind==='rice').map(f=>Math.hypot(pos.x-f.x,pos.z-f.z)));
    const opacity=cap((145-distance)/105,0,1);
    if(opacity>0)plate(terraces,opacity,.12);
   }
   if(gorge?.naturalWidth&&canyonBlend(base.x)>0)plate(gorge,canyonBlend(base.x),.25);
  }else{
   const sunX=W*(.74+.19*Math.sin(angle+.9)),sunY=H*.16,sunR=Math.min(W,H)*.045;
   for(let l=5;l>=0;l--){
    ctx.beginPath();ctx.arc(sunX,sunY,sunR*(1+l*.54),0,Math.PI*2);
    ctx.fillStyle=l?'rgba(255,237,178,.055)':'#fff1c5';ctx.fill();
   }
   for(let l=0;l<4;l++){
    ctx.beginPath();ctx.moveTo(-10,H*.75);
    for(let j=-1;j<53;j++){const x=j*W/50,u=(j/50-.5)*1.5+angle+l*.79;
     const ridge=Math.abs(Math.sin(u*3.8)*Math.cos(u*2.05)+.31*Math.sin(u*9.2)+.12*Math.sin(u*17.1));
     ctx.lineTo(x,H*(.40+l*.056-(.085+l*.012)*ridge));
    }ctx.lineTo(W+W/20,H*.82);ctx.closePath();ctx.fillStyle=['#b9d1ca','#a5c4be','#91b4ad','#7da297'][l];ctx.fill();
   }
  }
  if(dark>.15){
   ctx.save();ctx.globalAlpha=dark*.91;
   const night=ctx.createLinearGradient(0,0,0,Math.max(30,H*.85+skyShift));
   night.addColorStop(0,'#050d26');night.addColorStop(.53,'#17274b');night.addColorStop(1,'#41536d');
   ctx.fillStyle=night;ctx.fillRect(0,0,W,cap(H*.65+skyShift,0,H));
   if(ctx.createRadialGradient)for(let i=0;i<16;i++){
    const relative=(i-7.5)*.075,az=angle+relative;
    const x=W*.5+Math.tan(relative)*focal;
    const y=horizon-Math.tan(.47+.22*Math.sin(az+.55)+pitch)*focal,r=38+rand(i)*38;
    const haze=ctx.createRadialGradient(x,y,0,x,y,r);
    haze.addColorStop(0,'rgba(141,150,214,.14)');haze.addColorStop(1,'rgba(141,150,214,0)');
    ctx.fillStyle=haze;ctx.fillRect(x-r,y-r,r*2,r*2);
   }
   for(let i=0;i<1150;i++){
    const az=rand(i*11)*TAU,relative=Math.atan2(Math.sin(az-angle),Math.cos(az-angle));
    if(Math.abs(relative)>1.15)continue;
    const milky=i>=230,elevation=milky?.47+.22*Math.sin(az+.55)+(rand(i*17)+rand(i*43)-1)*.23:.12+rand(i*7)*1.08;
    if(elevation+pitch>1.43||elevation+pitch<-.52)continue;
    const x=W*.5+Math.tan(relative)*focal,y=horizon-Math.tan(elevation+pitch)*focal;
    if(x<0||x>W||y<0||y>H)continue;
    const radius=milky?.55+rand(i)*.83:.67+rand(i)*1.18;
    ctx.fillStyle=milky?'rgba(208,210,252,.66)':'#f4eed6';ctx.fillRect(x,y,radius,radius);
   }
   ctx.restore();
  }
  const tr=p=>{
   const x=p.x-cam.x,z=p.z-cam.z,y=p.h-cam.h,f=x*fx+z*fz;
   return [x*rx+z*rz,y*cp+f*sp,f*cp-y*sp];
  };
  const near=1.25, faces=[];let layer=0;
  if(!grassPattern&&grass?.naturalWidth)grassPattern=ctx.createPattern(grass,'repeat');
  if(!dirtPattern&&dirt?.naturalWidth)dirtPattern=ctx.createPattern(dirt,'repeat');
  if(!stonePattern&&limestone?.naturalWidth)stonePattern=ctx.createPattern(limestone,'repeat');
  for(const [kind,bitmap] of Object.entries(heroImages)){
   if(!heroPatterns[kind]&&bitmap?.naturalWidth)heroPatterns[kind]=ctx.createPattern(bitmap,'repeat');
  }
  for(const [kind,bitmap] of Object.entries(portraitImages)){
   if(portraitPatterns[kind]||!bitmap?.naturalWidth)continue;
   portraitPatterns[kind]=ctx.createPattern(bitmap,'no-repeat');
   try{
    const surface=document.createElement('canvas'),paint=surface.getContext('2d');
    surface.width=bitmap.naturalWidth;surface.height=bitmap.naturalHeight;
    paint.drawImage(bitmap,0,0);
    portraitLayers[kind]={surface,paint,texture:paint.getImageData(0,0,surface.width,surface.height)};
   }catch{
    // Some file viewers restrict reading image pixels. The clipped texture still works there.
   }
  }
  const actorOptions={clothing,materials:Boolean(heroPatterns.shell),closeup:clothingPreview,portrait:Boolean(portraitPatterns.heroFace)};
  function face(points,c,shade=1,bias=0,pattern=null,material=null,coverage=1,closeMesh=false){
   const ps=points.map(tr);if(ps.every(v=>v[2]<near)||ps.every(v=>v[2]>385))return;
   if(pattern)ps.forEach((p,i)=>{
    const uv=material?.uv[i];
    p[3]=uv?uv[0]:points[i].x*52;p[4]=uv?uv[1]:points[i].z*52;
   });
   const clipped=[];
   for(let i=0;i<ps.length;i++){
    const a=ps[i],b=ps[(i+1)%ps.length],ain=a[2]>=near,bin=b[2]>=near;
    if(ain)clipped.push(a);
    if(ain!==bin){
     const t=(near-a[2])/(b[2]-a[2]),p=[mix(a[0],b[0],t),mix(a[1],b[1],t),near];
     if(pattern)p.push(mix(a[3],b[3],t),mix(a[4],b[4],t));
     clipped.push(p);
    }
   }
   if(clipped.length<3)return;
   const depth=clipped.reduce((n,p)=>n+p[2],0)/clipped.length, haze=cap((depth-35)/325,0,.86);
   const screen=clipped.map(([x,y,z])=>[W*.5+x*focal/z,horizon-y*focal/z]);
   const photo=Boolean(pattern&&pattern===portraitPatterns[material?.kind]);
   if(photo&&screen.length===3){
    const [[x0,y0],[x1,y1],[x2,y2]]=screen;
    if((x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)<=.025)return;
   }
   if(screen.every(p=>p[0]<-4)||screen.every(p=>p[0]>W+4)||screen.every(p=>p[1]<-4)||screen.every(p=>p[1]>H+4))return;
   const opacity=layer===0&&panorama?.naturalWidth&&!viewpoint?coverage*(1-cap((depth-75)/175,0,.87)):coverage;
   faces.push({screen,color:'rgb('+c.map((n,i)=>Math.round(mix(n*shade,fog[i],haze))).join(',')+')',
    depth:depth+bias,layer,opacity,pattern,material:material?.kind,strength:material?.strength??1,closeMesh,photo,
    uv:pattern?clipped.map(p=>[p[3],p[4]]):null,eyeDepth:photo?clipped.map(p=>p[2]):null});
  }
  function heroFace(points,color,light,_bias,material){
   const portrait=portraitPatterns[material?.kind];
   face(points,color,light,-.12,portrait??heroPatterns[material?.kind],material,1,!portrait);
  }
  let actorRenderer='canvas';
  function projectHiker(scale,grade,footing){
   if(!hikerMotion||!ctx.drawImage)return false;
   const ground=add(pos,0,footing,0),[x,y,z]=tr(ground),[topX,topY,topDepth]=tr(add(ground,0,2.65*scale,0));
   if(Math.min(z,topDepth)<near||z>130)return false;
   const center=W*.5+x*focal/z,headCenter=W*.5+topX*focal/topDepth,radius=1.03*scale*focal/Math.min(z,topDepth);
   const left=cap(Math.floor(Math.min(center,headCenter)-radius),0,W),right=cap(Math.ceil(Math.max(center,headCenter)+radius),0,W);
   const top=cap(Math.floor(horizon-topY*focal/topDepth-radius*.34),0,H),bottom=cap(Math.ceil(horizon-y*focal/z+radius*.56),0,H);
   const bounds={left,top,width:right-left,height:bottom-top};
   const sprite=hikerMotion.render({cam,pos:ground,cameraAxes:{fx,fz,cp,sp},heading,scale,grade,dt,seconds,moving,distance,turnDelta,reduced,
    bounds,canvasWidth:W,canvasHeight:H,horizon,focal});
   if(!sprite)return false;
   actorRenderer='webgl';
   faces.push({sprite,...bounds,sway:0,opacity:1,layer,depth:z-.19});
   return true;
  }
  function billboard(bitmap,p,height,{sway=0,flip=false,opacity=1}={}){
   if(!bitmap?.naturalWidth)return false;
   const [x,y,depth]=tr(p);
   if(depth<=near||depth>165)return true;
   const h=height*focal/depth,w=h*bitmap.naturalWidth/bitmap.naturalHeight;
   const left=W*.5+x*focal/depth-w*.5,top=horizon-y*focal/depth-h;
   if(left<W&&left+w>0&&top<H&&top+h>0)faces.push({sprite:bitmap,left,top,width:w,height:h,flip,sway,opacity,layer,depth});
   return true;
  }
  function drawPerson(p,yaw,rig,{outfit,scale=humanScale[outfit],step=0,turn=0,grade=0,opacity=1,tones,harvesting=false,portraitKind}){
   const [x,,depth]=tr(p);
   if(depth<near-.5||depth>61||Math.abs(x)>3+depth*(W*.5/focal))return;
   const c=Math.cos(yaw),s=Math.sin(yaw),compact=depth>19||harvesting;
   const width=['fern','plum','azure','gold','woman'].includes(outfit)?.89:1;
   const pose=rig.pose({moving:step>.001,distance:step,actualSpeed:dt?step/dt:0,scale,seconds,dt,turnDelta:turn,reduced});
   if(harvesting){
    const sweep=reduced?0:Math.sin(seconds*1.7+p.x)*.15;
    pose.lean+=.44;
    pose.arms[1]=[pose.arms[1][0],[.34,1.22,.31],[.14+sweep,.83,.6]];
    pose.arms[0]=[pose.arms[0][0],[-.32,1.24,.22],[-.16,.91,.55-sweep]];
   }
   WindHiker.draw((points,color,light,_bias,material)=>{
    const portrait=portraitPatterns[material?.kind];
    face(points,color,light,-.026,portrait??heroPatterns[material?.kind],material,opacity,!portrait&&depth<14);
   },([x,y,z])=>{
    const lean=outfit==='elder'?.075*Math.max(0,y-.8):0;
    const forward=z+lean;
    return add(p,(x*width*c+forward*s)*scale,(y*(harvesting?.66:1)+z*grade)*scale,(forward*c-x*width*s)*scale);
   },pose,'walk',false,outfit,{tones,compact,harvesting,portraitKind,materials:depth<15&&Boolean(heroPatterns.shell),
    portrait:depth<19&&Boolean(portraitPatterns[portraitKind??(outfit==='anMay'?'anFace':'')])});
  }
  function stoneFace(points,color,light,bias=0,pattern=stonePattern,strength=1){
   if(!pattern){face(points,color,light,bias);return;}
   const [a,b,c]=points,ab=add(b,-a.x,-a.h,-a.z),ac=add(c,-a.x,-a.h,-a.z);
   const nx=Math.abs(ab.h*ac.z-ab.z*ac.h),ny=Math.abs(ab.z*ac.x-ab.x*ac.z),nz=Math.abs(ab.x*ac.h-ab.h*ac.x);
   const uv=points.map(p=>{
    if(ny>=Math.max(nx,nz))return [p.x*32,p.z*32];
    const horizontal=nz>=nx?p.x:p.z;
    return [horizontal*31,-p.h*37+horizontal*1.6];
   });
   face(points,color,light,bias,pattern,{kind:'limestone',uv,strength});
  }
  function tileDetail(x,z){
   const distance=Math.hypot(x+STEP*.5-cam.x,z+STEP*.5-cam.z);
   if(canyonBlend(x+STEP*.5)>.31)return distance<34?4:distance<101?2:1;
   return distance<35?2:1;
  }
  const baseX=Math.floor(cam.x/STEP)*STEP,baseZ=Math.floor(cam.z/STEP)*STEP;
  for(let oz=-19;oz<=19;oz++)for(let ox=-19;ox<=19;ox++){
   const x=baseX+STEP*ox,z=baseZ+STEP*oz, cx=x+STEP/2-cam.x, cz=z+STEP/2-cam.z, forward=cx*fx+cz*fz;
   if(viewpoint?Math.hypot(cx,cz)>190:forward<-25||forward>320||Math.abs(cx*rx+cz*rz)>42+forward*1.12)continue;
   const distance=Math.hypot(cx,cz),segments=tileDetail(x,z),step=STEP/segments;
   const west=segments>1?tileDetail(x-STEP,z):1,east=segments>1?tileDetail(x+STEP,z):1;
   const north=segments>1?tileDetail(x,z-STEP):1,south=segments>1?tileDetail(x,z+STEP):1;
   function vertex(i,j){
    const px=x+i*step,pz=z+j*step;
    const horizontal=i===0?west:i===segments?east:segments,vertical=j===0?north:j===segments?south:segments;
    // Share the coarser neighbor's edge, so changing detail while walking does not open cracks.
    if(horizontal<segments&&j>0&&j<segments){
     const cells=j*horizontal/segments,edge=STEP/horizontal,base=Math.floor(cells);
     return pathV(px,mix(grid(px,z+base*edge).h,grid(px,z+(base+1)*edge).h,cells-base),pz);
    }
    if(vertical<segments&&i>0&&i<segments){
     const cells=i*vertical/segments,edge=STEP/vertical,base=Math.floor(cells);
     return pathV(px,mix(grid(x+base*edge,pz).h,grid(x+(base+1)*edge,pz).h,cells-base),pz);
    }
    return grid(px,pz);
   }
   const region=canyonBlend(x+STEP*.5),vertices=Array.from({length:segments+1},(_,i)=>Array.from({length:segments+1},(_,j)=>vertex(i,j)));
   for(let i=0;i<segments;i++)for(let j=0;j<segments;j++){
    const a=vertices[i][j],b=vertices[i+1][j],c=vertices[i+1][j+1],d=vertices[i][j+1];
    const sx=(b.h-a.h+c.h-d.h)/(step*2),sz=(d.h-a.h+c.h-b.h)/(step*2),slope=Math.hypot(sx,sz);
    const exposed=region*smooth(cap((slope-.34)/1.12,0,1)),tint=cap((a.h-38)/165,0,.86);
    const shade=cap(1-(sx*.14-sz*.12)/(1+slope*.72)+terrainNoise(a.x*.033,a.z*.028)*.044,.77,1.18);
    const color=prairie.map((v,k)=>mix(mix(mix(v,[110,124,88][k],region*.72),rock[k],tint*.53),[132-14*wet,126-13*wet,110-10*wet][k],exposed));
    const isRock=region>.46||exposed>.25||slope>1.8&&a.h>55;
    if(isRock){
     const pattern=distance<225?stonePattern:null,strength=cap(.46+exposed*.65+(region<.2?.47:0),0,1);
     stoneFace([a,b,c],color,shade,0,pattern,strength);stoneFace([a,c,d],color,shade,0,pattern,strength);
    }else{
     const pattern=distance<48?grassPattern:null;
     face([a,b,c],color,shade,0,pattern);face([a,c,d],color,shade,0,pattern);
    }
   }
  }
  if(base.x>1110){
   for(let i=1;i<waterEdges.length;i++){
    const [left,right]=waterEdges[i-1],[nextLeft,nextRight]=waterEdges[i];
    const across=(a,b,t,h=0)=>add(a,(b.x-a.x)*t,h,(b.z-a.z)*t);
    const channels=[0,.17,.42,.75,1];
    const colors=[[64,121,109],[57,136,122],[61,147,129],[62,133,119]];
    for(let j=0;j<colors.length;j++){
     const p=channels[j],q=channels[j+1],glow=1+Math.sin(i*.19+j*.7)*.025-wet*.10;
     face([across(left,right,p),across(left,right,q),across(nextLeft,nextRight,q),across(nextLeft,nextRight,p)],colors[j],glow,-.15);
    }
    if(i%3===0){
     const shift=.21+rand(i*19)*.55+(reduced?0:Math.sin(seconds*.65+i)*.05),width=.045+rand(i*3)*.12;
     const a=across(left,right,shift-width,.044),b=across(left,right,shift+width,.044);
     face([a,b,add(b,0,.003,.27),add(a,0,.003,.2)],[166,203,175],1,-.35,null,null,.22+rand(i)*.20);
    }
   }
  }
  layer=.65;
  for(const farm of farms){
   if(Math.hypot(farm.x-cam.x,farm.z-cam.z)>145)continue;
   const tea=farm.kind==='tea';
   for(const row of farm.rows){
   const {a,b,c,d,crop,tint}=row;
    const [side,,depth]=tr(crop);
    if(depth<-5||depth>142||Math.abs(side)>15+depth*1.22)continue;
    face([a,b,c,d],tea?[105,120,66]:[167,157,85],.92+tint*.029);
    if(depth<85)face([d,c,add(c,0,-.56,0),add(d,0,-.56,0)],[109,103,67],.89);
    if(tea){
     const top=add(crop,0,.78+tint*.05,0),r=1.3;
     const rim=[add(crop,-r,.28,0),add(crop,0,.32,r*.68),add(crop,r,.28,0),add(crop,0,.31,-r*.68)];
     for(let i=0;i<4;i++)face([rim[i],rim[(i+1)%4],top],i<2?[72,116,59]:[108,147,66],.96+tint*.037);
    }else{
     for(const side of depth<58?[-1,0,1]:[0]){
      const p=add(crop,side*.86,.015,side*.43);
      face([add(p,-.21,0,0),add(p,.21,0,.025),add(p,.12,.67+tint*.08,.1)],[179,167,73],1.02);
      face([add(p,-.13,.02,0),add(p,.26,.03,.1),add(p,-.12,.63,-.11)],[128,147,62],1.05);
     }
    }
   }
  }
  layer=1;
  const road=[175-67*wet,154-61*wet,112-39*wet],track=[181-83*wet,158-68*wet,115-46*wet];
  const strip=(s,w,h)=>add(s.p,s.nx*w,h,s.nz*w);
  const between=(a,b,t)=>add(a,(b.x-a.x)*t,(b.h-a.h)*t,(b.z-a.z)*t);
  function surface(a,b,c,d,color,light,bias,pattern,steps){
   for(let i=0;i<steps;i++){
    const t=i/steps,u=(i+1)/steps;
    const p=between(a,b,t),q=between(a,b,u),r=between(d,c,u),s=between(d,c,t);
    for(let j=0;j<steps;j++){
     const t=j/steps,u=(j+1)/steps;
     const a=between(p,s,t),b=between(q,r,t),c=between(q,r,u),d=between(p,s,u);
     face([a,b,c],color,light,bias,pattern);face([a,c,d],color,light,bias,pattern);
    }
   }
  }
  for(let i=1;i<shoulders.length;i++){
   const a=shoulders[i-1],b=shoulders[i];
   const distance=Math.hypot(a.p.x-cam.x,a.p.z-cam.z);
   if(distance>190)continue;
   const edgeA=roadEdge(a.d),edgeB=roadEdge(b.d),narrow=a.d>=trailStart;
   const pattern=distance<44?dirtPattern:null,shoulder=distance<38?grassPattern:null;
   for(const side of [-1,1]){
    if(a.ledge&&b.ledge){
     const index=(side+1)/2,{top:topA,low:lowA}=a.ledge[index],{top:topB,low:lowB}=b.ledge[index];
     const color=[132,130,113],light=.91+rand(i*7)*.14;
     layer=.96;
     stoneFace([topA,topB,lowB],color,light,-3.03,distance<105?stonePattern:null);
     stoneFace([topA,lowB,lowA],color,light*.92,-3.03,distance<105?stonePattern:null);
     layer=1;
    }
    const border=narrow?mix(.18,.77,rand(i*27+side)):1;
    const edgeColor=[128-25*wet,130-24*wet,80-12*wet].map((n,k)=>mix([125,114,94][k],n,border));
    surface(strip(a,side*(edgeA+vergeWidth(a.d)),.09),strip(a,side*edgeA,.12),strip(b,side*edgeB,.12),strip(b,side*(edgeB+vergeWidth(b.d)),.09),
     edgeColor,1,-3.09,narrow&&border<.48?pattern:shoulder,1);
   }
   surface(strip(a,-edgeA,.13),strip(a,edgeA,.13),strip(b,edgeB,.13),strip(b,-edgeB,.13),road,.98+rand(i)*.032,-3.14,pattern,pattern&&distance<22?3:1);
   if(a.d<trailStart&&(!pattern||wet>.18))for(const side of [-1,1]){
    const left=side*1.55-.4,right=side*1.55+.4;
    face([strip(a,left,.16),strip(a,right,.16),strip(b,right,.16),strip(b,left,.16)],track,.98+rand(i+side)*.045,-3.23);
   }
   if(wet>.18&&rand(i*11)>(narrow?.81:.72)){
    const side=rand(i*41)>.5?1:-1,mid=side*(narrow?.26+rand(i)*.40:.78+rand(i)*1.48),width=(narrow?.13+rand(i*3)*.36:.22+rand(i*3)*.76)*wet;
    const puddle=[strip(a,mid-width*.57,.182),strip(a,mid+width*.40,.184),strip(b,mid+width,.183),
     strip(b,mid-width*.68,.182),strip(a,mid-width,.182)];
    face(puddle,narrow?[99,111,105]:[112,129,121],.93,-3.34,null,null,narrow?.43:.83);
    if(narrow){
     const glint=.19+.085*Math.sin(seconds*3+i);
     face([strip(a,mid-width*.39,.185),strip(a,mid-width*.13,.185),strip(b,mid+width*.32,.185),strip(b,mid,.185)],
      [171,183,171],1,-3.37,null,null,wet*glint);
    }
   }
   if(a.d<trailStart&&a.p.x>1170&&a.p.z>200){
    const r=riverPoint(a.p.x,a.p.z),side=Math.sign((r.x-a.p.x)*a.nx+(r.z-a.p.z)*a.nz),w=side*(edgeA+.28);
    const u=side*(edgeB+.28);
    face([strip(a,w,.54),strip(b,u,.54),strip(b,u,.65),strip(a,w,.65)],[180,181,161],1,-.52);
    if(i%2===0)face([strip(a,w-.08,.12),strip(a,w+.08,.12),strip(a,w+.08,.74),strip(a,w-.08,.74)],[129,121,102],1,-.57);
   }
  }
  layer=2;
  function box(p,w,h,l,yaw,c,bottom=0,bias=0){
   const sn=Math.sin(yaw),cs=Math.cos(yaw),vertex=(x,y,z)=>add(p,x*cs+z*sn,y+bottom,z*cs-x*sn);
   const q=[vertex(-w/2,0,-l/2),vertex(w/2,0,-l/2),vertex(w/2,0,l/2),vertex(-w/2,0,l/2)];
   const top=q.map(v=>add(v,0,h,0));face(top,c,1.13,bias);
   for(let i=0;i<4;i++){const j=(i+1)%4;face([q[i],q[j],top[j],top[i]],c,[.79,.93,.70,.88][i],bias);}
  }
  function cafeFloorPoint(x,z){const p=cafePoint(x,z);p.h=terraceY;return p;}
  function cupAt(center,yaw,tilt,color){
   const sn=Math.sin(yaw),cs=Math.cos(yaw),ct=Math.cos(tilt),st=Math.sin(tilt),half=cafe.cupHeight/2;
   const ring=(radius,height)=>Array.from({length:12},(_,i)=>{
    const a=i*TAU/12,x=Math.cos(a)*radius,z=Math.sin(a)*radius;
    const depth=z*ct-height*st;
    return add(center,x*cs+depth*sn,height*ct+z*st,depth*cs-x*sn);
   });
   const bottom=ring(.062,-half),rim=ring(.084,half),inside=ring(.067,half-.014);
   for(let i=0;i<12;i++){
    const j=(i+1)%12;
    face([bottom[i],bottom[j],rim[j],rim[i]],color,.84+.19*Math.sin(i*TAU/12+.8));
    face([rim[i],rim[j],inside[j],inside[i]],[235,222,194],1.05,-.015);
   }
   face(inside,[119,78,39],.85);
  }
  const cupColors=[[184,102,58],[111,150,132]];
  if(cafe){
   layer=1.37;
   const stone=terraceCorners.map(p=>({...p,h:terraceY}));
   face(stone,[156,142,112],1);
   for(let i=0;i<4;i++)face([terraceCorners[i],terraceCorners[(i+1)%4],stone[(i+1)%4],stone[i]],[125,113,91],.88);
   layer=1.38;
   for(let row=0;row<4;row++)for(let col=0;col<6;col++){
    const x=-7.71+col*.796,z=5.10+row*.81;
    const corners=[[x,z],[x+.775,z],[x+.775,z+.788],[x,z+.788]].map(([u,v])=>add(cafeFloorPoint(u,v),0,.012,0));
    face(corners,[166,153,124],.89+rand(row*11+col)*.13,-.02);
   }
   layer=2;
   const table=cafeFloorPoint(cafe.table.x,cafe.table.z),wood=[136,90,55],frame=[92,64,49];
   const tabletop=[175,123,75];
   box(table,1.94,.105,1.10,direction,tabletop,cafe.table.height-.105);
   for(const x of [-.77,.77])for(const z of [-.40,.40])box(cafeFloorPoint(cafe.table.x+x,cafe.table.z+z),.102,cafe.table.height-.093,.10,direction,wood);
   for(const [i,{x,z,yaw}] of cafe.seats.entries()){
    const chair=cafeFloorPoint(x,z),heading=direction+yaw;
    const chairPoint=(side,ahead)=>add(chair,side*Math.cos(heading)+ahead*Math.sin(heading),0,ahead*Math.cos(heading)-side*Math.sin(heading));
    box(chair,.55,.075,.50,heading,wood,cafe.seatTop-.075);
    for(const side of [-.21,.21]){
     box(chairPoint(side,.19),.057,cafe.seatTop,.06,heading,frame);
     box(chairPoint(side,-.215),.062,.85,.065,heading,frame);
    }
    box(chairPoint(0,-.215),.49,.16,.06,heading,wood,.66);
    const shot=i?cafeScene?.guest:cafeScene?.player;
    if(!shot?.held){const cup=cafe.cups[i];cupAt(add(cafeFloorPoint(cup.x,cup.z),0,cup.y,0),heading,0,cupColors[i]);}
   }
  }
  if(basin&&!shower){
   const radii=washSite==='lake'?[4.4,6.4]:washSite==='pond'?[3.3,3.75]:[2.25,6.1];
   const c=Math.cos(direction),s=Math.sin(direction);
   const surface=(a,r,h=0)=>{
    const bend=1+Math.sin(a*3+.7)*.067+Math.cos(a*5)*.035;
    const z=Math.sin(a)*radii[1]*r*bend;
    const x=Math.cos(a)*radii[0]*r*bend+(washSite==='stream'?Math.sin(z*.76)*.53:0);
    return add(basin,x*c+z*s,h,z*c-x*s);
   };
   const ring=(r,h)=>Array.from({length:24},(_,i)=>surface(i*TAU/24,r,h));
   layer=1.32;
   face(ring(1.07,-.006),[80,103,77],.95,-.08);
   face(ring(.97,.008),washSite==='pond'?[95,139,103]:[62,143,140],1,-.14);
   face(ring(.77,.016),[74,153,147],.99,-.20,null,null,.55);
   const rippleTime=reduced?0:seconds;
   for(let i=0;i<19;i++){
    const a=i*2.1+rippleTime*(washSite==='stream'?.75:.18),r=.14+rand(i+11)*.76;
    face([surface(a,r,.027),surface(a+.11,r+.013,.027),surface(a+.22,r,.027),surface(a+.11,r-.009,.027)],[179,212,186],1,-.27,null,null,.38+rand(i+1)*.22);
   }
   layer=2;
   for(let i=0;i<14;i++){
    const p=surface(i*TAU/14+rand(i)*.15,1.02),r=.22+rand(i)*.26;
    if(Math.hypot(p.x-base.x,p.z-base.z)<3.6)continue;
    const rim=Array.from({length:6},(_,j)=>add(p,Math.sin(j*TAU/6)*r,-.045,Math.cos(j*TAU/6)*r*.79));
    const crown=add(p,r*.18,r*(.44+rand(i+3)*.3),-r*.1);
    for(let j=0;j<rim.length;j++)face([rim[j],rim[(j+1)%rim.length],crown],[129,132,112],.77+.075*j,-.12);
   }
   if(!washing)for(const [index] of shoreVisitors.entries()){
    const wave=reduced?0:Math.sin(seconds*.9+index)*.06;
    const swimmer=surface(.76+index*.72,.60,.012+wave);
    const head=add(swimmer,0,.30,0),hair=[55,37,29],skin=index?[195,138,104]:[167,115,82];
     const ring=Array.from({length:9},(_,j)=>add(head,Math.sin(j*TAU/9)*.135,0,Math.cos(j*TAU/9)*.129));
     for(let j=0;j<ring.length;j++){
      const a=ring[j],b=ring[(j+1)%ring.length];
      face([add(a,0,-.16,0),add(b,0,-.16,0),b,a],skin,.83+j*.026);
      face([a,b,add(head,0,.23,.022)],hair,.84+j*.02);
     }
    face([add(swimmer,-.26,.025,0),add(swimmer,.26,.025,0),add(swimmer,.17,.11,0),add(swimmer,-.17,.11,0)],skin,.82);
    for(let j=0;j<9;j++){
     const reed=surface(.31+j*.103,.91,.012),height=.28+rand(19+j*9)*.57;
     face([reed,add(reed,.075,0,.033),add(reed,(j%2?.11:-.13)+wave,height,.078)],[102,129,62],1);
    }
   }
  }else if(shower&&basin){
   box(basin,2.35,.14,2.36,direction,[112,114,91],-.06,-.1);
   const side=E.roadPoint(route,d,-6.2);
   const screen={...side,h:basin.h};
   box(screen,.12,2.8,2.4,direction,[154,110,76],0,-.05);
   const pole=add(basin,.65,0,.42);
   box(pole,.094,2.9,.10,direction,[102,118,111]);
   box(add(pole,-.26,2.83,0),.55,.076,.11,direction,[135,151,140]);
   if(!reduced)for(let i=0;i<18;i++){
    const y=2.74-(seconds*(2+rand(i))+rand(i*13)*2.7)%2.65;
    const p=add(basin,(rand(i*7)-.5)*.84,y,(rand(i*3)-.5)*.76);
    face([p,add(p,.023,-.18,0),add(p,-.024,-.10,.018)],[180,214,205],1,-1,null,null,.64);
   }
  }
  if(action==='bath'&&!steppingToWater&&!reduced&&basin){
   for(let i=0;i<10;i++){
    const age=(seconds*.9+rand(i*13))%1,a=i*2.4+seconds;
    const p=add(pos,Math.cos(a)*age*.93,.24+Math.sin(age*Math.PI)*.83,Math.sin(a)*age*.93);
    face([p,add(p,.033,-.085,.015),add(p,-.023,-.048,.027)],[188,224,209],1.05,-1.1,null,null,.72);
   }
  }
  for(const p of verge){
   if(basin&&!shower&&Math.hypot(p.x-basin.x,p.z-basin.z)<2.7)continue;
   const dx=p.x-cam.x,dz=p.z-cam.z,depth=dx*fx+dz*fz;
   if(depth<0||depth>63||Math.abs(dx*rx+dz*rz)>depth*.9+5)continue;
   if(p.stone){
    if(p.karst){
     const radius=p.size*.63;
     const rim=Array.from({length:7},(_,i)=>{
      const a=i*TAU/7+p.seed,r=radius*(.62+rand(i+p.seed*7)*.38);
      return add(p,Math.cos(a)*r,.021,Math.sin(a)*r*.76);
     });
     const crown=rim.map((v,i)=>add(p,(v.x-p.x)*.62+.045,radius*(.42+rand(i+p.seed)*.36),(v.z-p.z)*.57-.02));
     const stone=[127,125,108];
     for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length,shade=.77+rand(i+p.seed*3)*.29;
      stoneFace([rim[i],rim[j],crown[j]],stone,shade);stoneFace([rim[i],crown[j],crown[i]],stone,shade);
      stoneFace([crown[i],crown[j],add(p,.036,radius*.73,0)],stone,shade*1.04);
     }
     continue;
    }
    const r=p.size*.83,top=add(p,r*.19,r*.61,r*.12);
    const rim=Array.from({length:5},(_,i)=>add(p,Math.sin(i*Math.PI*2/5)*r,.03,Math.cos(i*Math.PI*2/5)*r*.83));
    for(let i=0;i<rim.length;i++)face([rim[i],rim[(i+1)%rim.length],top],[123,124,107],.79+i*.095);
    continue;
   }
   if(p.scrub&&billboard(cliffShrub,p,p.size*1.58,{sway:reduced?0:Math.sin(seconds*2.4+p.seed)*.022*gust,flip:p.seed%2===0}))continue;
   const breeze=reduced?0:Math.sin(seconds*2.7+p.seed*.54)*.21*gust;
   const count=depth<25?7:4;
   for(let i=0;i<count;i++){
    const phi=i*2.4+p.seed,h=p.size*(.41+rand(p.seed+i)*.58),x=Math.cos(phi),z=Math.sin(phi);
    const color=p.seed%5===0&&i%3===0?[190,163,90]:[[79,107,55],[114,139,72],[131,150,78]][i%3];
    const root=add(p,x*.12,0,z*.12),bend=add(p,x*.22+breeze*.5,h*.58,z*.22),tip=add(p,x*.47+breeze,h,z*.47);
    face([add(root,-z*.045,0,x*.045),add(root,z*.04,0,-x*.04),add(bend,z*.027,0,-x*.027),add(bend,-z*.027,0,x*.027)],color);
    face([add(bend,-z*.027,0,x*.027),add(bend,z*.027,0,-x*.027),tip],color,1.08);
   }
  }
  for(const p of plants){
   const dx=p.x-cam.x,dz=p.z-cam.z, ahead=dx*fx+dz*fz;
   if(ahead<0||ahead>242||Math.abs(dx*rx+dz*rz)>32+ahead*.97)continue;
   if(p.scrub&&billboard(cliffShrub,p,p.size,{sway:reduced?0:Math.sin(seconds*1.6+p.x)*.014*gust,opacity:1-cap((ahead-90)/70,0,.8),flip:p.shade%2===0}))continue;
   if(tree?.naturalWidth){
    const [x,y,depth]=tr(p);
    if(depth<near+2||depth>160)continue;
    const height=p.size*1.33*focal/depth,width=height*(.63+p.shade*.098);
    const left=W*.5+x*focal/depth-width*.5,top=horizon-y*focal/depth-height;
    if(left>W||left+width<0||top>H)continue;
    const sway=reduced?0:Math.sin(seconds*2+p.x+p.z)*.018*gust;
    faces.push({sprite:tree,left,top,width,height,sway,flip:p.shade%2===1,opacity:1-cap((depth-62)/98,0,1),layer,depth});
    continue;
   }
   const t=p.size;box(p,t*.094,t*.64,t*.094,0,[109,85,60]);
   const canopy=[[64,105,63],[81,117,63],[94,129,70],[58,102,78]][p.shade];
   const broad=p.shade===1||p.shade===2;
   for(let level=0;level<2;level++){
    const h=t*(.29+level*.28),radius=t*(broad?.44-level*.069:.35-level*.085);
    const peak=add(p,t*.055,h+t*(broad?.34:.51),-t*.04);
    const q=Array.from({length:6},(_,i)=>add(p,Math.sin(i*Math.PI/3)*radius,h+(rand(i+p.x)-.5)*t*.17,Math.cos(i*Math.PI/3)*radius));
    for(let i=0;i<6;i++)face([q[i],q[(i+1)%6],peak],canopy,.82+(i%4)*.12+level*.06);
   }
  }
  for(const p of houses){
   if(Math.hypot(p.x-cam.x,p.z-cam.z)>180)continue;
   if(billboard(house,p,p.w*1.06,{flip:p.tint===1,opacity:1-cap((Math.hypot(p.x-cam.x,p.z-cam.z)-88)/142,0,.62)}))continue;
   const w=p.w,yaw=p.yaw;
   const wall=[[224,194,146],[202,181,146],[187,163,135]][p.tint];
   box(p,w,w*.68,w*1.3,yaw,wall);
   const turn=(x,y,z)=>add(p,x*Math.cos(yaw)+z*Math.sin(yaw),y,z*Math.cos(yaw)-x*Math.sin(yaw));
   const r=[turn(-w*.60,w*.68,-w*.73),turn(w*.60,w*.68,-w*.73),turn(w*.60,w*.68,w*.73),turn(-w*.60,w*.68,w*.73),turn(0,w*1.06,-w*.73),turn(0,w*1.06,w*.73)];
   const roof=[[138,88,66],[94,101,90],[128,105,83]][p.tint];
   face([r[0],r[3],r[5],r[4]],roof,1.12);face([r[1],r[2],r[5],r[4]],roof,.86);face([r[0],r[1],r[4]],roof,.77);face([r[2],r[3],r[5]],roof,.8);
   for(const side of [-1,1]){
    const z=side*w*.656;
    face([turn(-w*.13,0,z),turn(w*.13,0,z),turn(w*.13,w*.49,z),turn(-w*.13,w*.49,z)],[89,67,50],.96,-.15);
    for(const x of [-w*.31,w*.31]){
     const y=w*.38,half=w*.066;
     const glass=dark>.5?[241,186,96]:[70,99,94];
     face([turn(x-half,y-half,z),turn(x+half,y-half,z),turn(x+half,y+half,z),turn(x-half,y+half,z)],glass,1,-.15);
    }
   }
   if(p.shop){
    face([turn(-w*.55,w*.58,-w*.67),turn(w*.55,w*.58,-w*.67),turn(w*.61,w*.43,-w*.99),turn(-w*.61,w*.43,-w*.99)],
     [[172,108,74],[101,141,111],[146,85,79]][p.tint],1.02,-.23);
    for(const side of [-1,1])box(turn(side*w*.54,0,-w*.94),.10,w*.43,.10,yaw,[112,87,65],0,-.24);
   }
  }
  if(hazard&&hazard.at>=d-5&&hazard.at<d+165){
   const p=E.sample(route,hazard.at);
   const h=hazard.height??.82;
   if(hazard.kind==='mud')box(p,3.0,.07,1.65,direction,[97,81,55],.16,-1.35);
   else if(hazard.kind==='branch')box(p,3.0,h-.13,.72,direction+.14,[99,72,45],.13,-1.35);
   else{
    const rim=Array.from({length:7},(_,i)=>add(p,Math.cos(i*TAU/7)*(1.15+rand(i)*.4),.14,Math.sin(i*TAU/7)*.84));
    const crown=add(p,.26,h,.17);
    for(let i=0;i<rim.length;i++)face([rim[i],rim[(i+1)%rim.length],crown],[116,111,97],.79+rand(i*9)*.4,-1.35);
   }
  }
  if(pickup&&Math.abs(pickup.at-d)<54){
   const p=E.sample(route,pickup.at),q=E.sample(route,pickup.at+1),heading=Math.atan2(q.x-p.x,q.z-p.z);
   const mark={...pickup.position};
   mark.h=land(mark.x,mark.z)+.07;
   const color=pickup.kind==='corn'?[233,185,82]:pickup.kind==='fruit'?[213,119,71]:[201,154,111];
   for(const x of [-.27,0,.29])box(add(mark,x,0,x*.32),.25,.24,.28,heading,color,.12,-.8);
   const [x,y,z]=tr(add(mark,0,1.1,0));
   if(z>near&&z<34&&ctx.fillText)faces.push({icon:D.forage[pickup.kind].icon,x:W*.5+x*focal/z,y:horizon-y*focal/z,size:cap(focal*.62/z,13,28),layer:2,depth:z-.5});
  }
  const shift=(p,x,y,z)=>add(p,x*Math.cos(heading)+z*Math.sin(heading),y,z*Math.cos(heading)-x*Math.sin(heading));
  let campFire=null;
  if(site){
   const {deck,corners,yaw}=site;
   layer=1.24;
   for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4],strips=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.64);
    for(let j=0;j<strips;j++){
     const u=between(a,b,j/strips),v=between(a,b,(j+1)/strips);
     const footing=p=>({...p,h:Math.min(p.h-.28,land(p.x,p.z)-1.5)});
     const low=footing(u),next=footing(v);
     stoneFace([u,v,next,low],[112,108,91],.86+rand(i*23+j)*.19,0,stonePattern,.58);
     const seam=between(u,low,.38),seamEnd=between(v,next,.38);
     face([seam,seamEnd,add(seamEnd,0,-.042,0),add(seam,0,-.042,0)],[95,91,78],1,-.035);
    }
   }
   surface(...corners,[147-25*wet,126-23*wet,97-17*wet],1,-.09,dirtPattern,4);
   surface(deck(-.38,0,-2.28),deck(.82,0,-2.28),deck(.82,0,-.1),deck(-.38,0,-.1),
    [136,118,88],1,-.19,dirtPattern,2);
   layer=2;
   for(let i=0;i<12;i++){
    const rock=deck(3.61+(rand(i+73)-.5)*.09,0,-2.42+i*.51);
    box(rock,.26,.14+rand(i+62)*.095,.43,yaw+(rand(i+17)-.5)*.25,[121,116,100],-.03,-.028);
   }
   const arch=(z,width,height)=>Array.from({length:17},(_,i)=>{
    const angle=i*Math.PI/16;
    return deck(1.45+Math.cos(angle)*width,.075+Math.sin(angle)**.85*height,z);
   });
   const tent=[arch(-.52,1.40,1.89),arch(.32,1.53,2.24),arch(1.61,1.51,2.16),arch(2.98,1.15,1.59)];
   const door=arch(-.55,.98,1.58),black=[40,42,34],fly=[175,109,59],warmFly=[196,136,76],rib=[225,187,119];
   const sleepingTint=insideTent?[111,76,39]:[57,57,44];
   for(let i=0;i<16;i++){
    for(let j=0;j<3;j++){
     const a=tent[j],b=tent[j+1],lit=.77+.24*Math.sin((i+.5)*Math.PI/16)+.08*Math.cos(i*.44);
     face([a[i],a[i+1],b[i+1],b[i]],j===0?warmFly:fly,lit);
    }
    face([tent[0][i],tent[0][i+1],door[i+1],door[i]],warmFly,.81+.19*Math.sin(i*.20),-.012);
    face([tent[3][i],tent[3][i+1],deck(1.45,.075,2.98)],fly,.69);
    const ridge=tent[1][i],next=tent[1][i+1];
    face([ridge,next,add(next,0,.027,.027),add(ridge,0,.027,.027)],rib,.91,-.025);
    const zipper=door[i],zip=door[i+1];
    face([zipper,zip,add(zip,.020,.019,-.007),add(zipper,.020,.019,-.007)],rib,.88,-.032);
   }
   face(arch(2.78,1.10,1.42),sleepingTint,1);
   box(deck(1.45,0,1.25),1.54,.08,2.64,yaw,[71,78,65],.039);
   box(deck(1.51,0,1.54),.82,.10,1.67,yaw,[143,120,78],.11);
   box(deck(1.51,0,2.23),.67,.12,.36,yaw,[201,173,112],.20);
   face([deck(.18,.09,-.57),deck(2.71,.09,-.57),deck(2.68,.17,-.54),deck(.22,.17,-.54)],black,1,-.03);
   for(const [x,stake,dir] of [[.19,-.04,-1],[2.70,3.28,1]]){
    const line=[deck(x,1.01,-.43),deck(stake,.055,-1.38)];
    face([...line,add(line[1],dir*.025,.017,0),add(line[0],dir*.025,.017,0)],rib,.83,-.04);
    box(deck(stake,0,-1.38),.085,.14,.085,yaw,[104,85,62],.01);
   }
   const fire=deck(2.78,0,-1.82),coal=[62,50,42];
   for(let i=0;i<11;i++){
    const a=i*TAU/11,stone=add(fire,Math.cos(a)*.56,0,Math.sin(a)*.56),seed=i*13+2;
    const rim=Array.from({length:6},(_,j)=>add(stone,Math.cos(j*TAU/6)*(.14+rand(seed+j)*.09),.06,Math.sin(j*TAU/6)*.15));
    const crown=add(stone,(rand(seed)-.5)*.11,.16+rand(seed+1)*.13,-.016);
    for(let j=0;j<rim.length;j++)face([rim[j],rim[(j+1)%6],crown],[117,113,102],.77+rand(seed+j)*.28,-.035);
   }
   for(let i=0;i<4;i++){
    box(add(fire,0,.052,0),.16,.13,.76-i*.05,yaw+i*1.02,[80+i*5,56+i*4,39],i%2*.076,-.015);
    const tip=add(fire,Math.sin(yaw+i*1.02)*.31,.213,Math.cos(yaw+i*1.02)*.31);
    face([add(tip,-.053,0,0),add(tip,0,.063,.07),add(tip,.053,0,0)],i%2?coal:[192,78,35],1.18,-.09);
   }
   const [x,y,z]=tr(add(fire,0,.2,0));
   if(z>near)campFire={x:W*.5+x*focal/z,y:horizon-y*focal/z,unit:focal/z};
  }
  const ink=[52,70,65];
  // Terrain-aligned ellipses soften the rim individually; never cast a box.
  const shadowWidth=mode==='car'?1.72:mode==='walk'?.76:.86,length=mode==='car'?2.42:mode==='walk'?.66:1.60;
  layer=1.5;
  if(!insideTent)for(let l=0;l<7;l++){
   const fade=1-l*.102;
   const shape=Array.from({length:24},(_,i)=>{
    const a=i*Math.PI/12;
    return shift(pos,Math.cos(a)*shadowWidth*fade+.12,.19+(.004*l),Math.sin(a)*length*fade-.08);
   });
   face(shape,[41,37,28],1,-l*.03,null,null,(.037+.008*l)*(1-.42*E.jumpHeight(jump)));
  }
  layer=2;
  function wheel(p,r,w,yaw){
   const C=t=>Math.cos(t),S=t=>Math.sin(t),sn=S(yaw),cs=C(yaw);
   const at=(x,y,z)=>add(p,x*cs+z*sn,y,z*cs-x*sn);
   const ring=(x,r)=>Array.from({length:12},(_,i)=>at(x,r*C(i*Math.PI/6),r*S(i*Math.PI/6)));
   for(const side of [-1,1]){
    const a=ring(side*w/2,r),b=ring(side*w/2,r*.71),o=ring(-side*w/2,r);
    for(let i=0;i<12;i++){const j=(i+1)%12;face([a[i],a[j],b[j],b[i]],ink,.83+i%3*.065,-1.5);if(side>0)face([a[i],o[i],o[j],a[j]],ink,.75+i%3*.075,-1.5);}
    for(let i=0;i<6;i++){
     const theta=i*Math.PI/3+wheelAngle,tip=at(side*w/2,r*.76*C(theta),r*.76*S(theta)),rim=at(side*w/2,r*.76*C(theta+.035),r*.76*S(theta+.035));
     face([at(side*w/2,0,0),tip,rim],[177,170,145],.83,-1.5);
    }
   }
  }
  if(cafeScene){
   function perform(shot,p,yaw,rig,pathDistance,rotation,index){
    const scale=shot.scale,c=Math.cos(yaw),s=Math.sin(yaw),world=([x,y,z])=>add(p,(x*c+z*s)*scale,y*scale,(z*c-x*s)*scale);
    const walk=shot.walking&&pathDistance>.002;
    let pose=rig.pose({moving:walk,distance:walk?pathDistance:0,actualSpeed:walk&&dt?pathDistance/dt:0,scale,turnDelta:rotation,dt,seconds,reduced});
    if(shot.seat>0||shot.reach>0){
     const cup=cafe.cups[index],point=cafeFloorPoint(cup.x,cup.z),dx=point.x-p.x,dz=point.z-p.z;
     const local=[(dx*c-dz*s)/scale,(point.h+cup.y-p.h)/scale,(dx*s+dz*c)/scale];
     pose=WindHiker.atTable(pose,{...shot,seatTop:cafe.seatTop,cup:local,guest:index===1});
    }
    WindHiker.draw((points,color,light,_bias,material)=>{
     const pattern=portraitPatterns[material?.kind];
     face(points,color,light,-.035,pattern??heroPatterns[material?.kind],material,1,!pattern);
    },world,pose,'walk',false,index?'anMay':undefined,{clothing,closeup:true,materials:Boolean(heroPatterns.shell),portrait:Boolean(index?portraitPatterns.anFace:portraitPatterns.heroFace)});
    if(shot.held){
     const wrist=WindHiker.armPoints(pose)[1][2],center=world([wrist[0]-.092,wrist[1]+.012,wrist[2]+.016]);
     cupAt(center,yaw,shot.sip*.49,cupColors[index]);
    }
   }
   const guestPos=cafePosition(cafeScene.guest),guestYaw=direction+cafeScene.guest.yaw;
   const guestDistance=cafeGuestPrevious?Math.hypot(guestPos.x-cafeGuestPrevious.x,guestPos.z-cafeGuestPrevious.z):0;
   const guestTurn=cafeGuestPrevious?angular(cafeGuestPrevious.yaw,guestYaw,1)-cafeGuestPrevious.yaw:0;
   cafeGuestPrevious={...guestPos,yaw:guestYaw};
   perform(cafeScene.guest,guestPos,guestYaw,cafeGuest,guestDistance,guestTurn,1);
   perform(cafeScene.player,pos,heading,actor,distance,turnDelta,0);
  }else if(mode==='car'){
   for(const x of [-1.21,1.21])for(const z of [-1.29,1.29])wheel(shift(pos,x,.40,z),.43,.24,heading);
   box(pos,2.55,1.0,4.1,heading,[107,136,124],.32,-1.3);
   box(shift(pos,0,0,-.2),2.15,.7,2.1,heading,[115,160,165],1.25,-1.4);
   box(shift(pos,0,0,-.2),2.2,.14,2.18,heading,[126,149,139],1.95,-1.5);
   for(const x of [-.9,.9])box(shift(pos,x,0,-2.02),.31,.24,.18,heading,[199,94,66],.91,-1.65);
  }else if(mode==='cart'){
   const timber=[128,91,55],hide=[144,113,78],horn=[216,194,151];
   for(const x of [-1.19,1.19])wheel(shift(pos,x,.74,-.32),.74,.18,heading);
   box(pos,2.22,.18,2.35,heading,timber,.69,-1.4);
   for(const x of [-1.03,1.03])box(shift(pos,x,0,0),.13,.45,2.45,heading,timber,.83,-1.42);
   box(shift(pos,0,0,-1.12),2.1,.46,.13,heading,timber,.80,-1.43);
   for(const x of [-.57,.57])box(shift(pos,x,0,1.93),.11,.13,2.25,heading,timber,.82,-1.4);
   const cow=shift(pos,0,0,3.77);
   box(cow,1,.88,2.14,heading,hide,.63,-1);
   box(shift(cow,0,0,1.04),.59,.65,.61,heading,hide,1.07,-1.1);
   box(shift(cow,0,0,1.38),.58,.30,.59,heading,[119,90,66],.98,-1.16);
   for(const side of [-1,1]){
    const base=shift(cow,side*.21,1.61,1.16),tip=shift(cow,side*.52,1.86,1.19);
    face([base,shift(cow,side*.31,1.55,1.20),tip],horn,1.05,-1.2);
    for(const end of [-1,1]){
     const step=moving?Math.sin(seconds*6+side*end*1.57)*.19:0;
     box(shift(cow,side*.31,0,end*.70+step),.21,.79,.23,heading,hide,Math.max(0,step*.30),-.8);
    }
   }
   const seat=actor.pose({mode:'bike',seconds,dt,reduced});
   WindHiker.draw(heroFace,([x,y,z])=>shift(pos,x*humanScale.hero,y*humanScale.hero+.63,z*humanScale.hero-.46),seat,'bike',false,undefined,actorOptions);
  }else if(!insideTent){
   if(mode!=='walk'){
    const isBike=mode==='bike',bikeColor=isBike?[192,147,66]:[94,128,108];
    for(const z of [-1.0,1.11])wheel(shift(pos,0,.39,z),.40,isBike?.12:.22,heading);
    box(pos,isBike?.20:.57,.24,isBike?1.38:1.69,heading,bikeColor,.55,-1.4);
    box(shift(pos,0,0,-.25),.33,.105,.44,heading,[58,63,51],.96,-1.5);
    box(shift(pos,0,0,.79),.69,.077,.074,heading,[75,81,65],1.11,-1.5);
   }
   const scale=mode==='walk'?humanScale.hero:.78;
   const crouch=sleep?.crouch??0;
   const pose=actor.pose({moving:moving||steppingToWater,mode,speed,actualSpeed:(steppingToWater||sleep)&&dt?distance/dt:actualSpeed,distance,scale,jump,seconds,dt,action:steppingToWater||sleep?'':action,actionTime:washing?washTime:actionTime,turn:steer,turnDelta,reduced,trekking:!sleep&&clothing!=='trail'});
   const grade=washing||sleep?0:E.grade(route,d)*Math.cos(direction-heading);
   const footing=sleep?.04:mode==='walk'?.14:0;
   const lift=E.jumpHeight(jump);
   if(mode!=='walk'||clothing!=='trail'||(action&&!sleep)||crouch>.02||damage||jump!==null||!projectHiker(scale,grade,footing)){
    pose.lean+=crouch*.36;
    WindHiker.draw(heroFace,([x,y,z])=>shift(pos,x*scale,(y*(1-crouch*.25)+z*grade)*scale+footing+lift,z*scale),pose,mode,damage,undefined,actorOptions);
   }
  }
  if(webglWasDrawn&&actorRenderer!=='webgl')hikerMotion?.reset();
  webglWasDrawn=actorRenderer==='webgl';
  if(canvas.dataset&&canvas.dataset.characterRenderer!==actorRenderer)canvas.dataset.characterRenderer=actorRenderer;
  if(companion&&mode==='walk'){
   companionWalk=companionTrail(route,d,viewDirection,companionWalk,dt,offset);
   const {ground,yaw,turn,step,grade}=companionWalk,feet=add(ground,0,.15,0);
   layer=1.51;
   for(let i=0;i<4;i++){
    const rim=Array.from({length:16},(_,j)=>{
     const a=j*TAU/16,size=1-i*.13;
     return add(feet,Math.cos(a)*.35*size,.019,Math.sin(a)*.30*size);
    });
    face(rim,[42,38,29],1,0,null,null,.057);
   }
   layer=2;
   const member=D.companions[companion];
   drawPerson(feet,yaw,follower,{outfit:member?.outfit??companion,step,turn,grade,portraitKind:member?companion+'Face':undefined});
  }else if(companionWalk){companionWalk=null;follower.reset();}
  for(const resident of residents){
   const {x,z,angle,size,phase,rig,outfit}=resident;
   const [lateral,,depth]=tr({x,z,h:cam.h});
   if(depth<near||depth>60||Math.abs(lateral)>10+depth*.85)continue;
   const speed=outfit==='child'?1.8:outfit==='elder'?.35:.63;
   const step=phase+(reduced?0:seconds*speed*.35),stride=Math.cos(step),wave=Math.sin(step);
   const walking=!reduced&&Math.abs(stride)*speed>.13;
   const range=outfit==='child'?4:outfit==='elder'?2.1:3.5;
   const dx=Math.sin(angle)*wave*range,dz=Math.cos(angle)*wave*range;
   const p={x:x+dx,z:z+dz,h:land(x+dx,z+dz)+.15};
   const facing=angle+(stride<0?Math.PI:0);
   const distance=walking?Math.abs(stride)*speed*.35*range*dt:0;
   drawPerson(p,facing,rig,{outfit,scale:size,step:distance});
  }
  const society=globalThis.TripSocial;
  const activeRoad=new Set();
  function walkerPoint(path,d,lane){
   const {origin,sign}=routeOrigin(path);
   return E.roadPoint(path,d,Math.min(lane,roadEdge(origin+sign*d)-.65));
  }
  for(const {id,from,to,start,end} of roadGuests){
   if(socialGuests?.includes(id))continue;
   activeRoad.add(id);
   const routeKey=from+':'+to;
   if(!npcRoutes.has(routeKey))npcRoutes.set(routeKey,E.profile(from,to));
   const path=npcRoutes.get(routeKey),length=path.at(-1).d;
   const seed=guestSeeds.get(id)??0;
   const target=length*cap((clock-start)/(end-start),0,1),key=routeKey+'/'+start,lane=2.55+rand(seed)*.56;
   let walker=roadActors.get(id);
   if(walker?.key!==key){walker={key,path,lane,distance:target,step:0,opacity:0,rig:WindHiker.create(rand(seed)*TAU)};roadActors.set(id,walker);}
   const before=walkerPoint(path,walker.distance,lane);
   const nearby=Math.hypot(before.x-pos.x,before.z-pos.z)<74;
   if(!nearby){walker.distance=target;walker.opacity=0;continue;}
   const pace=.87+rand(seed+21)*.35;
   const next=talkGuest===id?walker.distance:stepGuest(walker.distance,Math.max(target,walker.distance),pace,dt);
   walker.step=next-walker.distance;
   walker.distance=next;
   walker.opacity=Math.min(1,walker.opacity+dt*2.4);
  }
  function drawGuest(id,p,yaw,walker,{road=false,talking=false,interactive=false}={}){
   const person=society.creators[id],asset=person.asset??id;
   const outfit=guestOutfits[asset]??(person.gender==='female'?'fern':'indigo');
   const {opacity=1,step,rig}=walker,scale=humanScale[outfit]*(.97+.06*rand(guestSeeds.get(id)??0));
   const proximity=Math.hypot(p.x-pos.x,p.z-pos.z);
   const [x,y,z]=tr(p),[topX,topY,topDepth]=tr(add(p,0,scale*2.48,0));
   if(z<near||z>60||topDepth<=near)return;
   const foot=horizon-y*focal/z,top=horizon-topY*focal/topDepth,center=W*.5+topX*focal/topDepth;
   const radius=Math.max(9,.52*scale*focal/z);
   if(center<-radius||center>W+radius||top>H||foot<0)return;
   const nextYaw=angular(walker.yaw??null,yaw,1-Math.exp(-dt*10));
   const turn=walker.yaw===undefined?0:nextYaw-walker.yaw;
   walker.yaw=nextYaw;
   drawPerson(p,nextYaw,rig,{outfit,step,turn,scale,opacity,grade:road?E.grade(walker.path,walker.distance):0});
   if(interactive&&proximity<45)guestHits.push({id,road,proximity,name:person.name,canTalk:proximity<(road?9:22),
    left:Math.min(center,W*.5+x*focal/z)-radius,right:Math.max(center,W*.5+x*focal/z)+radius,
    top:top-25,bottom:foot,depth:z,center,labelWidth:person.name.length*3.8+8});
   if(ctx.fillText&&opacity>=.5&&z<40)faces.push({label:person.name+(talking?' …':''),x:center,y:top-6,depth:z-.15,layer:2});
  }
  for(const [id,walker] of roadActors){
   const active=activeRoad.has(id);
   if(!active){
    walker.opacity-=dt*1.6;
    if(walker.opacity<=0||socialGuests?.includes(id)){roadActors.delete(id);continue;}
   }
   if(!walker.opacity)continue;
   const p=walkerPoint(walker.path,walker.distance,walker.lane);
   if(Math.hypot(p.x-cam.x,p.z-cam.z)>57)continue;
   const a=E.sample(walker.path,walker.distance-1),b=E.sample(walker.path,walker.distance+1);
   const talking=talkGuest===id,yaw=talking?Math.atan2(pos.x-p.x,pos.z-p.z):Math.atan2(b.x-a.x,b.z-a.z);
   if(!active)walker.step=0;
   drawGuest(id,add(p,0,.14,0),yaw,walker,{road:true,talking,interactive:active&&walker.opacity>.65&&!detained});
  }
  if(socialGuests?.length){
   const speaking=Math.floor(seconds/4)%socialGuests.length;
   const sn=Math.sin(direction),cs=Math.cos(direction);
   for(const [i,id] of socialGuests.entries()){
    if(id==='an'&&cafeScene)continue;
    const responding=courting&&id===romanceGuest,task=society.life(id,clock);
    const nearGuest=responding?approach:0;
    const seed=guestSeeds.get(id)??0;
    const walk=reduced?0:seconds*(.24+rand(seed)*.13)+seed;
    const pace=task.kind==='rest'?.18:task.kind==='social'?.55:1.12;
    const headingSign=i%2?-1:1;
    const chat=task.kind==='social'&&socialGuests.length>1&&!courting&&i<3;
    const gathering=chat?(reduced?1:smooth(cap((clock-task.start)/14,0,1))):0;
    const patrolSide=headingSign*(4.95+.7*Math.floor(i/2)+pace*Math.sin(walk));
    const patrolAhead=7.35+4.15*Math.floor(i/2)+pace*2.7*Math.sin(walk*.64);
    const side=mix(mix(patrolSide,-6.6+i*.95,gathering),1.95,nearGuest);
    const ahead=mix(mix(patrolAhead,10.3+i*.78,gathering),2.75,nearGuest);
    const p=cafe&&!responding?(id==='an'?cafePoint(cafe.guestStart[0]+.24*Math.sin(walk),cafe.guestStart[1]+.31*Math.sin(walk*.67)):
     cafePoint(3.9+i*.82+.66*Math.sin(walk),11.6+i*2.3+1.1*Math.sin(walk*.64))):add(base,side*cs+ahead*sn,0,ahead*cs-side*sn);
    let walker=stopActors.get(id);
    if(!walker||Math.hypot(walker.x-p.x,walker.z-p.z)>27){walker={x:p.x,z:p.z,step:0,rig:WindHiker.create(rand(seed)*TAU)};stopActors.set(id,walker);}
    const pathYaw=Math.atan2(p.x-walker.x,p.z-walker.z);
    const gap=Math.hypot(p.x-walker.x,p.z-walker.z),step=Math.min(gap,dt*(responding?1.32:.94));
    if(step){walker.x+=(p.x-walker.x)*step/gap;walker.z+=(p.z-walker.z)*step/gap;}
    walker.step=step;
    const talking=courting?responding:speaking===i;
    const yaw=step<=.002||responding?Math.atan2(pos.x-walker.x,pos.z-walker.z):pathYaw;
    drawGuest(id,{x:walker.x,z:walker.z,h:land(walker.x,walker.z)+.12},yaw,walker,{talking,interactive:!detained});
   }
  }
  for(const id of stopActors.keys())if(!socialGuests?.includes(id))stopActors.delete(id);
  for(const [i,farm] of farms.entries()){
   if(Math.hypot(farm.x-cam.x,farm.z-cam.z)>44||!farm.rows.length)continue;
   const crop=farm.rows[Math.floor(farm.rows.length*.34)].crop;
   drawPerson(crop,farm.kind==='tea'?1.2:-.7,farmRigs[i],{
    outfit:'woman',harvesting:true,tones:{jacket:[85,112,126],pants:[58,68,69],scarf:[107,123,124]}
   });
  }
  if(dark<.62&&rain<.48){
   for(let i=0;i<6;i++){
    const flight=seconds*(reduced?.05:.14)+i*.35;
    const x=base.x+Math.sin(flight)*27+14,z=base.z+Math.cos(flight)*34+5,h=base.h+18+(i%3)*3;
    const p={x,z,h},flap=reduced?.24:Math.sin(seconds*5+i)*.47;
    face([add(p,-.91,flap,-.15),p,add(p,0,-.04,-.48)],[72,74,63],1);
    face([p,add(p,.91,flap,-.15),add(p,0,-.04,-.48)],[81,78,65],1);
   }
   if(!reduced)for(let i=0;i<4;i++){
    const phase=seconds*2+i,p=add(base,Math.cos(phase*.43+i)*5,.9+Math.sin(phase+i)*.55,7+i*2.7+Math.sin(phase*.5)*3);
    const c=i%2?[241,172,69]:[202,226,152],wing=Math.cos(seconds*12+i)*.16;
    face([p,add(p,-.21,wing,.047),add(p,-.12,wing,-.115)],c,1.13);
    face([p,add(p,.21,wing,.047),add(p,.12,wing,-.115)],c,1.13);
   }
  }
  pets.forEach((name,i)=>{
   const dog=name==='dog',size=dog?1:.67,at=d-viewDirection*(1.65+i*2.0);
   const p=E.roadPoint(route,at,(i%2?1:-1)*.58);
   p.h+=.15;
   const point=(x,y,z)=>shift(p,x*size,y*size,z*size);
   const color=dog?[164,117,70]:[195,137,83],fur=dog?[186,141,88]:[209,154,98],nose=[74,55,43];
   function body(x,y,z,width,height,length,coat){
    const rows=Array.from({length:6},(_,ring)=>{
     const phi=-Math.PI*.5+Math.PI*ring/5;
     return Array.from({length:8},(_,side)=>{
      const a=side*TAU/8,c=Math.cos(phi);
      return point(x+Math.sin(a)*width*c,y+Math.sin(phi)*height,z+Math.cos(a)*length*c);
     });
    });
    for(let ring=1;ring<rows.length;ring++)for(let j=0;j<8;j++){
     const k=(j+1)%8;
     face([rows[ring-1][j],rows[ring-1][k],rows[ring][k],rows[ring][j]],coat,.78+ring*.062+.07*Math.sin((j+.5)*TAU/8));
    }
   }
   body(0,.45,-.045,.21,.225,.42,color);
   body(0,.65,.30,.174,.167,.189,fur);
   body(0,.612,.465,.112,.081,dog?.151:.088,fur);
   body(0,.635,dog?.569:.525,.052,.046,.031,nose);
   for(const side of [-1,1]){
    const ear=[point(side*.07,.74,.265),point(side*.163,.75,.288),point(side*.145,dog?.94:.86,.253)];
    face(ear,color,.93);face([ear[0],ear[2],point(side*.122,.771,.303),ear[1]],fur,.86,-.02);
    body(side*.113,.697,.416,.023,.022,.016,nose);
    for(const end of [-1,1]){
     const stride=moving&&!reduced?Math.sin(seconds*10+i+side*end*1.46)*.133:0;
     const z=end*.236+stride;
     body(side*.133,.195+Math.max(0,stride*.43),z,.059,.202,.062,fur);
     body(side*.133,.049+Math.max(0,stride*.43),z+.050,.072,.047,.104,color);
    }
   }
   const wag=reduced?0:Math.sin(seconds*4)*.115;
   for(let i=0;i<5;i++)body(wag*i/4,.41+i*.075,-.39-i*.064,.063-i*.006,.067-i*.007,.086-i*.007,color);
  });
  function drawMaterial(f){
   const [[u0,v0],[u1,v1],[u2,v2]]=f.uv;
   const [[x0,y0],[x1,y1],[x2,y2]]=f.screen;
   const du1=u1-u0,dv1=v1-v0,du2=u2-u0,dv2=v2-v0;
   const determinant=du1*dv2-du2*dv1;
   if(Math.abs(determinant)<.01)return;
   const screenArea=Math.abs((x1-x0)*(y2-y0)-(x2-x0)*(y1-y0));
   if(f.material&&screenArea<(f.photo ? .025 : f.material==='limestone'?4:clothingPreview?22:57))return;
   const ax=((x1-x0)*dv2-(x2-x0)*dv1)/determinant;
   const ay=((y1-y0)*dv2-(y2-y0)*dv1)/determinant;
   const bx=(du1*(x2-x0)-du2*(x1-x0))/determinant;
   const by=(du1*(y2-y0)-du2*(y1-y0))/determinant;
   ctx.save();
   if(f.material)ctx.globalAlpha=f.photo?1:f.material==='limestone'?cap((223-f.depth)/172,0,.84)*(1-.13*wet)*f.strength:f.material==='shell'?.14:.24;
   else ctx.globalAlpha=cap((48-f.depth)/22,0,.82)*(f.layer===1?1-wet*.60:1);
   ctx.transform(ax,ay,bx,by,x0-ax*u0-bx*v0,y0-ay*u0-by*v0);
   ctx.fillStyle=f.pattern;ctx.fill();
   ctx.restore();
  }
  const flattened=new Set();
  for(const [kind,portrait] of Object.entries(portraitLayers)){
   const triangles=faces.filter(face=>face.material===kind&&face.photo&&face.screen.length===3);
   if(!triangles.length)continue;
   const points=triangles.flatMap(triangle=>triangle.screen);
   const left=cap(Math.floor(Math.min(...points.map(p=>p[0]))),0,W),top=cap(Math.floor(Math.min(...points.map(p=>p[1]))),0,H);
   const width=cap(Math.ceil(Math.max(...points.map(p=>p[0]))),0,W)-left,height=cap(Math.ceil(Math.max(...points.map(p=>p[1]))),0,H)-top;
   if(width<=0||height<=0||width*height>36000)continue;
   const scale=2,w=width*scale,h=height*scale;
   const {surface,paint,texture}=portrait;
   if(surface.width!==w||surface.height!==h||!portrait.frame){
    surface.width=w;surface.height=h;portrait.frame=paint.createImageData(w,h);portrait.depth=new Float32Array(w*h);
   }
   const {frame,depth}=portrait;
   frame.data.fill(0);depth.fill(0);
   TripPortraitMesh.rasterize(triangles,texture,{left,top,scale,width:w,height:h},frame.data,depth);
   paint.putImageData(frame,0,0);
   triangles.forEach(triangle=>flattened.add(triangle));
   const ordered=triangles.map(triangle=>triangle.depth).sort((a,b)=>a-b);
   faces.push({sprite:surface,left,top,width,height,sway:0,opacity:1,layer:triangles[0].layer,depth:ordered[Math.floor(ordered.length*.5)]});
  }
  faces.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
  for(const f of faces){
   if(flattened.has(f))continue;
   if(f.label){
    ctx.font='600 13px system-ui';ctx.textAlign='center';
    ctx.strokeStyle='#243329';ctx.lineWidth=3;ctx.strokeText(f.label,f.x,f.y);
    ctx.fillStyle='#fff7e6';ctx.fillText(f.label,f.x,f.y);continue;
   }
   if(f.icon){ctx.font=f.size+'px system-ui';ctx.textAlign='center';ctx.fillText(f.icon,f.x,f.y);continue;}
   if(f.sprite){
    ctx.save();ctx.globalAlpha=f.opacity;
    ctx.translate(f.left+f.width*.5,f.top+f.height);
    ctx.rotate(f.sway);
    if(f.flip)ctx.scale(-1,1);
    ctx.drawImage(f.sprite,-f.width*.5,-f.height,f.width,f.height);
    ctx.restore();continue;
   }
   let polygon=f.screen;
   if(f.photo){
    // Extend the painted edges under adjacent triangles to cover Canvas antialiasing gaps.
    const x=polygon.reduce((sum,p)=>sum+p[0],0)/polygon.length,y=polygon.reduce((sum,p)=>sum+p[1],0)/polygon.length;
    polygon=polygon.map(([u,v])=>{const fill=.63/Math.max(.8,Math.hypot(u-x,v-y));return [u+(u-x)*fill,v+(v-y)*fill];});
   }
   ctx.beginPath();ctx.moveTo(...polygon[0]);
   for(let i=1;i<polygon.length;i++)ctx.lineTo(...polygon[i]);
   ctx.closePath();ctx.fillStyle=f.color;
   if(f.opacity<1){
    ctx.globalAlpha=f.opacity;ctx.fill();ctx.globalAlpha=1;
   }else{
    ctx.fill();
    if(f.layer<=1.5||f.closeMesh){ctx.strokeStyle=f.color;ctx.lineWidth=f.closeMesh?.95:.53;ctx.stroke();}
   }
   if(f.pattern)drawMaterial(f);
  }
  if(heat>.02){
   ctx.fillStyle='rgba(248,195,101,'+heat*.13+')';ctx.fillRect(0,0,W,H);
  }
  if(dark>.02){
   ctx.fillStyle='rgba(22,36,72,'+dark*.56+')';ctx.fillRect(0,0,W,H);
  }
  if(rain>.03){
   ctx.fillStyle='rgba(63,86,103,'+rain*(base.x>1145?.19:.25)+')';ctx.fillRect(0,0,W,H);
   if(!reduced){
    ctx.beginPath();
    for(let i=0;i<96;i++){
     const t=seconds*(.65+rand(i+8)*.53),v=(rand(i*7)+t)%1,u=(rand(i*13)+t*.16)%1;
     const x=u*W,y=v*H,len=6+rand(i*11)*23;
     ctx.moveTo(x,y);ctx.lineTo(x-len*.31,y-len);
    }
    ctx.lineWidth=.86;ctx.strokeStyle='rgba(226,240,242,'+rain*.43+')';ctx.stroke();
   }
  }
  if(campFire&&ctx.createRadialGradient){
   const {x,y,unit}=campFire,t=reduced?0:seconds;
   const light=(cx,cy,rx,ry,color,middle)=>{
    ctx.save();ctx.translate(cx,cy);ctx.scale(rx,ry);
    const paint=ctx.createRadialGradient(0,0,0,0,0,1);
    paint.addColorStop(0,color);paint.addColorStop(.47,middle);paint.addColorStop(1,'rgba(245,110,44,0)');
    ctx.fillStyle=paint;ctx.fillRect(-1,-1,2,2);ctx.restore();
   };
   const flicker=.9+.09*Math.sin(t*13)+.06*Math.sin(t*20.3);
   light(x,y+unit*.04,unit*1.78,unit*.63,'rgba(255,149,66,'+(.16+dark*.19)*flicker+')','rgba(241,106,34,.10)');
   for(let i=0;i<4;i++){
    const wave=.5+.5*Math.sin(t*(4.5+i*.72)+i*4),height=unit*(.44+wave*.36+(i===1?.26:0));
    const width=unit*(.20+wave*.08),base=x+(i-1.5)*unit*.15,tip=Math.sin(t*7+i*2)*width*.64+gust*width*.20;
    const flame=ctx.createLinearGradient(base,y,base+tip,y-height);
    flame.addColorStop(0,'#ffcc75');flame.addColorStop(.24,'#fff1b5');
    flame.addColorStop(.57,'rgba(255,157,44,.93)');flame.addColorStop(1,'rgba(227,78,32,.04)');
    ctx.beginPath();ctx.moveTo(base-width*.63,y);
    ctx.bezierCurveTo(base-width*1.20,y-height*.27,base+tip+width*.10,y-height*.51,base+tip,y-height);
    ctx.bezierCurveTo(base+tip+width*.55,y-height*.67,base+width*1.13,y-height*.23,base+width*.62,y);
    ctx.closePath();ctx.fillStyle=flame;ctx.fill();
   }
   if(!reduced){
    for(let i=0;i<9;i++){
     const age=(t*(.54+(i%3)*.11)+rand(i*11))%1;
     const drift=(.12+.27*age)*Math.sin(i*5+age*8)+gust*age*age*.19;
     const size=unit*(.035-age*.02);
     ctx.fillStyle='rgba(255,192,103,'+(1-age)*.77+')';
     ctx.fillRect(x+unit*drift,y-unit*(.44+age*1.34),size,size);
    }
   }
  }
  if(sleep?.stage==='asleep'&&ctx.fillText){
   const [x,y,z]=tr(site.deck(1.45,2.56,.5));
   if(z>near){
    const alpha=reduced?1:.76+.24*Math.sin(actionTime*2.8);
    ctx.save();ctx.globalAlpha=alpha;ctx.font='600 '+Math.round(cap(focal*.47/z,20,37))+'px system-ui';
    ctx.textAlign='center';ctx.shadowColor='#302b25';ctx.shadowBlur=5;ctx.fillStyle='#ffe2a5';
    ctx.fillText('Zzz',W*.5+x*focal/z,horizon-y*focal/z);ctx.restore();
   }
  }
  if(detained&&ctx.fillText){
   const caption=action==='scuffle'?'Vụ xô xát':'Đang giải quyết ở trạm cảnh sát';
   const width=Math.min(280,W-24),left=(W-width)*.5,top=H*.15;
   ctx.fillStyle='#273c39e8';ctx.fillRect(left,top,width,28);
   ctx.font='600 13px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff3db';
   ctx.fillText(caption,W*.5,top+18);
  }
 };
 function hitGuest(u,v){
  const x=u*canvas.width,y=v*canvas.height;
  return guestHits.filter(hit=>y>=hit.top&&y<=hit.bottom&&(x>=hit.left&&x<=hit.right||y<hit.top+22&&Math.abs(x-hit.center)<hit.labelWidth)).sort((a,b)=>a.depth-b.depth)[0];
 }
 return {render,hitGuest,nearbyGuests:()=>guestHits.filter(hit=>hit.canTalk).sort((a,b)=>a.proximity-b.proximity),reset:()=>{
  angle=null;camera=null;cameraLook=null;actorYaw=null;actorPosition=null;yawVelocity=0;lastFrame=null;qualityCheck=null;wet=null;rain=null;heat=null;dark=null;zoom=1;lens=null;wheelAngle=0;
  guestHits=[];roadActors.clear();stopActors.clear();cafeGuestPrevious=null;companionWalk=null;cafeGuest.reset();actor.reset();follower.reset();hikerMotion?.reset();webglWasDrawn=false;
 }};
}
return {attach,land,stepGuest,companionTrail,campSite,tentSleep:{wake:tentWake,duration:tentSleepDuration}};
})();
