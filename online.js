'use strict';
/* ---------- online play: phones connect directly (PeerJS); the first player in a lobby hosts it ---------- */
const PEER_URL='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', LOBBY_SECS=35, ORDER=[2,8,3,9,1,7,4,10,0,6,5,11];
let NET=null;
const isHost=()=>!NET||NET.host;
const owns=e=>e.boat?isHost():(e===P||(isHost()&&!e.human));
const byKey=k=>!k?null:k[0]==='j'?jets[+k.slice(1)]:boats[+k.slice(1)];
const R1=v=>Math.round(v*10)/10, R3=v=>Math.round(v*1000)/1000;
function loadScript(src){return new Promise((ok,no)=>{if(window.Peer)return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(new Error('Could not load the online library'))};document.head.appendChild(s)})}
/* find a lobby: claim a well-known lobby id (host) or connect to whoever holds it */
function openRoom(net,n){return new Promise((ok,no)=>{const id='skyfall-sq4-'+net.map+'-'+n;const h=new window.Peer(id);let done=false;
 const timer=setTimeout(()=>{if(!done){done=true;h.destroy();no(new Error('The matchmaking server did not answer'))}},12000);
 h.on('open',()=>{if(done)return;done=true;clearTimeout(timer);net.peer=h;net.host=true;net.id=id;
  h.on('connection',c=>{c.on('data',s=>{if(!s||typeof s!=='object')return;net.conns.set(c.peer,c);net.peers.set(c.peer,{s,t:performance.now()})});c.on('close',()=>{net.conns.delete(c.peer);net.peers.delete(c.peer)})});ok(true)});
 h.on('error',e=>{if(done)return;clearTimeout(timer);done=true;h.destroy();if(e.type!=='unavailable-id')return no(new Error('Could not reach the matchmaking server'));
  const p=new window.Peer();let fin=false;const stop=v=>{if(fin)return;fin=true;clearTimeout(t2);if(!v)p.destroy();ok(v)};const t2=setTimeout(()=>stop(false),9000);
  p.on('error',()=>stop(false));p.on('open',()=>{const c=p.connect(id,{serialization:'json'});
   c.on('open',()=>{net.peer=p;net.host=false;net.id=p.id;net.hostId=id;net.conn=c;c.on('data',m=>{if(!m||!m.h)return;const now=performance.now();if(m.full)return;net.peers.set(id,{s:m.h,t:now});for(const [k,s] of m.o||[])net.peers.set(k,{s,t:now})});c.on('close',()=>{net.lost=true});stop(true)})})})})}
async function connectOnline(map){await loadScript(PEER_URL);const net={map,peers:new Map(),conns:new Map(),lost:false,seen:{},d:{},roster:[],last:0};
 for(let n=1;n<=4;n++)if(await openRoom(net,n))return net;throw new Error('No open lobby found. Try again in a minute')}
function closeNet(){if(NET){try{NET.peer.destroy()}catch(e){}NET=null}}
const hostState=()=>NET&&(NET.host?null:NET.peers.get(NET.hostId)?.s);
const rosterSlot=(ro,id)=>{const r=ro.find(r=>r[0]===id);return r?r[1]:-1};
/* host: give every connected player a seat, alternating teams */
function hostRoster(){const now=performance.now(),ro=NET.roster;
 if(!ro.length)ro.push([NET.id,ORDER[0]]);
 for(const [id,v] of NET.peers)if(now-v.t>6000){NET.peers.delete(id);NET.conns.delete(id)}
 for(let i=ro.length-1;i>0;i--)if(!NET.peers.has(ro[i][0]))ro.splice(i,1);
 for(const [id] of NET.peers)if(rosterSlot(ro,id)<0){const used=new Set(ro.map(r=>r[1])),t0=ro.filter(r=>r[1]<6).length,t1=ro.length-t0,want=t1<t0?1:0;
  const slot=ORDER.find(s=>!used.has(s)&&(s/6|0)===want)??ORDER.find(s=>!used.has(s));if(slot!==undefined)ro.push([id,slot])}
}
const jetState=j=>({p:j.p.map(R1),q:j.q.map(R3),s:j.spd|0,h:Math.ceil(j.hp),a:j.alive?1:0,l:j.life,sf:j.safe>0?1:0,ty:j.type,v:R1(j.vortex),g:time-j.gunT<.25?1:0,rn:j.rn,rt:j.rt,fn:j.fn,by:j.by});
const unitState=b=>({p:b.p.map(R1),y:R3(b.yaw||0),h:Math.ceil(b.hp),a:b.alive?1:0,l:b.life,sc:b.sc,sd:b.sd,by:b.by});
function netSend(force){const now=performance.now();if(!force&&now-NET.last<66)return;NET.last=now;
 const me={cr:scars,ty:save.sel,d:NET.d,me:playing?jetState(P):null};
 if(!NET.host){if(NET.conn.open)NET.conn.send(me);return}
 const h={...me,ph:NET.phase,left:NET.left,ro:NET.roster,seed:NET.seed,mt:R1(matchT),sc:score};
 if(NET.phase!=='lobby'&&jets.length){h.b=jets.map(j=>j.human?null:jetState(j));h.u=boats.map(unitState)}
 const all=[...NET.peers].map(([k,v])=>[k,v.s]);
 for(const [id,c] of NET.conns)if(c.open)c.send({h,o:all.filter(a=>a[0]!==id)})}
