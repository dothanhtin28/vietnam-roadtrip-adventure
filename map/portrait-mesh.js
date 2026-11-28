'use strict';
globalThis.TripPortraitMesh=(()=>{
 const textureSize=384,end=Math.PI*.55,columns=18;
 const clamp=t=>Math.max(0,Math.min(1,t));
 const smooth=t=>{const x=clamp(t);return x*x*(3-2*x);};
 const mix=(a,b,t)=>a+(b-a)*t;
 function create({rows,chin,widthScale,heightScale}){
  function point(v,angle){
   const row=Math.min(rows.length-2,Math.floor(v)),t=v-row;
   const [pixelY,width,depth,round,detail]=rows[row].map((value,i)=>mix(value,rows[row+1][i],t));
   const x=Math.sin(angle)*width*widthScale;
   const y=chin+(rows.at(-1)[0]-pixelY)*heightScale;
   const nose=detail*Math.exp(-((angle/.245)**2));
   const z=depth-round*(1-Math.cos(angle))+nose;
   return {x,y,z,pixelY};
  }
  const vertices=rows.map((_,row)=>Array.from({length:columns+1},(_,col)=>{
   const {x,y,z}=point(row,(col/columns*2-1)*end);
   return {pos:[x,y,z],uv:[col/columns*(textureSize-1),row/(rows.length-1)*(textureSize-1)]};
  }));
  const triangles=[];
  for(let row=0;row<rows.length-1;row++)for(let col=0;col<columns;col++){
   const a=vertices[row][col],b=vertices[row][col+1],c=vertices[row+1][col],d=vertices[row+1][col+1];
   triangles.push([a,c,b],[b,c,d]);
  }
  return {textureSize,end,rowCount:rows.length,point,triangles,smooth};
 }
 function rasterize(triangles,texture,frame,output,depths){
  const {left,top,scale,width,height}=frame;
  const pixels=texture.data;
  for(const {screen,uv,eyeDepth} of triangles){
   const [[x0,y0],[x1,y1],[x2,y2]]=screen.map(([x,y])=>[(x-left)*scale,(y-top)*scale]);
   const area=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
   if(area<=.001)continue;
   const minX=Math.max(0,Math.floor(Math.min(x0,x1,x2))),maxX=Math.min(width-1,Math.ceil(Math.max(x0,x1,x2)));
   const minY=Math.max(0,Math.floor(Math.min(y0,y1,y2))),maxY=Math.min(height-1,Math.ceil(Math.max(y0,y1,y2)));
   const inverse=eyeDepth.map(z=>1/z);
   for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
    const dx=x+.5-x0,dy=y+.5-y0;
    const b=(dx*(y2-y0)-dy*(x2-x0))/area,c=((x1-x0)*dy-(y1-y0)*dx)/area,a=1-b-c;
    if(Math.min(a,b,c)<-.00001)continue;
    const d=a*inverse[0]+b*inverse[1]+c*inverse[2],i=y*width+x;
    if(d<=depths[i])continue;
    depths[i]=d;
    const sample=axis=>(a*uv[0][axis]*inverse[0]+b*uv[1][axis]*inverse[1]+c*uv[2][axis]*inverse[2])/d;
    const u=Math.max(0,Math.min(texture.width-1,Math.round(sample(0)))),v=Math.max(0,Math.min(texture.height-1,Math.round(sample(1))));
    const offset=(v*texture.width+u)*4,index=i*4;
    output[index]=pixels[offset];output[index+1]=pixels[offset+1];output[index+2]=pixels[offset+2];output[index+3]=255;
   }
  }
 }
 return {create,rasterize};
})();
