const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..','map');
const c=vm.createContext({});
for(const f of ['data.js','engine.js','social.js','cafe.js','portrait-mesh.js','an-may.js','hero-face.js','hiker3d.js','scene3d.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c);
const E=c.TripEngine, S=c.TripScene3D, fresh=E.fresh;
const up=E.trip(2,3,'walk'),down=E.trip(3,2,'walk'),mid=up.distance/2;
assert(Math.abs(up.distance-down.distance)<1e-6);
assert(E.grade(up.profile,mid)>.04 && E.grade(down.profile,mid)<-.04);
const good={...fresh(),food:100,water:100,health:100,energy:100}, baseline=E.pace(up,mid,good);
assert(baseline.speed<E.pace(down,mid,good).speed);
assert.deepEqual([450,600,800,970,1200].map(clock=>E.weather(clock).kind),['clear','heat','rain','wind','night']);
assert(E.pace(up,mid,good,0,1,600).speed<baseline.speed);
assert(E.pace(up,mid,good,0,1,800).speed<E.pace(up,mid,good,0,1,600).speed);
assert(E.weather(970).mud>0,'The road stays muddy after the rain');
for(const k of ['food','water','health','energy']){
 const low={...good,[k]:25};
 assert(E.pace(up,mid,low).speed<baseline.speed,k+' must slow movement');
 assert(E.eta(up,low)>E.eta(up,good),k+' must affect ETA');
}
assert(E.pace(up,mid,good,35).speed<baseline.speed);
const st=fresh(),end=E.trip(0,1,'bike'),mins=E.eta(end,st),start=st.clock;
assert(E.arrive(st,1,end,28,10,mins));assert.equal(st.clock,start+mins+28);assert.equal(st.health,90);
let polygons=0,keyframes=[];
const check=(...coords)=>assert(coords.every(Number.isFinite));
const ctx={beginPath(){},closePath(){},fill(){polygons++;},
 save(){},restore(){},stroke(){},arc:check,moveTo:check,lineTo:check,fillRect:check,createLinearGradient(){return {addColorStop(){}};},
 set fillStyle(v){keyframes.push(v);},set strokeStyle(v){},set lineWidth(v){}};
const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:880,height:540})};
const scene=S.attach(canvas);assert(scene&&S.attach({getContext:()=>null})===null);
for(const [idx,mode] of ['walk','bike','moto','car'].entries()){
 const plan=E.trip(0,7,mode);
 scene.reset();polygons=0;keyframes=[];
 for(const fraction of [0,.28,.52,.92,1])scene.render({route:plan.profile,d:plan.distance*fraction,mode,moving:true,seconds:idx+.7,orbit:fraction-.35,hazard:plan.hazards[0],pets:['dog','cat'],companion:'fern',clock:fraction<.52?800:970});
 assert(polygons>3000,mode+' should render all parts of the route');
 assert(keyframes.some(k=>typeof k==='string'&&k.startsWith('rgb(')));
}
assert(Number.isFinite(S.land(580,420)));
const [riverX,riverZ]=c.TripData.riverPath[4],ledge=E.profile(7,8);
assert(S.land(riverX,riverZ)+50<S.land(ledge[0].x,ledge[0].z));
const homeward=E.profile(9,8),fullTrail=E.profile(0,9);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const waiting=S.companionTrail(homeward,0,1,null,.033);
assert(gap(waiting.ground,E.sample(homeward,3.15))<.001,'At Nho Que the companion should stand inside the path');
const walking=S.companionTrail(homeward,14,1,null,.033);
assert(gap(walking.ground,E.sample(homeward,14-3.15))<.001,'On the ridge the companion follows the centerline');
let turning=walking;
for(let i=0;i<145;i++){
 const next=S.companionTrail(homeward,14,-1,turning,.033);
 const center=E.sample(fullTrail,next.distance);
 assert(gap(next.ground,center)<=.641,'Passing the player must stay on the ridge');
 assert(gap(next.ground,turning.ground)<.24,'Turning must avoid teleporting across the player');
 turning=next;
}
assert(gap(turning.ground,E.sample(homeward,14+3.15))<.001);
for(const id of Object.keys(c.TripData.companions)){
 assert(fs.existsSync(path.join(root,'assets','companion-'+id+'-front.webp')));
 assert(fs.existsSync(path.join(root,'assets','companion-'+id+'-face.webp')));
}
for(const [id,person] of Object.entries(c.TripSocial.creators)){
 assert(fs.existsSync(path.join(root,'assets','creator-'+(person.asset??id)+'.webp')));
}
const limestone='assets/karst-limestone.webp',shrub='assets/karst-shrub.webp';
for(const file of [limestone,shrub])assert(fs.existsSync(path.join(root,file)));
c.Image=class {set src(file){this.file=file;this.naturalWidth=file===limestone||file===shrub?360:0;this.naturalHeight=this.naturalWidth;}};
let textured=0,shrubCount=0;
const materials={...ctx,createPattern(bitmap){return bitmap.file;},transform:check,translate:check,rotate:check,scale:check,
 drawImage(bitmap,...coords){check(...coords);if(bitmap.file===shrub)shrubCount++;},
 set fillStyle(value){if(value===limestone)textured++;}};
