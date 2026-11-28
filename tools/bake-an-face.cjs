'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const sheet=process.argv[2];
if(!sheet)throw Error('Pass the 1254 x 1254 An Mây photo reference sheet.');
const shape=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root,'map/an-may.js'),'utf8'),shape);
const {textureSize:size,end,rowCount,point,smooth}=shape.TripAnMay;
const normalize=(file,width,height)=>execFileSync('magick',[file,'-resize',width+'x'+height+'!','-alpha','off','-depth','8','rgb:-'],{maxBuffer:7_000_000});
const photos=normalize(sheet,1254,1254);
const original=normalize(path.join(root,'map/assets/creator-an.webp'),169,440);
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
 const {x,z,pixelY}=point(v/(size-1)*(rowCount-1),angle);
 // Align the three projections at the eyes and nose. The frontal image
 // supplies the center and the three-quarter image supplies the cheeks.
 const face=color(photos,1254,1254,349-x/.00138,pixelY);
 const side=color(photos,1254,1254,1048+(z-.172)*435-Math.abs(x)*620,pixelY-9+Math.abs(x)*88);
 const sideWeight=smooth((Math.abs(angle)-.73)/.64)*.91;
 const precise=color(original,169,440,92.8+(z-.172)*90-x*110,38.6+(pixelY-266)*.145+x*31);
 const preciseWeight=smooth((pixelY-221)/35)*smooth((447-pixelY)/33)*smooth((.69-Math.abs(angle))/.35)*.46;
 for(let i=0;i<3;i++)output[(v*size+u)*3+i]=Math.round(lerp(lerp(face[i],side[i],sideWeight),precise[i],preciseWeight));
}
execFileSync('magick',['-size',size+'x'+size,'-depth','8','rgb:-','-quality','90',path.join(root,'map/assets/an-may-face.webp')],{input:output});
