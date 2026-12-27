'use strict';
/* ---------- WebGL2 ---------- */
const cv=$('gl'), gl=cv.getContext('webgl2',{antialias:false,powerPreference:'high-performance'});
if(!gl){$('menu').innerHTML='<h1>WebGL2 needed</h1><p>Open this page in a current phone browser.</p>';throw new Error('no webgl2')}
const floatOK=!!gl.getExtension('EXT_color_buffer_float');
function prog(vs,fs){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler3D;\n'+s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh)+s.slice(0,200));gl.attachShader(p,sh)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name.replace('[0]','')]=gl.getUniformLocation(p,a.name)}return {p,u}}
function tex(w,h,ifmt,fmt,type,data,filter=gl.LINEAR,wrap=gl.CLAMP_TO_EDGE){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,data);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t}
function fbo(w,h,depth){const c=tex(w,h,floatOK?gl.RGBA16F:gl.RGBA8,gl.RGBA,floatOK?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0);let d=null;if(depth){d=tex(w,h,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null,gl.NEAREST);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0)}return {f,c,d,w,h}}
const bind=(unit,t,target=gl.TEXTURE_2D)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(target,t)};
function vao(data,layout,stride){const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);let off=0;layout.forEach(([loc,n])=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,stride*4,off*4);off+=n});gl.bindVertexArray(null);return {v,b,n:data.length/stride}}

