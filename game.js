'use strict';
/* ---------- state ---------- */
let save={pts:0,own:[0],sel:0,map:'mountain'};try{Object.assign(save,JSON.parse(localStorage.getItem('skyfall')||'{}'))}catch(e){}
const persist=()=>{try{localStorage.setItem('skyfall',JSON.stringify(save))}catch(e){}};
const inp={x:0,y:0,thr:.6,mg:false,rk:false,fl:false};
let jets=[],boats=[],shots=[],parts=[],P=null,playing=false,paused=false,chase=false,time=0,matchT=0,score=[0,0],earned=0,lock=null,lockT=0,msg='',msgT=0,hurt=0,camP=[0,500,0],camQ=[0,0,0,1],VP,IVP;
const TARGET=25;
const say=(t,s=2)=>{msg=t;msgT=s};
const fwdOf=o=>qRot(o.q,[0,0,-1]);
/* audio */
let AC=null,engG=null,engO=null,noiseB=null;
function audioInit(){try{if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();engO=AC.createOscillator();engO.type='sawtooth';const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=260;engG=AC.createGain();engG.gain.value=0;engO.connect(f).connect(engG).connect(AC.destination);engO.start();noiseB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noiseB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}AC.resume()}catch(e){}}
function snd(dur,vol,freq){if(!AC)return;const s=AC.createBufferSource();s.buffer=noiseB;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;const g=AC.createGain();g.gain.setValueAtTime(vol,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+dur);s.connect(f).connect(g).connect(AC.destination);s.start(0,Math.random()*.5,dur)}
const vol=p=>clamp(1-len(sub(p,camP))/900,0,1);
/* particles */
function puff(p,v,life,size,col,grow=0,grav=0){if(parts.length<1400)parts.push({p:[...p],v:[...v],life,max:life,size,col,grow,grav})}
const rv=s=>[(Math.random()-.5)*s,(Math.random()-.5)*s,(Math.random()-.5)*s];
function boom(p,s=1){for(let i=0;i<22*s;i++)puff(add(p,rv(8*s)),rv(60*s),.4+Math.random()*.5,4*s,[3,1.3,.3,0],14*s);for(let i=0;i<14*s;i++)puff(add(p,rv(10*s)),rv(25*s),1.5+Math.random()*1.5,5*s,[.07,.065,.06,.6],7);for(let i=0;i<14*s;i++)puff(p,rv(180),.7,.9,[3,2,.6,0],0,60);if(vol(p)>0)snd(.9,.6*vol(p),500)}
/* jets */
function spawnPos(team,i){const y=MAP==='city'?140:MAP==='ocean'?160:290,z=MAP==='city'?2050:1550;return [(i-2.5)*110,y+(i%3)*20,team?-z:z]}
function resetJet(j){j.p=spawnPos(j.team,j.i);while(solidAt(j.p,30))j.p[1]+=40;j.q=qAxis([0,1,0],j.team?Math.PI:0);j.hp=j.max;j.lastHit=-99;j.alive=true;j.spd=150;j.cd=1+Math.random();j.mcd=8+Math.random()*8;j.fcd=0;j.evade=0;j.tgt=null;j.trail=[];j.vortex=0;j.safe=2.5}
function makeJet(team,i,player){const type=player?save.sel:(i*3+team*2)%5,s=PLANES[type];const j={team,i,player,type,max:player?s.hp:100,name:player?'YOU':(team?['Hawk','Raven','Fang','Jackal','Cobra','Ghost'][i]:['Ace','Bolt','Comet','Dusk','Echo','Flint'][i]),rad:13};resetJet(j);return j}
function boatSpawn(type){for(let t=0;t<400;t++){const x=(Math.random()-.5)*3400,z=(Math.random()-.5)*2600;let ok=true;for(let a=0;a<8;a++)if(hAt(x+Math.cos(a*.785)*190,z+Math.sin(a*.785)*190)>-8)ok=false;if(hAt(x,z)>-8||boats.some(b=>Math.hypot(b.c[0]-x,b.c[1]-z)<250))ok=false;
  if(ok||t>390){const max=[600,220,300,90][type];return {type,c:[x,z],r:type===3?150:70,a:Math.random()*6.28,w:(type===3?.22:.07)*(Math.random()<.5?-1:1),p:[x,0,z],hp:max,max,alive:true,sink:0,cd:2+Math.random()*3,boat:true,team:2,rad:[38,22,30,12][type],name:['Battleship','Pirate','Freighter','Gunboat'][type]}}}}