/* apply somebody else's jet */
function applyJet(j,s){if(!s)return;const was=j.alive,fresh=j.life!==s.l;
 j.life=s.l;j.hp=s.h;j.alive=!!s.a;j.safe=s.sf?1:0;j.spd=s.s;j.vortex=s.v;j.by=s.by;
 if(j.type!==s.ty){j.type=s.ty;j.max=j.human?PLANES[s.ty].hp:100}
 j.tp=s.p;j.tq=s.q;j.gun=s.g;if(fresh){j.p=[...s.p];j.q=[...s.q];j.trail=[];j.rn=s.rn;j.fn=s.fn}
 if(was&&!j.alive&&!fresh){boom(j.p,1.4);onDeath(j,byKey(j.by))}
 if(s.rn>j.rn){j.rn=s.rn;shots.push({fx:true,rocket:true,p:[...j.p],v:mul(fwdOf(j),j.spd+90),life:5,dmg:0,o:j,team:j.team,t:byKey(s.rt)});sfx('rocket',.7*vol(j.p))}
 if(s.fn>j.fn){j.fn=s.fn;flares(j,true)}}
function applyUnit(b,s){if(!s)return;const fresh=b.life!==s.l,was=b.alive;b.life=s.l;b.hp=s.h;b.alive=!!s.a;b.by=s.by;b.tp=s.p;b.ty=s.y;
 if(fresh){b.p=[...s.p];b.yaw=s.y;b.sink=0;b.sc=s.sc}
 if(was&&!b.alive&&!fresh){boom(b.p,2);onDeath(b,byKey(b.by))}
 if(s.sc>b.sc){b.sc=s.sc;shots.push({fx:true,shell:true,p:add(b.p,[0,b.type===4?-2:b.type===5?7:18,0]),v:mul(s.sd,420),life:2.4,dmg:0,o:b,team:2})}}
/* seats changed: decide who drives which jet */
function applyRoster(ro){const mine=rosterSlot(ro,NET.id);
 for(const j of jets){const r=ro.find(r=>r[1]===j.slot),human=!!r;
  if(human!==j.human||(r&&r[0]!==j.pid)){const id=r&&r[0];j.pid=id;const ty=id===NET.id?save.sel:id?(NET.peers.get(id)?.s.ty??0):botType(j.slot);setRole(j,human,ty)}}
 if(mine>=0&&(!P||P.slot!==mine))takeSeat(mine)}
function netFrame(){
 if(NET.host){hostRoster();
  applyRoster(NET.roster);
 }else{const h=hostState(),hv=NET.peers.get(NET.hostId);
  if(NET.lost||!hv||performance.now()-hv.t>8000){say('The host left the game',3);endMatch();return}
  if(h.ph==='end'){score=[...h.sc];endMatch();return}
  applyRoster(h.ro);(h.cr||[]).forEach(addScar);score=[...h.sc];if(h.mt>matchT+20&&matchT<5){say('TIE! 30 more seconds',3);sfx('beep',.6)}matchT=h.mt;
  if(h.b)jets.forEach((j,i)=>{if(!j.human&&j!==P)applyJet(j,h.b[i])});
  if(h.u)boats.forEach((b,i)=>applyUnit(b,h.u[i]))}
 /* other players' jets, and damage they dealt to things this phone owns */
 for(const [id,v] of NET.peers){const slot=rosterSlot(NET.host?NET.roster:hostState().ro,id);if(slot<0)continue;const j=jets[slot];if(j!==P&&v.s.me)applyJet(j,v.s.me);if(NET.host)(v.s.cr||[]).forEach(addScar);
  const rec=NET.seen[id]||(NET.seen[id]={d:{}});
  for(const k in v.s.d||{}){const [sum,from]=v.s.d[k],[key,life]=k.split('_'),e=byKey(key);if(!e||!owns(e)||e.life!==+life)continue;const delta=sum-(rec.d[k]||0);if(delta>0){rec.d[k]=sum;damage(e,delta,byKey(from))}}}
}
