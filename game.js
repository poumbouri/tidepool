/* Studio intro: shown while the game loads, then fades out (tap to skip). */
(function(){const el=document.getElementById("studio");if(!el)return;let done=false;
 const end=()=>{if(done)return;done=true;el.classList.add("out");setTimeout(()=>el.remove(),500)};
 setTimeout(end,2900);el.addEventListener("pointerdown",end);})();
/* Tidepool Merge: game logic. Sections: data, save, economy, art, sound/fx, render, actions, drag, loop, welcome. */
{
"use strict";
/* ============ DATA ============ */
const WORLDS=[
 {name:"Tidepool",sat:80,lit:58,hues:[190,165,140,95,48,28,350,315,280,250,215,45],
  names:["Speck","Drift","Blip","Puffling","Nibbler","Glimmer","Tidekin","Coralot","Moonjelly","Abyssal","Leviathan","Ocean Heart"]},
 {name:"Coral Reef",sat:88,lit:62,hues:[350,15,32,48,330,300,175,190,20,265,5,320],
  names:["Polyp","Fizzle","Snipper","Clownlet","Stripe","Anemo","Reefling","Parrotus","Moray","Mantabel","Reef Guardian","Coral Queen"]},
 {name:"The Abyss",sat:75,lit:42,hues:[185,200,260,280,170,300,220,330,150,240,190,275],
  names:["Glowmote","Lanternbit","Gulper","Spookfin","Viperling","Anglerette","Dreadfin","Vampyro","Siphon","Kraken Kid","Deep Watcher","Abyss King"]},
 {name:"Frost Lagoon",sat:55,lit:78,hues:[200,195,210,190,220,185,205,230,180,260,215,200],
  names:["Flake","Chill","Brrbit","Snowpuff","Icicle","Frostfin","Walrette","Glacio","Narwhalo","Aurora","Frost Titan","Winter Star"]}
];
const MAX=12,CELLS=30,START_OPEN=18,WMULT=729,KEY="tidepool-v2";
const $=id=>document.getElementById(id);
const fmt=n=>{if(!isFinite(n))return"∞";if(n<1000)return n<10?(Math.round(n*10)/10).toString():Math.floor(n).toString();
 const u=["K","M","B","T","Qa","Qi","Sx","Sp","Oc","No","Dc","Ud","Dd","Td"];let i=-1;while(n>=1000&&i<u.length-1){n/=1000;i++}return(n<100?n.toFixed(1):Math.floor(n))+u[i]};
const dayKey=d=>d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();
const today=()=>dayKey(new Date());
const tierOf=v=>v%100,isGold=v=>v>100;
const nameOf=(w,t)=>WORLDS[w].names[t-1];
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const LOCK=`<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.5" fill="none"/></svg>`;
const CHEST=`<svg viewBox="0 0 40 40"><rect x="5" y="16" width="30" height="18" rx="3" fill="#b86b2a"/><path d="M5 18c0-9 30-9 30 0z" fill="#d98a3a"/><rect x="5" y="17" width="30" height="4" fill="#ffd166"/><rect x="17" y="15" width="6" height="9" rx="1.5" fill="#ffd166" stroke="#8a4f1c"/><path d="M9 22v10M31 22v10" stroke="#ffd166" stroke-width="2"/></svg>`;

/* ============ MONETIZATION + ANALYTICS HOOKS ============
   Connect real services here; the rest of the game only calls these three. */
function track(ev,data){/* e.g. firebase.analytics().logEvent(ev,data) */ if(window.TP_DEBUG)console.log("[track]",ev,data||"")}
function showAd(placement,onReward){track("ad_offer",{placement});
 if(window.TPNative&&TPNative.ads){TPNative.showRewarded(placement).then(ok=>{if(ok){track("ad_reward",{placement});onReward();drawAll();save()}else toast("No ad available right now. Try again in a minute.")});return}
 modal(`<h3>Ad break</h3><p>A short rewarded video plays here once an ad network (for example AdMob) is connected. For now the reward is free.</p><div class="row"><button id="mAdOk">Claim reward</button><button class="alt" id="mAdNo">No thanks</button></div>`,
  {mAdOk:()=>{track("ad_reward",{placement});onReward()},mAdNo:()=>track("ad_skip",{placement})})}
function buyProduct(id){track("iap_click",{id});toast("Checkout goes here once payments are connected")}

/* ============ SAVE ============ */
const newWorld=()=>{const b=Array(CELLS).fill(0);b[7]=1;b[10]=1;return{board:b,open:START_OPEN,bought:0,hat:0,best:1,found:[1]}};
const freshUp=()=>({inc:0,spd:0,cap:0,gold:0,sleep:0});
const freshSt=()=>({merges:0,hatches:0,taps:0,golds:0,boosts:0,bubbles:0,chests:0,vwins:0});
const fresh=()=>({v:2,coins:20,pearls:5,xp:0,lvl:1,cur:0,unlocked:1,W:WORLDS.map(newWorld),up:freshUp(),prest:0,boostEnd:0,boostX:1,adReady:0,
 lastDay:"",streak:0,last:Date.now(),tut:0,q:[],qDay:"",qBonus:false,st:freshSt(),muted:false,started:Date.now()});
let S=fresh();
function load(){
 try{
  const raw=localStorage.getItem(KEY);
  if(raw){const o=JSON.parse(raw);S=Object.assign(fresh(),o);S.up=Object.assign(freshUp(),o.up);S.st=Object.assign(freshSt(),o.st);
   S.W=WORLDS.map((_,i)=>Object.assign(newWorld(),o.W&&o.W[i]));return}
  const v1=localStorage.getItem("tidepool-v1");
  if(v1){const o=JSON.parse(v1),w=S.W[0];w.board=Array(CELLS).fill(0);(o.board||[]).forEach((t,i)=>{if(i<CELLS)w.board[i]=Math.min(t|0,MAX)});
   w.open=25;w.bought=o.bought||0;w.hat=o.hat||0;w.best=o.best||1;w.found=o.found||[1];
   Object.assign(S,{coins:o.coins||0,pearls:o.pearls||0,prest:o.prest||0,lastDay:o.lastDay||"",streak:o.streak||0,last:o.last||Date.now(),adReady:o.adReady||0,tut:3});
   S.up.inc=o.inc||0;S.up.spd=o.spd||0;S.up.cap=o.cap||0;if(w.found.includes(MAX))S.unlocked=2}
 }catch(e){S=fresh()}
}
load();
if(S.cur>=S.unlocked)S.cur=0;
const save=()=>{S.last=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};

/* ============ ECONOMY ============ */
const income=(w,v)=>Math.pow(3,tierOf(v)-1)*Math.pow(WMULT,w)*(isGold(v)?3:1);
const boostOn=()=>Date.now()<S.boostEnd;
const baseMult=()=>Math.pow(1.5,S.up.inc)*(1+S.prest*.5)*(1+(S.lvl-1)*.02);
const mult=()=>baseMult()*(boostOn()?S.boostX:1);
const worldRate=w=>S.W[w].board.reduce((a,v)=>a+(v?income(w,v):0),0);
const rawRate=()=>{let r=0;for(let w=0;w<S.unlocked;w++)r+=worldRate(w);return r};
const rate=()=>rawRate()*mult();
const steady=()=>rawRate()*baseMult();
const hatchCost=w=>Math.floor(10*Math.pow(WMULT,w)*Math.pow(1.09,S.W[w].bought)*Math.pow(3,S.W[w].hat));
const autoSec=()=>Math.max(2,10*Math.pow(.88,S.up.spd));
const goldChance=()=>.02+S.up.gold*.015;
const offCap=()=>7200+3600*S.up.sleep,offPct=()=>.5+.05*S.up.sleep;
const xpNeed=()=>Math.floor(15*Math.pow(1.3,S.lvl-1));
const eggCost=w=>Math.floor(2000*Math.pow(WMULT,w)*Math.pow(40,S.W[w].hat));
const eggMax=w=>S.W[w].hat>=Math.min(S.W[w].best-3,7);
const cellCoins=w=>Math.floor(300*Math.pow(WMULT,w)*Math.pow(2.4,S.W[w].open-START_OPEN));
const cellPearls=w=>8+2*(S.W[w].open-START_OPEN);
const prestGain=()=>S.W.reduce((a,W,i)=>a+(i<S.unlocked?Math.max(0,W.best-7):0),0);
const UPS=[
 {k:"inc",name:"Warm currents",desc:()=>`Every creature earns 1.5× more (now ${fmt(Math.pow(1.5,S.up.inc))}×)`,cost:()=>100*Math.pow(6,S.up.inc)},
 {k:"spd",name:"Bubble pump",desc:()=>`Free hatch every ${autoSec().toFixed(1)}s`,cost:()=>60*Math.pow(3.2,S.up.spd),max:()=>autoSec()<=2},
 {k:"cap",name:"Lucky tide",desc:()=>`${S.up.cap*4}% chance a hatch skips a tier`,cost:()=>500*Math.pow(8,S.up.cap),max:()=>S.up.cap>=10},
 {k:"gold",name:"Golden touch",desc:()=>`${(goldChance()*100).toFixed(1)}% chance a merge turns golden (3× income)`,cost:()=>5000*Math.pow(10,S.up.gold),max:()=>S.up.gold>=10},
 {k:"sleep",name:"Deep sleep",desc:()=>`Earn ${Math.round(offPct()*100)}% while away, for up to ${offCap()/3600} hours`,cost:()=>2000*Math.pow(7,S.up.sleep),max:()=>S.up.sleep>=8}
];
const QT=[
 {t:"merges",txt:n=>`Merge ${n} times`,n:l=>10+l*2},
 {t:"hatches",txt:n=>`Hatch ${n} creatures`,n:l=>12+l*2},
 {t:"taps",txt:n=>`Tap creatures ${n} times`,n:l=>20+l*3},
 {t:"golds",txt:n=>`Make ${n} golden creature${n>1?"s":""}`,n:l=>1+Math.floor(l/10)},
 {t:"boosts",txt:()=>`Use a boost`,n:()=>1},
 {t:"bubbles",txt:n=>`Pop ${n} treasure bubbles`,n:()=>2},
 {t:"vwins",txt:n=>`Win ${n} Voyage levels`,n:l=>2+Math.floor(l/15)}
];
function newQuests(){S.q=[...QT].sort(()=>Math.random()-.5).slice(0,3).map(q=>({t:q.t,need:q.n(S.lvl),base:S.st[q.t],rew:3+Math.floor(Math.random()*3),done:false}));S.qDay=today();S.qBonus=false}
const qProg=q=>Math.min(q.need,S.st[q.t]-q.base);

/* ============ CREATURE ART ============ */
const SPR={};
function sprite(w,v){const k=w+"_"+v;if(SPR[k])return SPR[k];
 const t=tierOf(v),g=isGold(v),W=WORLDS[w],h=W.hues[t-1],c=`hsl(${h} ${W.sat}% ${W.lit}%)`,d=`hsl(${h} ${W.sat-10}% ${W.lit-22}%)`,l=`hsl(${h} 95% ${Math.min(W.lit+24,94)}%)`,r=28+t*1.3;
 let s=`<ellipse cx="50" cy="91" rx="${r*.8}" ry="5" fill="rgba(0,0,0,.3)"/>`;
 if(g)s+=`<circle cx="50" cy="54" r="${r+11}" fill="rgba(255,209,102,.22)"/>`;
 if(t>=10)s+=`<circle cx="50" cy="54" r="${r+13}" fill="none" stroke="${l}" stroke-width="3" opacity=".55" stroke-dasharray="4 6"/>`;
 if(w===0||w===2){if(t>=2){const n=Math.min(2+t,8);for(let i=0;i<n;i++){const x=50-r*.75+i*(r*1.5/(n-1));s+=`<path d="M${x} ${58+r*.4} q${i%2?6:-6} 10 0 ${12+t}" stroke="${d}" stroke-width="5" fill="none" stroke-linecap="round"/>`}}}
 if(w===1)s+=`<path d="M${50+r*.8} 54 l${14+t} -${10+t} v${20+t*2}z" fill="${d}"/>`;
 if(w===3&&t>=2)s+=`<ellipse cx="${50-r*.55}" cy="${54+r*.8}" rx="9" ry="5" fill="${d}"/><ellipse cx="${50+r*.55}" cy="${54+r*.8}" rx="9" ry="5" fill="${d}"/>`;
 if(t>=4)s+=`<path d="M${50-r} 52 l-14 -10 l4 18z" fill="${d}"/><path d="M${50+r} 52 l14 -10 l-4 18z" fill="${d}"/>`;
 if(w===3&&t>=3)s+=[-.5,-.2,.15,.45].map((a,i)=>`<path d="M${50+a*r} ${54-r*.8} l4 -${8+i%2*5} l4 ${8+i%2*5}z" fill="#e8fbff" stroke="#9fd8f2"/>`).join("");
 else if(t>=5&&t%2)s+=Array.from({length:5},(_,i)=>`<path d="M${36+i*7} ${54-r*.88+2} l3 -9 l3 9z" fill="${d}"/>`).join("");
 if(w===2&&t>=2)s+=`<path d="M50 ${54-r*.85} q4 -16 14 -14" stroke="${d}" stroke-width="3" fill="none"/><circle cx="64" cy="${54-r*.85-14}" r="${8+t*.4}" fill="${l}" opacity=".35"/><circle cx="64" cy="${54-r*.85-14}" r="4" fill="#fff"/>`;
 s+=`<ellipse cx="50" cy="54" rx="${r}" ry="${r*.88}" fill="${c}"${g?` stroke="#ffd166" stroke-width="3.5"`:""}/>`;
 if(w===1&&t>=3)s+=`<path d="M${50-r*.35} ${54-r*.8} q-8 ${r*.8} 0 ${r*1.6}" stroke="rgba(255,255,255,.75)" stroke-width="${4+t*.3}" fill="none"/><path d="M${50+r*.45} ${54-r*.75} q8 ${r*.75} 0 ${r*1.5}" stroke="rgba(255,255,255,.75)" stroke-width="${4+t*.3}" fill="none"/>`;
 s+=`<ellipse cx="50" cy="${54+r*.35}" rx="${r*.85}" ry="${r*.45}" fill="${d}" opacity=".3"/>`;
 s+=`<ellipse cx="${50-r*.35}" cy="${54-r*.5}" rx="${r*.3}" ry="${r*.16}" fill="${l}" opacity=".8" transform="rotate(-25 ${50-r*.35} ${54-r*.5})"/>`;
 if(t>=6){const P=[[-.55,.15],[.6,.2],[.1,.5],[-.25,-.2]];s+=w===3?P.map(([a,b])=>{const x=50+a*r,y=54+b*r;return`<path d="M${x-4} ${y}h8M${x} ${y-4}v8M${x-3} ${y-3}l6 6M${x+3} ${y-3}l-6 6" stroke="#fff" stroke-width="1.6"/>`}).join(""):P.map(([a,b])=>`<circle cx="${50+a*r}" cy="${54+b*r}" r="${3+t*.25}" fill="${l}" opacity=".7"/>`).join("")}
 const ex=r*.32,ey=50,er=(w===2?7:5)+t*.35;
 s+=`<circle cx="${50-ex}" cy="${ey}" r="${er}" fill="#fff"/><circle cx="${50+ex}" cy="${ey}" r="${er}" fill="#fff"/>`;
 s+=`<circle cx="${50-ex+1.5}" cy="${ey+1}" r="${er*.55}" fill="#102030"/><circle cx="${50+ex+1.5}" cy="${ey+1}" r="${er*.55}" fill="#102030"/>`;
 s+=`<circle cx="${50-ex+3}" cy="${ey-2}" r="1.7" fill="#fff"/><circle cx="${50+ex+3}" cy="${ey-2}" r="1.7" fill="#fff"/>`;
 s+=`<path d="M43 ${ey+er+5} q7 6 14 0" stroke="#102030" stroke-width="2.5" fill="${w===2&&t>=5?"#102030":"none"}" stroke-linecap="round"/>`;
 if(w===2&&t>=5)s+=`<path d="M45 ${ey+er+5.5} l2 3 l2 -3M51 ${ey+er+5.5} l2 3 l2 -3" fill="#fff"/>`;
 s+=`<circle cx="${50-ex-6}" cy="${ey+er+3}" r="${w===3?4:3}" fill="#ff8fa3" opacity=".6"/><circle cx="${50+ex+6}" cy="${ey+er+3}" r="${w===3?4:3}" fill="#ff8fa3" opacity=".6"/>`;
 if(t>=8)s+=`<path d="M38 ${54-r*.88-1} l4 -12 l8 8 l8 -8 l4 12z" fill="${w===3?"#dff6ff":"#ffd166"}" stroke="${w===3?"#7cc4e4":"#c39528"}" stroke-width="2"/>`;
 if(g)s+=`<path d="M15 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffd166"/><path d="M84 70l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#ffd166"/>`;
 return SPR[k]=`<svg viewBox="0 0 100 100" role="img" aria-label="${g?"Golden ":""}${nameOf(w,t)}">${s}</svg>`;
}

/* ============ SOUND + EFFECTS ============ */
let AC=null;
const unlockAudio=()=>{if(!AC&&!S.muted){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==="suspended")AC.resume().catch(()=>{});startMusic()};
/* soft generative music: a slow C-Am-F-G loop with a drifting pentatonic melody and an underwater echo */
let MG=null,musicT=0,beat=0,nextT=0;
const CHORDS=[[261.63,329.63,392],[220,261.63,329.63],[174.61,220,261.63],[196,246.94,293.66]],PENTA=[523.25,587.33,659.25,783.99,880,1046.5];
const musicOn=()=>!S.muted&&S.music!==false;
function note(f,t,dur,type,vol){try{const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.12,dur/3));g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(MG);o.start(t);o.stop(t+dur+.05)}catch(e){}}
function startMusic(){if(!AC||MG||!musicOn())return;try{MG=AC.createGain();MG.gain.setValueAtTime(0,AC.currentTime);MG.gain.linearRampToValueAtTime(.55,AC.currentTime+3);
 const lp=AC.createBiquadFilter();lp.type="lowpass";lp.frequency.value=1600;const dl=AC.createDelay();dl.delayTime.value=.42;const fb=AC.createGain();fb.gain.value=.3;
 MG.connect(lp);lp.connect(AC.destination);lp.connect(dl);dl.connect(fb);fb.connect(dl);dl.connect(AC.destination);MG._out=[lp,dl,fb];
 nextT=AC.currentTime+.15;beat=0;musicT=setInterval(schedule,150)}catch(e){MG=null}}
