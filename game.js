'use strict';
/* ---------- state ---------- */
let save={pts:0,own:[0],sel:0,map:'mountain'};try{Object.assign(save,JSON.parse(localStorage.getItem('skyfall')||'{}'))}catch(e){}
const persist=()=>{try{localStorage.setItem('skyfall',JSON.stringify(save))}catch(e){}};
const inp={x:0,y:0,thr:.6,mg:false,rk:false,fl:false};
let jets=[],boats=[],shots=[],parts=[],P=null,playing=false,paused=false,chase=false,time=0,matchT=0,score=[0,0],earned=0,lock=null,lockT=0,msg='',msgT=0,hurt=0,camP=[0,500,0],camQ=[0,0,0,1],VP,IVP;
const TARGET=50;
let die=null,pcars=[];
const say=(t,s=2)=>{msg=t;msgT=s};
const fwdOf=o=>qRot(o.q,[0,0,-1]);
/* audio */
let AC=null,engG=null,engF=null,OUT=null,SFX=null;
function audioInit(){try{if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();
  OUT=AC.createDynamicsCompressor();OUT.threshold.value=-14;OUT.ratio.value=6;OUT.connect(AC.destination);
  SFX={};for(const [k,list] of Object.entries(synthSounds(AC.sampleRate)))SFX[k]=list.map(d=>{const b=AC.createBuffer(1,d.length,AC.sampleRate);b.getChannelData(0).set(d);return b});
  /* jet engine: looping roar */
  const n=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=n.getChannelData(0);let y=0;for(let i=0;i<d.length;i++){y=y*.96+(Math.random()*2-1)*.2;d[i]=y}
  const s=AC.createBufferSource();s.buffer=n;s.loop=true;engF=AC.createBiquadFilter();engF.type='lowpass';engF.frequency.value=400;engG=AC.createGain();engG.gain.value=0;s.connect(engF).connect(engG).connect(OUT);s.start()}AC.resume()}catch(e){}}
function sfx(name,v,delay=0){if(!SFX||!(v>.005))return;const l=SFX[name],s=AC.createBufferSource(),g=AC.createGain();s.buffer=l[Math.random()*l.length|0];s.playbackRate.value=.94+Math.random()*.12;g.gain.value=v;s.connect(g).connect(OUT);s.start(AC.currentTime+delay)}
const vol=p=>clamp(1-len(sub(p,camP))/900,0,1);
/* particles */
function puff(p,v,life,size,col,grow=0,grav=0){if(parts.length<1400)parts.push({p:[...p],v:[...v],life,max:life,size,col,grow,grav})}
const rv=s=>[(Math.random()-.5)*s,(Math.random()-.5)*s,(Math.random()-.5)*s];
function boom(p,s=1){for(let i=0;i<22*s;i++)puff(add(p,rv(8*s)),rv(60*s),.4+Math.random()*.5,4*s,[3,1.3,.3,0],14*s);for(let i=0;i<14*s;i++)puff(add(p,rv(10*s)),rv(25*s),1.5+Math.random()*1.5,5*s,[.07,.065,.06,.6],7);for(let i=0;i<14*s;i++)puff(p,rv(180),.7,.9,[3,2,.6,0],0,60);sfx('boom',.8*vol(p))}
/* jets */
function spawnPos(team,i){const y=MAP==='city'?140:MAP==='ocean'?160:290,z=MAP==='city'?2050:1550;return [(i-2.5)*110,y+(i%3)*20,team?-z:z]}
function resetJet(j){j.p=spawnPos(j.team,j.i);while(solidAt(j.p,30))j.p[1]+=40;j.q=qAxis([0,1,0],j.team?Math.PI:0);j.hp=j.max;j.lastHit=-99;j.alive=true;j.spd=150;j.cd=1+Math.random();j.mcd=8+Math.random()*8;j.fcd=0;j.evade=0;j.tgt=null;j.trail=[];j.vortex=0;j.safe=2.5;j.shield=j.power=j.turbo=0;j.life++;j.by=null;j.tp=null;j.gun=0}
const NAMES=['Ace','Bolt','Comet','Dusk','Echo','Flint','Hawk','Raven','Fang','Jackal','Cobra','Ghost'];
const botType=slot=>((slot%6)*3+(slot/6|0)*2)%5;
function makeJet(slot){const j={slot,key:'j'+slot,team:slot/6|0,i:slot%6,player:false,human:false,type:botType(slot),max:100,name:NAMES[slot],rad:13,life:0,rn:0,rt:null,fn:0,gunT:-9};resetJet(j);return j}
/* a seat changes hands: the jet respawns for its new pilot */
function setRole(j,human,type){j.human=human;j.type=type;j.max=human?PLANES[type].hp:100;j.name=human?'Player '+(j.slot+1):NAMES[j.slot];j.life+=100;resetJet(j)}
function takeSeat(slot){if(P)P.player=false;P=jets[slot];P.player=true;P.name='YOU';const s=PLANES[P.type];P.rkN=s.rk;P.flN=1;P.flT=P.rkT=0;die=null;lock=null;camQ=P.q;camP=[...P.p];if(time>0)say(P.team?'You joined the second team':'You joined the first team',2)}
function boatSpawn(type){for(let t=0;t<400;t++){const x=(Math.random()-.5)*3400,z=(Math.random()-.5)*2600;let ok=true;for(let a=0;a<8;a++)if(hAt(x+Math.cos(a*.785)*190,z+Math.sin(a*.785)*190)>-8)ok=false;if(hAt(x,z)>-8||boats.some(b=>Math.hypot(b.c[0]-x,b.c[1]-z)<250))ok=false;
  if(ok||t>390){const max=[600,220,300,90][type];return {type,c:[x,z],r:type===3?150:70,a:Math.random()*6.28,w:(type===3?.22:.07)*(Math.random()<.5?-1:1),p:[x,0,z],hp:max,max,alive:true,sink:0,cd:2+Math.random()*3,boat:true,team:2,rad:[38,22,30,12][type],name:['Battleship','Pirate','Freighter','Gunboat'][type]}}}}
