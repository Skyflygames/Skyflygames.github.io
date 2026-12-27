'use strict';
/* ---------- resources ---------- */
let ntData,treeBuf,treeData,G={},scene,copy,cloud,mask,rays,ana,ana2,RW=0,RH=0,scale=1,env,hTex,ntTex,tileTex,treeVAO,treeN=0,carVAO,carBuf,carData,archVAO,bldVAO,waterTex;
function detailTex(){const N=256,d=new Uint8Array(N*N*4);const f=(x,y,b,o)=>{let a=.5,s=0,p=b;for(let i=0;i<o;i++){s+=a*vnoise(x/N*p+i*7,y/N*p+i*3,p);p*=2;a*=.5}return s/(1-Math.pow(.5,o))};
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=(y*N+x)*4;d[k]=f(x,y,16,4)*255;d[k+1]=Math.pow(1-Math.abs(f(x,y,8,5)*2-1),2)*255;d[k+2]=f(x,y,64,2)*255;d[k+3]=f(x,y,4,5)*255}
 const t=tex(N,N,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,d,gl.LINEAR,gl.REPEAT);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t}
function noise3D(){const N=32,d=new Uint8Array(N*N*N);const h=(x,y,z,p)=>hash2((x%p)+(z%p)*57,(y%p)+(z%p)*131);
 const vn=(x,y,z,p)=>{const i=x|0,j=y|0,k=z|0,u=x-i,v=y-j,w=z-k,L=(c)=>lerp(lerp(h(i,j,c,p),h(i+1,j,c,p),u),lerp(h(i,j+1,c,p),h(i+1,j+1,c,p),u),v);return lerp(L(k),L(k+1),w)};
 for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++)d[z*N*N+y*N+x]=clamp((vn(x/8,y/8,z/8,4)*.6+vn(x/4,y/4,z/4,8)*.28+vn(x/2,y/2,z/2,16)*.12-.5)*1.5+.5,0,1)*255;
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,N,N,N,0,gl.RED,gl.UNSIGNED_BYTE,d);for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,w,gl.REPEAT);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t}
/* made-up adverts, drawn once into one texture: 2 across, 4 down */
function adTex(){const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');
 [['FIZZ POP','ICE COLD SODA','#d5102f','#fff'],['$1 SLICE','TONY\'S PIZZA','#ffcf1a','#8a1200'],['NOVA 9','THE PHONE THAT FLIES','#090a2a','#4df0ff'],['MOONLIGHT','THE MUSICAL','#4b1178','#ffd84a'],
  ['BAGEL BOSS','OPEN ALL NIGHT','#0a7a4b','#fff6d8'],['SKYFALL','JOIN THE SQUADRON','#06101c','#ffb23e'],['KICKS!','RUN THE CITY','#ff5a00','#101010'],['NOODLE HOUSE','HOT AND FAST','#e8177d','#fff']].forEach(([a,b,bg,fg],i)=>{
  const X=(i%2)*512,Y=(i/2|0)*256;x.fillStyle=bg;x.fillRect(X,Y,512,256);x.strokeStyle=fg;x.lineWidth=12;x.strokeRect(X+18,Y+18,476,220);x.fillStyle=fg;x.textAlign='center';
  x.font='900 84px "Arial Black",Impact,sans-serif';x.fillText(a,X+256,Y+138,440);x.font='bold 36px sans-serif';x.fillText(b,X+256,Y+198,440)});
 const t=tex(1024,1024,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t}
const updateMesh=(m,data,a,b)=>{gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.bufferSubData(gl.ARRAY_BUFFER,a*4,data instanceof Float32Array?data.subarray(a,b):new Float32Array(data.slice(a,b)))};
/* dig a bowl with a raised rim, scorch it, and knock out the trees */
function crater(x,z){const R=48,water=MAP!=='city'&&hAt(x,z)<0;if(water)return;
 craters.push([x,z,R]);if(craters.length>24)craters.shift();
 const depth=MAP==='city'?4:17,i0=clamp((x-R*1.5+HALF)/CELL|0,1,HN-2),i1=clamp(Math.ceil((x+R*1.5+HALF)/CELL),1,HN-2),j0=clamp((z-R*1.5+HALF)/CELL|0,1,HN-2),j1=clamp(Math.ceil((z+R*1.5+HALF)/CELL),1,HN-2);
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=Math.hypot(i*CELL-HALF-x,j*CELL-HALF-z)/R;H[j*HN+i]+=d<1?-depth*(1-d*d)+depth*.3*d*d*d*d:depth*.3*Math.max(0,1-(d-1)*2.5)}
 const w=i1-i0+1,h=j1-j0+1,hd=new Float32Array(w*h),nd=new Uint8Array(w*h*4);
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*HN+i,m=(j-j0)*w+i-i0,n=norm([H[k-1]-H[k+1],2*CELL,H[k-HN]-H[k+HN]]),d=Math.hypot(i*CELL-HALF-x,j*CELL-HALF-z)/R;
  hd[m]=H[k];ntData.set([n[0]*127+128,n[1]*127+128,n[2]*127+128,d<1?ntData[k*4+3]*(.35+.65*d):ntData[k*4+3]],k*4);nd.set(ntData.subarray(k*4,k*4+4),m*4)}
 gl.bindTexture(gl.TEXTURE_2D,hTex);gl.texSubImage2D(gl.TEXTURE_2D,0,i0,j0,w,h,gl.RED,gl.FLOAT,hd);
 gl.bindTexture(gl.TEXTURE_2D,ntTex);gl.texSubImage2D(gl.TEXTURE_2D,0,i0,j0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,nd);
 if(treeN){gl.bindBuffer(gl.ARRAY_BUFFER,treeBuf);for(let t=0;t<treeN;t++)if(Math.hypot(trees[t*4]-x,trees[t*4+2]-z)<R){treeData[t*6+3]=0;gl.bufferSubData(gl.ARRAY_BUFFER,t*24,treeData.subarray(t*6,t*6+6))}}}