function schedule(){if(!MG||!AC)return;const E=60/76/2;
 while(nextT<AC.currentTime+.5){const ch=CHORDS[Math.floor(beat/8)%4],pos=beat%8;
  if(pos===0){ch.forEach(f=>note(f/2,nextT,E*8.4,"sine",.03));note(ch[0]/4,nextT,E*6,"triangle",.055)}
  if(pos===4)note(ch[0]/4,nextT,E*3,"triangle",.04);
  if(Math.random()<.45)note(PENTA[Math.floor(Math.random()*PENTA.length)],nextT,E*2.6,"sine",.028);
  nextT+=E;beat++}}
function stopMusic(){if(!MG)return;clearInterval(musicT);const g=MG;MG=null;try{g.gain.cancelScheduledValues(AC.currentTime);g.gain.setValueAtTime(g.gain.value,AC.currentTime);g.gain.linearRampToValueAtTime(0,AC.currentTime+.6);setTimeout(()=>{try{g.disconnect();g._out.forEach(n=>n.disconnect())}catch(e){}},800)}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(!AC)return;if(document.hidden)AC.suspend().catch(()=>{});else AC.resume().catch(()=>{})});
addEventListener("pointerdown",unlockAudio,true);
function tone(f,dur,type,vol,slide){if(S.muted||!AC)return;try{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type||"sine";o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+dur);g.gain.setValueAtTime(vol||.15,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+dur)}catch(e){}}
const seq=(fs,gap,type,vol,dur)=>fs.forEach((f,i)=>setTimeout(()=>tone(f,dur||.28,type||"triangle",vol||.13),i*gap));
const SND={pop:()=>tone(520,.12,"sine",.12,1.8),coin:()=>{tone(1320,.08,"square",.04);setTimeout(()=>tone(1760,.12,"square",.04),60)},
 merge:t=>{const b=261.6*Math.pow(2,(t-1)/6);seq([b,b*1.25,b*1.5],70)},found:()=>seq([523,659,784,1046],110),buy:()=>tone(330,.15,"square",.05,2),
 move:()=>tone(240,.08,"sine",.08),gold:()=>seq([880,1175,1397,1760,2093],60,"sine",.1,.35),level:()=>seq([392,523,659,784,1046],90,"square",.06),
 chest:()=>seq([523,784,1046,1568],80,"triangle",.14,.4),world:()=>seq([392,523,659,784,659,784,1046],130,"triangle",.15,.45),bubble:()=>tone(700,.18,"sine",.12,2.2)};