function riverShip(i){const r=RIVERS[[0,0,1,1,1,2,3,0][i%8]];let s=0;for(let k=0;k<40;k++){s=1+Math.random()*(r.length-3);const a=r[s|0];if(Math.hypot(a[0],a[1])<2050&&hAt(a[0],a[1])<-8&&Math.abs(a[1])<1900)break}
 return {type:1,river:r,s,i,dir:Math.random()<.5?1:-1,p:[0,0,0],hp:220,max:220,alive:true,sink:0,cd:3,boat:true,team:2,rad:22,name:'Pirate'}}
function roadCell(){const roads=tiles.map((t,i)=>t?i:-1).filter(i=>i>=0);for(;;){const k=roads[Math.random()*roads.length|0],x=(k%TN-TN/2+.5)*TS,z=((k/TN|0)-TN/2+.5)*TS;if(Math.abs(x)<1400&&Math.abs(z)<1400)return k}}
function police(type){const k=roadCell(),x=(k%TN-TN/2+.5)*TS,z=((k/TN|0)-TN/2+.5)*TS,team=2;
 if(type===4){const c={type,c:[x,z],y:90+Math.random()*170,a:Math.random()*6.28,p:[x,150,z],hp:90,max:90,rad:11,name:'Police heli'};return Object.assign(c,{alive:true,sink:0,cd:2+Math.random()*3,boat:true,team,off:0})}
 const ds=[0,1,2,3].filter(d=>tiles[k]&(1<<d));return {type,car:{i:k%TN,j:k/TN|0,d:ds[0]||0,t:0,v:30},p:[x,3,z],hp:60,max:60,rad:9,name:'Police',alive:true,sink:0,cd:2+Math.random()*3,boat:true,team,off:3}}
const newUnit=(u,n,life)=>Object.assign(u,{key:'u'+n,life,sc:0,sd:null,by:null});
const respawnUnit=(b,n)=>newUnit(b.river?riverShip(b.i):b.type>3?police(b.type):boatSpawn(b.type),n,b.life+1);
/* rockets need a steady aim: narrow cone, clear view, and a longer hold */
const LOCK_TIME=1;
const POWERS=[
 {name:'+3 ROCKETS',col:[1,.12,.08],use:j=>{j.rkN+=3}},
 {name:'REPAIR',col:[.1,1,.25],use:j=>{j.hp=j.max}},
 {name:'SHIELD',col:[.1,.45,1],use:j=>{j.shield=8}},
 {name:'DOUBLE GUNS',col:[1,.65,0],use:j=>{j.power=10}},
 {name:'TURBO',col:[.8,.15,1],use:j=>{j.turbo=8}}];
