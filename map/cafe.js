'use strict';
globalThis.TripCafe=(()=>{
 const duration=17.4,table={x:-5.35,z:6.8,height:.82},seatTop=.43;
 const clamp=t=>Math.min(1,Math.max(0,t));
 const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
 const mix=(a,b,t)=>a+(b-a)*t;
 const tween=(t,start,end)=>ease((t-start)/(end-start));
 const playerTrack=[[0,0],[-2.6,2.45],[-4.1,4.9],[-4.15,6.8]];
 const guestTrack=[[-7.5,3.7],[-7.65,4.9],[-6.60,6.8]];
 const slideBack=.19;
 const seats=[playerTrack,guestTrack].map((track,i)=>{
  const [x,z]=track.at(-1),yaw=i?Math.PI/2:-Math.PI/2;
  return {x:x-Math.sin(yaw)*slideBack,z,yaw};
 });
 const cupHeight=.16;
 const cups=seats.map(({x,z,yaw})=>({x:x+Math.sin(yaw)*.60,z:z-Math.sin(yaw)*.14,y:table.height+cupHeight/2}));
 function roundPath(track){
  const points=[track[0]];
  for(let i=1;i<track.length-1;i++){
   const corner=track[i],entry=corner.map((v,j)=>mix(v,track[i-1][j],.18)),exit=corner.map((v,j)=>mix(v,track[i+1][j],.18));
   for(let k=0;k<=6;k++)points.push(entry.map((part,j)=>mix(mix(part,corner[j],k/6),mix(corner[j],exit[j],k/6),k/6)));
  }
  points.push(track.at(-1));
  const lengths=points.slice(1).map(([x,z],i)=>Math.hypot(x-points[i][0],z-points[i][1]));
  return {points,lengths,total:lengths.reduce((sum,n)=>sum+n,0)};
 }
 const playerPath=roundPath(playerTrack),guestPath=roundPath(guestTrack);
 function walk({points,lengths,total},p){
  let distance=clamp(p)*total;
  for(let i=0;i<lengths.length;i++){
   if(distance>lengths[i]&&i<lengths.length-1){distance-=lengths[i];continue;}
   const [x,z]=points[i], [endX,endZ]=points[i+1],portion=clamp(distance/lengths[i]);
   const from=Math.atan2(endX-x,endZ-z), next=points[i+2];
   const nextAngle=next?Math.atan2(next[0]-endX,next[1]-endZ):from;
   return {x:mix(x,endX,portion),z:mix(z,endZ,portion),yaw:mix(from,nextAngle,tween(portion,.65,1))};
  }
 }
 function facing(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;}
 function performer(t,guest){
  const path=guest?guestPath:playerPath,begin=guest?1.25:0,arrive=guest?4.95:4.75;
  const returnAt=guest?13.65:12.65,end=guest?17:17.1;
  const outward=tween(t,begin,arrive),back=tween(t,returnAt,end);
  const chair=guest?Math.PI/2:-Math.PI/2;
  const turnIn=tween(t,arrive,5.65),turnOut=tween(t,11.9,returnAt);
  const seat=tween(t,5.55,6.5)*(1-tween(t,10.95,11.95));
  const slide=seat*slideBack,progress=t<returnAt?outward:1-back;
  const p=walk(path,progress);
  const yaw=facing(facing(p.yaw,chair,turnIn),p.yaw+Math.PI,turnOut);
  const settle=tween(t,end,duration);
  p.x-=Math.sin(chair)*slide;p.z-=Math.cos(chair)*slide;
  const offset=guest?.43:0;
  const reach=tween(t,6.55+offset,7.35+offset)*(1-tween(t,10.12+offset,10.58+offset));
  const rise=tween(t,7.35+offset,8.13+offset)*(1-tween(t,9.06+offset,10.12+offset));
  const sip=tween(t,8.08+offset,8.54+offset)*(1-tween(t,8.86+offset,9.27+offset));
  const held=t>=7.35+offset&&t<10.12+offset;
  const walking=t>begin&&t<arrive||t>returnAt&&t<end;
  return {...p,yaw:facing(yaw,guest?-0.29:0,settle),seat,slide,reach,rise,sip,held,walking,
   scale:WindHiker.worldScale[guest?'anMay':'hero']};
 }
 function sample(t){
  return {player:performer(t,false),guest:performer(t,true),framing:tween(t,0,2.8)*(1-tween(t,14.2,duration)),
   portrait:tween(t,5.8,7.6)*(1-tween(t,10.2,12.5))};
 }
 return {duration,table,seatTop,seats,cups,cupHeight,guestStart:guestTrack[0],sample};
})();