function burst(x,y,colors,n){if(reduce)return;for(let k=0;k<(n||14);k++){const sp=document.createElement("div"),a=Math.random()*6.283,d=40+Math.random()*(n>20?160:50);sp.className="spark";sp.style.left=x+"px";sp.style.top=y+"px";sp.style.background=colors[k%colors.length];sp.style.setProperty("--dx",Math.cos(a)*d+"px");sp.style.setProperty("--dy",Math.sin(a)*d+"px");document.body.appendChild(sp);setTimeout(()=>sp.remove(),700)}}
const hueColors=(w,t)=>[`hsl(${WORLDS[w].hues[t-1]} 90% 65%)`,`hsl(${WORLDS[w].hues[t-1]} 90% 80%)`,"#ffd166"];
const confetti=()=>burst(innerWidth/2,innerHeight/2.4,["#ffd166","#ff7a59","#12b5a5","#b84cff","#fff","#ff6fa0"],60);
function shake(){if(reduce)return;const k=$("tank");k.classList.remove("shake");void k.offsetWidth;k.classList.add("shake")}
let tt;function toast(m){const t=$("toast");t.textContent=m;t.classList.add("show");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("show"),2400)}
function floatAt(x,y,txt,small){const f=document.createElement("div");f.className="float"+(small?" s":"");f.textContent=txt;f.style.left=x+"px";f.style.top=y+"px";document.body.appendChild(f);setTimeout(()=>f.remove(),900)}

