'use strict';
/* ---------- world generation ---------- */
const HN=512, WS=7000, HALF=WS/2, CELL=WS/(HN-1), ARENA=2300;
let CEIL=1100, H=new Float32Array(HN*HN), MAP='mountain', boxes=[], arches=[], trees=[], tiles=null, cars=[], bverts=null;
const TN=16, TS=200; /* city tiles */
function hAt(x,z){const gx=clamp((x+HALF)/CELL,0,HN-1.001),gz=clamp((z+HALF)/CELL,0,HN-1.001),i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*HN+i;return lerp(lerp(H[k],H[k+1],fx),lerp(H[k+HN],H[k+HN+1],fx),fz)}
function erode(h,drops){
 for(let d=0;d<drops;d++){
  let x=rnd()*(HN-3)+1,y=rnd()*(HN-3)+1,dx=0,dy=0,sp=1,wat=1,sed=0;
  for(let s=0;s<32;s++){
   const i=x|0,j=y|0,u=x-i,v=y-j,k=j*HN+i,a=h[k],b=h[k+1],c=h[k+HN],e=h[k+HN+1];
   const gx=(b-a)*(1-v)+(e-c)*v,gy=(c-a)*(1-u)+(e-b)*u,old=lerp(lerp(a,b,u),lerp(c,e,u),v);
   dx=dx*.1-gx*.9;dy=dy*.1-gy*.9;const l=Math.hypot(dx,dy);if(l<1e-6)break;dx/=l;dy/=l;x+=dx;y+=dy;
   if(x<1||y<1||x>=HN-2||y>=HN-2)break;
   const ni=x|0,nj=y|0,nu=x-ni,nv=y-nj,m=nj*HN+ni,nh=lerp(lerp(h[m],h[m+1],nu),lerp(h[m+HN],h[m+HN+1],nu),nv),dh=nh-old;
   const cap=Math.max(-dh,.4)*sp*wat*.55;let amt;
   if(sed>cap||dh>0){amt=dh>0?Math.min(dh,sed):(sed-cap)*.3;sed-=amt}
   else{amt=-Math.min((cap-sed)*.3,-dh);sed-=amt}
   h[k]+=amt*(1-u)*(1-v);h[k+1]+=amt*u*(1-v);h[k+HN]+=amt*(1-u)*v;h[k+HN+1]+=amt*u*v;
   sp=Math.sqrt(Math.max(0,sp*sp-dh*.35));wat*=.97;
  }
 }
}
const riverX=z=>420*Math.sin(z*.0016)+170*Math.sin(z*.0047+1.7);
const PLAT=[[-1150,700,330,230],[1200,-500,370,290],[-800,-1200,280,190],[950,1250,240,170]];
const PASS=[[[-1800,-250],[-520,-330]],[[520,350],[1850,480]],[[350,-1700],[900,-850]]];
function segDist(px,pz,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((px-a[0])*dx+(pz-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(px-a[0]-dx*t,pz-a[1]-dz*t)}
function genMountain(){
 for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){
  const x=i*CELL-HALF,z=j*CELL-HALF;
  const m=sstep(.28,.66,fbm(x*.00085+3,z*.00085+7,4));
  let h=18+fbm(x*.003,z*.003,4)*55+ridged(x*.0013+5,z*.0013+2)*(120+520*m);
  h+=sstep(2300,3300,Math.hypot(x,z))*260;
  for(const p of PLAT){const d=Math.hypot(x-p[0],z-p[1])+(fbm(x*.01,z*.01,3)-.5)*130;const t=1-sstep(p[2]*.82,p[2],d);h=lerp(h,p[3]+fbm(x*.02,z*.02,3)*7,t)}
  H[j*HN+i]=h;
 }
 erode(H,65000);
 for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){
  const x=i*CELL-HALF,z=j*CELL-HALF,k=j*HN+i;
  const d=Math.abs(x-riverX(z))+(vnoise(x*.02,z*.02)-.5)*35;
  H[k]=lerp(-28,H[k],sstep(55,430,d)); if(d>150)H[k]=Math.max(H[k],7);
  for(const p of PASS){const q=segDist(x,z,p[0],p[1])+(vnoise(x*.03,z*.03)-.5)*30;const floor=30+vnoise(x*.01,z*.01)*18;if(H[k]>floor)H[k]=lerp(floor,H[k],sstep(48,95,q))}
 }
 for(const z of [-900,150,1050]){const x=riverX(z),dx=riverX(z+20)-riverX(z-20);arches.push({p:[x,-10,z],yaw:Math.atan2(dx,40),R:150,r:24})}
 let n=0;for(let t=0;t<40000&&n<4500;t++){const x=(rnd()-.5)*5600,z=(rnd()-.5)*5600,h=hAt(x,z),sl=Math.abs(hAt(x+12,z)-h)+Math.abs(hAt(x,z+12)-h);
  if(h>10&&h<260&&sl<9&&fbm(x*.006,z*.006,3)>.42){trees.push(x,h-1,z,.7+rnd()*.8);n++}}
}
function genOcean(){
 const isl=[];for(let i=0;i<11;i++){const a=i/11*6.283+rnd()*.4,r=i<3?250+rnd()*450:900+rnd()*1200;isl.push([Math.cos(a)*r,Math.sin(a)*r,170+rnd()*220,140+rnd()*300])}
 for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){
  const x=i*CELL-HALF,z=j*CELL-HALF;let h=-70+fbm(x*.004,z*.004,4)*30;
  for(const p of isl){const d=Math.hypot(x-p[0],z-p[1])+(fbm(x*.008,z*.008,3)-.5)*170;const t=1-sstep(0,p[2],d);if(t>0)h=Math.max(h,-55+Math.pow(t,1.35)*(70+p[3]*(.35+ridged(x*.004,z*.004,5)*1.35)))}
  H[j*HN+i]=h;
 }
 erode(H,30000);
 let n=0;for(let t=0;t<60000&&n<1800;t++){const x=(rnd()-.5)*5600,z=(rnd()-.5)*5600,h=hAt(x,z),sl=Math.abs(hAt(x+12,z)-h)+Math.abs(hAt(x,z+12)-h);if(h>6&&h<150&&sl<11){trees.push(x,h-1,z,.6+rnd()*.7);n++}}
}
/* Wave Function Collapse: edge sockets N,E,S,W as bits 1,2,4,8 */
function wfc(n){
 const W=[9,.05,.05,1.2,.05,7,1.2,.9,.05,1.2,7,.9,1.2,.9,.9,2.4];
 const opts=[...Array(n*n)].map(()=>[...Array(16).keys()]);
 const D=[[0,-1,1,4],[1,0,2,8],[0,1,4,1],[-1,0,8,2]];
 const prop=st=>{while(st.length){const c=st.pop(),x=c%n,y=c/n|0;for(const [dx,dy,b,ob] of D){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=n||Y>=n)continue;const m=Y*n+X,has=opts[c].some(t=>t&b),no=opts[c].some(t=>!(t&b));const f=opts[m].filter(t=>(t&ob)?has:no);if(f.length<opts[m].length){opts[m]=f;st.push(m)}}}};
 for(;;){let best=-1,be=1e9;for(let i=0;i<n*n;i++){const l=opts[i].length;if(l>1){const e=l+rnd()*.5;if(e<be){be=e;best=i}}}
  if(best<0)break;let tot=opts[best].reduce((s,t)=>s+W[t],0),r=rnd()*tot,pick=opts[best][0];for(const t of opts[best]){r-=W[t];if(r<=0){pick=t;break}}opts[best]=[pick];prop([best])}
 return opts.map(o=>o[0]??0);
}
function genCity(){
 H.fill(1);tiles=wfc(TN);const bv=[];
 const quad=(a,b,c,d,n,w,h,seed,st)=>{for(const [p,u,v] of [[a,0,0],[b,w,0],[c,w,h],[a,0,0],[c,w,h],[d,0,h]])bv.push(...p,...n,u,v,seed,st)};
 const box=(x0,y0,z0,x1,y1,z1,seed,st)=>{boxes.push([x0,y0,z0,x1,y1,z1]);const w=x1-x0,d=z1-z0,h=y1-y0;
  quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],w,h,seed,st);quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],w,h,seed,st);
  quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],d,h,seed,st);quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],d,h,seed,st);
  quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],w,d,seed,9);quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0],w,d,seed,9)};
 for(let j=0;j<TN;j++)for(let i=0;i<TN;i++){
  const cx=(i-TN/2+.5)*TS,cz=(j-TN/2+.5)*TS,t=tiles[j*TN+i],seed=rnd()*97;
  if(i%4==2&&j%4==1){ /* fly-through tower, evenly spaced */
   const along=(t&5)&&!(t&10)?1:(j/4|0)%2, ow=58, oy=40+rnd()*50, oh=100, top=oy+oh+200+rnd()*220, T=38;
   const B=(a0,a1,y0,y1,s)=>along?box(cx+a0,y0,cz-T,cx+a1,y1,cz+T,seed,s):box(cx-T,y0,cz+a0,cx+T,y1,cz+a1,seed,s);
   B(-ow-30,-ow,0,oy+oh,3);B(ow,ow+30,0,oy+oh,3);B(-ow-30,ow+30,oy+oh,top,3);B(-ow,ow,0,oy,3);continue}
  if(t&&t!==0){if(rnd()<.3){} continue}
  const n=rnd()<.45?1:2;
  for(let a=0;a<n;a++)for(let b=0;b<n;b++){
   if(n>1&&rnd()<.3)continue;const cw=140/n,x=cx-70+a*cw+cw/2,z=cz-70+b*cw+cw/2,w=cw*(.55+rnd()*.25),d=cw*(.55+rnd()*.25),h=170+Math.pow(rnd(),1.5)*430,st=rnd()*3|0;
   box(x-w/2,0,z-d/2,x+w/2,h*.75,z+d/2,seed+a*7+b,st);box(x-w*.36,h*.75,z-d*.36,x+w*.36,h,z+d*.36,seed+a*3+b+1,st);
  }
 }
 /* extra mid-rise on the sidewalks of road tiles keeps the skyline dense */
 for(let j=0;j<TN;j++)for(let i=0;i<TN;i++){const t=tiles[j*TN+i];if(!t||(i%4==2&&j%4==1))continue;const cx=(i-TN/2+.5)*TS,cz=(j-TN/2+.5)*TS;
  for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]])if(rnd()<.55){const x=cx+sx*65,z=cz+sz*65,w=18+rnd()*14,h=80+Math.pow(rnd(),2)*300;box(x-w,0,z-w,x+w,h,z+w,rnd()*97,rnd()*3|0)}}
 bverts=new Float32Array(bv);
 const D=[[0,-1,1],[1,0,2],[0,1,4],[-1,0,8]];
 const roads=tiles.map((t,i)=>t?i:-1).filter(i=>i>=0);
 for(let c=0;c<900;c++){const k=roads[rnd()*roads.length|0],ds=[0,1,2,3].filter(d=>tiles[k]&D[d][2]);cars.push({i:k%TN,j:k/TN|0,d:ds[rnd()*ds.length|0],t:rnd(),v:18+rnd()*22,c:rnd(),s:rnd()<.12?2.3:1.6})}
}
function updateCars(dt){
 const D=[[0,-1,1],[1,0,2],[0,1,4],[-1,0,8]];
 for(const c of cars){c.t+=c.v*dt/(TS/2);
  while(c.t>=1){c.t-=2;let i=c.i+D[c.d][0],j=c.j+D[c.d][1];
   if(i<0||j<0||i>=TN||j>=TN||!tiles[j*TN+i]){c.d=(c.d+2)%4;i=c.i+D[c.d][0];j=c.j+D[c.d][1];if(i<0||j<0||i>=TN||j>=TN){i=c.i;j=c.j}}
   c.i=i;c.j=j;const t=tiles[j*TN+i];let ds=[0,1,2,3].filter(d=>(t&D[d][2])&&d!==(c.d+2)%4);if(!ds.length)ds=[(c.d+2)%4];c.nd=ds.includes(c.d)&&rnd()<.7?c.d:ds[rnd()*ds.length|0]}
  if(c.t>=0&&c.nd!==undefined){c.d=c.nd;c.nd=undefined}
  const d=D[c.d];c.x=(c.i-TN/2+.5)*TS+d[0]*c.t*TS/2-d[1]*9;c.z=(c.j-TN/2+.5)*TS+d[1]*c.t*TS/2+d[0]*9;c.yaw=Math.atan2(-d[0],-d[1]);
 }
}
function solidAt(p,rad){
 if(p[1]-rad<Math.max(hAt(p[0],p[2]),MAP==='city'?0:0))return 'ground';
 for(const b of boxes)if(p[0]>b[0]-rad&&p[0]<b[3]+rad&&p[2]>b[2]-rad&&p[2]<b[5]+rad&&p[1]>b[1]-rad&&p[1]<b[4]+rad)return b;
 for(const a of arches){const dx=p[0]-a.p[0],dz=p[2]-a.p[2],c=Math.cos(a.yaw),s=Math.sin(a.yaw),x=dx*c-dz*s,z=dx*s+dz*c,y=p[1]-a.p[1];if(Math.abs(z)<a.r+rad&&Math.abs(Math.hypot(x,y)-a.R)<a.r+rad)return a}
 return null;
}
function lineOfSight(a,b){
 const d=sub(b,a),L=len(d),n=Math.ceil(L/30);
 for(let i=1;i<n;i++){const t=i/n;if(a[1]+d[1]*t<hAt(a[0]+d[0]*t,a[2]+d[2]*t))return false}
 for(const bx of boxes){let t0=0,t1=1,ok=true;for(let k=0;k<3;k++){if(Math.abs(d[k])<1e-6){if(a[k]<bx[k]||a[k]>bx[k+3]){ok=false;break}continue}let u=(bx[k]-a[k])/d[k],v=(bx[k+3]-a[k])/d[k];if(u>v){const w=u;u=v;v=w}t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1){ok=false;break}}if(ok)return false}
 return true;
}