const freeMesh=m=>{if(m){gl.deleteVertexArray(m.v);gl.deleteBuffer(m.b)}};
function ringMesh(){const m=MB(),S=28,T=8,P=(i,j)=>{const a=i/S*6.2832,b=j/T*6.2832,r=26+Math.cos(b)*3;return [Math.cos(a)*r,Math.sin(a)*r,Math.sin(b)*3]};for(let i=0;i<S;i++)for(let j=0;j<T;j++)m.quad(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1),[.6,.6,.6],[.4,.2]);return m.build()}
/* Tessendorf ocean: Phillips spectrum + inverse FFT */
const ON=64,OL=260,sea={};
function fft(re,im,off,stride){for(let i=1,j=0;i<ON;i++){let b=ON>>1;for(;j&b;b>>=1)j^=b;j|=b;if(i<j){const a=off+i*stride,c=off+j*stride;let t=re[a];re[a]=re[c];re[c]=t;t=im[a];im[a]=im[c];im[c]=t}}
 for(let l=2;l<=ON;l*=2){const h=l/2,st=ON/l;for(let i=0;i<ON;i+=l)for(let k=0;k<h;k++){const c=sea.cos[k*st],s=sea.sin[k*st],a=off+(i+k)*stride,b=a+h*stride,x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
function seaInit(){const n=ON*ON;for(const k of ['hr','hi','cr','ci','w','kx','kz','ar','ai','br','bi'])sea[k]=new Float32Array(n);sea.out=new Float32Array(n*4);sea.cos=[...Array(32)].map((_,k)=>Math.cos(6.283185*k/ON));sea.sin=[...Array(32)].map((_,k)=>Math.sin(6.283185*k/ON));sea.norm=1;
 const Lw=14*14/9.81,gs=()=>Math.sqrt(-2*Math.log(Math.random()+1e-9))*Math.cos(6.283*Math.random());
 for(let j=0;j<ON;j++)for(let i=0;i<ON;i++){const k=j*ON+i,kx=6.283185*(i<32?i:i-ON)/OL,kz=6.283185*(j<32?j:j-ON)/OL,q=Math.hypot(kx,kz);sea.kx[k]=kx;sea.kz[k]=kz;sea.w[k]=Math.sqrt(9.81*q);
  if(q<1e-6)continue;const al=(kx*.8+kz*.6)/q,ph=Math.exp(-1/(q*Lw)**2)/q**4*(al*al*.9+.1)*Math.exp(-q*q*2)*(al<0?.3:1),a=Math.sqrt(ph/2);sea.hr[k]=gs()*a;sea.hi[k]=gs()*a}
 for(let j=0;j<ON;j++)for(let i=0;i<ON;i++){const k=j*ON+i,m=((ON-j)%ON)*ON+(ON-i)%ON;sea.cr[k]=sea.hr[m];sea.ci[k]=-sea.hi[m]}
 seaStep(0,true);let s=0;for(let i=0;i<n;i++)s+=sea.ar[i]**2;sea.norm=.8/Math.sqrt(s/n);
 waterTex=tex(ON,ON,gl.RGBA16F,gl.RGBA,gl.FLOAT,null,gl.LINEAR,gl.REPEAT)}
function seaStep(t,probe){const {ar,ai,br,bi}=sea;
 for(let k=0;k<ON*ON;k++){const c=Math.cos(sea.w[k]*t),s=Math.sin(sea.w[k]*t),r=sea.hr[k]*c-sea.hi[k]*s+sea.cr[k]*c+sea.ci[k]*s,i=sea.hr[k]*s+sea.hi[k]*c-sea.cr[k]*s+sea.ci[k]*c,kx=sea.kx[k],kz=sea.kz[k];ar[k]=r;ai[k]=i;br[k]=-i*kx-r*kz;bi[k]=r*kx-i*kz}
 for(const [re,im] of [[ar,ai],[br,bi]]){for(let j=0;j<ON;j++)fft(re,im,j*ON,1);for(let i=0;i<ON;i++)fft(re,im,i,ON)}
 if(probe)return;const o=sea.out,n=sea.norm;for(let k=0;k<ON*ON;k++){o[k*4]=ar[k]*n;o[k*4+1]=br[k]*n;o[k*4+2]=bi[k]*n}
 gl.bindTexture(gl.TEXTURE_2D,waterTex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,ON,ON,gl.RGBA,gl.FLOAT,o)}
function makeEnv(){
 if(env)gl.deleteTexture(env);env=gl.createTexture();gl.bindTexture(gl.TEXTURE_CUBE_MAP,env);const S=96;
 for(let i=0;i<6;i++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,floatOK?gl.RGBA16F:gl.RGBA8,S,S,0,gl.RGBA,floatOK?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
 const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,S,S);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(skyGen.p);gl.uniform3fv(skyGen.u.uSun,G.sun);gl.bindVertexArray(G.empty);
 for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,env,0);gl.uniform1i(skyGen.u.uFace,i);gl.drawArrays(gl.TRIANGLES,0,3)}
 gl.deleteFramebuffer(f);gl.bindTexture(gl.TEXTURE_CUBE_MAP,env);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR)}