/* ============ MODALS (queued so rewards never overwrite each other) ============ */
let mOpen=false;const mq=[];
function modal(html,binds){if(mOpen){mq.push([html,binds]);return}mOpen=true;$("card").innerHTML=html;$("modal").classList.add("open");
 for(const[id,fn]of Object.entries(binds||{})){const b=$(id);if(b)b.onclick=()=>{closeModal();fn&&fn()}}
 const f=$("card").querySelector("button");if(f)f.focus({preventScroll:true})}
function closeModal(){mOpen=false;$("modal").classList.remove("open");if(mq.length)setTimeout(()=>{if(!mOpen&&mq.length){const[h,b]=mq.shift();modal(h,b)}},220)}
addEventListener("keydown",e=>{if(e.key==="Escape"&&mOpen){const a=$("card").querySelector("button.alt");if(a)a.click()}});

/* ============ RENDER ============ */
const setHTML=(el,h)=>{if(el._h!==h){el._h=h;el.innerHTML=h}};
let popAt=-1;
function drawGrid(){const w=S.cur,W=S.W[w];
 $("grid").innerHTML=W.board.map((v,i)=>{
  if(i>=W.open)return i===W.open?`<div class="cell lock next" data-i="${i}" role="button" aria-label="Expand pool"><span class="lk">${LOCK}Expand</span></div>`:`<div class="cell lock" data-i="${i}">${LOCK}</div>`;
  return`<div class="cell" data-i="${i}">${v?sprite(w,v).replace("<svg",`<svg data-i="${i}"${i===popAt?' class="pop"':""}`)+`<span class="lv${isGold(v)?" g":""}">${tierOf(v)}</span>`:""}</div>`}).join("");
 popAt=-1;drawHand()}
function drawWorlds(){setHTML($("worlds"),WORLDS.map((wd,i)=>{const open=i<S.unlocked;
 return`<button class="wtab${i===S.cur?" on":""}" data-w="${i}"${open?"":" disabled"}>${open?sprite(i,S.W[i].best):`<span class="lockic">${LOCK}</span>`}<span><b>${wd.name}</b><small>${open?fmt(worldRate(i)*mult())+" / sec":"Finish "+WORLDS[i-1].name}</small></span></button>`}).join(""))}
function drawGoal(){const w=S.cur,W=S.W[w],nx=W.best+1;let h;
 if(W.best>=MAX)h=`<div class="sil">${sprite(w,MAX)}</div><div><b>${WORLDS[w].name} complete</b><span>${w+1<WORLDS.length?`${WORLDS[w+1].name} is open. Merge two ${nameOf(w,MAX)}s for treasure.`:"Every world is complete. Tide Reset to grow stronger."}</span><div class="meter"><i style="width:100%"></i></div></div>`;
 else{const known=W.found.includes(nx);h=`<div class="sil${known?"":" dark"}">${sprite(w,nx)}</div><div><b>Next: ${known?nameOf(w,nx):"???"}</b><span>Evolve a ${nameOf(w,W.best)} to reveal it · ${W.best} of ${MAX}</span><div class="meter"><i style="width:${W.best/MAX*100}%"></i></div></div>`}
 setHTML($("goal"),h)}
function drawUps(){const w=S.cur,W=S.W[w],em=eggMax(w);
 let h=`<button class="up" data-u="egg"${em||S.coins<eggCost(w)?" disabled":""}><div><b>Richer eggs · Lv ${W.hat}</b><span>Hatch ${nameOf(w,Math.min(W.hat+1,MAX))}${em?"":` → ${nameOf(w,Math.min(W.hat+2,MAX))}`} in ${WORLDS[w].name}</span></div><em>${em?(W.hat<7?"Evolve more":"Max"):fmt(eggCost(w))}</em></button>`;
 h+=UPS.map((u,i)=>{const mx=u.max&&u.max();return`<button class="up" data-u="${i}"${mx||S.coins<u.cost()?" disabled":""}><div><b>${u.name} · Lv ${S.up[u.k]}</b><span>${u.desc()}</span></div><em>${mx?"Max":fmt(u.cost())}</em></button>`}).join("");
 setHTML($("ups"),h)}
function drawQuests(){if(S.qDay!==today())newQuests();
 let h=S.q.map((q,i)=>{const p=qProg(q),ok=p>=q.need;return`<div class="quest"><div><b>${QT.find(x=>x.t===q.t).txt(q.need)}</b><span> · ${p} of ${q.need}</span></div><button class="claim" data-q="${i}"${q.done||!ok?" disabled":""}>${q.done?"Done":ok?`+${q.rew} pearls`:`${q.rew} pearls`}</button><div class="meter"><i style="width:${p/q.need*100}%"></i></div></div>`}).join("");
 const all=S.q.every(q=>q.done);h+=`<div class="quest"><div><b>Finish all three</b><span> · bonus chest</span></div><button class="claim" data-q="all"${all&&!S.qBonus?"":" disabled"}>${S.qBonus?"Done":"+10 pearls"}</button></div>`;
 setHTML($("quests"),h);$("qNote").textContent=S.qBonus?"New quests tomorrow":"Resets daily"}
function drawDex(){const w=S.cur,W=S.W[w];
 setHTML($("dex"),WORLDS[w].names.map((n,i)=>W.found.includes(i+1)?`<div title="${n}">${sprite(w,i+1)}</div>`:`<div class="q">?</div>`).join(""));
 $("dexTitle").innerHTML=`${WORLDS[w].name} creatures <small>${W.found.length} of ${MAX} found</small>`;
 const g=prestGain();$("prestBtn").disabled=g<1;
 $("prestBtn").textContent=g<1?`Tide Reset unlocks when you evolve a ${nameOf(0,8)}`:`Tide Reset: restart with +${g*50}% income forever`}