/* each phone tracks its own rings, so everyone gets a turn at every ring */
function updateRings(dt){for(const r of rings){if(r.wait>0){r.wait-=dt;continue}
 if(P.alive&&len(sub(P.p,r.p))<28){r.wait=25;const k=POWERS[r.kind];k.use(P);say(k.name+'!',2);sfx('power',.5)}}}
function findLock(j,dt){const f=fwdOf(j);let best=null,ba=.12;
 for(const o of [...jets,...boats]){if(!o.alive||o.team===j.team)continue;const d=sub(o.p,j.p),L=len(d);if(L>1000)continue;const a=Math.acos(clamp(dot(f,mul(d,1/L)),-1,1));if(a<(o===lock?.15:ba)&&(a<ba||o===lock)&&lineOfSight(j.p,add(o.p,[0,o.boat?(o.off??9)*1.4:0,0]))){best=o;ba=a}}
 if(best!==lock){lock=best;lockT=0}else if(lock){if(lockT<=LOCK_TIME&&lockT+dt>LOCK_TIME)sfx('beep',.35);lockT+=dt}}
/* crash: the jet is seen flying into what it hit, then blows up */
function startDeath(t,crash){const d=fwdOf(t),at=[...t.p];let cam=null;
 for(const [back,up,side] of [[70,22,30],[60,25,-35],[45,45,0],[30,60,20],[-60,40,0],[0,90,5]]){const s=norm(cross(d,[0,1,0])),c=add(add(sub(at,mul(d,back)),[0,up,0]),mul(s,side));if(!solidAt(c,6)&&lineOfSight(c,sub(at,mul(d,14)))){cam=c;break}}
 die={t:crash?0:.5,at,dir:d,cam:cam||add(at,[0,90,40]),done:false,type:t.type,q:t.q}}
function updateDeath(dt){if(!die)return;die.t+=dt;const out=sub(die.at,mul(die.dir,8));
 if(!die.done&&die.t>=.5){die.done=true;boom(out,2.2);for(let i=0;i<60;i++)puff(out,add(rv(140),[0,40,0]),1+Math.random()*1.5,1.4,[.05,.045,.04,.95],0,70);for(let i=0;i<50;i++)puff(out,add(rv(190),[0,30,0]),.8+Math.random(),1.2,[4,1.8,.4,0],0,60);
  if(MAP!=='city'&&die.at[1]<12)for(let i=0;i<70;i++)puff([die.at[0],1,die.at[2]],[(Math.random()-.5)*50,30+Math.random()*75,(Math.random()-.5)*50],1.6,3.5,[.75,.8,.85,.8],4,60)}
 if(die.done&&die.t<4&&Math.random()<dt*25){puff(add(out,rv(10)),add(rv(6),[0,14,0]),2.5,6,[.06,.055,.05,.65],6);puff(add(out,rv(8)),[0,8,0],.6,4,[3,1.2,.2,0],4)}
 const look=norm(sub(die.at,die.cam));camP=die.cam;camQ=qMul(qAxis([0,1,0],Math.atan2(-look[0],-look[2])),qAxis([1,0,0],Math.asin(look[1])))}
function onDeath(t,from){
 if(from===P&&t!==P&&t.team!==P.team){save.pts+=50;earned+=50;persist();say(t.name+(t.boat?' sunk':' shot down')+'  +50')}
 if(!t.boat&&isHost()){if(from&&!from.boat&&from.team!==t.team)score[from.team]++;else if(t.human&&!(from&&from.boat))score[1-t.team]++;
  if(t.human)boats=boats.map((b,n)=>b.alive?b:respawnUnit(b,n))}}
