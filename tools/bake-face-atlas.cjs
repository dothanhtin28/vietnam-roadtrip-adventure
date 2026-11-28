'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const heroLandmarks=[[112,113],[155,129],[201,148],[233,173],[267,206],[284,220],[319,246],[354,268],[408,300]];
function landmarkHeight(landmarks,pixelY){
 const index=Math.max(1,landmarks.findIndex(([row])=>row>=pixelY));
 const [a,y]=landmarks[index-1],[b,z]=landmarks[index];
 return y+(z-y)*(pixelY-a)/(b-a);
}
const portraits={
 'an-may':{source:'an-may.js',global:'TripAnMay',file:'an-may-face.webp',
  front:({x,pixelY})=>[349-x/.00138,pixelY],
  side:({x,z,pixelY})=>[1048+(z-.172)*435-Math.abs(x)*620,pixelY-9+Math.abs(x)*88]},
 hero:{source:'hero-face.js',global:'TripHeroFace',file:'hero-face.jpg',
  front:({x,pixelY})=>[324-x/.00145,pixelY],
  side:({x,z,pixelY})=>[1024+(z-.177)*420-Math.abs(x)*575,pixelY*.99-3+Math.abs(x)*14]},
 'hero-photo':{source:'hero-face.js',global:'TripHeroFace',file:'hero-face.jpg',size:[790,395],
  front:({x,pixelY})=>{
   const h=landmarkHeight(heroLandmarks,pixelY);
   const width=88-Math.max(0,h-215)*.22-Math.max(0,h-241)*.36;
   return [211-x*width/.158,h+.042*Math.abs(x*400)];
  }}
};
const [character,sheet,id,...measurements]=process.argv.slice(2);
let portrait=portraits[character];
if(character==='companion-photo'&&['linh','minh','thao','mai','vy'].includes(id)&&measurements.length===7){
 const [center,eye,nose,mouth,chin,width,left]=measurements.map(Number);
 if(![center,eye,nose,mouth,chin,width,left].every(Number.isFinite))throw Error('Invalid photo landmarks');
 const landmarks=[[112,eye-(nose-eye)*1.32],[155,eye-(nose-eye)*.84],[201,eye-(nose-eye)*.38],[233,eye+2],
  [267,nose-5],[284,nose+6],[319,mouth],[354,mouth+(chin-mouth)*.37],[408,chin]];
 portrait={source:'hero-face.js',global:'TripHeroFace',file:'companion-'+id+'-face.webp',size:[512,512],front({x,pixelY}){
  const h=landmarkHeight(landmarks,pixelY),jaw=1-.38*smoothStep((h-mouth)/(chin-mouth));
  const cheek=x>0?left:width;
  return [center-x*cheek*jaw/.158,h+Math.abs(x)*15];
 }};
}
if(!portrait||!sheet)throw Error('Usage: bake-face-atlas.cjs <hero|an-may|hero-photo> <reference sheet> or companion-photo <crop> <id> <center eye nose mouth chin rightWidth leftWidth>');
function smoothStep(value){const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);}
const shape=vm.createContext({});
for(const file of ['portrait-mesh.js',portrait.source])vm.runInContext(fs.readFileSync(path.join(root,'map',file),'utf8'),shape);
const {textureSize:size,end,rowCount,point,smooth}=shape[portrait.global];
const normalize=(file,width,height)=>execFileSync('magick',[file,'-resize',width+'x'+height+'!','-alpha','off','-depth','8','rgb:-'],{maxBuffer:7_000_000});
const [photoWidth,photoHeight]=portrait.size??[1254,1254];
const photos=normalize(sheet,photoWidth,photoHeight);
const original=character==='an-may'?normalize(path.join(root,'map/assets/creator-an.webp'),169,440):null;
const output=Buffer.alloc(size*size*3);
const lerp=(a,b,t)=>a+(b-a)*t;
function color(raw,width,height,x,y){
 const column=Math.max(0,Math.min(width-2,Math.floor(x))),row=Math.max(0,Math.min(height-2,Math.floor(y)));
 const start=(row*width+column)*3;
 return Array.from({length:3},(_,i)=>lerp(
  lerp(raw[start+i],raw[start+i+3],x-column),
  lerp(raw[start+i+width*3],raw[start+i+width*3+3],x-column),y-row
 ));
}
for(let v=0;v<size;v++)for(let u=0;u<size;u++){
 const angle=(u/(size-1)*2-1)*end;
 const surface=point(v/(size-1)*(rowCount-1),angle);
 // The two photos share the eye and nose landmarks on the surface.
 const face=color(photos,photoWidth,photoHeight,...portrait.front(surface));
 const side=portrait.side?color(photos,photoWidth,photoHeight,...portrait.side(surface)):face;
 const sideWeight=smooth((Math.abs(angle)-.73)/.64)*.91;
 const {x,z,pixelY}=surface;
 const precise=original?color(original,169,440,92.8+(z-.172)*90-x*110,38.6+(pixelY-266)*.145+x*31):face;
 const preciseWeight=original?smooth((pixelY-221)/35)*smooth((447-pixelY)/33)*smooth((.69-Math.abs(angle))/.35)*.46:0;
 for(let i=0;i<3;i++)output[(v*size+u)*3+i]=Math.round(lerp(lerp(face[i],side[i],sideWeight),precise[i],preciseWeight));
}
execFileSync('magick',['-size',size+'x'+size,'-depth','8','rgb:-','-quality','90',path.join(root,'map/assets',portrait.file)],{input:output});