function damage(t,d,from){
 if(!t.alive||(t.safe>0))return;t.hp-=d;t.lastHit=time;
 if(t===P){hurt=Math.min(1,hurt+d/40);if(navigator.vibrate&&d>8)try{navigator.vibrate(60)}catch(e){}}
 if(from===P&&!t.boat)t.hitByP=time;
 if(t.hp<=0){t.hp=0;t.alive=false;boom(t.p,t.boat?2:1.4);
  if(from===P){save.pts+=50;earned+=50;persist();say(t.name+(t.boat?' sunk':' shot down')+'  +50')}
  if(!t.boat){if(from&&!from.boat&&from.team!==t.team)score[from.team]++;else if(t===P&&!(from&&from.boat))score[1]++;t.resp=5}
  if(t===P){say('You were shot down',3);if(MAP==='ocean')boats=boats.map(b=>b.alive?b:boatSpawn(b.type))}
 }
}
function fireGun(j,dir,dmg){const f=add(j.p,qRot(j.q,[(j.gs=-(j.gs||1))*2.2,-.8,-9]));shots.push({p:f,v:mul(norm(add(dir,rv(j.player?.006:.035))),950),life:1.3,dmg,o:j,team:j.team});if(Math.random()<.5&&vol(f)>0)snd(.08,(j.player?.18:.08)*vol(f),2500)}
function fireRocket(j,t){const d=fwdOf(j);shots.push({p:add(j.p,qRot(j.q,[(Math.random()<.5?-1:1)*4,-1.5,-2])),v:mul(d,j.spd+90),life:6,dmg:j.player?70:24,o:j,team:j.team,rocket:true,t});snd(.7,.4*vol(j.p),900)}
function flares(j){for(let i=0;i<7;i++){const f={p:[...j.p],v:add(mul(fwdOf(j),j.spd*.4),add(rv(70),[0,-20,0])),life:2.5,flare:true,o:j};shots.push(f);for(const s of shots)if(s.rocket&&s.t===j&&Math.random()<.35)s.t=f}}
function turnToward(j,d,rate,dt){const f=fwdOf(j),c=cross(f,d),cl=len(c),ang=Math.atan2(cl,dot(f,d));let yawErr=0;
 if(ang>.001){const ax=cl>1e-4?mul(c,1/cl):[0,1,0];const step=Math.min(ang,rate*dt);j.q=qNorm(qMul(qAxis(ax,step),j.q));yawErr=ax[1]*ang}
 roll(j,clamp(-yawErr*2.2,-1.25,1.25),dt*3)}
function roll(j,target,k){const f=fwdOf(j),lr=cross(f,[0,1,0]);if(len(lr)<.05)return 0;const l=norm(lr),r=qRot(j.q,[1,0,0]),b=Math.atan2(dot(cross(l,r),f),dot(l,r));let d=target-b;d=Math.atan2(Math.sin(d),Math.cos(d));j.q=qNorm(qMul(qAxis(f,d*Math.min(1,k)),j.q));return b}
function collide(j){const s=solidAt(j.p,5);if(!s)return;
 /* a crash kills you outright; bots and freshly respawned jets bounce off */
 if(j.player&&j.safe<=0){damage(j,j.hp,null);say('You crashed',3);return}
 if(s==='ground'){j.p[1]=Math.max(hAt(j.p[0],j.p[2]),0)+14;const f=fwdOf(j),ax=norm(cross(f,[0,1,0]));j.q=qNorm(qMul(qAxis(ax,Math.max(0,.35-Math.asin(clamp(f[1],-1,1)))),j.q))}
 else{const back=fwdOf(j);j.p=sub(j.p,mul(back,14));j.p[1]+=8;j.q=qNorm(qMul(qAxis([0,1,0],Math.PI*.6),j.q))}
 if(j.safe<=0){damage(j,15,null);j.safe=.8;if(j.player&&j.alive)say('Impact!',1)}
 for(let i=0;i<10;i++)puff(j.p,rv(60),.5,2,[2,1.4,.5,0],0,40)}
