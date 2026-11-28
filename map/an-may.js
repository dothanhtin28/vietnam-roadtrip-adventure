'use strict';
globalThis.TripAnMay=(()=>{
 const columns=18,textureSize=384,end=Math.PI*.55;
 // Each row records the front photo height in pixels, half-width in pixels,
 // center depth, depth at the cheeks, and additional relief at the nose or lips.
 const rows=[
  [145,60,.117,.102,0],[171,87,.147,.117,0],[202,104,.163,.131,0],
  [231,108,.172,.138,0],[252,110,.169,.140,.012],[266,112,.172,.141,.012],
  [284,115,.174,.146,.024],[307,115,.177,.148,.048],[326,112,.184,.147,.055],
  [349,109,.181,.142,.010],[372,103,.190,.133,.010],[384,99,.188,.128,.017],
  [410,86,.172,.117,0],[431,72,.153,.105,0],[445,49,.141,.089,0],
  [451,18,.131,.060,0]
 ];
 const smooth=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
 const mix=(a,b,t)=>a+(b-a)*t;
 function point(v,angle){
  const row=Math.min(rows.length-2,Math.floor(v)),t=v-row;
  const [pixelY,width,depth,round,detail]=rows[row].map((value,i)=>mix(value,rows[row+1][i],t));
  const x=Math.sin(angle)*width*.00138;
  const y=2.004+(451-pixelY)*.00106;
  const nose=detail*Math.exp(-((angle/.245)**2));
  const z=depth-round*(1-Math.cos(angle))+nose;
  return {x,y,z,pixelY};
 }
 function mesh(){
  const vertices=rows.map((_,row)=>Array.from({length:columns+1},(_,col)=>{
   const {x,y,z}=point(row,(col/columns*2-1)*end);
   return {pos:[x,y,z],uv:[col/columns*(textureSize-1),row/(rows.length-1)*(textureSize-1)]};
  }));
  const triangles=[];
  for(let row=0;row<rows.length-1;row++)for(let col=0;col<columns;col++){
   const a=vertices[row][col],b=vertices[row][col+1],c=vertices[row+1][col],d=vertices[row+1][col+1];
   triangles.push([a,c,b],[b,c,d]);
  }
  return triangles;
 }
 return {textureSize,end,rowCount:rows.length,point,triangles:mesh(),smooth};
})();
