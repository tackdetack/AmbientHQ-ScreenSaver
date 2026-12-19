(function(root){
 'use strict';
 const copy=v=>structuredClone(v);
 const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 const bounds=a=>['x','y','w','h'].every(k=>Number.isInteger(a[k]))&&a.x>=0&&a.y>=0&&a.w>0&&a.h>0&&a.x+a.w<=12&&a.y+a.h<=8;
 function cloneLayout(source,id,name,uid,owner){
  const l=source?copy(source):{color:'#131c28',widgets:[]};l.id=id;l.name=name;delete l.ownerDisplayId;if(owner)l.ownerDisplayId=owner;l.widgets=l.widgets.map(w=>({...w,id:uid()}));return l;
 }
 function migrate(s,uid){
  for(const d of s.displays){
   let l=s.layouts.find(l=>l.id===d.layout);
   if(l?.ownerDisplayId!==d.id){
    const previous=d.layout; l=cloneLayout(l,uid(),d.name,uid,d.id);s.layouts.push(l);d.layout=l.id;d.rotate=(d.rotate||[]).map(id=>id===previous?l.id:id);
   }
   l.name=d.name;d.aspect=d.aspect||'16:9';d.rotate=(d.rotate||[]).filter(id=>s.layouts.some(l=>l.id===id));
  }
  s.version=5;return s;
 }
 function propose(l,id,candidate,swap=false){
  if(!bounds(candidate))return {valid:false};
  const hits=l.widgets.filter(w=>w.id!==id&&overlaps(w,candidate));
  if(!hits.length)return {valid:true};
  if(!swap||hits.length!==1)return {valid:false};
  const prior=l.widgets.find(w=>w.id===id),peer={...hits[0],x:prior.x,y:prior.y};
  return bounds(peer)&&!overlaps(peer,candidate)&&!l.widgets.some(w=>w.id!==id&&w.id!==peer.id&&overlaps(w,peer))?{valid:true,peer}:{valid:false};
 }
 function placement(l,w,h){
  const sizes=[];for(let y=1;y<=h;y++)for(let x=1;x<=w;x++)sizes.push({w:x,h:y});
  sizes.sort((a,b)=>b.w*b.h-a.w*a.h||Math.abs(a.w/a.h-w/h)-Math.abs(b.w/b.h-w/h));
  for(const s of sizes)for(let y=0;y<=8-s.h;y++)for(let x=0;x<=12-s.w;x++){const p={x,y,...s};if(!l.widgets.some(a=>overlaps(a,p)))return p;}
  return null;
 }
 root.AmbientDesign={cloneLayout,migrate,propose,placement};
})(globalThis);