function drawStats(){const w=S.cur;
 $("coins").textContent=fmt(S.coins);$("rate").textContent=fmt(rate())+" / sec";$("pearls").textContent=fmt(S.pearls);
 $("lvlN").textContent=S.lvl;$("lvl").style.setProperty("--p",(S.xp/xpNeed()*100)+"%");$("lvl").title=`Level ${S.lvl}: ${S.xp} of ${xpNeed()} XP. Each level adds 2% income.`;
 const hc=hatchCost(w),room=S.W[w].board.slice(0,S.W[w].open).includes(0);
 $("hatchCost").textContent=room?`${nameOf(w,S.W[w].hat+1)} · ${fmt(hc)} coins`:"Pool is full: merge to make room";
 $("hatchBtn").disabled=S.coins<hc||!room;
 const on=boostOn(),left=Math.max(0,Math.ceil((S.boostEnd-Date.now())/1000));
 $("adBoost").className=$("pearlBoost").className=on?"on":"";
 $("adBoost").textContent=on?`${S.boostX}× boost · ${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`:Date.now()<S.adReady?`Ad ready in ${Math.ceil((S.adReady-Date.now())/60000)} min`:"Watch ad: 2× for 3 min";
 $("pearlBoost").textContent=on?"Boost active":"5 pearls: 3× for 3 min"}
function drawHand(){const h=$("hand"),W=S.W[0];
 const show=S.tut===0&&S.cur===0&&tierOf(W.board[7])===1&&tierOf(W.board[10])===1&&!drag;
 h.hidden=!show;if(show){const a=document.querySelector('.cell[data-i="7"]'),b=document.querySelector('.cell[data-i="10"]');if(a&&b){
  h.style.setProperty("--ax",a.offsetLeft+a.offsetWidth*.45+"px");h.style.setProperty("--ay",a.offsetTop+a.offsetHeight*.4+"px");
  h.style.setProperty("--bx",b.offsetLeft+b.offsetWidth*.45+"px");h.style.setProperty("--by",b.offsetTop+b.offsetHeight*.4+"px")}}
 const tips=["Drag one Speck onto the other","Tap Hatch to get more creatures","Tap a creature to collect bonus coins"];
 $("tip").hidden=S.tut>2;if(S.tut<=2)$("tip").textContent=tips[S.tut]}
function drawAll(){document.body.dataset.w=S.cur;drawWorlds();drawGrid();drawGoal();drawUps();drawQuests();drawDex();drawStats()}
new ResizeObserver(()=>drawHand()).observe($("tank"));

/* ============ ACTIONS ============ */
function addXP(n){S.xp+=n;let up=0;while(S.xp>=xpNeed()){S.xp-=xpNeed();S.lvl++;up++}
 if(up){const p=2+Math.floor(S.lvl/3);S.pearls+=p;SND.level();toast(`Level ${S.lvl}! +${p} pearls and +2% income`);track("level_up",{lvl:S.lvl})}}
function discover(w,t){const W=S.W[w];if(t>W.best)W.best=t;if(W.found.includes(t))return;
 W.found.push(t);S.pearls+=3;SND.found();track("discover",{world:w,tier:t});drawDex();
 const text=`I just discovered ${nameOf(w,t)} in Tidepool Merge!`;
 modal(`${sprite(w,t).replace("<svg",'<svg class="hero"')}<h3>New creature: ${nameOf(w,t)}</h3><p>Earns ${fmt(income(w,t))} coins a second. +3 pearls for the discovery.</p><div class="row"><button id="mOk">Amazing</button><button class="alt" id="mShare">Share</button></div>`,
  {mOk:null,mShare:()=>{track("share",{tier:t});shareInvite(text)}});
 if(t===MAX)worldComplete(w)}
function worldComplete(w){S.pearls+=25;const next=w+1<WORLDS.length;if(next)S.unlocked=Math.max(S.unlocked,w+2);track("world_complete",{world:w});
 setTimeout(()=>{SND.world();confetti()},300);
 modal(`${sprite(w,MAX).replace("<svg",'<svg class="hero"')}<h3>${WORLDS[w].name} complete!</h3><p>+25 pearls. ${next?`A new world has opened: ${WORLDS[w+1].name}, with 12 new creatures to find.`:"You've completed every world. Tide Reset to come back stronger."}</p><div class="row">${next?`<button id="mGo">Visit ${WORLDS[w+1].name}</button><button class="alt" id="mStay">Stay here</button>`:`<button id="mStay">Wonderful</button>`}</div>`,
  {mGo:()=>switchWorld(w+1),mStay:null});drawWorlds()}
function spawn(w,t,g){const W=S.W[w],empty=[];for(let i=0;i<W.open;i++)if(!W.board[i])empty.push(i);if(!empty.length)return-1;
 const i=empty[Math.random()*empty.length|0];t=Math.min(t,MAX);W.board[i]=t+(g?100:0);if(w===S.cur)popAt=i;discover(w,t);return i}
const hatchTier=w=>S.W[w].hat+1+(Math.random()<S.up.cap*.04?1:0);
function switchWorld(i){if(i>=S.unlocked)return;if(drag)endDrag();S.cur=i;track("world_switch",{world:i});drawAll();save()}
function boost(x){S.boostEnd=Date.now()+180000;S.boostX=x;S.st.boosts++;drawStats();drawQuests();save()}

$("hatchBtn").onclick=()=>{const w=S.cur,c=hatchCost(w);if(S.coins<c)return;if(spawn(w,hatchTier(w),false)>=0){S.coins-=c;S.W[w].bought++;S.st.hatches++;SND.pop();if(S.tut===1)S.tut=2;drawGrid();drawStats();drawQuests();save()}};
$("ups").onclick=e=>{const b=e.target.closest(".up");if(!b||b.disabled)return;const w=S.cur;
 if(b.dataset.u==="egg"){const c=eggCost(w);if(S.coins<c||eggMax(w))return;S.coins-=c;S.W[w].hat++}
 else{const u=UPS[b.dataset.u],c=u.cost();if(S.coins<c||(u.max&&u.max()))return;S.coins-=c;S.up[u.k]++}
 SND.buy();track("upgrade",{u:b.dataset.u});drawUps();drawStats();save()};
$("quests").onclick=e=>{const b=e.target.closest(".claim");if(!b||b.disabled)return;
 if(b.dataset.q==="all"){S.qBonus=true;S.pearls+=10;const c=Math.max(200,steady()*300);S.coins+=c;SND.chest();toast(`Bonus chest: +10 pearls and ${fmt(c)} coins`)}
 else{const q=S.q[b.dataset.q];if(!q||q.done)return;q.done=true;S.pearls+=q.rew;const c=Math.max(50,steady()*60);S.coins+=c;SND.coin();toast(`Quest done: +${q.rew} pearls and ${fmt(c)} coins`)}
 const r=b.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height/2,["#ffd166","#fff","#c8f2ff"]);track("quest_claim");drawQuests();drawStats();save()};