function updatePlayer(j,dt){
 const s=PLANES[j.type],t=inp.thr;
 const target=(t<.16?35+t*200:t>.82?305:lerp(90,200,(t-.16)/.66))*s.spd;
 let f=fwdOf(j);j.spd+=(target-j.spd)*dt*(target>j.spd?.9:.6);j.spd-=f[1]*30*dt;j.spd=clamp(j.spd,30,430);
 const stall=sstep(95,55,j.spd),auth=1-stall*.65;
 const pitch=Math.asin(clamp(f[1],-1,1));let dp=inp.y*s.turn*auth*dt;
 if(Math.abs(inp.y)<.08&&!stall)dp-=pitch*dt*.5;
 dp=clamp(pitch+dp,-1.35,1.35)-pitch;
 const lr=norm(cross(f,[0,1,0]));j.q=qNorm(qMul(qAxis(lr,dp),j.q));
 j.q=qNorm(qMul(qAxis([0,1,0],-inp.x*s.turn*auth*dt),j.q));
 roll(j,inp.x*1.15,dt*5);
 if(stall>0){const f2=fwdOf(j);j.q=qNorm(qMul(qAxis(norm(cross(f2,[0,1,0])),-stall*dt*.7*(Math.asin(f2[1])>-1.1?1:0)),j.q));j.p[1]-=stall*75*dt;if(Math.random()<dt*3)say('STALL: push the speed bar up',.6)}
 j.vortex=clamp((Math.abs(inp.x)+Math.abs(inp.y))*sstep(100,200,j.spd)+sstep(230,330,j.spd)*.4,0,1);
 /* arena edge */
 if(Math.hypot(j.p[0],j.p[2])>ARENA){turnToward(j,norm([-j.p[0],0,-j.p[2]]),1,dt);say('Returning to the battle area',.5)}
 /* lock on: cone + clear line of sight */
 f=fwdOf(j);let best=null,ba=.25;
 for(const o of [...jets,...boats]){if(!o.alive||o.team===0)continue;const d=sub(o.p,j.p),L=len(d);if(L>1300)continue;const a=Math.acos(clamp(dot(f,mul(d,1/L)),-1,1));if(a<(o===lock?.33:ba)&&(a<ba||o===lock)&&lineOfSight(j.p,add(o.p,[0,o.boat?14:0,0]))){best=o;ba=a}}
 if(best!==lock){lock=best;lockT=0}else if(lock)lockT+=dt;
 j.cd-=dt;
 if(inp.mg&&j.cd<=0){j.cd=.075;let dir=f;
  for(const o of [...jets,...boats]){if(!o.alive||o.team===0)continue;const d=sub(add(o.p,[0,o.boat?8:0,0]),j.p),L=len(d);if(L>900)continue;const lead=o.boat?d:add(d,mul(fwdOf(o),o.spd*L/950)),n=norm(lead);if(dot(f,n)>.988){dir=n;break}}
  fireGun(j,dir,s.dmg)}
 if(j.rkN<=0){j.rkT-=dt;if(j.rkT<=0){j.rkN=s.rk;say('Rockets reloaded',1)}}
 if(inp.rk){inp.rk=false;if(j.rkN>0){j.rkN--;fireRocket(j,lock&&lockT>.35?lock:null);if(!j.rkN)j.rkT=12}}
 if(j.flN<=0&&j.flT>0)j.flT-=dt;
 if(inp.fl){inp.fl=false;if(j.flN>0){j.flN--;flares(j);snd(.4,.25,4000);if(!j.flN)j.flT=20}else if(j.flT<=0){j.flN=s.fl;say('Flares reloaded',1)}}
}
function updateBot(j,dt){
 j.think=(j.think||0)-dt;
 if(j.think<=0||!j.tgt||!j.tgt.alive){j.think=2+Math.random()*3;let bd=1e9;j.tgt=null;for(const o of jets)if(o.alive&&o.team!==j.team){const d=len(sub(o.p,j.p))*(.4+Math.random())*(o.player&&jets.filter(k=>k.tgt===o).length>1?3:1);if(d<bd){bd=d;j.tgt=o}}}
 const f=fwdOf(j);let d=f,dist=1e9;
 if(j.tgt){const rel=sub(j.tgt.p,j.p);dist=len(rel);d=norm(add(rel,mul(fwdOf(j.tgt),j.tgt.spd*dist/950)))}
 if(dist<110)j.evade=1.6;
 if(j.evade>0){j.evade-=dt;d=norm(add(cross(d,[0,1,0]),[0,.3,0]))}
 const floor=Math.max(hAt(j.p[0],j.p[2]),0)+70;if(j.p[1]<floor)d=norm([d[0],Math.max(d[1],.6),d[2]]);
 if(j.p[1]>Math.min(800,CEIL-50))d=norm([d[0],-.3,d[2]]);
 let danger=false;for(const t of [.7,1.5,2.4]){const a=add(j.p,mul(f,j.spd*t));if(solidAt(a,22)){danger=true;break}}
 if(danger){let best=null;for(const a of [.6,-.6,1.2,-1.2]){const c=qRot(qAxis([0,1,0],a),norm([f[0],Math.max(f[1],.05),f[2]]));if([.5,1,1.7,2.4].every(t=>!solidAt(add(j.p,mul(c,j.spd*t)),18))){best=c;break}}d=best||norm(add(mul(f,.3),[0,1,0]))}
 if(Math.hypot(j.p[0],j.p[2])>ARENA)d=norm([-j.p[0],0,-j.p[2]]);
 turnToward(j,d,danger?2.2:j.team?.8:.9,dt);
 j.spd+=((dist>600?190:135)-j.spd)*dt*.6;j.vortex=clamp(1-dot(f,d)*1.0+(j.spd>180?.25:0),0,1)*3;j.vortex=Math.min(j.vortex,1);
 j.cd-=dt;const aim=dot(fwdOf(j),d);
 if(j.tgt&&!danger&&dist<520&&aim>.99){if(j.cd<=0){fireGun(j,norm(add(fwdOf(j),sub(d,f))),j.team?(j.tgt.player?3:5):4);j.burst=(j.burst||0)+1;j.cd=j.burst%8?.11:1.3+Math.random()}}
 j.mcd-=dt;
 if(j.tgt&&j.mcd<=0&&dist>250&&dist<900&&aim>.95&&lineOfSight(j.p,j.tgt.p)){j.mcd=13+Math.random()*10;if(!(j.tgt.player&&shots.some(s=>s.rocket&&s.t===P)))fireRocket(j,j.tgt)}
 j.fcd-=dt;if(j.fcd<=0&&shots.some(s=>s.rocket&&s.t===j&&len(sub(s.p,j.p))<250)){j.fcd=12;flares(j)}
}
function updateJets(dt){
 for(const j of jets){
  if(!j.alive){j.resp-=dt;if(j.resp<=0){resetJet(j);if(j.player){const s=PLANES[j.type];j.rkN=s.rk;j.flN=s.fl;j.flT=0}}continue}
  j.safe-=dt;if(j.player&&time-j.lastHit>4)j.hp=Math.min(j.max,j.hp+j.max*.05*dt);if(j.player)updatePlayer(j,dt);else updateBot(j,dt);
  j.p=add(j.p,mul(fwdOf(j),j.spd*dt));
  if(j.p[1]>CEIL){j.p[1]=CEIL;const u=fwdOf(j);if(u[1]>0)j.q=qNorm(qMul(qAxis(norm(cross(u,[0,1,0])),-Math.asin(Math.min(u[1],1))*Math.min(1,dt*6)),j.q));if(j.player)say('Maximum altitude',.5)}
  collide(j);
  if(j.hp<j.max*.4&&Math.random()<dt*20)puff(j.p,rv(8),1.6,2.5,[.08,.08,.08,.55],5);
  const s=PLANES[j.type],z=-2.5+s.sweep+s.tip;
  j.trail.unshift([add(j.p,qRot(j.q,[-s.span,0,z])),add(j.p,qRot(j.q,[s.span,0,z])),j.vortex]);if(j.trail.length>26)j.trail.pop();
 }
}
function updateBoats(dt){
 for(const b of boats){
  if(!b.alive){if(b.sink<14){b.sink+=dt;b.p[1]=-b.sink*3.2;if(Math.random()<dt*18){puff(add(b.p,[...rv(30)].map((v,i)=>i===1?5-b.p[1]:v)),[0,14,0],2.5,7,[.06,.06,.06,.6],8);puff([b.p[0]+rv(40)[0],2,b.p[2]+rv(40)[0]],[0,8,0],1,4,[.7,.75,.8,.7],6,12)}}continue}
  b.a+=b.w*dt;b.p=[b.c[0]+Math.cos(b.a)*b.r,Math.sin(time*1.3+b.c[0])*.7,b.c[1]+Math.sin(b.a)*b.r];
  b.yaw=Math.atan2(Math.sin(b.a)*Math.sign(b.w),-Math.cos(b.a)*Math.sign(b.w));
  if(Math.random()<dt*14){const back=[Math.sin(b.yaw),0,Math.cos(b.yaw)];puff(add([b.p[0],1,b.p[2]],mul(back,b.rad*1.4)),mul(back,6),2,3,[.5,.55,.6,.45],6)}
  if(b.hp<b.max*.5&&Math.random()<dt*10)puff(add(b.p,[0,18,0]),[3,16,0],3,6,[.05,.05,.05,.6],8);
  b.cd-=dt;if(b.cd<=0){b.cd=[1.5,2.6,3,1.8][b.type]+Math.random()*1.5;let t=null,bd=[800,550,450,450][b.type];for(const j of jets)if(j.alive){const d=len(sub(j.p,b.p))*(j.team?1.4:1);if(d<bd){bd=d;t=j}}
   if(t){const from=add(b.p,[0,18,0]),lead=add(t.p,mul(fwdOf(t),t.spd*bd/420*.8)),dir=norm(add(norm(sub(lead,from)),rv(.09)));
    shots.push({p:from,v:mul(dir,420),life:2.4,dmg:[8,7,4,3][b.type],o:b,team:2,shell:true});for(let i=0;i<5;i++)puff(from,add(mul(dir,30),rv(14)),.9,3,[.3,.28,.25,.5],6);if(vol(b.p)>0)snd(.35,.3*vol(b.p),350)}}
 }
}
function updateShots(dt){
 for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.life-=dt;const old=[...s.p];
  if(s.flare){s.v[1]-=25*dt;s.v=mul(s.v,1-dt*.8);if(Math.random()<.7)puff(s.p,rv(5),.9,1.6,[3,1.7,.8,0],2)}
  if(s.rocket){const sp=Math.min(len(s.v)+260*dt,s.o.player?560:390);let d=norm(s.v);if(s.t&&(s.t.alive||s.t.flare&&s.t.life>0)){const want=norm(sub(add(s.t.p,[0,s.t.boat?10:0,0]),s.p)),c=cross(d,want),a=Math.atan2(len(c),dot(d,want));if(a>.001&&a<1.9)d=qRot(qAxis(norm(c),Math.min(a,(s.o.player?2.6:1.1)*dt)),d)}s.v=mul(d,sp);puff(s.p,rv(4),1.3,1.4,[.45,.45,.47,.45],4);puff(s.p,[0,0,0],.08,2.4,[3,1.6,.5,0])}
  s.p=add(s.p,mul(s.v,dt));let dead=s.life<=0;
  if(!dead&&!s.flare){
   const seg=sub(s.p,old),L2=dot(seg,seg)||1;
   for(const t of [...jets,...boats]){if(!t.alive||t.team===s.team||(s.shell&&t.boat))continue;const c=t.boat?add(t.p,[0,9,0]):t.p,u=clamp(dot(sub(c,old),seg)/L2,0,1),d=len(sub(add(old,mul(seg,u)),c));
    if(d<t.rad*(s.o===P?1:.7)+(s.rocket?7:0)){damage(t,s.dmg,s.o);dead=true;if(s.rocket)boom(s.p,.8);else for(let k=0;k<4;k++)puff(s.p,rv(40),.25,1.2,[3,2,.7,0]);break}}
   if(!dead&&s.t&&s.t.flare&&len(sub(s.t.p,s.p))<20){dead=true;boom(s.p,.5)}
   if(!dead&&solidAt(s.p,0)){dead=true;if(s.rocket)boom(s.p,.8);else{const wet=MAP!=='city'&&s.p[1]<1;for(let k=0;k<3;k++)puff(s.p,add(rv(14),[0,22,0]),.6,1.5,wet?[.7,.75,.8,.7]:[.3,.25,.2,.7],4,40)}}
  }
  if(dead)shots.splice(i,1);
 }
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=dt;if(p.life<=0){parts[i]=parts[parts.length-1];parts.pop();continue}p.v[1]-=p.grav*dt;p.p[0]+=p.v[0]*dt;p.p[1]+=p.v[1]*dt;p.p[2]+=p.v[2]*dt;p.size+=p.grow*dt}
}
function step(dt){
 time+=dt;matchT-=dt;msgT-=dt;hurt=Math.max(0,hurt-dt*1.2);
 updateJets(dt);updateBoats(dt);updateShots(dt);if(MAP==='city')updateCars(dt);
 /* camera */
 const f=fwdOf(P),lr=cross(f,[0,1,0]),r=qRot(P.q,[1,0,0]),l=norm(lr),bank=Math.atan2(dot(cross(l,r),f),dot(l,r));
 if(P.alive){
  if(chase){const want=qNorm(qMul(qAxis(f,-bank*.7),P.q));camQ=qSlerp(camQ,want,Math.min(1,dt*7));let c=add(P.p,qRot(camQ,[0,9,36]));c[1]=Math.max(c[1],Math.max(hAt(c[0],c[2]),0)+4);camP=c}
  else{camQ=qNorm(qMul(qAxis(f,-bank*.55),P.q));camP=add(P.p,qRot(P.q,[0,1.5,-6]))}
 }
 if(engG){engG.gain.value=playing&&!paused&&P.alive?.035+(P.spd>250?.035:0):0;engO.frequency.value=38+P.spd*.22}
 if(score[0]>=TARGET||score[1]>=TARGET||matchT<=0)endMatch();
}
