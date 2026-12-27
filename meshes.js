'use strict';
/* ---------- procedural meshes ---------- */
function MB(){const a=[];const m={a,
 tri(p,q,r,c,mr=[.5,.3]){const n=norm(cross(sub(q,p),sub(r,p)));for(const v of [p,q,r])a.push(...v,...n,...c,...mr)},
 quad(p,q,r,s,c,mr){m.tri(p,q,r,c,mr);m.tri(p,r,s,c,mr)},
 lathe(rings,seg,c,mr,ox=0,oy=0){for(let i=0;i<rings.length-1;i++)for(let j=0;j<seg;j++){const P=(k,u)=>{const [z,rx,ry,y=0]=rings[k],t=u/seg*6.2832;return [ox+Math.cos(t)*rx,oy+y+Math.sin(t)*ry,z]},N=(k,u)=>{const [,rx,ry]=rings[k],t=u/seg*6.2832,A=rings[Math.max(k-1,0)],B=rings[Math.min(k+1,rings.length-1)];return norm([Math.cos(t)/(rx||.1),Math.sin(t)/(ry||.1),-((B[1]-A[1])/((B[0]-A[0])||1))/(rx||.3)])};
   for(const [k,u] of [[i,j],[i,j+1],[i+1,j+1],[i,j],[i+1,j+1],[i+1,j]])a.push(...P(k,u),...N(k,u),...c,...mr)}},
 poly(pts,th,c,mr){const t=pts.map(p=>[p[0],p[1]+th/2,p[2]]),b=pts.map(p=>[p[0],p[1]-th/2,p[2]]);for(let i=1;i<pts.length-1;i++){m.tri(t[0],t[i],t[i+1],c,mr);m.tri(b[0],b[i+1],b[i],c,mr)}for(let i=0;i<pts.length;i++){const j=(i+1)%pts.length;m.quad(t[i],b[i],b[j],t[j],c,mr)}},
 box(x0,y0,z0,x1,y1,z1,c,mr){const P=(x,y,z)=>[x?x1:x0,y?y1:y0,z?z1:z0];const f=[[P(0,0,1),P(1,0,1),P(1,1,1),P(0,1,1)],[P(1,0,0),P(0,0,0),P(0,1,0),P(1,1,0)],[P(1,0,1),P(1,0,0),P(1,1,0),P(1,1,1)],[P(0,0,0),P(0,0,1),P(0,1,1),P(0,1,0)],[P(0,1,1),P(1,1,1),P(1,1,0),P(0,1,0)],[P(0,0,0),P(1,0,0),P(1,0,1),P(0,0,1)]];for(const q of f)m.quad(...q,c,mr)},
 build(){return vao(new Float32Array(a),[[0,3],[1,3],[2,3],[3,2]],11)}};return m}
const PLANES=[
 {name:'Kestrel',cost:0,spd:1,turn:1.15,hp:100,dmg:6,rk:4,fl:3,desc:'Straight-wing trainer',span:8,sweep:1.5,tip:2.2,tails:1,eng:1,col:[.45,.5,.55]},
 {name:'Viper',cost:300,spd:1.08,turn:1.28,hp:125,dmg:7,rk:5,fl:4,desc:'Swept single engine',span:8,sweep:5,tip:1.5,tails:1,eng:1,col:[.38,.45,.5]},
 {name:'Tempest',cost:1200,spd:1.16,turn:1.4,hp:155,dmg:8.5,rk:6,fl:4,desc:'Twin tail, twin engine',span:9,sweep:5.5,tip:2,tails:2,eng:2,col:[.33,.38,.34]},
 {name:'Specter',cost:2000,spd:1.25,turn:1.55,hp:185,dmg:10,rk:8,fl:5,desc:'Delta with canards',span:9,sweep:9,tip:.8,tails:2,eng:2,canard:1,col:[.24,.27,.33]},
 {name:'Aurora',cost:3500,spd:1.36,turn:1.72,hp:230,dmg:13,rk:10,fl:6,desc:'Stealth flagship',span:11,sweep:10,tip:1.4,tails:2,eng:2,stealth:1,col:[.11,.12,.15]}];