$("worlds").onclick=e=>{const b=e.target.closest(".wtab");if(b&&!b.disabled)switchWorld(+b.dataset.w)};
$("adBoost").onclick=()=>{if(boostOn()||Date.now()<S.adReady)return;showAd("boost",()=>{S.adReady=Date.now()+600000;boost(2);toast("2× income for 3 minutes")})};
$("pearlBoost").onclick=()=>{if(boostOn())return;if(S.pearls<5){openShop();return}S.pearls-=5;boost(3);toast("3× income for 3 minutes")};
function expandPool(){const w=S.cur,cc=cellCoins(w),cp=cellPearls(w);
 modal(`<h3>Expand the pool</h3><p>One more space in ${WORLDS[w].name}. More space means more creatures and faster merges.</p><div class="row"><button id="mXc"${S.coins<cc?" disabled":""}>${fmt(cc)} coins</button><button id="mXp"${S.pearls<cp?" disabled":""}>${cp} pearls</button><button class="alt" id="mXn">Not now</button></div>`,
  {mXc:()=>{if(S.coins<cc)return;S.coins-=cc;S.W[w].open++;afterExpand()},mXp:()=>{if(S.pearls<cp)return;S.pearls-=cp;S.W[w].open++;afterExpand()},mXn:null})}
function afterExpand(){SND.buy();track("expand",{world:S.cur,open:S.W[S.cur].open});drawGrid();drawStats();save()}
const PEARL_ITEMS=[
 {id:"warp1",name:"Time warp: 1 hour",desc:()=>`Get ${fmt(steady()*3600)} coins now`,p:10,act:()=>{S.coins+=steady()*3600;return true}},
 {id:"warp4",name:"Time warp: 4 hours",desc:()=>`Get ${fmt(steady()*14400)} coins now`,p:30,act:()=>{S.coins+=steady()*14400;return true}},
 {id:"bigegg",name:"Big egg",desc:()=>`Hatch a ${nameOf(S.cur,Math.min(S.W[S.cur].hat+3,MAX))} here`,p:8,act:()=>spawn(S.cur,S.W[S.cur].hat+3,false)>=0},
 {id:"goldegg",name:"Golden egg",desc:()=>`Hatch a golden ${nameOf(S.cur,Math.min(S.W[S.cur].hat+2,MAX))} (3× income)`,p:15,act:()=>spawn(S.cur,S.W[S.cur].hat+2,true)>=0},
 {id:"boost3",name:"Turbo boost",desc:()=>"3× income for 3 minutes",p:5,act:()=>{if(boostOn())return false;boost(3);return true}}
];
const PACKS=[["p80","Handful of pearls","80 pearls","$0.99"],["starter","Starter pack","Golden egg, Lucky tide +2, 200 pearls","$1.99"],["noads","No ads forever","Skip every ad and keep the rewards","$3.99"],["p500","Pouch of pearls","500 pearls + 10% bonus","$4.99"],["p1200","Treasure chest","1,200 pearls + 20% bonus","$9.99"]];
function openShop(){track("shop_open");
 const items=PEARL_ITEMS.map(it=>`<div class="item"><div><b>${it.name}</b><small>${it.desc()}</small></div><button id="pi_${it.id}"${S.pearls<it.p?" disabled":""}>${it.p} pearls</button></div>`).join("");
 const packs=PACKS.map(p=>`<div class="item"><div><b>${p[1]}</b><small>${p[2]}</small></div><button class="buy" id="pk_${p[0]}">${p[3]}</button></div>`).join("");
 const binds={mShopX:null};
 PEARL_ITEMS.forEach(it=>binds["pi_"+it.id]=()=>{if(S.pearls<it.p)return;if(it.act()){S.pearls-=it.p;SND.buy();track("pearl_spend",{id:it.id});toast(`${it.name}: done!`);drawAll();save()}else toast(it.id==="boost3"?"A boost is already running":"No room: merge or expand the pool first")});
 if(!window.TPNative)PACKS.forEach(p=>binds["pk_"+p[0]]=()=>buyProduct(p[0]));
 modal(`<h3>Shop</h3><p>You have ${fmt(S.pearls)} pearls.</p><h4>Spend pearls</h4>${items}<h4>Get pearls</h4>${window.TPNative?'<p style="font-size:14px">Pearl packs are coming soon. Earn pearls from quests, daily gifts and new creatures.</p>':packs+'<p style="font-size:13px">Payments aren\'t connected yet, so nothing is charged.</p>'}<div class="row"><button class="alt" id="mShopX">Close</button></div>`,binds)}
$("shopBtn").onclick=openShop;
function openMenu(){const st=S.st,mins=Math.round((Date.now()-S.started)/60000);
 modal(`<h3>Menu</h3><div class="stats"><span>Level</span><b>${S.lvl}</b><span>Merges</span><b>${fmt(st.merges)}</b><span>Hatches</span><b>${fmt(st.hatches)}</b><span>Golden creatures</span><b>${st.golds}</b><span>Treasure chests</span><b>${st.chests}</b><span>Tide Resets bonus</span><b>+${S.prest*50}%</b><span>Daily streak</span><b>${S.streak} days</b><span>Playing since</span><b>${mins<120?mins+" min":Math.round(mins/60)+" h"} ago</b></div>
  <div class="row"><button id="mInv">Invite friends</button><button class="alt" id="mSnd">${S.muted?"Turn sound on":"Turn sound off"}</button><button class="alt" id="mMus">${S.music===false?"Turn music on":"Turn music off"}</button><button class="alt" id="mHow">How to play</button>${window.TPNative&&TPNative.privacy?'<button class="alt" id="mPriv">Privacy and ad choices</button>':""}<button class="alt" id="mReset">Reset all progress</button><button class="alt" id="mMenuX">Close</button></div>`,
  {mInv:openInvite,mSnd:()=>{S.muted=!S.muted;if(S.muted)stopMusic();else unlockAudio();save();toast(S.muted?"Sound off":"Sound on")},mMus:()=>{S.music=S.music===false;if(S.music===false)stopMusic();else unlockAudio();save();toast(S.music===false?"Music off":"Music on")},mHow:howTo,mPriv:()=>TPNative.privacy(),mReset:confirmReset,mMenuX:null})}
function howTo(){modal(`<h3>How to play</h3><p style="text-align:left">1. Tap <b>Hatch</b> to get a creature. One also hatches free every few seconds.<br>2. <b>Drag</b> a creature onto an identical one to evolve it into the next creature.<br>3. Every creature earns coins each second; bigger ones earn 3× more.<br>4. Spend coins on <b>upgrades</b> and on more pool space.<br>5. Find all 12 creatures to open the next world.<br>6. Pop treasure bubbles, finish daily quests and come back every day for gifts.</p><div class="row"><button id="mHowX">Got it</button></div>`,{mHowX:null})}
function confirmReset(){modal(`<h3>Reset everything?</h3><p>This deletes all creatures, worlds, pearls and levels. It can't be undone.</p><div class="row"><button class="danger" id="mRy">Yes, delete my progress</button><button class="alt" id="mRn">Keep my progress</button></div>`,
 {mRy:()=>{try{localStorage.removeItem(KEY);localStorage.removeItem("tidepool-v1")}catch(e){}S=fresh();S.lastDay=today();S.streak=1;newQuests();drawAll();save();toast("Fresh start")},mRn:null})}