function damage(t,d,from){
 if(!t.alive||(t.safe>0)||(from&&t.shield>0))return;
 if(!owns(t)){ /* tell its owner; only report damage this phone's own side of the game dealt */
  if(NET&&from&&owns(from)){const k=t.key+'_'+t.life,r=NET.d[k]||(NET.d[k]=[0,from.key]);r[0]=R1(r[0]+d);r[1]=from.key}return}
 t.hp-=d;t.lastHit=time;
 if(t===P){if(from)sfx('hit',.35);hurt=Math.min(1,hurt+d/40);if(navigator.vibrate&&d>8)try{navigator.vibrate(60)}catch(e){}}
 if(t.hp<=0){t.hp=0;t.alive=false;t.by=from?from.key:null;
  if(t===P){startDeath(t,!from);say('You were shot down',3)}else boom(t.p,t.boat?2:1.4);
  if(!t.boat)t.resp=5;
  onDeath(t,from)}
}
function fireGun(j,dir,dmg){j.gunT=time;const f=add(j.p,qRot(j.q,[(j.gs=-(j.gs||1))*2.2,-.8,-9]));shots.push({p:f,v:mul(norm(add(dir,rv(j.player?.006:.035))),950),life:1.3,dmg,o:j,team:j.team});if(j.player)sfx('gun',.55);else sfx('gunfar',.35*vol(f))}
function fireRocket(j,t){j.rn++;j.rt=t?t.key:null;const d=fwdOf(j);shots.push({p:add(j.p,qRot(j.q,[(Math.random()<.5?-1:1)*4,-1.5,-2])),v:mul(d,j.spd+90),life:6,dmg:j.player?70:24,o:j,team:j.team,rocket:true,t});sfx('rocket',.7*vol(j.p))}
function flares(j,fx){if(!fx)j.fn++;for(let i=0;i<7;i++){const f={p:[...j.p],v:add(mul(fwdOf(j),j.spd*.4),add(rv(70),[0,-20,0])),life:2.5,flare:true,o:j};shots.push(f);for(const s of shots)if(s.rocket&&s.t===j&&Math.random()<.35)s.t=f}}
function turnToward(j,d,rate,dt){const f=fwdOf(j),c=cross(f,d),cl=len(c),ang=Math.atan2(cl,dot(f,d));let yawErr=0;
 if(ang>.001){const ax=cl>1e-4?mul(c,1/cl):[0,1,0];const step=Math.min(ang,rate*dt);j.q=qNorm(qMul(qAxis(ax,step),j.q));yawErr=ax[1]*ang}
 roll(j,clamp(-yawErr*2.2,-1.25,1.25),dt*3)}
function roll(j,target,k){const f=fwdOf(j),lr=cross(f,[0,1,0]);if(len(lr)<.05)return 0;const l=norm(lr),r=qRot(j.q,[1,0,0]),b=Math.atan2(dot(cross(l,r),f),dot(l,r));let d=target-b;d=Math.atan2(Math.sin(d),Math.cos(d));j.q=qNorm(qMul(qAxis(f,d*Math.min(1,k)),j.q));return b}
function wall(j){const m=BORDER-12;let hit=false;for(const k of [0,2])if(Math.abs(j.p[k])>m){const sg=Math.sign(j.p[k]);j.p[k]=sg*m;hit=true;const f=fwdOf(j);if(f[k]*sg>0){const g=[...f];g[k]=-f[k]*.7-sg*.3;const yaw=Math.atan2(-g[0],-g[2])-Math.atan2(-f[0],-f[2]);j.q=qNorm(qMul(qAxis([0,1,0],yaw),j.q))}}
 if(hit&&j===P){say('Force field',1);sfx('zap',.4)}}
function collide(j){const s=solidAt(j.p,5);if(!s)return;
 /* a crash kills you outright; bots and freshly respawned jets bounce off */
 if(j.human&&j.safe<=0){const at=[...j.p];damage(j,j.hp,null);say('You crashed',3);
  addScar([j.key+'_'+j.life,R1(at[0]),R1(at[1]),R1(at[2]),Array.isArray(s)&&s.length>6?s[6]:s==='ground'?-1:-2]);return}
 if(s==='ground'){j.p[1]=Math.max(hAt(j.p[0],j.p[2]),0)+14;const f=fwdOf(j),ax=norm(cross(f,[0,1,0]));j.q=qNorm(qMul(qAxis(ax,Math.max(0,.35-Math.asin(clamp(f[1],-1,1)))),j.q))}
 else{const back=fwdOf(j);j.p=sub(j.p,mul(back,14));j.p[1]+=8;j.q=qNorm(qMul(qAxis([0,1,0],Math.PI*.6),j.q))}
 if(j.safe<=0){damage(j,15,null);j.safe=.8;if(j.player&&j.alive)say('Impact!',1)}
 for(let i=0;i<10;i++)puff(j.p,rv(60),.5,2,[2,1.4,.5,0],0,40)}