function planeMesh(s){const m=MB(),c=s.col,d=c.map(v=>v*.65),mr=s.stealth?[.45,.6]:[.32,.75],w=s.eng>1?1.55:1.1;
 m.lathe([[-10,.05,.05],[-8,.55,s.stealth?.35:.55],[-5,w*.8,.9],[-1,w,1],[4,w,.85],[7.2,w*.82,.65]],s.stealth?6:14,c,mr);
 m.lathe([[-6.6,.05,.05,.6],[-5.4,.55,.55,.75],[-3.4,.6,.75,.85],[-1,.05,.1,.7]],10,[.04,.07,.1],[.04,.9]);
 for(const sx of [-1,1]){const S=s.span*sx;
  m.poly([[sx*.6,0,-2.5],[S,0,-2.5+s.sweep],[S,0,-2.5+s.sweep+s.tip],[sx*.6,0,4.2]],.22,c,mr);
  m.poly([[sx*.6,0,4.5],[sx*4.4,0,7.2],[sx*4.4,0,8.4],[sx*.6,0,7.4]],.16,d,mr);
  if(s.canard)m.poly([[sx*.8,.4,-6],[sx*3.6,.4,-3.8],[sx*3.6,.4,-3.2],[sx*.8,.4,-3.6]],.12,d,mr);
  m.lathe([[-2.6+s.sweep,.02,.02],[-1.9+s.sweep,.22,.22],[1.6+s.sweep,.22,.22],[2+s.sweep,.05,.05]],6,[.75,.75,.72],[.4,.4],S,0);
  if(s.eng>1||sx>0){const x=s.eng>1?sx*.75:0;m.lathe([[6.4,.72,.72],[8.2,.6,.6],[8.21,.45,.45],[7,.3,.3]],12,[.08,.07,.07],[.35,.9],x,0)}
  if(s.tails>1||sx>0){const x=s.tails>1?sx*1.3:0,o=s.tails>1?sx*1.3:0,A=[x,.6,3],B=[x+o,4.1,6.4],C=[x+o,4.1,7.6],D=[x,.6,7.2],t=[.11,0,0];
   m.quad(add(A,t),add(B,t),add(C,t),add(D,t),d,mr);m.quad(sub(D,t),sub(C,t),sub(B,t),sub(A,t),d,mr)}
 }
 return m.build()}
function treeMesh(){const m=MB(),g=[.035,.11,.04],g2=[.07,.17,.05];const cone=(y0,y1,r,c)=>{for(let i=0;i<7;i++){const a=i/7*6.283,b=(i+1)/7*6.283;m.tri([Math.cos(a)*r,y0,Math.sin(a)*r],[0,y1,0],[Math.cos(b)*r,y0,Math.sin(b)*r],c,[.95,0])}};
 m.box(-.5,0,-.5,.5,4,.5,[.1,.06,.03],[.9,0]);cone(2,9,4.6,g);cone(5,12,3.6,g2);cone(8,15,2.4,g);return m.build()}
function carMesh(){const m=MB();m.box(-2.2,.6,-4.5,2.2,2.2,4.5,[-1,0,0],[.25,.5]);m.box(-2,2.2,-1.8,2,3.6,2.4,[.05,.08,.12],[.05,.8]);for(const x of [-2.3,2])for(const z of [-3.3,2.3])m.box(x,0,z,x+.3,1.3,z+1.4,[.02,.02,.02],[.9,0]);
 m.box(-1.8,1.2,-4.6,-.9,1.8,-4.45,[4,3.6,2.4],[.5,0]);m.box(.9,1.2,-4.6,1.8,1.8,-4.45,[4,3.6,2.4],[.5,0]);m.box(-1.8,1.2,4.45,1.8,1.7,4.6,[2,.05,.02],[.5,0]);return m.build()}
function archMesh(R,r){const m=MB(),S=40,T=10;const P=(i,j)=>{const a=i/S*6.2832,b=j/T*6.2832,n=fbm(i%S*.7,j%T*.9,3),rr=r*(.7+n*.7);return [Math.cos(a)*(R+Math.cos(b)*rr),Math.sin(a)*(R+Math.cos(b)*rr),Math.sin(b)*rr]};
 for(let i=0;i<S;i++)for(let j=0;j<T;j++){const k=.75+hash2(i,j)*.4;m.quad(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1),[.27*k,.17*k,.11*k],[.95,0])}return m.build()}
function hull(m,L,W,H,c){const rows=[[-L/2,0],[-L*.32,W*.75],[-L*.1,W],[L*.3,W],[L/2,W*.75]];
 for(let i=0;i<rows.length-1;i++){const [z0,a]=rows[i],[z1,b]=rows[i+1];for(const s of [-1,1]){const q=[[s*a,H,z0],[s*b,H,z1],[s*b*.55,-3,z1],[s*a*.55,-3,z0]];if(s<0)q.reverse();m.quad(...q,c,[.6,.4])}m.quad([-a,H,z0],[-b,H,z1],[b,H,z1],[a,H,z0],c.map(v=>v*.6+.08),[.8,.1])}
 const [z,a]=rows[rows.length-1];m.quad([-a,H,z],[-a*.55,-3,z],[a*.55,-3,z],[a,H,z],c,[.6,.4])}