$("menuBtn").onclick=openMenu;
$("prestBtn").onclick=()=>{const g=prestGain();if(g<1)return;
 modal(`<h3>Tide Reset?</h3><p>Your pools, coins and upgrades reset. You keep pearls, levels, discoveries and unlocked worlds, and gain <b>+${g*50}% income</b> on every run after this.</p><div class="row"><button id="mYes">Reset the tide</button><button class="alt" id="mNo2">Keep playing</button></div>`,
  {mYes:()=>{track("prestige",{gain:g});const keep={pearls:S.pearls,prest:S.prest+g,lastDay:S.lastDay,streak:S.streak,adReady:S.adReady,unlocked:S.unlocked,lvl:S.lvl,xp:S.xp,tut:3,q:S.q,qDay:S.qDay,qBonus:S.qBonus,st:S.st,muted:S.muted,music:S.music,started:S.started,vy:S.vy,invited:S.invited,shareDay:S.shareDay};
   const found=S.W.map(W=>W.found);S=Object.assign(fresh(),keep);S.W.forEach((W,i)=>W.found=found[i]);confetti();SND.world();drawAll();save();toast(`Income bonus is now +${S.prest*50}%`)},mNo2:null})};

/* ============ TREASURE BUBBLES ============ */
let nextBubble=performance.now()+25000;
function spawnBubble(){if($("bubble")||document.hidden)return;const b=document.createElement("button");b.id="bubble";b.className="bubble";b.setAttribute("aria-label","Treasure bubble");b.innerHTML=CHEST;
 b.style.top=(10+Math.random()*62)+"%";b.addEventListener("pointerdown",e=>e.stopPropagation());b.onclick=()=>popBubble(b);$("tank").appendChild(b);setTimeout(()=>b.remove(),10000)}
function popBubble(b){const r=b.getBoundingClientRect();b.remove();S.st.bubbles++;SND.bubble();burst(r.left+r.width/2,r.top+r.height/2,["#c8f2ff","#fff","#ffd166"],18);track("bubble_pop");
 const roll=Math.random();
 if(roll<.25){S.pearls+=2;toast("Treasure: +2 pearls")}
 else if(roll<.4&&!boostOn()){S.boostEnd=Date.now()+60000;S.boostX=2;toast("Treasure: 2× income for 1 minute")}
 else{const c=Math.max(40,steady()*90);
  modal(`${CHEST.replace("<svg",'<svg class="hero"')}<h3>Treasure!</h3><p>The bubble held ${fmt(c)} coins.</p><div class="row"><button id="mBc">Collect ${fmt(c)}</button><button class="alt" id="mBa">Watch ad: collect ${fmt(c*3)}</button></div>`,
   {mBc:()=>{S.coins+=c;SND.coin()},mBa:()=>showAd("bubble",()=>{S.coins+=c*3;SND.coin()})})}
 drawStats();drawQuests();save()}

/* ============ DRAG TO MERGE, TAP TO COLLECT ============ */
let drag=null;
function endDrag(){drag=null;document.querySelectorAll(".ghost").forEach(g=>g.remove());drawGrid();drawStats()}
function doMerge(from,to,c){const w=S.cur,W=S.W[w],a=W.board[from],b=W.board[to],t=tierOf(a);const r=c.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
 if(t===MAX){W.board[from]=W.board[to]=0;S.st.chests++;S.st.merges++;addXP(t*2);const coins=Math.max(1000,steady()*900),pe=10;S.coins+=coins;S.pearls+=pe;SND.chest();shake();burst(cx,cy,["#ffd166","#fff","#ff7a59"],30);track("chest");
  modal(`${CHEST.replace("<svg",'<svg class="hero"')}<h3>Treasure chest!</h3><p>Two ${nameOf(w,MAX)}s merged into a chest: ${fmt(coins)} coins and ${pe} pearls.</p><div class="row"><button id="mCh">Collect</button></div>`,{mCh:null});return}
 const wasGold=isGold(a)||isGold(b),gold=wasGold||Math.random()<goldChance(),nt=t+1;
 W.board[to]=nt+(gold?100:0);W.board[from]=0;popAt=to;S.st.merges++;addXP(nt);
 SND.merge(nt);burst(cx,cy,hueColors(w,nt));if(nt>=5)shake();floatAt(cx-30,r.top,nameOf(w,nt));
 if(gold&&!wasGold){S.st.golds++;setTimeout(SND.gold,200);burst(cx,cy,["#ffd166","#fff4c2"],24);toast(`Golden ${nameOf(w,nt)}! It earns 3× coins`);track("golden",{tier:nt})}
 if(S.tut===0)S.tut=1;window.TPNative&&TPNative.haptic(nt>=5);discover(w,nt)}
$("grid").addEventListener("pointerdown",e=>{if(drag)endDrag();
 if(e.target.closest(".cell.lock.next")){expandPool();return}
 const s=e.target.closest("svg[data-i]");if(!s)return;
 drag={i:+s.dataset.i,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,ghost:null};try{$("grid").setPointerCapture(e.pointerId)}catch(err){}e.preventDefault()});
addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;const B=S.W[S.cur].board;
 if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6){const src=document.querySelector(`.cell[data-i="${drag.i}"] svg`);if(!src){endDrag();return}
  drag.moved=true;$("hand").hidden=true;drag.ghost=document.createElement("div");drag.ghost.className="ghost";const r=src.getBoundingClientRect();drag.ghost.style.width=r.width+"px";drag.ghost.innerHTML=sprite(S.cur,B[drag.i]);document.body.appendChild(drag.ghost);src.style.opacity=".25"}
 if(drag.moved){drag.ghost.style.left=e.clientX+"px";drag.ghost.style.top=e.clientY+"px";
  document.querySelectorAll(".cell.hot").forEach(c=>c.classList.remove("hot"));const c=document.elementFromPoint(e.clientX,e.clientY)?.closest(".cell:not(.lock)");
  if(c&&+c.dataset.i!==drag.i&&(!B[c.dataset.i]||tierOf(B[c.dataset.i])===tierOf(B[drag.i])))c.classList.add("hot")}});
addEventListener("pointerup",e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;const w=S.cur,B=S.W[w].board;
 if(!d.moved){const v=B[d.i];if(v){const g=income(w,v)*mult()*5;S.coins+=g;S.st.taps++;SND.coin();floatAt(e.clientX-15,e.clientY-24,"+"+fmt(g));if(S.tut===2){S.tut=3;toast("You're a natural! Find all 12 creatures.")}drawStats();drawQuests();drawHand()}return}
 document.querySelectorAll(".ghost").forEach(g=>g.remove());const c=document.elementFromPoint(e.clientX,e.clientY)?.closest(".cell:not(.lock)");
 if(c){const j=+c.dataset.i,a=B[d.i],b=B[j];
  if(j!==d.i&&b&&tierOf(a)===tierOf(b))doMerge(d.i,j,c);
  else if(j!==d.i&&!b){SND.move();B[j]=a;B[d.i]=0}}
 drawGrid();drawWorlds();drawGoal();drawStats();drawQuests();save()});
