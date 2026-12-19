'use strict';
/* Original procedural ambient scenes, with a shared throttled animation loop. */
(() => {
const TAU=Math.PI*2, mod=x=>(x%1+1)%1, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
const random=(seed)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const defs={
 lava:{name:'Lava lamp',icon:'◉',desc:'Slow-moving molten wax inside a glowing retro lamp.',theme:'ember'},
 aquarium:{name:'Aquarium',icon:'≈',desc:'A living underwater scene with colorful fish, bubbles and sea grass.',theme:'ocean'},
 fireplace:{name:'Fireplace',icon:'♨',desc:'Warm, flickering flames, glowing logs and drifting embers.',theme:'ember'},
 stars:{name:'Starfield',icon:'✧',desc:'Float through a deep field of stars and distant nebulae.',theme:'violet'},
 aurora:{name:'Northern lights',icon:'∿',desc:'Flowing curtains of light beneath a quiet night sky.',theme:'ocean'},
 rain:{name:'Rainy window',icon:'◌',desc:'Falling rain on glass set against a softly blurred city at night.',theme:'ocean'},
 snow:{name:'Snowfall',icon:'❄',desc:'Softly drifting snow over a winter forest.',theme:'ocean'},
 bounce:{name:'Retro bouncing shapes',icon:'◇',desc:'Color-changing geometric shapes bouncing around the screen.',theme:'violet'},
 jelly:{name:'Jellyfish drift',icon:'◈',desc:'Bioluminescent jellyfish drifting through deep water.',theme:'violet'}
};
const palettes={
 ocean:{dark:'#051421',mid:'#0b4256',light:'#37d8c5',accent:'#83c9fb',hue:177},
 ember:{dark:'#180c14',mid:'#68243f',light:'#ffb241',accent:'#ff537b',hue:30},
 violet:{dark:'#0e0b25',mid:'#37205e',light:'#d8a8ff',accent:'#77a8ff',hue:279},
 forest:{dark:'#071810',mid:'#164b31',light:'#b1e66d',accent:'#f1cd72',hue:113},
 mono:{dark:'#0a1017',mid:'#283642',light:'#d7e7ed',accent:'#829aac',hue:190}
};
function hex(rgb){return '#'+rgb.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('')}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function mix(a,b,t){let aa=rgb(a),bb=rgb(b);return hex(aa.map((x,i)=>lerp(x,bb[i],t)))}
function ellipse(c,x,y,rx,ry,fill,angle=0){c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),angle,0,TAU);c.fillStyle=fill;c.fill()}
function line(c,x1,y1,x2,y2,stroke,width=1){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
function radial(c,x,y,r,stops){const g=c.createRadialGradient(x,y,0,x,y,Math.max(1,r));stops.forEach(([v,col])=>g.addColorStop(v,col));return g}
function linear(c,x1,y1,x2,y2,stops){const g=c.createLinearGradient(x1,y1,x2,y2);stops.forEach(([v,col])=>g.addColorStop(v,col));return g}
function rounded(c,x,y,w,h,r){c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h)}
function hills(c,w,h,r,base,color,amp){c.beginPath();c.moveTo(0,h);c.lineTo(0,base);for(let x=0;x<=w+12;x+=Math.max(8,w/35)) c.lineTo(x,base+amp*(Math.sin(x/w*8+r)+.5*Math.sin(x/w*17+r*2)));c.lineTo(w,h);c.closePath();c.fillStyle=color;c.fill()}
function stateFor(name,seed){let r=random(seed);return {name,r,seed,elapsed:0,items:Array.from({length:140},()=>({x:r(),y:r(),z:r(),v:r(),phase:r()*TAU,kind:r(),size:r(),hue:r()}))}}
function lava(c,w,h,t,p,a,s){
 c.fillStyle=radial(c,w/2,h*.54,Math.max(w,h)*.67,[[0,p.mid],[.43,mix(p.mid,p.dark,.55)],[1,'#05060a']]);c.fillRect(0,0,w,h);
 const H=h*.83,W=Math.min(w*.42,H*.37),cx=w/2,top=h*.085,bottom=top+H, y0=top+H*.095,y1=bottom-H*.14;
 const glassX=cx-W/2, glassH=y1-y0;
 ellipse(c,cx,bottom+H*.025,W*.91,H*.034,'#0008');
 // glass silhouette and fluid chamber
 c.save();c.beginPath();c.moveTo(cx-W*.24,y0);c.bezierCurveTo(cx-W*.29,y0+glassH*.2,cx-W*.52,y0+glassH*.72,cx-W*.49,y1);c.lineTo(cx+W*.49,y1);c.bezierCurveTo(cx+W*.52,y0+glassH*.72,cx+W*.29,y0+glassH*.2,cx+W*.24,y0);c.closePath();c.clip();
 c.fillStyle=linear(c,cx,y0,cx,y1,[[0,mix(p.dark,p.mid,.35)],[.45,p.mid],[1,mix(p.mid,p.accent,.35)]]);c.fillRect(glassX,y0,W,glassH);
 if(!s.fluid){s.fluid=document.createElement('canvas');s.fluid.width=104;s.fluid.height=192;s.fluidCtx=s.fluid.getContext('2d',{alpha:true});s.img=s.fluidCtx.createImageData(104,192)}
 const fw=s.fluid.width,fh=s.fluid.height,buf=s.img.data,colors=rgb(p.light),accent=rgb(p.accent),count=3+Math.round(a.density/25),balls=[];
 for(let n=0;n<count;n++){let q=s.items[n],phase=t*(.018+q.v*.014)+n/count;let cycle=((phase%1)+1)%1;let by=.04+.92*(1-cycle),bx=.5+.22*Math.sin(t*.23+q.phase)+.06*Math.sin(t*.6+n);let radius=.13+q.size*.13;balls.push({x:bx,y:by,r:radius})}
 balls.push({x:.5,y:1.07,r:.4},{x:.52,y:-.14,r:.30});
 for(let y=0;y<fh;y++){let yy=y/fh;for(let x=0;x<fw;x++){let xx=x/fw,field=0;for(let b of balls){let dx=(xx-b.x)*1.05,dy=(yy-b.y)*2.05;field+=b.r*b.r/(dx*dx+dy*dy+.003)}
 const i=(y*fw+x)*4;if(field>1.02){let intensity=clamp((field-1.02)*.3,0,1);let shine=clamp(1-(field-1.1)*.5,0,1);buf[i]=lerp(accent[0],colors[0],.65+intensity*.3);buf[i+1]=lerp(accent[1],colors[1],.38+intensity*.6);buf[i+2]=lerp(accent[2],colors[2],.5+intensity*.5);buf[i+3]=clamp((field-1.02)*480,0,255)*(.93+shine*.07)}else buf[i+3]=0;}}
 s.fluidCtx.putImageData(s.img,0,0);c.drawImage(s.fluid,glassX-W*.06,y0,W*1.12,glassH);
 c.fillStyle=linear(c,glassX,y0,glassX+W,y0,[[0,'#0008'],[.15,'#ffffff05'],[.25,'#ffffff18'],[.4,'#fff0'],[.74,'#fff0'],[.85,'#ffffff35'],[1,'#0007']]);c.fillRect(glassX,y0,W,glassH);c.restore();
 // metallic cap and base, shaded rather than flat shapes
 let metal=linear(c,cx-W*.55,top,cx+W*.55,top,[[0,'#15171c'],[.19,'#707078'],[.4,'#b9b7b9'],[.57,'#5e6169'],[.83,'#24262b'],[1,'#929197']]);
 c.beginPath();c.moveTo(cx-W*.18,top);c.quadraticCurveTo(cx,top-H*.008,cx+W*.18,top);c.lineTo(cx+W*.27,y0);c.lineTo(cx-W*.27,y0);c.closePath();c.fillStyle=metal;c.fill();
 c.beginPath();c.moveTo(cx-W*.49,y1);c.bezierCurveTo(cx-W*.52,y1+H*.041,cx-W*.29,bottom-H*.07,cx-W*.53,bottom);c.quadraticCurveTo(cx,bottom+H*.015,cx+W*.53,bottom);c.bezierCurveTo(cx+W*.29,bottom-H*.07,cx+W*.52,y1+H*.041,cx+W*.49,y1);c.closePath();c.fillStyle=metal;c.fill();ellipse(c,cx,y1,W*.46,H*.008,mix(p.light,'#ffffff',.35));
}
function fish(c,x,y,size,dir,color,phase,depth){
 c.save();c.translate(x,y);c.scale(dir,1);c.globalAlpha=.4+.6*depth;
 const wave=Math.sin(phase)*.23;
 c.beginPath();c.moveTo(-size*.64,0);c.quadraticCurveTo(-size*1.12,-size*.48*(1+wave),-size*1.4,-size*.53);c.lineTo(-size*1.27,0);c.lineTo(-size*1.4,size*.53);c.quadraticCurveTo(-size*1.11,size*.37,-size*.64,0);c.fillStyle=mix(color,'#061c28',.17);c.fill();
 const b=linear(c,0,-size*.48,0,size*.5,[[0,mix(color,'#fff8d5',.55)],[.45,color],[1,mix(color,'#051726',.48)]]);
 ellipse(c,0,0,size*.91,size*.44,b);c.beginPath();c.moveTo(-size*.35,-size*.35);c.quadraticCurveTo(-size*.15,-size*.86,size*.4,-size*.4);c.fillStyle=mix(color,'#f1e9a8',.3);c.fill();c.beginPath();c.moveTo(size*.15,size*.02);c.quadraticCurveTo(-size*.5,size*.38,-size*.12,size*.42);c.closePath();c.fillStyle=mix(color,'#ffffff',.38);c.fill();
 ellipse(c,size*.57,-size*.12,size*.105,size*.105,'#f6f6f6');ellipse(c,size*.6,-size*.12,size*.055,size*.055,'#07141d');ellipse(c,size*.8,size*.08,size*.04,size*.025,'#152533');c.restore();
}
function aquarium(c,w,h,t,p,a,s){
 c.fillStyle=linear(c,0,0,0,h,[[0,mix(p.mid,'#6ddce5',.36)],[.22,p.mid],[.68,mix(p.dark,p.mid,.37)],[1,p.dark]]);c.fillRect(0,0,w,h);
 c.save();c.globalCompositeOperation='screen';for(let i=0;i<8;i++){let x=w*(i/7)+Math.sin(t*.21+i)*w*.08;let g=linear(c,x,0,x+w*.25,h*.7,[[0,'#a3ecf53c'],[1,'#a3ecf500']]);c.beginPath();c.moveTo(x-w*.025,0);c.lineTo(x+w*.025,0);c.lineTo(x+w*.24,h*.9);c.lineTo(x+w*.1,h*.9);c.closePath();c.fillStyle=g;c.fill()}c.restore();
 for(let j=0;j<3;j++){let y=h*(.025+j*.015);c.beginPath();for(let x=0;x<w+12;x+=12){let yy=y+Math.sin(x/w*17+t*.5+j)*h*.006;if(!x)c.moveTo(x,yy);else c.lineTo(x,yy)}c.strokeStyle='#bfe9e52b';c.lineWidth=Math.max(.5,h*.002);c.stroke()}
 hills(c,w,h,2,h*.86,mix(p.mid,p.dark,.6),h*.025);hills(c,w,h,6,h*.94,mix(p.dark,'#937857',.48),h*.022);
 // planted grasses and rocks
 for(let i=0;i<18;i++){let q=s.items[i],x=q.x*w,base=h*(.95+q.y*.041),height=h*(.09+q.z*.28),width=h*(.005+q.size*.012);c.beginPath();c.moveTo(x-width,base);c.quadraticCurveTo(x-width+Math.sin(t*.7+q.phase)*height*.27,base-height*.65,x+Math.sin(t*.65+q.phase)*height*.21,base-height);c.quadraticCurveTo(x+width+Math.sin(t*.7+q.phase)*height*.1,base-height*.51,x+width,base);c.fillStyle=mix('#0c3d35',p.light,q.kind*.35);c.fill();}
 for(let i=0;i<20;i++){const q=s.items[60+i],x=q.x*w,y=h*(.94+q.z*.06),rx=h*(.009+q.size*.038);ellipse(c,x,y,rx,rx*.52,mix('#2a3c3b','#a69c74',q.hue*.55),q.phase);}
 let count=Math.max(5,Math.round(a.density*.25)),palette=['#ed8d42','#d8c45d','#52becd','#f18e98','#9ed5fa','#e9e5c1'];for(let i=0;i<count;i++){let q=s.items[20+i],dir=q.kind>.5?1:-1,depth=.25+q.z*.75;let size=h*(.019+q.size*.038)*depth;let progress=((q.x+t*(.012+q.v*.018)*depth)%1+1)%1;let x=dir===1?progress*(w+size*8)-size*4:w+size*4-progress*(w+size*8);let y=h*(.16+q.y*.62)+Math.sin(t*.68+q.phase)*h*.026;let color=a.theme==='ocean'?palette[i%palette.length]:mix(p.light,p.accent,q.hue);fish(c,x,y,size,dir,color,t*4+q.phase,depth)}
 for(let i=0;i<Math.round(a.density*.5);i++){let q=s.items[80+i],r=h*(.0017+q.size*.006),y=h*(1-((q.y+t*(.023+q.v*.045))%1)),x=w*q.x+Math.sin(y/h*7+t*.8+q.phase)*h*.018;c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle='#d5ffff44';c.lineWidth=Math.max(.6,r*.15);c.stroke();ellipse(c,x-r*.25,y-r*.25,r*.19,r*.19,'#e2ffff55')}
}
function fireplace(c,w,h,t,p,a,s){
 c.fillStyle=radial(c,w/2,h*.78,Math.max(w,h)*.65,[[0,mix(p.mid,p.light,.2)],[.45,'#2e1818'],[1,'#06070a']]);c.fillRect(0,0,w,h);
 const cx=w/2,base=h*.86,span=Math.min(w*.72,h*1.18);c.fillStyle='#121010';c.fillRect(cx-span*.58,h*.11,span*1.16,h*.82);
 c.fillStyle=radial(c,cx,base,span*.7,[[0,'#5b3019'],[.5,'#231817'],[1,'#101011']]);c.fillRect(cx-span*.48,h*.17,span*.96,h*.72);
 for(let row=0;row<8;row++){let y=h*.12+row*h*.091;line(c,cx-span*.56,y,cx+span*.56,y,'#ffffff0a',Math.max(1,h*.003));for(let j=0;j<7;j++){let x=cx-span*.56+(j+(row%2)*.5)*span*.17;line(c,x,y,x,y+h*.091,'#ffffff0a',Math.max(1,h*.003))}}
 c.fillStyle=radial(c,cx,base-h*.14,span*.6,[[0,'#ff8d3240'],[1,'#ff8d3200']]);c.fillRect(0,0,w,h);
 c.save();c.globalCompositeOperation='screen';let count=Math.round(18+a.density*.45);
 for(let i=0;i<count;i++){let q=s.items[i],life=((q.y+t*(.44+q.v*.32))%1),x=cx+(q.x-.5)*span*.66*(1-life*.58)+Math.sin(t*2+q.phase+life*5)*span*.07,y=base-life*h*(.23+q.z*.39);let r=span*(.056+q.size*.105)*(1-life*.76);let color=(a.theme==='ember'?['#f54b15','#ffa320','#ffdf62','#f67622'][i%4]:mix(p.light,p.accent,q.hue));let gr=radial(c,x,y,r,[[0,color+'f0'],[.3,color+'b0'],[.7,color+'28'],[1,color+'00']]);ellipse(c,x,y,r*.68,r*1.5,gr,Math.sin(t+q.phase)*.2);}
 c.restore();
 for(let i=0;i<5;i++){let q=s.items[90+i],x=cx+(i-2)*span*.12,y=base+h*.006+q.y*h*.043,l=span*(.28+q.size*.13),r=h*.035;c.save();c.translate(x,y);c.rotate((i%2?1:-1)*(.12+q.v*.24));let g=linear(c,0,-r,0,r,[[0,'#663121'],[.35,'#35190f'],[.8,'#170e0e'],[1,'#75442b']]);rounded(c,-l/2,-r,l,2*r,r);c.fillStyle=g;c.fill();ellipse(c,l/2-r*.4,0,r*.85,r,mix('#75472f','#dda267',q.hue*.35));line(c,-l*.39,-r*.2,l*.15,-r*.12,'#ff622f70',h*.004);c.restore()}
 for(let i=0;i<48;i++){let q=s.items[60+i],life=(q.y+t*(.13+q.v*.18))%1,x=cx+(q.x-.5)*span*.62+Math.sin(life*6+q.phase)*span*.11,y=base-life*h*.65;c.globalAlpha=(1-life)*.85;ellipse(c,x,y,Math.max(.6,h*(.001+q.size*.003)),Math.max(.6,h*(.001+q.size*.003)),p.light)}c.globalAlpha=1;
}
function stars(c,w,h,t,p,a,s){
 c.fillStyle=radial(c,w*.55,h*.34,Math.max(w,h)*.7,[[0,mix(p.dark,p.mid,.42)],[.5,p.dark],[1,'#02040a']]);c.fillRect(0,0,w,h);
 c.save();c.globalCompositeOperation='screen';for(let i=0;i<5;i++){let q=s.items[i],x=w*(.2+.6*q.x),y=h*(.16+.68*q.y),r=h*(.12+q.z*.35);c.fillStyle=radial(c,x,y,r,[[0,p.mid+'60'],[.4,p.accent+'15'],[1,p.dark+'00']]);c.fillRect(x-r,y-r,r*2,r*2)}c.restore();
 let count=40+Math.round(a.density*2.4);for(let i=0;i<count;i++){let q=s.items[i%s.items.length],layer=(i>=s.items.length?1:0),z=mod(q.z-layer*.3-t*.025),x=(q.x-.5)*w/(.14+.86*z)+w/2,y=(q.y-.5)*h/(.14+.86*z)+h/2;if(x<0||x>w||y<0||y>h)continue;let r=Math.max(.4,h*(.0005+q.size*.0018)*(1.2-z)),alpha=(.3+.7*Math.sin(t*.8+q.phase)**2)*(1-z*.6);c.globalAlpha=alpha;ellipse(c,x,y,r,r,q.kind>.9?p.light:'#eef5ff');if(r>1.8){line(c,x-r*2.3,y,x+r*2.3,y,'#ffffff60',r*.45);line(c,x,y-r*2.3,x,y+r*2.3,'#ffffff60',r*.45)}}c.globalAlpha=1;
}
function aurora(c,w,h,t,p,a,s){
 c.fillStyle=linear(c,0,0,0,h,[[0,'#020819'],[.7,mix(p.dark,p.mid,.32)],[1,'#14252a']]);c.fillRect(0,0,w,h);
 for(let i=0;i<95;i++){let q=s.items[i];c.globalAlpha=.35+.45*Math.sin(t*.15+q.phase)**2;ellipse(c,q.x*w,q.y*h*.7,Math.max(.5,h*.0014*q.size),Math.max(.5,h*.0014*q.size),'#eeffff')}c.globalAlpha=1;
 c.save();c.globalCompositeOperation='screen';for(let k=0;k<4;k++){let q=s.items[k];for(let i=0;i<=Math.max(70,w/6);i++){let frac=i/Math.max(70,w/6),x=frac*w,y=h*(.30+k*.055+.095*Math.sin(frac*TAU*1.4+t*.15+k)+.04*Math.sin(frac*TAU*3.1-t*.2));let length=h*(.16+.18*Math.sin(frac*9+k+t*.1)**2);let g=linear(c,x,y-length,x,y+length*.1,[[0,p.light+'00'],[.35,p.accent+'0b'],[.75,p.light+'45'],[1,p.light+'00']]);line(c,x,y-length,x,y+length*.1,g,Math.max(2,w/Math.max(70,w/6)*1.45))}}c.restore();
 hills(c,w,h,4,h*.83,'#10262d',h*.055);hills(c,w,h,9,h*.91,'#08151c',h*.05);c.fillStyle=linear(c,0,h*.92,0,h,[[0,'#071723'],[1,'#03090c']]);c.fillRect(0,h*.94,w,h*.06)
}
function rain(c,w,h,t,p,a,s){
 c.fillStyle=linear(c,0,0,0,h,[[0,p.dark],[.55,mix(p.dark,p.mid,.5)],[1,'#0b131e']]);c.fillRect(0,0,w,h);
 for(let i=0;i<28;i++){let q=s.items[i],x=q.x*w,base=h*.88,ww=w*(.02+q.v*.06),top=h*(.35+q.y*.47);c.fillStyle=mix(p.dark,p.mid,.1+q.kind*.2);c.fillRect(x,top,ww,base-top);for(let j=0;j<6;j++){let yy=top+(base-top)*(j+1)/7,r=h*(.005+q.size*.008);c.fillStyle=radial(c,x+ww*.5,yy,r*5,[[0,(j%2?p.accent:'#ffa15c')+'88'],[.25,(j%2?p.accent:'#ffa15c')+'30'],[1,'#ffffff00']]);c.fillRect(x+ww*.5-r*5,yy-r*5,r*10,r*10)}}
 c.fillStyle='#07101c66';c.fillRect(0,0,w,h);
 let count=25+Math.round(a.density*.9);for(let i=0;i<count;i++){let q=s.items[i];let y=((q.y+t*(.3+q.v*.6))%1)*h,x=mod(q.x-t*.06)*w,dy=h*(.023+q.size*.085);line(c,x,y,x-w*.035*dy/h,y+dy,q.kind>.6?'#d5e8ff4a':'#9db8cc20',Math.max(.6,h*.0018))}
 for(let i=0;i<Math.round(a.density*.22);i++){let q=s.items[110+i%30],x=q.x*w,y=((q.y+t*(.011+q.v*.03))%1)*h,r=h*(.003+q.size*.009);ellipse(c,x,y,r*.8,r*1.25,'#9ebcce39');c.beginPath();c.ellipse(x-r*.1,y-r*.04,r*.52,r*.8,-.3,Math.PI,Math.PI*1.75);c.strokeStyle='#d6eaff75';c.lineWidth=Math.max(.5,r*.18);c.stroke()}
}
function tree(c,x,y,H,dark){c.fillStyle=dark;c.fillRect(x-H*.025,y-H*.68,H*.05,H*.7);for(let i=0;i<4;i++){let f=i/4,cy=y-H*(.93-f*.68),r=H*(.15+f*.2);c.beginPath();c.moveTo(x,cy-H*.07);c.lineTo(x-r,cy+H*.33);c.lineTo(x+r,cy+H*.33);c.closePath();c.fill()}}
function snow(c,w,h,t,p,a,s){
 c.fillStyle=linear(c,0,0,0,h,[[0,p.dark],[.7,mix(p.mid,p.accent,.23)],[1,'#8da7c0']]);c.fillRect(0,0,w,h);ellipse(c,w*.76,h*.18,h*.064,h*.064,radial(c,w*.76,h*.18,h*.064,[[0,'#f4f8e8'],[.7,'#e3ebdc'],[1,'#c9daeb75']]));
 hills(c,w,h,6,h*.67,'#2d465a',h*.045);hills(c,w,h,2,h*.75,'#446078',h*.035);for(let i=0;i<35;i++){let q=s.items[i],y=h*(.8+q.y*.18),H=h*(.1+q.size*.35);tree(c,q.x*w,y,H,mix('#0a252c','#3e5864',q.y*.55))}hills(c,w,h,7,h*.94,'#c6d8e2',h*.025);
 for(let i=0;i<25+a.density;i++){let q=s.items[i],y=((q.y+t*(.022+q.v*.035))%1)*h,x=((q.x+Math.sin(t*.4+q.phase)*.04+t*.009)%1+1)%1*w,r=h*(.001+q.size*.004)*(.5+q.z);c.globalAlpha=.25+.7*q.z;ellipse(c,x,y,Math.max(.6,r),Math.max(.6,r),'#f0faff')}c.globalAlpha=1
}
function bounce(c,w,h,t,p,a,s){
 c.fillStyle=p.dark;c.fillRect(0,0,w,h);let count=1+Math.floor(a.density/35);for(let i=0;i<count;i++){let q=s.items[i],r=Math.min(w,h)*(.065+q.size*.05),bx=Math.max(1,w-2*r),by=Math.max(1,h-2*r);let u=q.x*2+t*(.11+q.v*.09),v=q.y*2+t*(.15+q.z*.12),tri=x=>1-Math.abs((x%2+2)%2-1),x=r+bx*tri(u),y=r+by*tri(v),hue=(p.hue+Math.floor(u+v)*51+i*75)%360,color='hsl('+hue+' 88% 66%)';c.fillStyle=radial(c,x,y,r*2.4,[[0,color.replace(')', ' / .2)')],[1,'#ffffff00']]);c.fillRect(x-r*2.4,y-r*2.4,r*4.8,r*4.8);c.save();c.translate(x,y);c.rotate(Math.PI/4+q.phase+t*.08);c.strokeStyle=color;c.lineWidth=Math.max(1.4,r*.06);rounded(c,-r*.7,-r*.7,r*1.4,r*1.4,r*.2);c.stroke();c.beginPath();c.arc(0,0,r*.38,0,TAU);c.stroke();c.restore()}
}
function jelly(c,w,h,t,p,a,s){
 c.fillStyle=radial(c,w*.42,h*.18,Math.max(w,h)*.8,[[0,p.mid],[.56,p.dark],[1,'#020610']]);c.fillRect(0,0,w,h);
 for(let i=0;i<65;i++){let q=s.items[i];c.globalAlpha=.1+q.z*.35;ellipse(c,q.x*w,mod(q.y-t*.01)*h,Math.max(.5,h*q.size*.002),Math.max(.5,h*q.size*.002),'#d7ecff')}c.globalAlpha=1;
 let count=3+Math.floor(a.density/14);for(let i=0;i<count;i++){let q=s.items[i+50],size=h*(.025+q.size*.065),x=w*(.09+.82*q.x)+Math.sin(t*.2+q.phase)*h*.023, y=h*(1.15-((q.y+t*(.018+q.v*.02))%1)*1.35),pulse=1+Math.sin(t*2+q.phase)*.12,color=mix(p.accent,p.light,q.hue);c.fillStyle=radial(c,x,y,size*2.7,[[0,color+'38'],[1,color+'00']]);c.fillRect(x-size*2.7,y-size*2.7,size*5.4,size*5.4);
 c.beginPath();c.ellipse(x,y,size*pulse,size*.64,0,Math.PI,TAU);c.quadraticCurveTo(x,y+size*.32,x-size*pulse,y);c.fillStyle=linear(c,x,y-size*.65,x,y+size*.28,[[0,color+'c0'],[1,color+'22']]);c.fill();c.strokeStyle=color+'bb';c.lineWidth=Math.max(.6,size*.024);c.stroke();
 for(let k=0;k<8;k++){let off=(k-3.5)*size*.19;c.beginPath();c.moveTo(x+off,y);for(let j=1;j<20;j++){let f=j/19;let yy=y+size*(1.7+q.z)*f,xx=x+off+Math.sin(f*8-t*1.2+k+q.phase)*size*.2*f;c.lineTo(xx,yy)}c.strokeStyle=color+Math.floor(25+q.z*100).toString(16).padStart(2,'0');c.lineWidth=Math.max(.5,size*.013);c.stroke()}
 }
}
const renderers={lava,aquarium,fireplace,stars,aurora,rain,snow,bounce,jelly};
const states=new WeakMap();let last=0,canvases=[],lastScan=0;
function animate(ms){
 requestAnimationFrame(animate);if(document.hidden)return;if(ms-last<40)return;let dt=last?Math.min(.08,(ms-last)/1000):0;last=ms;
 if(ms-lastScan>350||!canvases.length){canvases=[...document.querySelectorAll('canvas[data-ambient-effect]')];lastScan=ms}
 for(let canvas of canvases){if(!canvas.isConnected)continue;let rect=canvas.getBoundingClientRect();if(rect.width<8||rect.height<8||rect.bottom<0||rect.top>innerHeight||rect.right<0||rect.left>innerWidth)continue;
 let name=canvas.dataset.ambientEffect,renderer=renderers[name];if(!renderer)continue;let theme=palettes[canvas.dataset.theme]?canvas.dataset.theme:defs[name].theme,p=palettes[theme],speed=clamp(+canvas.dataset.speed||1,.1,3),density=clamp(+canvas.dataset.density||50,10,100),a={theme,speed,density};let st=states.get(canvas);if(!st||st.name!==name){let seed=5381;for(let ch of name)seed=(seed*33+ch.charCodeAt(0))>>>0;st=stateFor(name,seed);states.set(canvas,st)}
 let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,preview=canvas.dataset.preview==='1';st.elapsed+=dt*speed*(reduced?.1:1);
 let factor=Math.min(window.devicePixelRatio||1,1.45,1500/rect.width,1000/rect.height),W=Math.round(rect.width*factor),H=Math.round(rect.height*factor);if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 let c=canvas.getContext('2d',{alpha:false});if(!c)continue;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';try{renderer(c,W,H,st.elapsed,p,a,st)}catch(err){c.fillStyle=p.dark;c.fillRect(0,0,W,H);if(!st.reported){console.warn('Ambient renderer:',name,err);st.reported=true}}
 }
}
window.AmbientEffects={defs,palettes,renderers};requestAnimationFrame(animate);
})();