/* shared lighting: IBL + GGX + aerial perspective */
const COMMON=`
uniform samplerCube uEnv;uniform vec3 uSun,uCam;uniform float uFog;
const vec3 SUNC=vec3(3.4,2.75,2.05);
vec3 fogIt(vec3 c,vec3 wp){vec3 d=wp-uCam;float L=length(d);float h=exp(-max(wp.y+uCam.y,0.)*.0012);
 float f=1.-exp(-L*uFog*(.35+.65*h));vec3 sky=textureLod(uEnv,normalize(vec3(d.x,max(d.y,0.)*.3+L*.02,d.z)),3.).rgb;return mix(c,sky,clamp(f,0.,1.));}
vec3 pbr(vec3 alb,vec3 N,vec3 V,float rough,float metal,float sh){
 vec3 F0=mix(vec3(.04),alb,metal);float NL=max(dot(N,uSun),0.),NV=max(dot(N,V),1e-3);vec3 Hh=normalize(V+uSun);float NH=max(dot(N,Hh),0.),VH=max(dot(V,Hh),0.);
 float a=rough*rough,a2=a*a,dn=NH*NH*(a2-1.)+1.;float D=a2/(3.14159*dn*dn+1e-5);float k=a*.5;float G=NL/(NL*(1.-k)+k)*NV/(NV*(1.-k)+k);
 vec3 F=F0+(1.-F0)*pow(1.-VH,5.);vec3 spec=min(D*G*F/(4.*NL*NV+1e-3),vec3(6.));
 vec3 direct=(alb*(1.-metal)/3.14159+spec)*SUNC*NL*sh;
 vec3 irr=textureLod(uEnv,normalize(N+vec3(0,.35,0)),6.).rgb;
 vec3 R=reflect(-V,N);vec3 env=textureLod(uEnv,R,rough*6.).rgb;
 vec3 Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-NV,5.);
 return direct+alb*(1.-metal)*irr*.85+env*Fr*(.45+.55*sh);}
`;
const FSQ=`out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
/* Rayleigh + Mie single scattering */
const skyGen=prog(FSQ,`in vec2 uv;out vec4 o;uniform vec3 uSun;uniform int uFace;
vec2 rsi(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
void main(){vec2 s=uv*2.-1.;vec3 d;
 if(uFace==0)d=vec3(1,-s.y,-s.x);else if(uFace==1)d=vec3(-1,-s.y,s.x);else if(uFace==2)d=vec3(s.x,1,s.y);else if(uFace==3)d=vec3(s.x,-1,-s.y);else if(uFace==4)d=vec3(s.x,-s.y,1);else d=vec3(-s.x,-s.y,-1);
 d=normalize(d);vec3 r=normalize(vec3(d.x,max(d.y,.004),d.z));
 const float Re=6371e3,Ra=6471e3,hr=8000.,hm=1200.,bm=21e-6;const vec3 br=vec3(5.8e-6,13.5e-6,33.1e-6);
 vec3 o0=vec3(0,Re+500.,0);float t=rsi(o0,r,Ra).y,ds=t/16.;float odR=0.,odM=0.;vec3 sr=vec3(0),sm=vec3(0);
 for(int i=0;i<16;i++){vec3 p=o0+r*ds*(float(i)+.5);float h=length(p)-Re;float dr=exp(-h/hr)*ds,dm=exp(-h/hm)*ds;odR+=dr;odM+=dm;
  float l=rsi(p,uSun,Ra).y/6.,lR=0.,lM=0.;for(int j=0;j<6;j++){float hh=length(p+uSun*l*(float(j)+.5))-Re;lR+=exp(-hh/hr)*l;lM+=exp(-hh/hm)*l;}
  vec3 att=exp(-(br*(odR+lR)+bm*1.1*(odM+lM)));sr+=att*dr;sm+=att*dm;}
 float mu=dot(r,uSun),g=.76;float pr=.0597*(1.+mu*mu);float pm=.1194*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
 vec3 c=20.*(pr*br*sr+pm*bm*sm);
 if(d.y<0.)c=mix(c,vec3(.12,.11,.1),clamp(-d.y*6.,0.,1.));
 o=vec4(floatOK_,1);}`.replace('floatOK_','c'));
const skyP=prog(FSQ,`in vec2 uv;out vec4 o;uniform mat4 uInv;${COMMON}
void main(){vec4 p=uInv*vec4(uv*2.-1.,1,1);vec3 d=normalize(p.xyz/p.w-uCam);vec3 c=textureLod(uEnv,d,0.).rgb;
 float mu=dot(d,uSun);c+=SUNC*(smoothstep(.99955,.9998,mu)*9.+pow(max(mu,0.),900.)*.8);o=vec4(c,1);}`);
/* geometry clipmap terrain */
const terP=prog(`layout(location=0)in vec2 aP;uniform mat4 uVP;uniform vec2 uOrigin,uCamXZ;uniform float uSp;uniform sampler2D uH;out vec3 wp;
float hs(vec2 w){return textureLod(uH,(w+${HALF}.)/${WS}.*${(HN-1)/HN}+${.5/HN},0.).r;}
void main(){vec2 w=uOrigin+aP*uSp;vec2 dd=abs(w-uCamXZ)/(uSp*32.);float m=clamp((max(dd.x,dd.y)-.6)/.3,0.,1.);
 vec2 odd=fract(aP*.5)*2.;w-=odd*uSp*m;wp=vec3(w.x,hs(w),w.y);gl_Position=uVP*vec4(wp,1);}`,
`in vec3 wp;out vec4 o;uniform vec4 uHole,uCr[24];uniform sampler2D uNT,uDet,uTiles;uniform int uMap;${COMMON}
void main(){
 if(wp.x>uHole.x&&wp.x<uHole.z&&wp.z>uHole.y&&wp.z<uHole.w)discard;
 vec2 tc=(wp.xz+${HALF}.)/${WS}.*${(HN-1)/HN}+${.5/HN};vec4 nt=texture(uNT,tc);vec3 N=normalize(nt.xyz*2.-1.);float sh=nt.a;
 vec3 V=normalize(uCam-wp);vec3 alb;float rough=.92;
 float det=texture(uDet,wp.xz/37.).r,det2=texture(uDet,wp.xz/310.).g;
 if(uMap==1){
  vec2 g=wp.xz/${TS}.+${TN/2}.;ivec2 c=ivec2(floor(g));vec2 f=(fract(g)-.5)*${TS}.;int t=0;
  if(c.x>=0&&c.y>=0&&c.x<${TN}&&c.y<${TN})t=int(texelFetch(uTiles,c,0).r*255.+.5);
  alb=vec3(.16,.16,.165)*(.8+det*.4);if(abs(f.x)<78.&&abs(f.y)<78.)alb=vec3(.3,.29,.27)*(.75+det*.5);
  if(c.x>=3&&c.x<=6&&c.y>=6&&c.y<=10)alb=mix(vec3(.05,.16,.03),vec3(.13,.24,.05),det2)*(.6+det);
  else if(t==0&&abs(f.x)<70.&&abs(f.y)<70.&&det2>.56)alb=vec3(.07,.15,.05)*(.6+det);
  bool rx=abs(f.y)<22.&&((f.x>=0.&&(t&2)>0)||(f.x<=0.&&(t&8)>0)||(abs(f.x)<22.&&t>0));
  bool rz=abs(f.x)<22.&&((f.y>=0.&&(t&4)>0)||(f.y<=0.&&(t&1)>0)||(abs(f.y)<22.&&t>0));
  if(rx||rz){alb=vec3(.035,.037,.042)*(.8+det*.5);rough=.45+det*.3;
   if(rx&&!rz&&abs(f.y)<.8&&fract(wp.x/14.)<.55)alb=vec3(.7,.55,.12);if(rz&&!rx&&abs(f.x)<.8&&fract(wp.z/14.)<.55)alb=vec3(.7,.55,.12);
   if(rx!=rz){float e=rx?abs(f.y):abs(f.x);if(abs(e-18.)<.5)alb=vec3(.6);}}
  N=vec3(0,1,0);
 }else{
  /* texture splatting: grass, rock, sand, snow */
  vec3 an=abs(N);float slope=1.-N.y;
  float rk=texture(uDet,wp.zy/55.).g*an.x+texture(uDet,wp.xy/55.).g*an.z+texture(uDet,wp.xz/55.).g*an.y;rk/=(an.x+an.y+an.z);
  float gr=texture(uDet,wp.xz/23.).r,sd=texture(uDet,wp.xz/13.).b,sn=texture(uDet,wp.xz/80.).a;
  vec3 grass=mix(vec3(.045,.11,.025),vec3(.17,.2,.05),det2)*(.55+gr);
  float strata=.5+.5*sin(wp.y*.11+det2*9.);
  vec3 rock=mix(vec3(.12,.1,.085),vec3(.33,.23,.16),strata*.6+rk*.3)*(.4+rk*1.2);
  vec3 sand=vec3(.46,.37,.22)*(.75+sd*.5);vec3 snow=vec3(.8,.83,.9)*(.85+sn*.25);
  float wR=smoothstep(.16,.36,slope+(rk-.5)*.18);float wS=1.-smoothstep(4.,16.,wp.y+(sd-.5)*9.);
  float wN=uMap==0?smoothstep(330.,400.,wp.y+(sn-.5)*120.)*(1.-smoothstep(.3,.55,slope)):0.;
  alb=grass;alb=mix(alb,rock,wR);alb=mix(alb,sand,wS*(1.-wR*.7));alb=mix(alb,snow,wN);rough=mix(.95,.55,wN);
  float e=1.2;vec3 bump=vec3(texture(uDet,(wp.xz+vec2(e,0))/55.).g-texture(uDet,(wp.xz-vec2(e,0))/55.).g,0,texture(uDet,(wp.xz+vec2(0,e))/55.).g-texture(uDet,(wp.xz-vec2(0,e))/55.).g);
  N=normalize(N-bump*(.6+wR*2.));if(wp.y<-2.)alb*=.45;
 }
 for(int i=0;i<24;i++){if(uCr[i].w<.5)continue;float d=length(wp.xz-uCr[i].xy)/uCr[i].z+(det-.5)*.5;
  float burn=1.-smoothstep(.55,1.35,d);alb=mix(alb,mix(vec3(.012,.01,.009),vec3(.11,.065,.035),smoothstep(.2,.9,d+det2-.5))*(.6+det),burn);rough=mix(rough,.95,burn);}
 o=vec4(fogIt(pbr(alb,N,V,rough,0.,sh),wp),1);}`);
/* meshes (planes, boats, trees, cars, arches) */
const meshP=prog(`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec2 aM;layout(location=4)in vec4 iPS;layout(location=5)in vec2 iYT;
uniform mat4 uVP,uModel;out vec3 wp,n,col;out vec2 mr;
void main(){float c=cos(iYT.x),s=sin(iYT.x);mat3 R=mat3(c,0,-s,0,1,0,s,0,c);vec3 p=R*(aP*iPS.w)+iPS.xyz;vec4 w=uModel*vec4(p,1);wp=w.xyz;n=mat3(uModel)*(R*aN);
 col=aC;if(aC.r<0.)col=iYT.y<.6?vec3(.95,.55,.01):iYT.y<.72?vec3(.6,.04,.03):iYT.y<.84?vec3(.03,.14,.55):iYT.y<.92?vec3(.75):vec3(.02);mr=aM;gl_Position=uVP*w;}`,
`in vec3 wp,n,col;in vec2 mr;out vec4 o;uniform vec3 uTint;uniform float uGlow;${COMMON}
void main(){vec3 N=normalize(n),V=normalize(uCam-wp);if(dot(N,V)<0.)N=-N;
 float pn=fract(sin(dot(floor(wp*.7),vec3(12.9,78.2,37.7)))*43758.5);
 vec3 c=pbr(col*uTint*(.93+pn*.1),N,V,mr.x,mr.y,1.)+uTint*uGlow;o=vec4(fogIt(c,wp),1);}`);
/* Minecraft-style world border */
const wallP=prog(`layout(location=0)in vec3 aP;uniform mat4 uVP;out vec3 wp;void main(){wp=aP;gl_Position=uVP*vec4(aP,1);}`,
`in vec3 wp;out vec4 o;uniform vec3 uCam;uniform float uTime;
void main(){float u=abs(wp.x)>abs(wp.z)?wp.z:wp.x;float s=fract((u+wp.y)/48.-uTime*.7);float line=smoothstep(.0,.04,s)*smoothstep(.5,.46,s);
 float d=length(wp-uCam);float near=1.-smoothstep(150.,1800.,d);float grid=step(.97,fract(u/48.))+step(.97,fract(wp.y/48.));
 float a=clamp(.07+line*(.16+.3*near)+grid*.12*near,0.,.7);o=vec4(vec3(.15,.55,1.6)*a,a*.75);}`);
/* skyscrapers with interior mapping */
const bldP=prog(`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aUV;layout(location=3)in vec2 aS;uniform mat4 uVP;out vec3 wp,n;out vec2 fuv;flat out vec2 st;
void main(){wp=aP;n=aN;fuv=aUV;st=aS;gl_Position=uVP*vec4(aP,1);}`,
`in vec3 wp,n;in vec2 fuv;flat in vec2 st;out vec4 o;${COMMON}
float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 N=normalize(n),V=normalize(uCam-wp);float dist=length(uCam-wp);float sty=st.y;
 float sh=.35+.65*smoothstep(0.,120.,wp.y);
 if(sty>3.5&&sty<4.5){o=vec4(fogIt(pbr(vec3(.22,.1,.04)*(.8+.3*step(.5,fract((wp.x+wp.z)*.8))),N,V,.85,0.,1.),wp),1);return;}
 if(sty>4.5&&sty<5.5){vec3 neon=.5+.5*cos(6.283*(st.x*.137+vec3(0,.33,.67)));o=vec4(fogIt(neon*neon*2.2,wp),1);return;}
 if(sty>8.){vec3 a=vec3(.13,.13,.14);if(N.y>.5){vec2 g=abs(fract(wp.xz/9.)-.5);a=mix(a,vec3(.25),step(g.x,.2)*step(g.y,.2));}o=vec4(fogIt(pbr(a,N,V,.8,0.,1.),wp),1);return;}
 int k=int(mod(floor(st.x*7.),5.));
 vec3 wall=sty<.5?vec3[5](vec3(.75,.42,.07),vec3(.72,.58,.36),vec3(.62,.16,.05),vec3(.75,.62,.42),vec3(.42,.2,.4))[k]:sty<1.5?vec3[5](vec3(.02,.2,.55),vec3(.01,.36,.3),vec3(.45,.2,.02),vec3(.08,.12,.28),vec3(.28,.05,.45))[k]:sty<2.5?vec3[5](vec3(.55,.07,.03),vec3(.7,.2,.02),vec3(.36,.04,.06),vec3(.6,.34,.05),vec3(.07,.24,.38))[k]:vec3[5](vec3(.62,.66,.72),vec3(.1,.42,.66),vec3(.8,.62,.34),vec3(.22,.55,.36),vec3(.78,.34,.3))[k];
 vec2 room=sty<.5?vec2(6.,4.5):sty<1.5?vec2(4.5,4.):sty<2.5?vec2(5.5,4.2):vec2(7.,5.);
 vec2 cell=floor(fuv/room),f=fract(fuv/room);float fr=sty>.5&&sty<1.5?.05:.13;
 float aa=clamp(fwidth(fuv.x/room.x)*1.5,.002,.5);
 float win=smoothstep(fr-aa,fr+aa,f.x)*smoothstep(fr-aa,fr+aa,1.-f.x)*smoothstep(fr+.05-aa,fr+.05+aa,f.y)*smoothstep(fr-aa,fr+aa,1.-f.y);
 vec3 frame=pbr(wall,N,V,.7,sty>2.5?.7:0.,sh);
 vec3 T=normalize(cross(vec3(0,1,0),N)),B=vec3(0,1,0);vec3 rd=-V;
 vec3 d=vec3(dot(rd,T)/room.x,dot(rd,B)/room.y,max(dot(rd,-N),1e-3)/5.);
 vec3 p=vec3(f,0);vec3 tt=(step(0.,d)-p)/d;float t=min(min(tt.x,tt.y),tt.z);vec3 q=p+d*t;
 float r=h1(vec3(cell,st.x)),r2=h1(vec3(cell.yx+7.,st.x));float lit=step(.42,r);
 vec3 pal=.5+.5*cos(6.283*(r2+vec3(0,.33,.67)));pal=mix(pal,vec3(.45,.4,.34),.55);vec3 wc=mix(vec3(.55,.5,.42),pal,.3);vec3 c;
 if(tt.z<=t+1e-4){c=wc;if(q.x>.12&&q.x<.38&&q.y<.72)c=vec3(.2,.11,.05);if(q.x>.55&&q.x<.86&&q.y>.45&&q.y<.75)c=pal*.8;}
 else if(tt.y<=t+1e-4){if(d.y>0.){c=vec3(.75);if(abs(q.x-.5)<.18&&abs(q.z-.5)<.2)c=vec3(1.)+lit*vec3(3.,2.6,1.8);}else{c=mix(vec3(.24,.13,.07),pal*.3,step(.6,r2));c*=.85+.3*step(.5,fract(q.x*6.));}}
 else c=wc*.72;
 /* furniture plane at mid depth */
 float tm=(.55-p.z)/d.z;if(tm<t){vec2 m=p.xy+d.xy*tm;
  bool desk=(abs(m.x-.62)<.22&&abs(m.y-.3)<.035)||((abs(m.x-.43)<.02||abs(m.x-.81)<.02)&&m.y<.3&&m.y>0.);
  bool mon=abs(m.x-.66)<.08&&abs(m.y-.43)<.085;bool sofa=r2>.5&&abs(m.x-.25)<.17&&m.y<.24+.14*step(.13,abs(m.x-.25))&&m.y>0.;
  bool person=r>.82&&(length((m-vec2(.4,.56))*vec2(1.3,1.))<.075||(abs(m.x-.4)<.075&&m.y<.48&&m.y>0.));
  if(desk)c=vec3(.3,.18,.08);if(mon)c=vec3(.2,.6,.9)*(.3+lit);if(sofa)c=pal*.5;if(person)c=vec3(.05,.04,.05);}
 /* second layer near the back: shelves, bed or table, hanging lamp */
 float bm=(.82-p.z)/d.z;if(bm<t&&(tm>=t||bm>0.)){vec2 m=p.xy+d.xy*bm;vec2 mt=p.xy+d.xy*tm;
  bool front=tm<t&&((abs(mt.x-.62)<.22&&abs(mt.y-.3)<.035)||(abs(mt.x-.66)<.08&&abs(mt.y-.43)<.085));
  if(!front){if(r2<.34&&abs(m.x-.82)<.13&&m.y<.8&&m.y>0.)c=fract(m.y*5.)<.18?vec3(.18,.09,.04):.25+.6*pal.zxy*step(.35,fract(m.x*23.+floor(m.y*5.)*.37));
   if(r2>.34&&r2<.67&&m.y>0.&&abs(m.x-.3)<.24&&m.y<.2)c=m.x<.14?vec3(.9):pal.yzx*.8;
   if(r2>.67&&m.y>0.&&((abs(m.x-.3)<.18&&abs(m.y-.25)<.025)||(abs(m.x-.3)<.015&&m.y<.25)))c=vec3(.35,.2,.09);
   if(length((m-vec2(.5,.8))*vec2(1.,1.6))<.07)c=vec3(1.5,1.3,.8);else if(abs(m.x-.5)<.006&&m.y>.8)c=vec3(.05);}}
 c*=lit>0.?vec3(1.15,1.,.78):vec3(.22,.26,.34);
 c*=1.-.3*clamp(q.z,0.,1.);
 c=mix(c,lit>0.?vec3(.55,.45,.3):vec3(.06,.08,.12),smoothstep(900.,1800.,dist));
 vec3 R=reflect(-V,N);vec3 env=textureLod(uEnv,R,.6).rgb;
 if(R.y<0.)env*=.4;float F=.03+.7*pow(1.-max(dot(N,V),0.),5.);F=clamp(F+(sty>.5&&sty<1.5?.07:0.),0.,.7);
 vec3 glass=mix(c*.75,env*(sty>.5&&sty<1.5?.5+wall*2.6:vec3(1)),F)+SUNC*pow(max(dot(R,uSun),0.),300.)*2.*sh;
 glass*=mix(vec3(1.),wall*2.,.4);
 o=vec4(fogIt(mix(frame,glass,win),wp),1);}`);
/* billboards */
const sgnP=prog(`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aUV;layout(location=3)in vec2 aS;uniform mat4 uVP;out vec3 wp;out vec2 t;void main(){wp=aP;t=aUV;gl_Position=uVP*vec4(aP,1);}`,
`in vec3 wp;in vec2 t;out vec4 o;uniform sampler2D uAd;uniform float uTime;${COMMON}
void main(){vec3 c=texture(uAd,t).rgb;c=pow(c,vec3(2.2))*(1.25+.2*sin(uTime*2.+wp.x*.05+wp.z*.03));o=vec4(fogIt(c,wp),1);}`);
/* water: FFT spectrum normals + screen space reflections */
const watP=prog(`layout(location=0)in vec2 aP;uniform mat4 uVP;uniform vec2 uOrigin;uniform float uSp,uAmp;uniform sampler2D uW;out vec3 wp;
void main(){vec2 w=uOrigin+(aP-32.)*uSp;vec2 rr=(aP-32.)/32.;w+=sign(rr)*pow(abs(rr),vec2(4.))*5000.;
 float y=textureLod(uW,w/260.,0.).r*uAmp;wp=vec3(w.x,y,w.y);gl_Position=uVP*vec4(wp,1);}`,
`in vec3 wp;out vec4 o;uniform mat4 uVP,uInv;uniform sampler2D uW,uSC,uSD,uH,uDet;uniform float uAmp,uTime;uniform vec2 uRes;${COMMON}
vec3 world(vec2 u,float d){vec4 p=uInv*vec4(u*2.-1.,d*2.-1.,1);return p.xyz/p.w;}
void main(){vec2 suv=gl_FragCoord.xy/uRes;float dist=length(uCam-wp);
 vec4 a=texture(uW,wp.xz/260.),b=texture(uW,wp.zx/71.+uTime*.013);
 float fade=1./(1.+dist*.0011);vec2 s=(a.gb*1.1+b.gb*.55)*uAmp*fade;vec3 N=normalize(vec3(-s.x,1,-s.y));
 vec3 V=normalize(uCam-wp);vec3 R=reflect(-V,N);R.y=abs(R.y);
 vec3 refl=textureLod(uEnv,R,.5).rgb;
 float t=3.;for(int i=0;i<28;i++){vec3 p=wp+R*t;vec4 c=uVP*vec4(p,1);if(c.w<=0.)break;vec3 n=c.xyz/c.w*.5+.5;if(n.x<0.||n.x>1.||n.y<0.||n.y>1.||n.z>=1.)break;
  float d=texture(uSD,n.xy).r;if(d<1.&&n.z>d){float gap=length(p-uCam)-length(world(n.xy,d)-uCam);if(gap>0.&&gap<8.+t*.25){vec2 e=smoothstep(0.,.12,n.xy)*smoothstep(0.,.12,1.-n.xy);refl=mix(refl,texture(uSC,n.xy).rgb,e.x*e.y);break;}}t*=1.22;}
 vec2 ru=clamp(suv+N.xz*.025,0.,1.);float d=texture(uSD,ru).r;if(d<gl_FragCoord.z){ru=suv;d=texture(uSD,ru).r;}
 float thick=d<1.?max(length(world(ru,d)-uCam)-dist,0.):200.;
 vec3 deep=vec3(.006,.05,.075)+vec3(.0,.05,.045)*clamp(a.r*.7+.3,0.,1.);
 vec3 refr=mix(texture(uSC,ru).rgb*vec3(.55,.85,.8),deep,1.-exp(-thick*.07));
 float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);vec3 c=mix(refr,refl,clamp(F+.04,0.,1.));
 c+=SUNC*min(pow(max(dot(reflect(-V,N),uSun),0.),350.)*7.,6.);
 float bed=texture(uH,(wp.xz+${HALF}.)/${WS}.).r;float fn=texture(uDet,wp.xz/17.+uTime*.02).r;
 float foam=smoothstep(-7.,.5,bed+(fn-.5)*9.)*.8+smoothstep(1.3,2.6,a.r*uAmp)*fn*.7;
 c=mix(c,vec3(.75,.8,.82),clamp(foam,0.,1.)*smoothstep(.3,.7,fn));
 o=vec4(fogIt(c,wp),1);}`);
/* volumetric clouds */
const cldP=prog(FSQ,`in vec2 uv;out vec4 o;uniform mat4 uInv;uniform sampler2D uSD;uniform sampler3D uN;uniform float uTime,uCover;${COMMON}
const float Y0=820.,Y1=1120.;
float dens(vec3 p){vec3 q=(p+vec3(uTime*9.,0,uTime*3.))/1900.;float n=texture(uN,q).r*.72+texture(uN,q*3.7).r*.28;
 float h=(p.y-Y0)/(Y1-Y0);return clamp((n-uCover)*4.,0.,1.)*smoothstep(0.,.2,h)*smoothstep(1.,.5,h);}