function terrainTextures(){
 for(const t of [hTex,ntTex,tileTex])if(t)gl.deleteTexture(t);
 hTex=tex(HN,HN,gl.R16F,gl.RED,gl.FLOAT,H);
 const d=new Uint8Array(HN*HN*4),S=G.sun,hl=Math.hypot(S[0],S[2]),sx=S[0]/hl,sz=S[2]/hl,rise=S[1]/hl;
 for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){const k=j*HN+i,n=norm([H[j*HN+Math.max(i-1,0)]-H[j*HN+Math.min(i+1,HN-1)],2*CELL,H[Math.max(j-1,0)*HN+i]-H[Math.min(j+1,HN-1)*HN+i]]);
  let sh=1;if(MAP!=='city'){const x=i*CELL-HALF,z=j*CELL-HALF;for(let s=1;s<26;s++){const t=s*s*1.4+8,m=H[k]+rise*t+4-hAt(x+sx*t,z+sz*t);if(m<0){sh=Math.max(0,1+m/14);if(!sh)break}}}
  d[k*4]=n[0]*127+128;d[k*4+1]=n[1]*127+128;d[k*4+2]=n[2]*127+128;d[k*4+3]=sh*255}
 ntData=d;ntTex=tex(HN,HN,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,d);
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);tileTex=tex(TN,TN,gl.R8,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(tiles||TN*TN),gl.NEAREST)}
function instanced(mesh,data,usage){const b=gl.createBuffer();gl.bindVertexArray(mesh.v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,usage);for(const [loc,n,o] of [[4,4,0],[5,2,4]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,24,o*4);gl.vertexAttribDivisor(loc,1)}gl.bindVertexArray(null);return b}
function initGfx(){
 G.empty=gl.createVertexArray();
 const grid=[],idx=[];for(let j=0;j<=64;j++)for(let i=0;i<=64;i++)grid.push(i-32,j-32);for(let j=0;j<64;j++)for(let i=0;i<64;i++){const a=j*65+i;idx.push(a,a+65,a+1,a+1,a+65,a+66)}
 const mk=(g)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);gl.bindVertexArray(null);return v};
 G.grid=mk(grid);G.wgrid=mk(grid.map(v=>v+32));G.nIdx=idx.length;
 G.det=detailTex();G.ads=adTex();G.ring=ringMesh();G.n3=noise3D();G.planes=PLANES.map(planeMesh);G.boats=[0,1,2,3].map(boatMesh);seaInit();
 G.heli=heliMesh();G.rotor=rotorMesh();G.police=policeMesh();{const B=BORDER,y0=-60,y1=1300,v=[];for(const [a,b] of [[[-B,-B],[B,-B]],[[B,-B],[B,B]],[[B,B],[-B,B]],[[-B,B],[-B,-B]]])for(const [p,y] of [[a,y0],[b,y0],[b,y1],[a,y0],[b,y1],[a,y1]])v.push(p[0],y,p[1]);G.wall=vao(new Float32Array(v),[[0,3]],3)}
 G.fxData=new Float32Array(6*9*5000);G.fx=vao(G.fxData,[[0,3],[1,2],[2,4]],9);
 const c=MB();c.box(-9,-9,-5,9,9,9,[0,0,0]);G.cube=c.build();
}
function loadMap(name,seed){
 MAP=name;H=new Float32Array(HN*HN);boxes=[];parts3={};craters=[];falling=[];scars=[];signs=[];rings=[];arches=[];trees=[];cars=[];tiles=null;srand(seed??(Math.random()*1e9|0));
 ({mountain:genMountain,city:genCity,ocean:genOcean})[name]();
 G.sun=norm(name==='city'?[.45,.36,-.82]:name==='ocean'?[.3,.2,-.93]:[.42,.27,-.87]);
  /* city: the ceiling sits just above the tallest roof */
 CEIL=name==='city'?Math.max(...boxes.map(b=>b[4]))+30:1100;
 placeRings();
 for(const m of [treeVAO,bldVAO,carVAO,archVAO,G.signs])freeMesh(m);treeVAO=bldVAO=carVAO=archVAO=G.signs=null;if(carBuf){gl.deleteBuffer(carBuf);carBuf=null}if(treeBuf){gl.deleteBuffer(treeBuf);treeBuf=null}
 makeEnv();terrainTextures();
 const td=new Float32Array(trees.length/4*6);for(let i=0;i<trees.length/4;i++){td.set(trees.slice(i*4,i*4+4),i*6);td[i*6+4]=hash2(i,3)*6.28}
 treeN=trees.length/4;if(treeN){treeVAO=treeMesh();treeData=td;treeBuf=instanced(treeVAO,td,gl.DYNAMIC_DRAW)}
 if(name==='city'){bldVAO=vao(bverts,[[0,3],[1,3],[2,2],[3,2]],10);G.signs=vao(new Float32Array(signs),[[0,3],[1,3],[2,2],[3,2]],10);carVAO=carMesh();carData=new Float32Array(cars.length*6);carBuf=instanced(carVAO,carData,gl.DYNAMIC_DRAW);updateCars(0)}
 archVAO=arches.length?archMesh(arches[0].R,arches[0].r):null;
}
/* ---------- rendering ---------- */
/* always play sideways: auto-rotate when the frame is upright, or whatever the Rotate button chose */
let turn=null,locked=false;
const curTurn=()=>$('root').classList.contains('rot')?90:$('root').classList.contains('rot2')?-90:0;
function orient(){const t=!locked&&turn!==null?turn:innerHeight>innerWidth?90:0;$('root').classList.toggle('rot',t===90);$('root').classList.toggle('rot2',t===-90)}
for(const b of document.querySelectorAll('[data-turn]'))b.onclick=()=>{const c=curTurn();turn=c===0?90:c===90?-90:0;locked=false;inp.x=inp.y=0;inp.mg=false;resize()};
async function goWide(){try{if(!matchMedia('(pointer:coarse)').matches||document.fullscreenElement)return;const d=document.documentElement;await (d.requestFullscreen||d.webkitRequestFullscreen).call(d,{navigationUI:'hide'});await screen.orientation.lock('landscape');locked=true;resize()}catch(e){}}
addEventListener('pointerup',goWide);
function resize(){
 orient();const root=$('root');
 const w=root.clientWidth,h=root.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 const hc=$('hud');hc.width=w*dpr;hc.height=h*dpr;G.dpr=dpr;G.W=w;G.H=h;
 const k=Math.min(dpr,600/h,1300/w)*scale;RW=Math.max(2,w*k|0);RH=Math.max(2,h*k|0);cv.width=RW;cv.height=RH;
 for(const f of [scene,copy,cloud,mask,rays,ana,ana2])if(f){gl.deleteFramebuffer(f.f);gl.deleteTexture(f.c);if(f.d)gl.deleteTexture(f.d)}
 scene=fbo(RW,RH,true);copy=fbo(RW,RH,true);cloud=fbo(RW*.45|0||1,RH*.45|0||1);const q=[RW/4|0||1,RH/4|0||1];mask=fbo(...q);rays=fbo(...q);ana=fbo(...q);ana2=fbo(...q);
}
function common(pr,unit=7){gl.useProgram(pr.p);const u=pr.u;bind(unit,env,gl.TEXTURE_CUBE_MAP);gl.uniform1i(u.uEnv,unit);gl.uniform3fv(u.uSun,G.sun);gl.uniform3fv(u.uCam,camP);gl.uniform1f(u.uFog,MAP==='city'?.00008:.000075);if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,VP);if(u.uInv)gl.uniformMatrix4fv(u.uInv,false,IVP);return u}
function pass(pr,target,texs,set){gl.bindFramebuffer(gl.FRAMEBUFFER,target?target.f:null);gl.viewport(0,0,target?target.w:RW,target?target.h:RH);gl.useProgram(pr.p);texs.forEach(([n,t],i)=>{bind(i,t);gl.uniform1i(pr.u[n],i)});if(set)set(pr.u);gl.bindVertexArray(G.empty);gl.drawArrays(gl.TRIANGLES,0,3)}
const I4=model([0,0,0],[0,0,0,1]);
let fxN=0;
function fxV(p,u,v,c){const d=G.fxData,k=fxN++*9;d[k]=p[0];d[k+1]=p[1];d[k+2]=p[2];d[k+3]=u;d[k+4]=v;d[k+5]=c[0];d[k+6]=c[1];d[k+7]=c[2];d[k+8]=c[3]}
function fxQ(a,b,c,d,ua,ub,uc,ud,col,col2=col){if(fxN>29990)return;fxV(a,...ua,col);fxV(b,...ub,col);fxV(c,...uc,col2);fxV(a,...ua,col);fxV(c,...uc,col2);fxV(d,...ud,col2)}
function ribbon(a,b,w,c,c2=c){const s=mul(norm(cross(sub(b,a),sub(camP,a))),w);fxQ(sub(a,s),add(a,s),add(b,s),sub(b,s),[-1,0],[1,0],[1,0],[-1,0],c,c2)}
function fxFlush(){if(!fxN)return;gl.bindVertexArray(G.fx.v);gl.bindBuffer(gl.ARRAY_BUFFER,G.fx.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,G.fxData,0,fxN*9);gl.drawArrays(gl.TRIANGLES,0,fxN);fxN=0}
function drawMesh(u,mesh,p,q,tint=[1,1,1],s=1,glow=0){gl.uniformMatrix4fv(u.uModel,false,model(p,q,s));gl.uniform3fv(u.uTint,tint);gl.uniform1f(u.uGlow,glow);gl.bindVertexArray(mesh.v);gl.drawArrays(gl.TRIANGLES,0,mesh.n)}
function render(){
 const f=qRot(camQ,[0,0,-1]),fov=(chase?64:70)*Math.PI/180+(P.spd>250?.12*sstep(250,340,P.spd):0);
 const proj=persp(fov,RW/RH,2,16000);VP=mmul(proj,viewMat(camP,camQ));IVP=minv(VP);
 const water=MAP!=='city',amp=MAP==='ocean'?1.5:.22;
 if(water&&(G.fr=(G.fr|0)+1)%2)seaStep(time);
 gl.bindFramebuffer(gl.FRAMEBUFFER,scene.f);gl.viewport(0,0,RW,RH);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
 common(skyP);gl.bindVertexArray(G.empty);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 /* clipmap rings */
 let u=common(terP);bind(0,hTex);bind(1,ntTex);bind(2,G.det);bind(3,tileTex);gl.uniform1i(u.uH,0);gl.uniform1i(u.uNT,1);gl.uniform1i(u.uDet,2);gl.uniform1i(u.uTiles,3);gl.uniform1i(u.uMap,MAP==='mountain'?0:MAP==='city'?1:2);gl.uniform2f(u.uCamXZ,camP[0],camP[2]);gl.bindVertexArray(G.grid);const cr=new Float32Array(96);craters.forEach((c,i)=>cr.set([c[0],c[1],c[2],1],i*4));gl.uniform4fv(u.uCr,cr);
 let hole=[1,1,-1,-1];for(let l=0;l<6;l++){const sp=4*(1<<l),ox=Math.floor(camP[0]/(sp*2))*sp*2,oz=Math.floor(camP[2]/(sp*2))*sp*2;gl.uniform2f(u.uOrigin,ox,oz);gl.uniform1f(u.uSp,sp);gl.uniform4fv(u.uHole,hole);gl.drawElements(gl.TRIANGLES,G.nIdx,gl.UNSIGNED_SHORT,0);const e=32*sp-.05;hole=[ox-e,oz-e,ox+e,oz+e]}
 if(MAP==='city'){common(bldP);gl.bindVertexArray(bldVAO.v);gl.drawArrays(gl.TRIANGLES,0,bldVAO.n);const s=common(sgnP);bind(0,G.ads);gl.uniform1i(s.uAd,0);gl.uniform1f(s.uTime,time);gl.bindVertexArray(G.signs.v);gl.drawArrays(gl.TRIANGLES,0,G.signs.n)}
 u=common(meshP);gl.vertexAttrib4f(4,0,0,0,1);gl.vertexAttrib2f(5,0,0);
 if(treeN){gl.uniformMatrix4fv(u.uModel,false,I4);gl.uniform3f(u.uTint,1,1,1);gl.uniform1f(u.uGlow,0);gl.bindVertexArray(treeVAO.v);gl.drawArraysInstanced(gl.TRIANGLES,0,treeVAO.n,treeN)}
 if(MAP==='city'){cars.forEach((c,i)=>{const k=i*6;carData[k]=c.x;carData[k+1]=1.1;carData[k+2]=c.z;carData[k+3]=c.s;carData[k+4]=c.yaw;carData[k+5]=c.c});gl.bindVertexArray(carVAO.v);gl.bindBuffer(gl.ARRAY_BUFFER,carBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,carData);gl.uniformMatrix4fv(u.uModel,false,I4);gl.uniform3f(u.uTint,1,1,1);gl.uniform1f(u.uGlow,0);gl.drawArraysInstanced(gl.TRIANGLES,0,carVAO.n,cars.length)}
 for(const a of arches)drawMesh(u,archVAO,a.p,qAxis([0,1,0],a.yaw));
 for(const r of rings)if(r.wait<=0)drawMesh(u,G.ring,r.p,qAxis([0,1,0],r.yaw),POWERS[r.kind].col,1+Math.sin(time*3+r.yaw)*.04,1.4);
 for(const b of boats)if(b.sink<14){const yq=qAxis([0,1,0],b.yaw||0);if(b.type===4){drawMesh(u,G.heli,b.p,yq,[1,1,1],1.3);drawMesh(u,G.rotor,b.p,qAxis([0,1,0],time*23),[1,1,1],1.3)}else if(b.type===5)drawMesh(u,G.police,b.p.map((v,i)=>i===1?1:v),yq,[1,1,1],1.9);else drawMesh(u,G.boats[b.type],b.p,qMul(yq,qMul(qAxis([1,0,0],b.sink*.035),qAxis([0,0,1],b.sink*.06))))}
 if(die&&!P.alive&&!die.done)drawMesh(u,G.planes[die.type],sub(die.at,mul(die.dir,(.5-die.t)*150+6)),die.q,[1.1,1.1,1.1]);
 for(const j of jets)if(j.alive&&(j!==P||chase))drawMesh(u,G.planes[j.type],j.p,j.q);
 if(water){
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,scene.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,copy.f);gl.blitFramebuffer(0,0,RW,RH,0,0,RW,RH,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,scene.f);
  u=common(watP);bind(0,waterTex);bind(1,copy.c);bind(2,copy.d);bind(3,hTex);bind(4,G.det);['uW','uSC','uSD','uH','uDet'].forEach((n,i)=>gl.uniform1i(u[n],i));gl.uniform1f(u.uAmp,amp);gl.uniform1f(u.uTime,time);gl.uniform2f(u.uRes,RW,RH);gl.uniform2f(u.uOrigin,Math.floor(camP[0]/10)*10,Math.floor(camP[2]/10)*10);gl.uniform1f(u.uSp,10);gl.bindVertexArray(G.wgrid);gl.drawElements(gl.TRIANGLES,G.nIdx,gl.UNSIGNED_SHORT,0)}
 /* volumetric clouds, low resolution */
 gl.disable(gl.DEPTH_TEST);u=common(cldP);bind(0,scene.d);gl.uniform1i(u.uSD,0);bind(1,G.n3,gl.TEXTURE_3D);gl.uniform1i(u.uN,1);gl.uniform1f(u.uTime,time);gl.uniform1f(u.uCover,MAP==='ocean'?.5:.56);gl.bindFramebuffer(gl.FRAMEBUFFER,cloud.f);gl.viewport(0,0,cloud.w,cloud.h);gl.bindVertexArray(G.empty);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.SRC_ALPHA);pass(blitP,scene,[['uT',cloud.c]]);
 /* transparent effects */
 gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const R=qRot(camQ,[1,0,0]),U=qRot(camQ,[0,1,0]);
 gl.useProgram(wallP.p);gl.uniformMatrix4fv(wallP.u.uVP,false,VP);gl.uniform3fv(wallP.u.uCam,camP);gl.uniform1f(wallP.u.uTime,time);gl.bindVertexArray(G.wall.v);gl.drawArrays(gl.TRIANGLES,0,G.wall.n);
 /* vapor cones: fast + humid (low altitude) */
 gl.useProgram(vapP.p);bind(0,G.n3,gl.TEXTURE_3D);gl.uniform1i(vapP.u.uN,0);gl.uniformMatrix4fv(vapP.u.uVP,false,VP);gl.uniform3fv(vapP.u.uCam,camP);gl.uniform1f(vapP.u.uTime,time);gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);
 for(const j of jets){const k=j.alive?sstep(215,290,j.spd)*sstep(700,200,j.p[1])*(MAP==='ocean'?1:.85):0;if(k>.02&&(j!==P||chase)&&len(sub(j.p,camP))<700){gl.uniformMatrix4fv(vapP.u.uModel,false,model(j.p,j.q));gl.uniform1f(vapP.u.uK,k);gl.bindVertexArray(G.cube.v);gl.drawArrays(gl.TRIANGLES,0,G.cube.n)}}
 gl.disable(gl.CULL_FACE);
 /* exhaust flames with shock diamonds */
 gl.useProgram(jetP.p);gl.uniformMatrix4fv(jetP.u.uVP,false,VP);gl.uniform1f(jetP.u.uTime,time);
 for(const j of jets){if(!j.alive||(j===P&&!chase))continue;const s=PLANES[j.type],ab=sstep(190,280,j.spd),L=4+ab*17,fw=fwdOf(j);
  for(const x of s.eng>1?[-.75,.75]:[0]){const a=add(j.p,qRot(j.q,[x,0,8.1])),b=sub(a,mul(fw,L)),sd=mul(norm(cross(sub(b,a),sub(camP,a))),.6+ab*.35),c=[1,1,1,.35+ab*.65];fxQ(sub(a,sd),add(a,sd),add(b,sd),sub(b,sd),[-1,0],[1,0],[1,1],[-1,1],c)}}
 fxFlush();
 gl.useProgram(fxP.p);gl.uniformMatrix4fv(fxP.u.uVP,false,VP);
 const quadAt=(p,s,c)=>{const r=mul(R,s),up=mul(U,s);fxQ(sub(sub(p,r),up),sub(add(p,r),up),add(add(p,r),up),add(sub(p,r),up),[-1,-1],[1,-1],[1,1],[-1,1],c)};
 for(const p of parts){const k=p.life/p.max,a=Math.min(1,k*2);quadAt(p.p,p.size,[p.col[0]*a,p.col[1]*a,p.col[2]*a,p.col[3]*a])}
 for(const b of boats)if(b.alive&&b.type>3)quadAt(add(b.p,[0,b.type===4?-3:8,0]),b.type===4?3:5,(time*4+b.p[0]*.01|0)%2?[2.5,.1,.1,0]:[.1,.4,3,0]);
 for(const s of shots){if(s.tracer){ribbon(s.from,s.p,.5,[3,2.6,1.6,0]);continue}if(s.flare)quadAt(s.p,3.5,[4,2.2,1,0]);else if(!s.rocket)ribbon(sub(s.p,mul(s.v,s.shell?.03:.022)),s.p,s.shell?1.6:.55,[3.5,2.6,.8,0]);else ribbon(sub(s.p,mul(norm(s.v),7)),s.p,.7,[.8,.8,.82,1])}
 for(const j of jets){if(!j.alive)continue;const s=PLANES[j.type];
  if(j!==P||chase)for(const x of s.eng>1?[-.75,.75]:[0])quadAt(add(j.p,qRot(j.q,[x,0,8.5])),1.3+sstep(190,280,j.spd),[1.8,.8,.3,0]);
  for(let i=1;i<j.trail.length-1;i++){if(j===P&&!chase&&i<4)continue;const a=j.trail[i],b=j.trail[i+1],k1=a[2]*(1-i/26)*.5,k2=b[2]*(1-(i+1)/26)*.5;if(k1<.03)continue;for(const e of [0,1])if(len(sub(a[e],b[e]))<60)ribbon(a[e],b[e],.35+i*.05,[k1,k1,k1*1.05,k1],[k2,k2,k2*1.05,k2])}}
 fxFlush();gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 /* god rays + anamorphic lens */
 const sc=[G.sun[0]*1e4+camP[0],G.sun[1]*1e4+camP[1],G.sun[2]*1e4+camP[2]],c=clip(sc),sp=c[3]>0?[c[0]/c[3]*.5+.5,c[1]/c[3]*.5+.5]:[.5,2],rk=sstep(.15,.75,dot(f,G.sun));
 pass(maskP,mask,[['uSC',scene.c],['uSD',scene.d]],u=>{gl.uniform2fv(u.uSP,sp);gl.uniform1f(u.uAsp,RW/RH)});
 pass(rayP,rays,[['uT',mask.c]],u=>gl.uniform2fv(u.uSP,sp));
 pass(anaP,ana,[['uT',scene.c]],u=>{gl.uniform1f(u.uStep,2.5/ana.w);gl.uniform1f(u.uTh,floatOK?1.5:.92)});
 pass(anaP,ana2,[['uT',ana.c]],u=>{gl.uniform1f(u.uStep,9/ana.w);gl.uniform1f(u.uTh,0)});
 pass(postP,null,[['uSC',scene.c],['uRay',rays.c],['uAna',ana2.c]],u=>{gl.uniform1f(u.uRayK,rk);gl.uniform1f(u.uHurt,P.alive?hurt:.25);gl.uniform1f(u.uVap,P.alive?sstep(230,320,P.spd):0);gl.uniform1f(u.uTime,time)});
}
const clip=p=>[0,1,2,3].map(r=>VP[r]*p[0]+VP[4+r]*p[1]+VP[8+r]*p[2]+VP[12+r]);
/* ---------- HUD ---------- */
const hx=$('hud').getContext('2d');
function hud(){
 const W=G.W,Hh=G.H,x=hx;x.setTransform(G.dpr,0,0,G.dpr,0,0);x.clearRect(0,0,W,Hh);if(!playing)return;
 const scr=p=>{const c=clip(p);return c[3]>1?[(c[0]/c[3]*.5+.5)*W,(.5-c[1]/c[3]*.5)*Hh,c[3]]:null};
 x.font='bold 10px sans-serif';x.textAlign='center';
 for(const o of jets){if(!o.alive||o===P||o.team!==P.team)continue;const s=scr(add(o.p,[0,7,0]));if(!s||s[2]>2600||s[0]<0||s[0]>W||s[1]<0||s[1]>Hh)continue;
  const w=clamp(9000/s[2],24,48);x.fillStyle='rgba(0,0,0,.6)';x.fillRect(s[0]-w/2-1,s[1]-9,w+2,6);x.fillStyle='#55b7ff';x.fillRect(s[0]-w/2,s[1]-8,w*o.hp/o.max,4);
  x.fillText(o.name,s[0],s[1]-12);const c=scr(o.p);if(c){x.strokeStyle='rgba(85,183,255,.7)';x.lineWidth=1;const r=clamp(6000/c[2],7,30);x.strokeRect(c[0]-r,c[1]-r,r*2,r*2)}}
 for(const o of boats){if(!o.alive)continue;const top=add(o.p,[0,[52,52,30,12,9,9][o.type],0]),s=scr(top);if(!s||s[2]>900||s[0]<0||s[0]>W||s[1]<0||s[1]>Hh)continue;
  if(!(time-(o.seenT??-9)<.25)){o.seenT=time;o.seen=lineOfSight(camP,top)}if(!o.seen)continue;
  const w=clamp(9000/s[2],24,48);x.fillStyle='rgba(0,0,0,.6)';x.fillRect(s[0]-w/2-1,s[1]-9,w+2,6);x.fillStyle='#e8eef4';x.fillRect(s[0]-w/2,s[1]-8,w*o.hp/o.max,4)}
 if(lock&&lock.alive&&P.alive){const c=scr(add(lock.p,[0,lock.boat?(lock.off??9)*1.4:0,0]));if(c){const ok=lockT>LOCK_TIME,r=clamp(9000/c[2],14,54)*(ok?1:1+(1-lockT/LOCK_TIME)*.8);x.strokeStyle=ok?'#fff':'rgba(255,255,255,.55)';x.lineWidth=ok?2.5:1.5;x.strokeRect(c[0]-r,c[1]-r,r*2,r*2);x.fillStyle='#fff';x.fillText(ok?'LOCKED':'LOCKING',c[0],c[1]+r+13)}}
 for(const r of rings){if(r.wait>0)continue;const s=scr(add(r.p,[0,34,0]));if(!s||s[2]>900||!lineOfSight(camP,r.p))continue;const k=POWERS[r.kind];x.fillStyle='rgb('+k.col.map(v=>v*200+55|0)+')';x.fillText(k.name,s[0],s[1])}
 /* cockpit frame */
 if(!chase&&P.alive){x.fillStyle='rgba(9,13,18,.96)';x.beginPath();x.moveTo(W*.2,Hh);x.quadraticCurveTo(W*.5,Hh*.76,W*.8,Hh);x.fill();x.strokeStyle='rgba(120,160,190,.45)';x.lineWidth=2;x.stroke();
  x.strokeStyle='rgba(9,13,18,.9)';x.lineWidth=11;for(const s of [0,1]){x.beginPath();x.moveTo(s?W:0,Hh*.75);x.quadraticCurveTo(s?W*.9:W*.1,Hh*.12,s?W*.7:W*.3,-8);x.stroke()}}
 if(P.alive){const a=scr(add(P.p,mul(fwdOf(P),600)));if(a){x.strokeStyle='#8dffc8';x.lineWidth=1.6;x.beginPath();x.arc(a[0],a[1],13,0,7);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){x.moveTo(a[0]+dx*13,a[1]+dy*13);x.lineTo(a[0]+dx*22,a[1]+dy*22)}x.stroke();x.fillStyle='#8dffc8';x.fillRect(a[0]-1.5,a[1]-1.5,3,3)}}
 /* health, speed, score */
 const bx=14,k=P.hp/P.max;x.textAlign='left';x.fillStyle='rgba(0,0,0,.55)';x.fillRect(bx,14,184,14);x.fillStyle=k>.5?'#5ee08a':k>.25?'#ffb23e':'#ff5a4d';x.fillRect(bx+2,16,180*k,10);x.fillStyle='#fff';x.font='bold 11px sans-serif';x.fillText('HULL '+Math.ceil(P.hp)+'   '+PLANES[P.type].name,bx,40);
 x.fillStyle='#8dffc8';x.fillText('SPD '+(P.spd*3.6|0)+' km/h   ALT '+(P.p[1]|0)+' m',bx+200,25);
 x.textAlign='center';x.font='900 20px sans-serif';x.fillStyle='#55b7ff';x.fillText(score[P.team],W/2-44,26);x.fillStyle='#fff';x.fillText(score[1-P.team],W/2+44,26);x.fillStyle='#fff';x.font='bold 13px sans-serif';const t=Math.max(0,matchT|0);x.fillText((t/60|0)+':'+String(t%60).padStart(2,'0'),W/2,24);x.fillStyle='#ffb23e';x.fillText('+'+earned+' pts',W/2,42);
 if(P.alive){const on=[['SHIELD',P.shield],['DOUBLE GUNS',P.power],['TURBO',P.turbo]].filter(a=>a[1]>0);x.fillStyle='#fff';x.font='bold 12px sans-serif';x.fillText(on.map(a=>a[0]+' '+Math.ceil(a[1])+'s').join('   '),W/2,60)}
 if(msgT>0){x.fillStyle='#fff';x.font='bold 16px sans-serif';x.fillText(msg,W/2,Hh*.24)}
 if(!P.alive){x.font='900 24px sans-serif';x.fillStyle='#fff';x.fillText('Respawning in '+Math.ceil(P.resp),W/2,Hh*.82)}
 else if(shots.some(s=>s.rocket&&s.t===P)&&(time*5|0)%2){x.fillStyle='#ff3b30';x.font='900 18px sans-serif';x.fillText('MISSILE! DEPLOY FLARES',W/2,Hh*.33)}
 /* radar */
 const rx=W-118,ry=64,R=44,f=fwdOf(P),ang=Math.atan2(f[0],-f[2]);x.fillStyle='rgba(5,20,30,.6)';x.beginPath();x.arc(rx,ry,R,0,7);x.fill();x.strokeStyle='rgba(141,255,200,.4)';x.lineWidth=1;x.stroke();
 for(const o of jets){if(!o.alive||o===P||o.team!==P.team)continue;const dx=o.p[0]-P.p[0],dz=o.p[2]-P.p[2],c=Math.cos(ang),s=Math.sin(ang);let u=(dx*c+dz*s)/42,v=(-dx*s+dz*c)/42;const l=Math.hypot(u,v);if(l>R-3){u*=(R-3)/l;v*=(R-3)/l}x.fillStyle='#55b7ff';x.fillRect(rx+u-2,ry+v-2,4,4)}
 for(const r of rings){if(r.wait>0)continue;const dx=r.p[0]-P.p[0],dz=r.p[2]-P.p[2],c=Math.cos(ang),s=Math.sin(ang);let u=(dx*c+dz*s)/42,v=(-dx*s+dz*c)/42;const l=Math.hypot(u,v);if(l>R-3){u*=(R-3)/l;v*=(R-3)/l}x.strokeStyle='rgb('+POWERS[r.kind].col.map(q=>q*200+55|0)+')';x.lineWidth=1.5;x.beginPath();x.arc(rx+u,ry+v,2.5,0,7);x.stroke()}
 x.fillStyle='#fff';x.beginPath();x.moveTo(rx,ry-5);x.lineTo(rx+4,ry+4);x.lineTo(rx-4,ry+4);x.fill();
}
function buttonsUI(){const s=P.rkN>0?String(P.rkN):Math.ceil(P.rkT)+'s';$('rkn').textContent=s;$('fln').textContent='∞';
 $('thrfill').style.height=inp.thr*100+'%';$('thrfill').style.opacity=inp.thr>.82?1:.75}
