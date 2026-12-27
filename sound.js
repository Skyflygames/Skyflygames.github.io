'use strict';
/* ---------- sound effects, synthesised into buffers once (no audio files) ---------- */
function synthSounds(sr){
 const make=(dur,fn)=>{const d=new Float32Array(sr*dur|0);let pk=1e-6;for(let i=0;i<d.length;i++){d[i]=fn(i/sr,i);pk=Math.max(pk,Math.abs(d[i]))}for(let i=0;i<d.length;i++)d[i]*=.95/pk*Math.min(1,(d.length-i)/(sr*.01));return d};
 const noise=()=>Math.random()*2-1, lp=f=>{let y=0;const a=1-Math.exp(-6.2832*f/sr);return x=>y+=a*(x-y)}, hp=f=>{const l=lp(f);return x=>x-l(x)}, E=(t,k)=>Math.exp(-t/k), sin=p=>Math.sin(6.2832*p);
 /* one machine gun round: muzzle crack, chest thump, barrel body, bolt clack, short echo */
 const shot=far=>{const c=hp(1800),b=lp(far?500:1400),b2=hp(180),m=hp(3000),tail=lp(far?350:900);let ph=0;
  return make(far?.35:.24,t=>{ph+=(55+130*E(t,.018))/sr;const crack=c(noise())*E(t,.004)*(far?.2:1.6),thump=sin(ph)*E(t,.035)*1.1,body=b2(b(noise()))*E(t,.028)*2.2,
   bolt=t>.042?m(noise())*E(t-.042,.004)*(far?0:.35):0,echo=tail(noise())*E(t,far?.11:.06)*.6;return Math.tanh((crack+thump+body+bolt+echo)*(far?1.2:2.4))})};
 const boom=(dur,size)=>{const a=lp(180),b=lp(900),c=hp(1500);let ph=0;return make(dur,t=>{ph+=(30+60*E(t,.12))/sr;return Math.tanh((c(noise())*E(t,.012)*1.5+b(noise())*E(t,.12*size)*1.6+a(noise())*E(t,.45*size)*5+sin(ph)*E(t,.3*size)*1.2+(Math.random()<.0015*E(t,.6*size)?noise()*3:0))*1.6)})};
 const whoosh=(dur,f0,f1)=>{const h=hp(200);let y=0;return make(dur,t=>{const a=1-Math.exp(-6.2832*(f0+(f1-f0)*t/dur)/sr);y+=a*(noise()-y);return h(y)*Math.min(1,t/.04)*E(t,dur*.45)+(Math.random()<.003?noise()*.25*E(t,dur*.3):0)})};
 const tone=(dur,fs,step)=>make(dur,t=>{const f=fs[Math.min(fs.length-1,t/step|0)];return (sin(f*t)+.3*sin(2*f*t))*E(t%step,step*.6)});
 const rumble=()=>{const a=lp(140),b=lp(1100),g=hp(900);let hit=0;return make(3.2,t=>{if(Math.random()<14/sr*(t<2.4?1:0))hit=1;hit*=.9992;const env=Math.min(1,t/.15)*(t<1.8?1:E(t-1.8,.45));return Math.tanh((a(noise())*7+b(noise())*hit*1.8+g(noise())*hit*hit*.5)*env)})};
 return {gun:[shot(false),shot(false),shot(false),shot(false)],gunfar:[shot(true),shot(true)],boom:[boom(1.6,.8),boom(1.8,1)],crash:[boom(2.8,2)],collapse:[rumble()],
  cannon:[boom(1.1,.55)],rocket:[whoosh(1.3,5000,500)],flare:[whoosh(.6,2500,7000)],power:[tone(.45,[660,880,1175,1760],.09)],zap:[tone(.2,[240,180],.08)],beep:[tone(.12,[1500],.12)],hit:[make(.09,t=>(sin(2100*t)+sin(3170*t)*.6+noise())*E(t,.012))]};
}