const wetGorge=E.profile(9,8),wetScene=S.attach({...canvas,getContext:()=>materials});
wetScene.render({route:wetGorge,d:wetGorge.at(-1).d*.84,clock:806,moving:true,seconds:1.2});
assert(textured>60,'The cliffs should draw limestone texture while it rains');
assert(shrubCount>0,'Canyon shrubs should appear beside the route');
delete c.Image;
scene.reset();polygons=0;
scene.render({route:ledge,d:4,camping:true,look:.5,clock:1260,seconds:2});
assert(polygons>150);
for(const [index,place] of c.TripData.places.entries()){
 if(!E.canCamp({at:index}))continue;
 const route=E.profile(index,place.id==='nho-que'?index-1:index+1),site=S.campSite(route);
 for(const point of [...site.corners,site.door,site.inside]){
  const clearance=point.h-S.land(point.x,point.z);
  assert(clearance>=0&&clearance<2,place.id+' should have a campsite supported by nearby ground');
 }
}
const campLabels=[],campCanvas={...canvas,dataset:{},getContext:()=>({...ctx,fillText:(label,...coords)=>{check(...coords);campLabels.push(label);}})};
const campScene=S.attach(campCanvas);
for(const [stage,time] of [['approach',1],['enter',3],['asleep',4.6],['exit',6.8],['return',8.1]]){
 campLabels.length=0;
 campScene.render({route:wetGorge,d:0,camping:true,clock:1260,seconds:time,action:'sleepTent',actionTime:time});
 assert.equal(campCanvas.dataset.campStage,stage);
 assert.equal(campLabels.includes('Zzz'),stage==='asleep');
}
scene.render({route:E.profile(0,1),d:20,mode:'cart',moving:true,actualSpeed:3,seconds:3});
const Rig=c.WindHiker, rig=Rig.create();
function measureHiker(outfit,portraitKind){
 const scale=Rig.worldScale[outfit??'hero'];
 const levels=[],faceX=[],faceY=[];
 Rig.draw((points,_color,_light,_bias,material)=>{
  for(const [x,y] of points){
   levels.push(y);
   if(material?.kind.endsWith('Face')){faceX.push(x);faceY.push(y);}
  }
 },point=>point,Rig.create().pose({dt:0}),'walk',false,outfit,{portrait:true,portraitKind});
 const span=values=>(Math.max(...values)-Math.min(...values))*scale;
 return {height:span(levels),faceWidth:span(faceX),faceHeight:span(faceY)};
}
const heroMesh=measureHiker(),linhMesh=measureHiker('fern','linhFace');
assert(heroMesh.height>=1.73&&heroMesh.height<=1.83);
assert(linhMesh.height>=1.62&&linhMesh.height<=1.72);
assert(heroMesh.height-linhMesh.height<.19,'Player and adult companion must use the same world unit scale');
assert(measureHiker('child').height<linhMesh.height*.80);
for(const {height,faceWidth,faceHeight} of [heroMesh,linhMesh,measureHiker('anMay')]){
 assert(faceWidth<height*.115&&faceHeight<height*.12,'Portrait mesh must match adult body proportions');
}
let linhPortrait=0;
Rig.draw((points,_color,_light,_bias,material)=>{
 if(material?.kind!=='linhFace')return;
 assert.equal(points.length,3);
 assert.equal(material.uv.length,3);
 assert(new Set(points.map(point=>point[2].toFixed(4))).size>1,'The photo must follow the curved mesh surface');
 linhPortrait++;
},point=>point,Rig.create().pose({dt:0}),'walk',false,'fern',{portrait:true,portraitKind:'linhFace'});
assert.equal(linhPortrait,c.TripHeroFace.triangles.length);
let followerFaces=0,farmerFaces=0,guestFaces=0;
const draw=Rig.draw;
Rig.draw=(face,world,pose,mode,hurt,outfit,opts)=>draw((...args)=>{
 if(outfit==='fern')followerFaces++;
 if(opts?.harvesting)farmerFaces++;
 if(outfit==='anMay')guestFaces++;
 face(...args);
},world,pose,mode,hurt,outfit,opts);
try{
 const meshScene=S.attach(canvas);
 meshScene.render({route:homeward,d:15,companion:'linh',seconds:1});
 meshScene.reset();
 meshScene.render({route:E.profile(0,1),d:0,socialGuests:['an'],cafeSite:true,orbit:-.76,seconds:1.033});
 meshScene.reset();
 meshScene.render({route:E.profile(0,1),d:22,orbit:.18,seconds:1.066});
 assert(followerFaces>200,'The companion must draw polygons in world space');
 assert(farmerFaces>100&&guestFaces>150,'Expected meshes for farmer and guest, got '+farmerFaces+' and '+guestFaces);
}finally{
 Rig.draw=draw;
}
const portrait=c.TripAnMay,photoTriangles=[];
assert(fs.existsSync(path.join(root,'assets','an-may-face.webp')));
const facePose=Rig.create().pose({dt:0});
Rig.draw((vertices,_color,_light,_bias,material)=>{
 if(material?.kind!=='anFace')return;
 assert.equal(vertices.length,3);
 assert.equal(material.uv.length,3);
 assert(material.uv.flat().every(v=>v>=0&&v<portrait.textureSize));
 check(...vertices.flat());photoTriangles.push(vertices);
},v=>v,facePose,'walk',false,'anMay',{portrait:true});
assert.equal(photoTriangles.length,portrait.triangles.length);
assert(portrait.point(8,0).z>portrait.point(8,.7).z,'The nose must project in 3D');
const hikerPortrait=c.TripHeroFace,hikerTriangles=[];
const corner=[[0,0],[4,0],[4,4],[0,4]],pixels=new Uint8ClampedArray(4*4*4),pixelDepth=new Float32Array(4*4);
c.TripPortraitMesh.rasterize([[0,1,2],[0,2,3]].map(ids=>({screen:ids.map(i=>corner[i]),uv:[[0,0],[0,0],[0,0]],eyeDepth:[1,1,1]})),
 {width:1,height:1,data:Uint8ClampedArray.from([218,146,105,255])},{left:0,top:0,width:4,height:4,scale:1},pixels,pixelDepth);