addEventListener("pointercancel",()=>{if(drag)endDrag()});
$("grid").addEventListener("lostpointercapture",()=>{if(drag)setTimeout(()=>{if(drag)endDrag()},0)});
addEventListener("blur",()=>{if(drag)endDrag()});
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(drag)endDrag();save()}});

/* ============ MAIN LOOP ============ */
let autoAcc=0,lastT=performance.now(),saveAcc=0,uiAcc=0,slowAcc=0,ambAcc=0;
function tick(now){const dt=Math.min((now-lastT)/1000,1);lastT=now;
 S.coins+=rate()*dt;autoAcc+=dt;saveAcc+=dt;uiAcc+=dt;slowAcc+=dt;ambAcc+=dt;
 const W=S.W[S.cur],room=W.board.slice(0,W.open).includes(0);
 if(autoAcc>=autoSec()&&!drag&&room){const w=S.cur;if(spawn(w,hatchTier(w),false)>=0){autoAcc=0;SND.pop();drawGrid();drawWorlds()}}
 if(!room)autoAcc=Math.min(autoAcc,autoSec());
 $("autoM").style.width=Math.min(100,autoAcc/autoSec()*100)+"%";$("autoT").textContent=room?` in ${Math.max(0,autoSec()-autoAcc).toFixed(1)}s`:" paused, pool full";
 if(now>nextBubble){spawnBubble();nextBubble=now+(35000+Math.random()*40000)}
 if(ambAcc>2.5&&!reduce&&!document.hidden&&!drag){ambAcc=0;const occ=[];W.board.forEach((v,i)=>{if(v)occ.push(i)});if(occ.length){const i=occ[Math.random()*occ.length|0],c=document.querySelector(`.cell[data-i="${i}"]`);if(c){const r=c.getBoundingClientRect();floatAt(r.left+r.width*.3,r.top+r.height*.2,"+"+fmt(income(S.cur,W.board[i])*mult()*2.5),true)}}}
 if(uiAcc>.2){drawStats();uiAcc=0}
 if(slowAcc>1){drawUps();drawWorlds();if(S.qDay!==today())drawQuests();slowAcc=0}
 if(saveAcc>5){save();saveAcc=0}
 requestAnimationFrame(tick)}

/* ============ WELCOME BACK: daily calendar + offline earnings ============ */
function welcome(){const day=today();
 if(S.lastDay!==day){const y=new Date();y.setDate(y.getDate()-1);S.streak=S.lastDay===dayKey(y)?S.streak+1:1;S.lastDay=day;
  const idx=(S.streak-1)%7,pr=(idx+1)*2,co=Math.max(50,steady()*120),golden=idx===6;track("daily",{streak:S.streak});
  const cal=Array.from({length:7},(_,i)=>`<div class="${i<idx?"done":i===idx?"now":""}">Day ${i+1}<b>${(i+1)*2}</b></div>`).join("");
  modal(`<h3>Day ${S.streak} gift</h3><div class="days">${cal}</div><p>${fmt(co)} coins and ${pr} pearls${golden?", plus a Golden egg":""}. Come back tomorrow to keep your streak.</p><div class="row"><button id="mDay">Collect</button></div>`,
   {mDay:()=>{S.coins+=co;S.pearls+=pr;if(golden)spawn(S.cur,S.W[S.cur].hat+2,true);SND.chest();drawAll();save()}})}
 const away=Math.min((Date.now()-S.last)/1000,offCap()),earned=steady()*away*offPct();
 if(away>60&&earned>1)modal(`<h3>Welcome back</h3><p>Your creatures earned ${fmt(earned)} coins while you were away.</p><div class="row"><button id="mOff2">Watch ad: collect ${fmt(earned*2)}</button><button class="alt" id="mOff">Collect ${fmt(earned)}</button></div>`,
  {mOff:()=>{S.coins+=earned;SND.coin()},mOff2:()=>showAd("offline",()=>{S.coins+=earned*2;SND.coin()})});
}
/* ============ INVITES ============
   Friends who open the game from your invite link get a welcome gift; you get pearls for sharing (once a day).
   In Telegram the link carries your player id (t.me/...?startapp=ref_<id>), set up by tg.js. */
const INVITE_GIFT=15,SHARE_PEARLS=3;
const WEB_URL="https://poumbouri.github.io/tidepool/";
function inviteLink(){return window.TPInviteLink||WEB_URL+"?ref=friend"}
function shareInvite(text){
 const t=text||"Come play Tidepool Merge with me! Merge cute sea creatures and beat 120+ puzzle levels 🐙";
 const reward=()=>{if(S.shareDay===today())return;S.shareDay=today();S.pearls+=SHARE_PEARLS;drawAll();save();setTimeout(()=>toast(`Thanks for sharing! +${SHARE_PEARLS} pearls`),400)};
 track("invite");
 if(window.TPShare){TPShare(t);reward();return}
 if(navigator.share){navigator.share({text:t,url:inviteLink()}).then(reward,()=>{});return}
 navigator.clipboard.writeText(t+" "+inviteLink()).then(()=>{toast("Link copied. Paste it to a friend!");reward()},()=>toast("Copying isn't allowed here"))}
function openInvite(){const got=S.shareDay===today();
 modal(`<h3>Invite friends</h3><p>Send your friends your invite link:</p><ul class="inv"><li><b>Your friend</b> gets a welcome gift of ${INVITE_GIFT} pearls when they start playing.</li><li><b>You</b> get ${SHARE_PEARLS} pearls for sharing${got?" (collected today, more tomorrow)":", once a day"}.</li></ul><div class="row"><button id="mInvGo">Share invite</button><button class="alt" id="mInvX">Close</button></div>`,
  {mInvGo:()=>shareInvite(),mInvX:null})}
function inviteGift(){
 let inv=window.TPInvite;
 if(!inv){try{if(new URLSearchParams(location.search).get("ref"))inv={from:"web"}}catch(e){}}
 if(!inv||S.invited||S.lvl>5)return;
 S.invited=1;S.pearls+=INVITE_GIFT;track("invited",{from:inv.from==="web"?"web":"telegram"});
 modal(`<h3>A gift from your friend! 🎁</h3><p>You were invited to Tidepool Merge. Here are ${INVITE_GIFT} pearls to get you started.</p><div class="row"><button id="mGift">Collect</button></div>`,
  {mGift:()=>{SND.chest();drawAll();save()}})}
if(S.qDay!==today())newQuests();
drawAll();welcome();inviteGift();save();requestAnimationFrame(tick);
track("session_start",{lvl:S.lvl,worlds:S.unlocked});
window.TP={get S(){return S},set S(v){S=v},drawAll,save,sprite,fmt,modal,toast,steady,addXP,SND,tone,seq,burst,confetti,showAd,drawQuests,drawStats,goldenEgg:()=>spawn(S.cur,S.W[S.cur].hat+2,true)>=0,closeTop:()=>{if(!mOpen)return false;const a=$("card").querySelector("button.alt")||$("card").querySelector("button");if(a)a.click();return true}};
}