void main(){vec4 p=uInv*vec4(uv*2.-1.,1,1);vec3 d=normalize(p.xyz/p.w-uCam);
 float dz=texture(uSD,uv).r;float maxT=9000.;if(dz<1.){vec4 w=uInv*vec4(uv*2.-1.,dz*2.-1.,1);maxT=length(w.xyz/w.w-uCam);}
 float ta=(Y0-uCam.y)/(d.y+1e-5),tb=(Y1-uCam.y)/(d.y+1e-5);float t0=max(min(ta,tb),0.),t1=min(max(ta,tb),min(maxT,t0+2600.));
 vec3 col=vec3(0);float tr=1.;
 if(t1>t0){float st=(t1-t0)/22.;float t=t0+st*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  float mu=dot(d,uSun);float phase=.55+1.5*pow(max(mu,0.),8.);vec3 amb=textureLod(uEnv,vec3(0,1,0),5.).rgb*.9+.12;
  for(int i=0;i<22;i++){vec3 q=uCam+d*t;float de=dens(q);
   if(de>.01){float l=dens(q+uSun*45.)+dens(q+uSun*120.)+dens(q+uSun*240.);vec3 c=SUNC*exp(-l*1.1)*phase*.5+amb;
    float a=1.-exp(-de*st*.012);c=mix(c,textureLod(uEnv,vec3(d.x,max(d.y,.05),d.z),3.).rgb,clamp((t-1500.)/6000.,0.,1.));col+=tr*a*c;tr*=1.-a;if(tr<.03)break;}
   t+=st;}}
 o=vec4(col,tr);}`);
const blitP=prog(FSQ,`in vec2 uv;out vec4 o;uniform sampler2D uT;void main(){o=texture(uT,uv);}`);
/* god ray source + anamorphic streak */
const maskP=prog(FSQ,`in vec2 uv;out vec4 o;uniform sampler2D uSC,uSD;uniform vec2 uSP;uniform float uAsp;
void main(){float sky=step(1.,texture(uSD,uv).r);vec2 d=(uv-uSP)*vec2(uAsp,1);vec3 c=texture(uSC,uv).rgb;o=vec4(sky*min(c,vec3(5.))*exp(-dot(d,d)*40.),1);}`);
const rayP=prog(FSQ,`in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uSP;
void main(){vec2 p=uv,st=(uSP-uv)/40.;vec3 s=vec3(0);float w=1.;p+=st*fract(sin(dot(uv,vec2(91.3,47.7)))*4375.);for(int i=0;i<40;i++){s+=texture(uT,p).rgb*w;w*=.96;p+=st;}o=vec4(s/18.,1);}`);
const anaP=prog(FSQ,`in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uStep,uTh;
void main(){vec3 s=vec3(0);for(int i=-12;i<=12;i++){float w=1.-abs(float(i))/13.;s+=max(texture(uT,uv+vec2(float(i)*uStep,0)).rgb-uTh,0.)*w*w;}o=vec4(s/6.,1);}`);
const postP=prog(FSQ,`in vec2 uv;out vec4 o;uniform sampler2D uSC,uRay,uAna;uniform float uRayK,uHurt,uVap,uTime;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 c=uv-.5;float ca=dot(c,c)*.004;vec3 col=vec3(texture(uSC,uv-c*ca).r,texture(uSC,uv).g,texture(uSC,uv+c*ca).b);
 col+=texture(uRay,uv).rgb*uRayK*vec3(1.,.82,.55)*.5;col+=texture(uAna,uv).rgb*vec3(.25,.55,1.3)*.55;
 col=aces(col*.82);col=pow(col,vec3(.4545));col*=1.-dot(c,c)*.45;
 float a=atan(c.y,c.x);float streak=fract(sin(floor(a*40.)*91.7)*437.5+uTime*3.)*smoothstep(.45,.75,length(c));col=mix(col,vec3(.85,.9,.95),streak*uVap*.14);
 col=mix(col,vec3(.7,.02,0),uHurt*smoothstep(.15,.65,length(c)));o=vec4(col,1);}`);
/* billboards / ribbons: particles, tracers, trails */
const fxP=prog(`layout(location=0)in vec3 aP;layout(location=1)in vec2 aUV;layout(location=2)in vec4 aC;uniform mat4 uVP;out vec2 u;out vec4 c;void main(){u=aUV;c=aC;gl_Position=uVP*vec4(aP,1);}`,
`in vec2 u;in vec4 c;out vec4 o;void main(){float d=length(u);float a=smoothstep(1.,.15,d);o=c*a;}`);
/* exhaust with shock diamonds */
const jetP=prog(`layout(location=0)in vec3 aP;layout(location=1)in vec2 aUV;layout(location=2)in vec4 aC;uniform mat4 uVP;out vec2 u;out vec4 c;void main(){u=aUV;c=aC;gl_Position=uVP*vec4(aP,1);}`,
`in vec2 u;in vec4 c;out vec4 o;uniform float uTime;
void main(){float x=abs(u.x),t=u.y;float w=1.-t*.6;float body=smoothstep(w,0.,x)*(1.-t)*(.9+.1*sin(t*30.-uTime*60.));
 float k=fract(t*5.5-.15);float dia=max(0.,1.-(x/(.55*w)+abs(k-.5)*2.8))*(1.-t*.9)*step(.03,t);
 vec3 col=mix(vec3(.25,.4,1.6),vec3(1.6,.45,.12),smoothstep(.25,.9,t))*body*1.6+vec3(3.4,2.6,2.2)*dia*2.;o=vec4(col*c.a,0);}`);
/* ray marched vapor cone */
const vapP=prog(`layout(location=0)in vec3 aP;uniform mat4 uVP,uModel;out vec3 lp;void main(){lp=aP;gl_Position=uVP*uModel*vec4(aP,1);}`,
`in vec3 lp;out vec4 o;uniform mat4 uModel;uniform vec3 uCam;uniform sampler3D uN;uniform float uK,uTime;
void main(){mat3 M=mat3(uModel);float s2=dot(M[0],M[0]);vec3 ro=transpose(M)*(uCam-uModel[3].xyz)/s2;vec3 rd=normalize(lp-ro);
 float tb=max(length(lp-ro)-18.,0.);float a=0.;for(int i=0;i<24;i++){vec3 p=ro+rd*(tb+float(i)*.8);
  if(abs(p.x)>9.||abs(p.y)>9.||p.z<-5.||p.z>9.)continue;float z=p.z+4.;float r=length(p.xy);float R=1.2+z*.62;
  float shell=exp(-pow((r-R)*1.5,2.))*smoothstep(0.,2.,z)*smoothstep(12.,6.,z);float n=texture(uN,p*.11+vec3(0,0,-uTime*2.5)).r;a+=shell*smoothstep(.3,.75,n)*.17;if(a>.9)break;}
 a=clamp(a*uK,0.,.75);o=vec4(vec3(1.25,1.28,1.35)*a,a);}`);