assert(pixels.every((value,index)=>value===[218,146,105,255][index%4]),'Shared triangle edges should leave no holes');
Rig.draw((vertices,_color,_light,_bias,material,joint)=>{
 if(material?.kind!=='heroFace')return;
 assert.equal(joint,'Head');
 assert(material.uv.flat().every(v=>v>=0&&v<hikerPortrait.textureSize));
 check(...vertices.flat());hikerTriangles.push(vertices);
},v=>v,facePose,'walk',false,undefined,{portrait:true,clothing:'moss'});
assert.equal(hikerTriangles.length,hikerPortrait.triangles.length);
const cafe=c.TripCafe;
for(const [index,[role,pickup]] of [['player',7.35],['guest',7.78]].entries()){
 const shot=cafe.sample(pickup+.001)[role],cup=cafe.cups[index],dx=cup.x-shot.x,dz=cup.z-shot.z;
 const cos=Math.cos(shot.yaw),sin=Math.sin(shot.yaw);
 const local=[(dx*cos-dz*sin)/shot.scale,cup.y/shot.scale,(dx*sin+dz*cos)/shot.scale];
 const neutral=Rig.create().pose({dt:0}),seated=Rig.atTable(neutral,{...shot,seatTop:cafe.seatTop,cup:local});
 const palm=Rig.armPoints(seated)[1][2];
 assert(shot.held&&shot.seat>.99);
 assert(Math.abs((seated.legs[0][0][1]-.12)*shot.scale-cafe.seatTop)<.005);
 assert(Math.abs(seated.legs[1][2][2]*shot.scale-shot.slide-neutral.legs[1][2][2]*shot.scale)<.005);
 assert(Math.hypot(palm[0]-.092-local[0],palm[1]+.012-local[1],palm[2]+.016-local[2])<.025,'The cup should stay at the same position on pickup');
 assert(!cafe.sample(11)[role].held);
}
const asset=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root,'assets','hiker-rig.js'),'utf8'),asset);
const rigBinary=Buffer.from(asset.TrailHikerGLB,'base64');
assert.equal(rigBinary.toString('ascii',0,4),'glTF');
assert.equal(rigBinary.readUInt32LE(8),rigBinary.length);
const gltf=JSON.parse(rigBinary.toString('utf8',20,20+rigBinary.readUInt32LE(12)));
assert(gltf.skins[0].joints.length>=12);
assert.deepEqual(gltf.animations.map(clip=>clip.name),['Idle','Walk','TurnLeft','TurnRight']);
assert.match(gltf.asset.generator,/Blender/);
const nodeParents=gltf.nodes.map((_,index)=>gltf.nodes.findIndex(node=>node.children?.includes(index)));
function jointPosition(clipName,foot,frame){
 const clip=gltf.animations.find(clip=>clip.name===clipName),binaryStart=28+rigBinary.readUInt32LE(12);
 const read=(node,path,size)=>{
  const entry=clip.channels.find(channel=>channel.target.node===node&&channel.target.path===path);
  const a=gltf.accessors[clip.samplers[entry.sampler].output],v=gltf.bufferViews[a.bufferView];
  return Array.from({length:size},(_,i)=>rigBinary.readFloatLE(binaryStart+v.byteOffset+(a.byteOffset??0)+(frame*size+i)*4));
 };
 const index=gltf.nodes.findIndex(node=>node.name===foot);
 let point=read(index,'translation',3);
 for(let parent=nodeParents[index];parent!==-1;parent=nodeParents[parent]){
  const [x,y,z]=point,[a,b,c,w]=read(parent,'rotation',4),[px,py,pz]=read(parent,'translation',3);
  const u=2*(b*z-c*y),v=2*(c*x-a*z),k=2*(a*y-b*x);
  point=[x+w*u+b*k-c*v+px,y+w*v+c*u-a*k+py,z+w*k+a*v-b*u+pz];
 }
 return point;
}
const planting=jointPosition('Walk','LeftFoot',9),pushing=jointPosition('Walk','LeftFoot',24);
assert(Math.abs(pushing[2]-planting[2]+15/60*gltf.asset.extras.stride)<.004,'The planted foot must cancel forward progress');
assert(jointPosition('Walk','RightFoot',18)[1]-planting[1]>.22,'The swing foot should lift above the road');
for(const [direction,foot,sign] of [['Left','RightFoot',-1],['Right','LeftFoot',1]]){
 const during=frame=>{
  const [x,,z]=jointPosition('Turn'+direction,foot,frame),angle=sign*Math.PI*frame/48;
  return [x*Math.cos(angle)+z*Math.sin(angle),z*Math.cos(angle)-x*Math.sin(angle)];
 };
 assert(Math.hypot(...during(14).map((position,i)=>position-during(5)[i]))<.006,'The support foot should stay put during a pivot');
}
assert.equal(typeof gltf.meshes[0].primitives[0].attributes.WEIGHTS_0,'number');
const photo=gltf.meshes[0].primitives[1];
const faceBounds=gltf.accessors[photo.attributes.POSITION];
assert(faceBounds.max[0]-faceBounds.min[0]<.27&&faceBounds.max[1]-faceBounds.min[1]<.29);
assert.equal(gltf.accessors[photo.attributes.TEXCOORD_0].type,'VEC2');
assert.equal(gltf.materials[photo.material].pbrMetallicRoughness.baseColorTexture.index,0);
assert.equal(gltf.meshes[0].primitives.slice(2).every(part=>Number.isInteger(part.attributes.TEXCOORD_0)),true);
const atlas=gltf.bufferViews[gltf.images[0].bufferView],atlasStart=28+rigBinary.readUInt32LE(12)+atlas.byteOffset;
assert.deepEqual(rigBinary.subarray(atlasStart,atlasStart+atlas.byteLength),fs.readFileSync(path.join(root,'assets','hero-face.jpg')));
const gait=Array.from({length:100},()=>rig.pose({moving:true,speed:.98,actualSpeed:2.5,dt:1/60}));
assert(gait.some(p=>p.feet[0]>.12),'Walking should land heel-first');
assert(gait.some(p=>p.feet[0]<-.25),'Walking should push off from the toes');
assert(gait.some(p=>p.legs[0][2][1]>p.legs[1][2][1]+.28),'The swing foot should be visibly clear of the planted foot');
const steady=gait.slice(58);
assert(steady.some((p,i)=>{
 const previous=steady[i-1];
 if(!previous||p.feet[0]!==0||previous.feet[0]!==0)return false;
 return Math.abs(p.legs[0][2][2]-previous.legs[0][2][2]+2.5/60)<.002;
}),'In flat stance the foot should move back by the same distance the body moves forward');
const stopping=rig.pose({dt:1/60});
const settled=Array.from({length:28},()=>rig.pose({dt:1/60}));
assert(Math.abs(stopping.legs[0][2][2]-gait.at(-1).legs[0][2][2])<.04);
assert.deepEqual(settled.at(-1).legs[0][2],settled.at(-2).legs[0][2]);
assert(E.jumpHeight(.5)>1 && E.jumpHeight(null)===0 && E.jumpHeight(1)===0);
assert(rig.pose({trekking:true}).poles);
assert(!rig.pose({trekking:true,mode:'bike'}).poles);
rig.reset();
const tank=rig.pose({seconds:1}), rest=Array.from({length:30},(_,i)=>rig.pose({action:'rest',actionTime:i/30,seconds:2+i/30})).at(-1);
const surfaceKinds=new Set(),heroColors=new Set();
Rig.draw((vertices,color,light,bias,material)=>{
 check(...vertices.flat(),light,bias);
 heroColors.add(color.join(','));
 if(material){assert.equal(material.uv.length,vertices.length);check(...material.uv.flat());surfaceKinds.add(material.kind);}
},v=>v,tank,'walk',false,undefined,{clothing:'indigo',materials:true});
assert.deepEqual([...surfaceKinds].sort(),['canvas','cordura','leather','shell']);
assert(heroColors.has('69,88,115'),'The selected jacket palette should reach the player mesh');
const defaultColors=new Set();
Rig.draw((vertices,color)=>{
 check(...vertices.flat());
 defaultColors.add(color.join(','));
},v=>v,tank,'walk',false,undefined,{closeup:true});
assert(defaultColors.has('218,113,29'),'The default hiker wears the reference orange jacket');
assert(defaultColors.has('43,64,70'),'The chest camera has a modeled glass lens');
assert(rest.legs[0][0][1]<tank.legs[0][0][1]-.4);
for(const action of ['fish','reel','meal','snack','drink','rest','photo','bath','shower','romance']){
 rig.reset();
 const p=Array.from({length:28},(_,i)=>rig.pose({action,actionTime:i/30,seconds:2+i/30})).at(-1);
 let faces=0;Rig.draw((vertices)=>{check(...vertices.flat());faces++},v=>v,p,'walk');
 assert(faces>650);assert.equal(p.action,action);assert(p.activity>.85);
 if(action==='bath'||action==='shower')assert(p.washing>.85);
 if(action==='drink')assert(p.sip>.85);
}
for(const [at,bathSite] of ['lake','stream','pond'].entries()){
 scene.reset();
 for(const actionTime of [.2,1.5,4])scene.render({route:E.profile(at,at+1),d:0,bathSite,action:'bath',actionTime,seconds:actionTime});
}
scene.render({route:E.profile(4,5),d:0,action:'shower',actionTime:1.5,seconds:5.5});
vm.runInContext(fs.readFileSync(path.join(root,'social.js'),'utf8'),c);
scene.render({route:E.profile(0,1),d:0,socialGuests:['an','khoi'],romanceGuest:'an',action:'romance',actionTime:1.5,actionDuration:3.5,seconds:6});
scene.render({route:E.profile(2,3),d:0,bathSite:'pond',socialGuests:['local-1','guest-2','yenchi'],shoreVisitors:['local-2','local-9'],seconds:6.1});
const afternoon=620,commuters=c.TripSocial.travelAt(afternoon);
const longJump=S.stepGuest(10,500,1.2,.05);
assert(longJump>10&&longJump<=10.061);
assert.equal(S.stepGuest(10,10.03,1.2,.05),10.03);
assert.equal(S.stepGuest(10,40,1.2,0),10);
scene.reset();
scene.render({route:E.profile(0,8),d:450,roadGuests:commuters,clock:afternoon,seconds:6.2});
scene.render({route:E.profile(0,8),d:450,roadGuests:commuters,clock:afternoon+.6,seconds:6.3});
scene.reset();
for(const actionTime of [0,2.6,5.8,7.8,8.6,10.4,12.1,15.8,17.3]){
 scene.render({route:E.profile(0,1),d:0,cafeSite:true,action:'cafe',actionTime,seconds:20+actionTime});
}

console.log('OK: 3D geometry and all vehicle modes; uphill/downhill, hunger, thirst, energy, health, damage and ETA.');