/* lasting damage: [id, x, y, z, building] with building -1 = ground, -2 = something that stays standing */
let scars=[];
function addScar(s){if(scars.some(o=>o[0]===s[0]))return;scars.push(s);const [,x,y,z,b]=s,p=[x,y,z],v=vol(p);
 boom(p,3);sfx('crash',.4+.6*v);for(let i=0;i<50;i++)puff(add(p,rv(12)),add(rv(90),[0,45,0]),1.2+Math.random()*1.5,2.5,[.16,.12,.09,.95],2,55);
 if(b>=0){collapse(b);sfx('collapse',.35+.65*v,.15)}else if(b===-1)crater(x,z)}
function updatePlayer(j,dt){
 const s=PLANES[j.type],t=inp.thr;
 const target=(t<.16?35+t*200:t>.82?305:lerp(90,200,(t-.16)/.66))*s.spd*(j.turbo>0?1.4:1);
 j.shield-=dt;j.power-=dt;j.turbo-=dt;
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
 findLock(j,dt);f=fwdOf(j);
 j.cd-=dt;
 if(inp.mg&&j.cd<=0){j.cd=.075;let dir=f;
  for(const o of [...jets,...boats]){if(!o.alive||o.team===j.team)continue;const d=sub(add(o.p,[0,o.boat?8:0,0]),j.p),L=len(d);if(L>900)continue;const lead=o.boat?d:add(d,mul(fwdOf(o),o.spd*L/950)),n=norm(lead);if(dot(f,n)>.988){dir=n;break}}
  fireGun(j,dir,s.dmg*(j.power>0?2:1))}
 if(j.rkN<=0){j.rkT-=dt;if(j.rkT<=0){j.rkN=s.rk;say('Rockets reloaded',1)}}
 if(inp.rk){inp.rk=false;if(j.rkN>0){j.rkN--;fireRocket(j,lock&&lockT>LOCK_TIME?lock:null);if(!j.rkN)j.rkT=12}}
 if(inp.fl){inp.fl=false;flares(j);sfx('flare',.5)}
}
function updateBot(j,dt){
 j.think=(j.think||0)-dt;
 if(j.think<=0||!j.tgt||!j.tgt.alive){j.think=2+Math.random()*3;let bd=1e9;j.tgt=null;for(const o of jets)if(o.alive&&o.team!==j.team){const d=len(sub(o.p,j.p))*(.4+Math.random())*(o.human&&jets.filter(k=>k.tgt===o).length>1?3:1);if(d<bd){bd=d;j.tgt=o}}}
 const f=fwdOf(j);let d=f,dist=1e9;
 if(j.tgt){const rel=sub(j.tgt.p,j.p);dist=len(rel);d=norm(add(rel,mul(fwdOf(j.tgt),j.tgt.spd*dist/950)))}
 if(dist<110)j.evade=1.6;
 if(j.evade>0){j.evade-=dt;d=norm(add(cross(d,[0,1,0]),[0,.3,0]))}
 const floor=Math.max(hAt(j.p[0],j.p[2]),0)+70;if(j.p[1]<floor)d=norm([d[0],Math.max(d[1],.6),d[2]]);
 if(j.p[1]>Math.min(800,CEIL-50))d=norm([d[0],-.3,d[2]]);
 let danger=false;for(const t of [.7,1.5,2.4]){const a=add(j.p,mul(f,j.spd*t));if(solidAt(a,22)){danger=true;break}}
 if(danger){let best=null;for(const a of [.6,-.6,1.2,-1.2]){const c=qRot(qAxis([0,1,0],a),norm([f[0],Math.max(f[1],.05),f[2]]));if([.5,1,1.7,2.4].every(t=>!solidAt(add(j.p,mul(c,j.spd*t)),18))){best=c;break}}d=best||norm(add(mul(f,.3),[0,1,0]))}
 if(Math.max(Math.abs(j.p[0]),Math.abs(j.p[2]))>BORDER-220)d=norm([-j.p[0],0,-j.p[2]]);
 for(const h of jets)if(h.human&&h.alive){const away=sub(j.p,h.p);if(len(away)<85)d=norm(away)}
 turnToward(j,d,danger?2.2:j.team?.8:.9,dt);
 j.spd+=((dist>600?190:135)-j.spd)*dt*.6;j.vortex=clamp(1-dot(f,d)*1.0+(j.spd>180?.25:0),0,1)*3;j.vortex=Math.min(j.vortex,1);
 j.cd-=dt;const aim=dot(fwdOf(j),d);
 if(j.tgt&&!danger&&dist<520&&aim>.99){if(j.cd<=0){fireGun(j,norm(add(fwdOf(j),sub(d,f))),j.tgt.human?3:4);j.burst=(j.burst||0)+1;j.cd=j.burst%8?.11:1.3+Math.random()}}
 j.mcd-=dt;
 if(j.tgt&&j.mcd<=0&&dist>250&&dist<900&&aim>.95&&lineOfSight(j.p,j.tgt.p)){j.mcd=13+Math.random()*10;if(!(j.tgt.human&&shots.some(s=>s.rocket&&s.t===j.tgt)))fireRocket(j,j.tgt)}
 j.fcd-=dt;if(j.fcd<=0&&shots.some(s=>s.rocket&&s.t===j&&len(sub(s.p,j.p))<250)){j.fcd=12;flares(j)}
}
function trail(j){const s=PLANES[j.type],z=-2.5+s.sweep+s.tip;j.trail.unshift([add(j.p,qRot(j.q,[-s.span,0,z])),add(j.p,qRot(j.q,[s.span,0,z])),j.vortex]);if(j.trail.length>26)j.trail.pop()}
function updateRemote(j,dt){if(!j.alive||!j.tp)return;
 j.tp=add(j.tp,mul(qRot(j.tq,[0,0,-1]),j.spd*dt));const k=Math.min(1,dt*9);j.q=qSlerp(j.q,j.tq,k);const d=sub(j.tp,j.p);
 j.p=len(d)>200?[...j.tp]:add(add(j.p,mul(fwdOf(j),j.spd*dt*(1-k))),mul(d,k));
 j.cd-=dt;if(j.gun&&j.cd<=0){j.cd=.09;const f=add(j.p,qRot(j.q,[0,-.8,-9]));shots.push({fx:true,p:f,v:mul(norm(add(fwdOf(j),rv(.02))),950),life:1.3,dmg:0,o:j,team:j.team});sfx('gunfar',.3*vol(f))}
 trail(j)}