/* ---------- UI ---------- */
const MAPS=[['mountain','Mountain river','Giant peaks, forked rivers with pirates, plateaus and arches'],['city','City','Billboards, yellow cabs, a big park, police and helicopters'],['ocean','Ocean','Island peaks, battleships and pirates that shoot back']];
function menu(){
 $('pts').textContent=save.pts+' points';
 $('maps').innerHTML=MAPS.map(m=>`<button class="card ${save.map===m[0]?'sel':''}" data-m="${m[0]}"><b>${m[1]}</b><small>${m[2]}</small></button>`).join('');
 const bar=(l,v)=>`<small>${l}</small><div class="bar"><u style="width:${v*100}%"></u></div>`;
 $('planes').innerHTML=PLANES.map((p,i)=>{const own=save.own.includes(i);return `<button class="card ${save.sel===i?'sel':''}" data-p="${i}"><b>${p.name}</b><small>${p.desc}</small>${bar('Speed',p.spd/1.36)}${bar('Turn',p.turn/1.72)}${bar('Armor',p.hp/230)}${bar('Guns',p.dmg/13)}<i>${save.sel===i?'Selected':own?'Owned':save.pts>=p.cost?'Unlock · '+p.cost:'Locked · '+p.cost}</i></button>`}).join('');
}
$('maps').onclick=e=>{const c=e.target.closest('[data-m]');if(c){save.map=c.dataset.m;persist();menu()}};
$('planes').onclick=e=>{const c=e.target.closest('[data-p]');if(!c)return;const i=+c.dataset.p;if(!save.own.includes(i)){if(save.pts<PLANES[i].cost){c.querySelector('i').textContent='Need '+(PLANES[i].cost-save.pts)+' more';return}save.pts-=PLANES[i].cost;save.own.push(i)}save.sel=i;persist();menu()};
let built=false;
const UNITS={ocean:[0,0,1,1,1,2,2,3,3,3],mountain:[1,1,1,1,1,1,1,1],city:[4,4,4,4,4,5,5,5,5,5,5,5]};
function startMatch(online){
 audioInit();goWide();$('menu').hidden=true;$('lobby').hidden=true;$('loading').hidden=false;
 const map=online?NET.map:save.map;
 $('loadtxt').textContent=map==='city'?'Collapsing the street grid':map==='ocean'?'Raising islands':'Eroding mountains';
 setTimeout(()=>{try{
  if(!built){initGfx();built=true}resize();
  if(online&&!NET)return;
  /* everyone online builds the same world from the host's seed */
  loadMap(map,online?(NET.host?NET.seed:hostState().seed):undefined);
  time=0;jets=[];P=null;die=null;lock=null;for(let s=0;s<12;s++)jets.push(makeJet(s));
  boats=[];pcars=[];UNITS[MAP].forEach((t,n)=>boats.push(newUnit(MAP==='mountain'?riverShip(n):MAP==='city'?police(t):boatSpawn(t),n,1)));
  shots=[];parts=[];score=[0,0];earned=0;matchT=180;hurt=0;inp.thr=.65;inp.mg=false;
  if(online){NET.seen={};NET.d={};if(NET.host){NET.phase='play';hostRoster();applyRoster(NET.roster)}else{const h=hostState();matchT=h.mt;score=[...h.sc];applyRoster(h.ro);if(!P)throw new Error('The game is full')}}
  else{setRole(jets[ORDER[0]],true,save.sel);takeSeat(ORDER[0])}
  P.name='YOU';$('view').textContent=chase?'COCKPIT':'CHASE';playing=true;paused=false;
  $('loading').hidden=true;$('controls').hidden=false;say('3 minutes, first to '+TARGET+'. Your team is marked blue.',3);
 }catch(e){$('loading').hidden=true;closeNet();toMenu();$('note').textContent='Could not start: '+e.message;console.error(e)}},60);
}
/* ---------- online lobby ---------- */
let lobbyTimer=null,lobbyRun=0;
function leaveLobby(){lobbyRun++;clearInterval(lobbyTimer);lobbyTimer=null;closeNet()}
async function playOnline(){
 if(window.claude){$('note').textContent='Online play needs the website version. Upload the ZIP to GitHub Pages and open that link.';return}
 audioInit();goWide();leaveLobby();const run=lobbyRun;$('menu').hidden=true;$('lobby').hidden=false;$('lobt').textContent='Finding players';$('lobs').textContent='Connecting';
 try{const net=await connectOnline(save.map);if(run!==lobbyRun){net.peer.destroy();return}NET=net}
 catch(e){if(run!==lobbyRun)return;$('lobby').hidden=true;$('menu').hidden=false;$('note').textContent=e.message+'.';return}
 if(NET.host){NET.seed=Math.random()*1e9|0;NET.phase='lobby';NET.t0=performance.now();NET.roster=[]}
 const started=performance.now();
 lobbyTimer=setInterval(()=>{if(!NET)return;
  if(NET.host){NET.left=Math.max(0,LOBBY_SECS-(performance.now()-NET.t0)/1000);hostRoster();netSend(true);
   $('lobt').textContent='Starting in '+Math.ceil(NET.left);$('lobs').textContent=NET.roster.length+' player'+(NET.roster.length>1?'s':'')+' joined. Bots fill the other seats.';
   if(NET.left<=0){clearInterval(lobbyTimer);startMatch(true)}}
  else{netSend(true);const h=hostState();
   if(NET.lost||(!h&&performance.now()-started>10000)){leaveLobby();toMenu();$('note').textContent='Lost the lobby. Try again.';return}
   if(!h)return;$('lobt').textContent=h.ph==='lobby'?'Starting in '+Math.ceil(h.left):'Joining the match';$('lobs').textContent=h.ro.length+' player'+(h.ro.length>1?'s':'')+' joined. Bots fill the other seats.';
   if(h.ph==='end'){leaveLobby();toMenu();$('note').textContent='That match just ended. Try again.';return}
   if(h.ph==='play'&&rosterSlot(h.ro,NET.id)>=0){clearInterval(lobbyTimer);startMatch(true)}}
 },200);
}
function toMenu(){leaveLobby();$('lobby').hidden=true;$('loading').hidden=true;$('note').textContent='';playing=false;paused=false;inp.mg=false;$('controls').hidden=true;$('pmenu').hidden=true;$('end').hidden=true;$('menu').hidden=false;hx.clearRect(0,0,9999,9999);if(engG)engG.gain.value=0;menu()}
function endMatch(){if(NET){if(NET.host){NET.phase='end';netSend(true)}const n=NET;setTimeout(()=>{if(NET===n)closeNet()},1500)}playing=false;inp.mg=false;$('controls').hidden=true;$('end').hidden=false;const a=score[P.team],b=score[1-P.team];$('endt').textContent=a>b?'Victory':a<b?'Defeat':'Draw';$('ends').textContent=`${a} to ${b} · you earned ${earned} points`;if(engG)engG.gain.value=0;hud()}
$('start').onclick=()=>{closeNet();startMatch(false)};$('online').onclick=playOnline;$('leave').onclick=toMenu;$('again').onclick=toMenu;$('quit').onclick=toMenu;
$('pause').onclick=()=>{paused=true;inp.mg=false;inp.x=inp.y=0;$('pmt').textContent=NET?'Menu':'Paused';$('pmenu').hidden=false;if(engG)engG.gain.value=0};
$('resume').onclick=()=>{paused=false;$('pmenu').hidden=true};
$('view').onclick=()=>{chase=!chase;$('view').textContent=chase?'COCKPIT':'CHASE'};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)$('pause').onclick()});
/* ---------- touch ---------- */
const local=e=>{const t=curTurn();return t===90?[e.clientY,innerWidth-e.clientX]:t===-90?[innerHeight-e.clientY,e.clientX]:[e.clientX,e.clientY]};
function drag(el,down,move,up){let id=null;el.addEventListener('pointerdown',e=>{e.preventDefault();id=e.pointerId;try{el.setPointerCapture(id)}catch(_){}down(e)});el.addEventListener('pointermove',e=>{if(e.pointerId===id&&move)move(e)});const end=e=>{if(e.pointerId===id){id=null;up&&up()}};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end)}
let sc0=[0,0];
const stickMove=e=>{const p=local(e);let dx=(p[0]-sc0[0])/55,dy=(p[1]-sc0[1])/55;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}inp.x=dx;inp.y=-dy;$('knob').style.transform=`translate(${dx*45}px,${dy*45}px)`};
drag($('stick'),e=>{const s=$('stick');sc0=[s.offsetLeft+75,s.offsetTop+75];stickMove(e)},stickMove,()=>{inp.x=inp.y=0;$('knob').style.transform=''});
const thrMove=e=>{const t=$('thr');inp.thr=clamp(1-(local(e)[1]-t.offsetTop)/t.offsetHeight,0,1)};drag($('thr'),thrMove,thrMove);
drag($('mg'),()=>{inp.mg=true;$('mg').classList.add('on')},null,()=>{inp.mg=false;$('mg').classList.remove('on')});
drag($('rk'),()=>inp.rk=true);drag($('fl'),()=>inp.fl=true);
addEventListener('contextmenu',e=>e.preventDefault());
const keys={};const kb=()=>{inp.x=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0);inp.y=(keys.ArrowUp||keys.w?1:0)-(keys.ArrowDown||keys.s?1:0)};
addEventListener('keydown',e=>{if(!playing)return;keys[e.key]=1;kb();if(e.key===' ')inp.mg=true;if(e.key==='r'&&!e.repeat)inp.rk=true;if(e.key==='f'&&!e.repeat)inp.fl=true;if(e.key==='e')inp.thr=Math.min(1,inp.thr+.08);if(e.key==='q')inp.thr=Math.max(0,inp.thr-.08);if(e.key==='v')$('view').onclick();if(e.key.startsWith('Arrow')||e.key===' ')e.preventDefault()});
addEventListener('keyup',e=>{keys[e.key]=0;kb();if(e.key===' ')inp.mg=false});
addEventListener('resize',resize);addEventListener('orientationchange',()=>setTimeout(resize,250));document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)locked=false;resize()});
/* ---------- loop ---------- */
let last=0,acc=0,frames=0;
function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000||.016);last=t;
 if(!playing)return;
 if(!paused||NET){step(dt);acc+=dt;frames++;if(acc>3){const fps=frames/acc;acc=frames=0;if(fps<28&&scale>.55){scale-=.15;resize()}else if(fps>55&&scale<1){scale+=.1;resize()}}}
 if(playing){render();hud();buttonsUI()}
}
$('iosfs').hidden=!/iPhone|iPod/.test(navigator.userAgent)||navigator.standalone===true;
menu();resize();requestAnimationFrame(loop);