function heliMesh(){const m=MB(),w=[.75,.78,.82],b=[.02,.05,.16],k=[.03,.03,.03];
 m.lathe([[-7,.1,.1],[-5.5,1.8,1.6],[-2,2.3,2.2],[2,2,1.9],[4,.7,.7]],12,w,[.35,.5]);m.lathe([[-6.3,.1,.1,.2],[-5,1.5,1.3,.5],[-2.8,1.9,1.3,.9],[-2,.1,.1,1]],10,[.03,.08,.12],[.05,.9]);
 m.box(-.4,0,3.5,.4,.8,11,b,[.4,.5]);m.box(-.15,0,10,.15,3.6,11.4,b,[.4,.5]);m.box(-2.35,-.6,-2,2.35,.3,3,b,[.4,.5]);m.box(-.3,2,-.3,.3,3,.3,k,[.5,.5]);for(const x of [-2,1.7]){m.box(x,-3,-4,x+.3,-2.7,3,k,[.5,.6]);for(const z of [-2.5,1.5])m.box(x,-2.8,z,x+.3,-1,z+.3,k,[.5,.6])}
 m.box(-.5,-2.3,-.5,.5,-1.8,.5,[3,.1,.1],[.5,0]);return m.build()}
function rotorMesh(){const m=MB(),k=[.05,.05,.05];m.box(-9,3,-.35,9,3.15,.35,k,[.6,.3]);m.box(-.35,3,-9,.35,3.15,9,k,[.6,.3]);return m.build()}
function policeMesh(){const m=MB(),w=[.8,.82,.85],k=[.015,.015,.02];m.box(-2.2,.6,-4.5,2.2,2.2,4.5,k,[.25,.5]);m.box(-2.3,.9,-1.8,2.3,2.25,2.4,w,[.3,.4]);m.box(-2,2.2,-1.8,2,3.6,2.4,w,[.2,.5]);m.box(-1.6,3.6,-.4,-.1,4.2,.5,[4,.1,.1],[.5,0]);m.box(.1,3.6,-.4,1.6,4.2,.5,[.1,.3,5],[.5,0]);
 for(const x of [-2.3,2])for(const z of [-3.3,2.3])m.box(x,0,z,x+.3,1.3,z+1.4,k,[.9,0]);return m.build()}
function boatMesh(type){const m=MB(),grey=[.2,.23,.26],dk=[.09,.1,.11],wood=[.17,.08,.03];
 if(type===0){hull(m,120,13,8,grey);m.box(-8,8,-14,8,18,20,grey,[.5,.6]);m.box(-5,18,-8,5,28,6,grey,[.5,.6]);m.box(-1,28,-2,1,48,0,dk,[.4,.7]);m.box(-4,18,9,4,30,15,dk,[.4,.7]);
  for(const [z,dir] of [[-40,-1],[-26,-1],[34,1]]){m.box(-6,8,z-5,6,13,z+5,grey,[.45,.6]);for(const x of [-3,3])m.box(x-.6,10.5,dir<0?z-19:z+5,x+.6,11.7,dir<0?z-5:z+19,dk,[.3,.8])}}
 else if(type===1){hull(m,56,9,7,wood);m.box(-8,7,14,8,13,26,wood,[.8,0]);for(const [z,h] of [[-14,34],[2,42],[18,32]]){m.box(-.7,7,z-.7,.7,h+7,z+.7,wood,[.8,0]);for(const [y,w] of [[16,12],[27,9]])if(y<h){const s=[.035,.03,.035];m.quad([-w,y,z-1],[w,y,z-1],[w*.85,y+9,z+1.5],[-w*.85,y+9,z+1.5],s,[.95,0]);m.box(-w,y+9,z-.4,w,y+9.7,z+.4,wood,[.8,0])}}
  m.box(.7,44,1.3,9,49,1.6,[.02,.02,.02],[.9,0]);m.box(3.5,45.5,1.2,5.5,47.5,1.7,[.8,.8,.75],[.9,0])}
 else if(type===2){hull(m,90,12,8,[.25,.05,.03]);const C=[[.5,.12,.06],[.06,.2,.4],[.5,.35,.05],[.1,.3,.15]];for(let i=0;i<5;i++)for(let j=-1;j<2;j++)m.box(j*7-3,8,-28+i*11,j*7+3,12+hash2(i,j+5)*7,-18.5+i*11,C[(i+j+5)%4],[.6,.3]);m.box(-8,8,30,8,25,40,[.6,.62,.62],[.5,.2])}
 else{hull(m,22,4,3,[.55,.57,.6]);m.box(-2.5,3,-2,2.5,6,5,[.05,.1,.15],[.1,.8]);m.box(-1,3,-8,1,4.5,-5,dk,[.4,.7])}
 return m.build()}