function updateJets(dt){
 for(const j of jets){
  if(!owns(j)){updateRemote(j,dt);continue}
  if(!j.alive){j.resp-=dt;if(j.resp<=0){resetJet(j);if(j===P){die=null;const s=PLANES[j.type];j.rkN=s.rk;j.flN=s.fl;j.flT=0}}continue}
  j.safe-=dt;if(j===P&&time-j.lastHit>4)j.hp=Math.min(j.max,j.hp+j.max*.05*dt);
  if(j===P)updatePlayer(j,dt);else updateBot(j,dt);
  j.p=add(j.p,mul(fwdOf(j),j.spd*dt));
  if(j.p[1]>CEIL){j.p[1]=CEIL;const u=fwdOf(j);if(u[1]>0)j.q=qNorm(qMul(qAxis(norm(cross(u,[0,1,0])),-Math.asin(Math.min(u[1],1))*Math.min(1,dt*6)),j.q));if(j===P)say('Maximum altitude',.5)}
  wall(j);collide(j);
  if(!j.alive)continue;
  if(j.hp<j.max*.4&&Math.random()<dt*20)puff(j.p,rv(8),1.6,2.5,[.08,.08,.08,.55],5);
  trail(j);
 }
 /* flying into any other plane destroys both of you */
 if(P.alive&&P.safe<=0)for(const o of jets)if(o!==P&&o.alive&&o.safe<=0&&len(sub(o.p,P.p))<15){damage(o,o.hp,o.team!==P.team?P:null);damage(P,P.hp,null);say('Mid-air collision with '+o.name,3);break}
}
function updateBoats(dt){
 if(pcars.length!==boats.filter(b=>b.car).length||pcars.some(c=>!boats.some(b=>b.car===c)))pcars=boats.filter(b=>b.car).map(b=>b.car);
 updateCars(dt,pcars);
 for(const b of boats){
  if(!b.alive){
   if(b.type===4&&b.sink<14){b.sink+=dt;b.p=[b.p[0],b.p[1]-b.sink*40*dt,b.p[2]];b.yaw+=dt*9;puff(b.p,[0,6,0],1.6,4,[.06,.06,.06,.6],6);if(b.p[1]<6){boom(b.p,1.5);b.sink=14}}
   else if(b.type===5)b.sink=14;
   else if(b.sink<14){b.sink+=dt;b.p[1]=-b.sink*3.2;if(Math.random()<dt*18){puff(add(b.p,[rv(30)[0],5-b.p[1],rv(30)[2]]),[0,14,0],2.5,7,[.06,.06,.06,.6],8);puff([b.p[0]+rv(40)[0],2,b.p[2]+rv(40)[0]],[0,8,0],1,4,[.7,.75,.8,.7],6,12)}}
   continue}
  if(!isHost()){if(b.tp){const k=Math.min(1,dt*7);b.p=b.p.map((v,i)=>lerp(v,b.tp[i],k));b.yaw=b.ty}continue}
  if(b.river){const r=b.river,k=clamp(b.s|0,0,r.length-2),A=r[k],B=r[k+1],t=b.s-k,L=Math.hypot(B[0]-A[0],B[1]-A[1])||1;b.s+=b.dir*13*dt/L;
   const n=b.s|0,next=r[clamp(n+(b.dir>0?1:0),0,r.length-1)];if(b.s<1||b.s>r.length-2||Math.hypot(next[0],next[1])>2150)b.dir*=-1,b.s=clamp(b.s,1,r.length-2);
   b.p=[lerp(A[0],B[0],t),Math.sin(time*1.3+b.i)*.6,lerp(A[1],B[1],t)];b.yaw=Math.atan2(-(B[0]-A[0])*b.dir,-(B[1]-A[1])*b.dir)}
  else if(b.type===4){b.a+=dt*.35;b.p=[b.c[0]+Math.cos(b.a)*22,b.y+Math.sin(time+b.a)*5,b.c[1]+Math.sin(b.a)*22];b.yaw=Math.atan2(Math.sin(b.a),-Math.cos(b.a))}
  else if(b.type===5){b.p=[b.car.x,3,b.car.z];b.yaw=b.car.yaw}
  else{b.a+=b.w*dt;b.p=[b.c[0]+Math.cos(b.a)*b.r,Math.sin(time*1.3+b.c[0])*.7,b.c[1]+Math.sin(b.a)*b.r];b.yaw=Math.atan2(Math.sin(b.a)*Math.sign(b.w),-Math.cos(b.a)*Math.sign(b.w))}
  if(b.type<4&&Math.random()<dt*12){const back=[Math.sin(b.yaw),0,Math.cos(b.yaw)];puff(add([b.p[0],1,b.p[2]],mul(back,b.rad*1.4)),mul(back,6),2,3,[.5,.55,.6,.45],6)}
  if(b.hp<b.max*.5&&Math.random()<dt*10)puff(add(b.p,[0,b.type>3?3:18,0]),[3,16,0],3,6,[.05,.05,.05,.6],8);
  b.cd-=dt;if(b.cd<=0){const T=b.type;b.cd=[1.5,2.6,3,1.8,2,2.4][T]+Math.random()*1.5;let t=null,bd=[800,550,450,450,600,600][T];const from=add(b.p,[0,T===4?-2:T===5?7:18,0]);
   for(const j of jets)if(j.alive){const d=len(sub(j.p,b.p));if(d<bd&&(T<4||lineOfSight(from,j.p))){bd=d;t=j}}
   if(t){const lead=add(t.p,mul(fwdOf(t),t.spd*bd/420*.8)),dir=norm(add(norm(sub(lead,from)),rv(.09)));b.sc++;b.sd=dir.map(R3);
    shots.push({p:from,v:mul(dir,420),life:2.4,dmg:[8,7,4,3,4,3][T],o:b,team:b.team,shell:true});for(let i=0;i<3;i++)puff(from,add(mul(dir,30),rv(14)),.7,T>3?1.4:3,[.3,.28,.25,.5],6);if(T>3)sfx('gunfar',.4*vol(b.p));else sfx('cannon',.6*vol(b.p))}}
 }
}
function updateShots(dt){
 for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.life-=dt;if(s.tracer){if(s.life<=0)shots.splice(i,1);continue}const old=[...s.p];
  if(s.flare){s.v[1]-=25*dt;s.v=mul(s.v,1-dt*.8);if(Math.random()<.7)puff(s.p,rv(5),.9,1.6,[3,1.7,.8,0],2)}
  if(s.rocket){const sp=Math.min(len(s.v)+260*dt,s.o.player?560:390);let d=norm(s.v);if(s.t&&(s.t.alive||s.t.flare&&s.t.life>0)){const want=norm(sub(add(s.t.p,[0,s.t.boat?10:0,0]),s.p)),c=cross(d,want),a=Math.atan2(len(c),dot(d,want));if(a>.001&&a<1.9)d=qRot(qAxis(norm(c),Math.min(a,(s.o.player?2.6:1.1)*dt)),d)}s.v=mul(d,sp);puff(s.p,rv(4),1.3,1.4,[.45,.45,.47,.45],4);puff(s.p,[0,0,0],.08,2.4,[3,1.6,.5,0])}
  s.p=add(s.p,mul(s.v,dt));let dead=s.life<=0;
  if(!dead&&!s.flare){
   const seg=sub(s.p,old),L2=dot(seg,seg)||1;
   for(const t of [...jets,...boats]){if(!t.alive||t.team===s.team||(s.shell&&t.boat))continue;const c=t.boat?add(t.p,[0,t.off??9,0]):t.p,u=clamp(dot(sub(c,old),seg)/L2,0,1),d=len(sub(add(old,mul(seg,u)),c));
    if(d<t.rad*(s.o===P?1:.7)+(s.rocket?7:0)){if(!s.fx)damage(t,t.human&&s.rocket?55:s.dmg,s.o);dead=true;if(s.rocket)boom(s.p,.8);else for(let k=0;k<4;k++)puff(s.p,rv(40),.25,1.2,[3,2,.7,0]);break}}
   if(!dead&&s.t&&s.t.flare&&len(sub(s.t.p,s.p))<20){dead=true;boom(s.p,.5)}
   if(!dead&&solidAt(s.p,0)){dead=true;if(s.rocket)boom(s.p,.8);else{const wet=MAP!=='city'&&s.p[1]<1;for(let k=0;k<3;k++)puff(s.p,add(rv(14),[0,22,0]),.6,1.5,wet?[.7,.75,.8,.7]:[.3,.25,.2,.7],4,40)}}
  }
  if(dead)shots.splice(i,1);
 }
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=dt;if(p.life<=0){parts[i]=parts[parts.length-1];parts.pop();continue}p.v[1]-=p.grav*dt;p.p[0]+=p.v[0]*dt;p.p[1]+=p.v[1]*dt;p.p[2]+=p.v[2]*dt;p.size+=p.grow*dt}
}
function step(dt){
 time+=dt;if(isHost())matchT-=dt;msgT-=dt;hurt=Math.max(0,hurt-dt*1.2);
 if(NET){netFrame();if(!playing)return}
 updateJets(dt);updateBoats(dt);updateShots(dt);updateRings(dt);updateFalling(dt);updateDeath(P.alive?0:dt);if(MAP==='city')updateCars(dt);
 /* camera */
 const f=fwdOf(P),lr=cross(f,[0,1,0]),r=qRot(P.q,[1,0,0]),l=norm(lr),bank=Math.atan2(dot(cross(l,r),f),dot(l,r));
 if(P.alive){
  if(chase){const want=qNorm(qMul(qAxis(f,-bank*.7),P.q));camQ=qSlerp(camQ,want,Math.min(1,dt*7));let c=add(P.p,qRot(camQ,[0,9,36]));c[1]=Math.max(c[1],Math.max(hAt(c[0],c[2]),0)+4);for(const k of [.6,.35,.12])if(solidAt(c,3))c=add(P.p,mul(qRot(camQ,[0,9,36]),k));camP=c}
  else{camQ=qNorm(qMul(qAxis(f,-bank*.55),P.q));camP=add(P.p,qRot(P.q,[0,1.5,-6]))}
 }
 if(engG){engG.gain.value=playing&&!paused&&P.alive?.22+(P.spd>250?.2:0):0;engF.frequency.value=150+P.spd*2.2}
 if(isHost()&&matchT<=0&&score[0]===score[1]){matchT+=30;say('TIE! 30 more seconds',3);sfx('beep',.6)}
 if(isHost()&&(score[0]>=TARGET||score[1]>=TARGET||matchT<=0))endMatch();
 else if(NET)netSend();
}
