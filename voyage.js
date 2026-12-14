/* Voyage: the level-based puzzle mode. Map, board rendering, animation, boosters, lives and rewards.
   Uses TPV (voyage-engine.js) for rules and TP (game.js) for the shared economy, pop-ups and sound. */
{
"use strict";
const V=window.TPV,TP=window.TP,$=id=>document.getElementById(id),fmt=TP.fmt;
const LIFE_MAX=5,LIFE_MS=20*60000,MOVE_PRICES=[9,18,30];
const BOOST={trident:{name:"Trident",desc:"Break any one piece",p:6},wave:{name:"Wave",desc:"Shuffle the board",p:4},current:{name:"Current start",desc:"Start with a line blaster",p:5},bubble:{name:"Bubble start",desc:"Start with a bubble bomb",p:5}};
const TIPS={collect:"Swap two neighbours to line up 3 or more. Collect the creatures shown at the top!",sand:"Match on top of the sand to wash it away. Clear all of it!",score:"Reach the target score before you run out of moves.",locks:"Barnacled creatures can't be moved. Match them to set them free!",chest:"Clear the pieces below the treasure chests to bring them down to the bottom.",mixed:"Two goals this time. Finish both!"};
const PRAISE=["","","Nice!","Splashy!","Tidal!","Oceanic!","Legendary!"];
const vy=()=>{const S=TP.S;if(!S.vy)S.vy={lvl:1,stars:{},lives:LIFE_MAX,lifeT:0,bo:{trident:3,wave:2,current:1,bubble:1},tips:{},plays:0,wins:0};return S.vy};
function lives(){const v=vy();if(v.lives>=LIFE_MAX){v.lifeT=0;return v.lives}const now=Date.now();if(!v.lifeT)v.lifeT=now;const k=Math.floor((now-v.lifeT)/LIFE_MS);if(k>0){v.lives=Math.min(LIFE_MAX,v.lives+k);v.lifeT=v.lives>=LIFE_MAX?0:v.lifeT+k*LIFE_MS}return v.lives}
const nextLife=()=>{const v=vy();if(v.lives>=LIFE_MAX)return"";const ms=Math.max(0,v.lifeT+LIFE_MS-Date.now()),m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60;return`${m}:${String(s).padStart(2,"0")}`};
const loseLife=()=>{const v=vy();lives();if(v.lives>=LIFE_MAX)v.lifeT=Date.now();v.lives=Math.max(0,v.lives-1);TP.save()};

/* ---------- tile art: six creatures with different silhouettes, so colour is never the only clue ---------- */
const HUE=[190,355,48,140,280,22];
function tileArt(i){const h=HUE[i],c=`hsl(${h} 80% 58%)`,d=`hsl(${h} 70% 36%)`,l=`hsl(${h} 95% 82%)`;let x="";
 if(i===0)x+=[30,43,57,70].map((X,k)=>`<path d="M${X} 72q${k%2?5:-5} 9 0 20" stroke="${d}" stroke-width="6" fill="none" stroke-linecap="round"/>`).join("");
 if(i===1)x+=`<path d="M78 50l20-15v31z" fill="${d}"/><path d="M42 22l12-10 6 12z" fill="${d}"/>`;
 if(i===2)x+=Array.from({length:10},(_,k)=>{const a=k/10*6.283,X=50+Math.cos(a)*38,Y=52+Math.sin(a)*35;return`<circle cx="${X}" cy="${Y}" r="5" fill="${d}"/>`}).join("");
 if(i===3)x+=`<ellipse cx="18" cy="70" rx="10" ry="6" fill="${d}"/><ellipse cx="82" cy="70" rx="10" ry="6" fill="${d}"/><ellipse cx="22" cy="36" rx="9" ry="5" fill="${d}"/><ellipse cx="78" cy="36" rx="9" ry="5" fill="${d}"/>`;
 if(i===4)x+=`<path d="M50 22q6-16 22-12" stroke="${d}" stroke-width="4" fill="none"/><circle cx="73" cy="10" r="8" fill="${l}"/><circle cx="73" cy="10" r="4" fill="#fff"/>`;
 if(i===5)x+=`<circle cx="22" cy="22" r="11" fill="${d}"/><path d="M22 22l12-6v12z" fill="hsl(${h} 80% 58%)"/><circle cx="78" cy="22" r="11" fill="${d}"/><path d="M78 22l-12-6v12z" fill="hsl(${h} 80% 58%)"/>`;
 x+=`<ellipse cx="50" cy="54" rx="33" ry="30" fill="${c}"/>`;
 if(i===3)x+=`<path d="M30 40l10-12h20l10 12-10 10H40z" fill="${d}" opacity=".45"/>`;
 x+=`<ellipse cx="50" cy="66" rx="26" ry="14" fill="${d}" opacity=".25"/><ellipse cx="38" cy="38" rx="10" ry="5" fill="${l}" opacity=".85" transform="rotate(-25 38 38)"/>`;
 x+=`<circle cx="39" cy="52" r="8" fill="#fff"/><circle cx="61" cy="52" r="8" fill="#fff"/><circle cx="40.5" cy="53" r="4.5" fill="#102030"/><circle cx="62.5" cy="53" r="4.5" fill="#102030"/><circle cx="42" cy="51" r="1.6" fill="#fff"/><circle cx="64" cy="51" r="1.6" fill="#fff"/>`;
 x+=`<path d="M44 65q6 5 12 0" stroke="#102030" stroke-width="3" fill="none" stroke-linecap="round"/>`;
 return`<symbol id="vt${i}" viewBox="0 0 100 100"><ellipse cx="50" cy="92" rx="26" ry="4" fill="rgba(0,0,0,.25)"/>${x}</symbol>`}
const PEARL_ART=`<symbol id="vtp" viewBox="0 0 100 100"><defs><radialGradient id="vpg" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#f6e9ff"/><stop offset=".8" stop-color="#c9b6ff"/><stop offset="1" stop-color="#8fa6ff"/></radialGradient></defs><circle cx="50" cy="52" r="34" fill="url(#vpg)"/><circle cx="50" cy="52" r="40" fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="6 7"/><ellipse cx="38" cy="38" rx="10" ry="6" fill="#fff" opacity=".9"/><path d="M76 20l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff"/></symbol>`;
const CHEST_ART=`<symbol id="vtc" viewBox="0 0 100 100"><ellipse cx="50" cy="90" rx="34" ry="5" fill="rgba(0,0,0,.3)"/><rect x="14" y="42" width="72" height="44" rx="6" fill="#b86b2a"/><path d="M14 46c0-24 72-24 72 0z" fill="#d98a3a"/><rect x="14" y="44" width="72" height="9" fill="#ffd166"/><rect x="42" y="38" width="16" height="22" rx="3" fill="#ffd166" stroke="#8a4f1c" stroke-width="2"/><path d="M24 56v26M76 56v26" stroke="#ffd166" stroke-width="5"/></symbol>`;
const LOCK_ART=`<symbol id="vtl" viewBox="0 0 100 100"><path d="M10 30h80M10 50h80M10 70h80M30 10v80M50 10v80M70 10v80" stroke="#6b5a44" stroke-width="4" opacity=".85"/><path d="M6 94l10-22 10 22z" fill="#cdbb98" stroke="#6b5a44" stroke-width="2"/><path d="M74 94l10-22 10 22z" fill="#cdbb98" stroke="#6b5a44" stroke-width="2"/><path d="M70 22l10-18 10 18z" fill="#cdbb98" stroke="#6b5a44" stroke-width="2"/></symbol>`;
const OVER={1:`<path d="M8 42h84M8 62h84" stroke="#fff" stroke-width="7" opacity=".9"/><path d="M4 52l10-8v16zM96 52l-10-8v16z" fill="#fff"/>`,
 2:`<path d="M40 8v88M60 8v88" stroke="#fff" stroke-width="7" opacity=".9"/><path d="M50 2l-8 10h16zM50 100l-8-10h16z" fill="#fff"/>`,
 3:`<circle cx="50" cy="52" r="45" fill="rgba(255,255,255,.18)" stroke="#fff" stroke-width="4"/><ellipse cx="30" cy="28" rx="10" ry="6" fill="#fff" opacity=".8"/>`};
document.body.insertAdjacentHTML("beforeend",`<svg width="0" height="0" style="position:absolute" aria-hidden="true">${HUE.map((_,i)=>tileArt(i)).join("")}${PEARL_ART}${CHEST_ART}${LOCK_ART}</svg>`);
const icon=(k,c)=>k==="collect"?`<svg viewBox="0 0 100 100"><use href="#vt${c}"/></svg>`:k==="chest"?`<svg viewBox="0 0 100 100"><use href="#vtc"/></svg>`:k==="lock"?`<svg viewBox="0 0 100 100"><use href="#vt3" opacity=".6"/><use href="#vtl"/></svg>`:k==="sand"?`<svg viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="16" fill="#e2c084"/><circle cx="35" cy="40" r="4" fill="#b8955a"/><circle cx="62" cy="58" r="5" fill="#b8955a"/><circle cx="48" cy="72" r="3" fill="#b8955a"/></svg>`:`<svg viewBox="0 0 100 100"><path d="M50 8l12 27 29 3-22 19 7 29-26-15-26 15 7-29L9 38l29-3z" fill="#ffd166"/></svg>`;
const goalText=g=>g.k==="collect"?"Collect":g.k==="sand"?"Clear sand":g.k==="lock"?"Free barnacles":g.k==="chest"?"Bring down":"Score";

/* ---------- screens ---------- */
document.body.insertAdjacentHTML("beforeend",`<section class="vy" id="vy" aria-label="Voyage">
 <header class="vtop"><div class="vlives" id="vLives"></div><div class="vstat"><b id="vPearls"></b><span>pearls</span></div><div class="vstat"><b id="vCoins"></b><span>coins</span></div></header>
 <div class="vmap" id="vMap"></div>
 <button class="vplaybtn" id="vPlayBtn"></button>
 <div class="vlevel" id="vLevel" hidden>
  <div class="vhud"><div class="vmoves"><b id="vMoves">0</b><span>moves</span></div><div class="vgoals" id="vGoals"></div><button class="vpause" id="vQuit" aria-label="Leave level"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></div>
  <div class="vscore"><div class="vbar"><i id="vBar"></i><em id="vS2"></em><em id="vS3"></em></div><span id="vScore">0</span></div>
  <div class="vboard-wrap"><div class="vboard" id="vBoard"><div class="vcells" id="vCells"></div><div class="vtiles" id="vTiles"></div><div class="vfx" id="vFx"></div></div><div class="vtip" id="vTip" hidden></div><div class="vpraise" id="vPraise"></div></div>
  <div class="vtools"><button class="vtool" id="vTrident"></button><button class="vtool" id="vWave"></button></div>
 </div>
</section>
<nav class="tabs" id="tabs"><button id="tabAq" class="on"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 12c3-5 9-6 13-3l5-3v12l-5-3c-4 3-10 2-13-3z" fill="currentColor"/></svg>Aquarium</button><button id="tabVy"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 20c2-6 6-3 8-8s5-6 8-8" stroke="currentColor" stroke-width="2.4" fill="none" stroke-dasharray="3 3"/><circle cx="20" cy="4" r="2.6" fill="currentColor"/><circle cx="4" cy="20" r="2.6" fill="currentColor"/></svg>Voyage<span class="badge" id="vyBadge" hidden></span></button></nav>`);

let view="aq";
function show(v){view=v;$("vy").classList.toggle("open",v!=="aq");$("tabAq").classList.toggle("on",v==="aq");$("tabVy").classList.toggle("on",v!=="aq");
 document.body.classList.toggle("vplay",v==="level");$("vMap").hidden=v!=="map";$("vPlayBtn").hidden=v!=="map";$("vLevel").hidden=v!=="level";if(v==="map")drawMap();drawTop()}
$("tabAq").onclick=()=>{if(view==="level")return;show("aq")};
$("tabVy").onclick=()=>show("map");
function drawTop(){const L=lives(),v=vy();$("vLives").innerHTML=`<svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill="#ff5c7a"/></svg><b>${L}</b><span>${L>=LIFE_MAX?"Full":nextLife()}</span>`;
 $("vPearls").textContent=fmt(TP.S.pearls);$("vCoins").textContent=fmt(TP.S.coins);
 const b=$("vyBadge");b.hidden=view!=="aq";b.textContent=v.lvl;$("tabVy").classList.toggle("nudge",view==="aq"&&TP.S.tut>=3&&!v.plays)}
$("vLives").onclick=()=>{if(lives()<LIFE_MAX)livesOffer()};

/* ---------- map: a dive that gets deeper with every episode ---------- */
const EP_BG=[["#4fc3d9","#1f8aa3"],["#2f9e83","#176b5c"],["#e46f8e","#8a3a6e"],["#5f6f8a","#323d55"],["#203c78","#0d1a3d"],["#2a1f52","#110a26"],["#7fb6d8","#3d6e99"],["#3d4f9e","#1b2457"]];
function drawMap(){const v=vy(),N=Math.max(v.lvl+12,30),STEP=96,BAN=90,map=$("vMap");
 const pos=n=>{const e=V.episodeOf(n);return{x:50+30*Math.sin(n*.9),y:70+(n-1)*STEP+e*BAN+BAN}};
 const eps=V.episodeOf(N)+1;let bg="",nodes="",pts=[],deco="";
 for(let e=0;e<eps;e++){const first=e*15+1,top=e?pos(first).y-BAN-40:0,h=15*STEP+BAN+(e?0:pos(1).y-BAN-40),c=EP_BG[e%EP_BG.length];
  bg+=`<div class="vep" style="top:${top}px;height:${h+40}px;background:linear-gradient(${c[0]},${c[1]})"><div class="vban"><small>Episode ${e+1}</small>${V.episodeName(first)}</div></div>`;
  for(let k=0;k<4;k++){const y=top+150+k*h/4,side=k%2?"right":"left";deco+=`<svg class="vdeco" style="top:${y}px;${side}:4px" viewBox="0 0 60 120"><path d="M30 120c-10-30 14-40 0-70s10-40 4-50" stroke="rgba(255,255,255,.18)" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M18 120c-4-20 8-28 2-46" stroke="rgba(255,255,255,.12)" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`}}
 for(let n=1;n<=N;n++){const p=pos(n),st=v.stars[n]||0,cur=n===v.lvl,lock=n>v.lvl,hard=n%10===0;pts.push(p);
  nodes+=`<button class="vn${cur?" cur":""}${lock?" lock":""}${st?" done":""}${hard?" hard":""}" data-n="${n}" style="left:${p.x}%;top:${p.y}px" ${lock?"disabled":""} aria-label="Level ${n}">${n}${st?`<span class="vst">${[1,2,3].map(i=>`<i class="${i<=st?"on":""}"></i>`).join("")}</span>`:""}${hard&&!st?`<span class="vhard">Hard</span>`:""}${cur?`<span class="vme">${TP.sprite(0,1)}</span>`:""}</button>`}
 const H=pos(N).y+140;
 map.innerHTML=`<div class="vmapin" style="height:${H}px">${bg}${deco}<svg class="vpath" viewBox="0 0 100 ${H}" preserveAspectRatio="none" style="height:${H}px"><polyline points="${pts.map(p=>p.x+","+p.y).join(" ")}" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.4" stroke-dasharray="1.5 2.5" vector-effect="non-scaling-stroke" style="stroke-width:5px"/></svg>${nodes}<div class="vsoon" style="top:${H-70}px">More levels below…</div></div>`;
 $("vPlayBtn").innerHTML=`Play level ${v.lvl}${v.lvl%10===0?" <small>Hard</small>":""}`;
 const c=map.querySelector(".vn.cur");if(c)map.scrollTop=Math.max(0,c.offsetTop-map.clientHeight*.55)}
$("vPlayBtn").onclick=()=>preLevel(vy().lvl);
$("vMap").onclick=e=>{const b=e.target.closest(".vn");if(b&&!b.disabled)preLevel(+b.dataset.n)};

/* ---------- pre-level ---------- */
let pre={current:false,bubble:false};
function goalsHTML(goals){return goals.map(g=>`<div class="vgl">${icon(g.k,g.c)}<span>${goalText(g)} ${g.k==="score"?fmt(g.need):g.k==="sand"||g.k==="lock"?"all":g.need}</span></div>`).join("")}
function preLevel(n){const d=V.levelDef(n),v=vy();pre={current:false,bubble:false};
 const bo=k=>`<button class="vpre" id="pb_${k}"><svg viewBox="0 0 100 100"><use href="#vt${k==="current"?1:4}"/>${OVER[k==="current"?1:3]}</svg><span>${BOOST[k].name}</span><b>${v.bo[k]||0}</b></button>`;
 TP.modal(`<h3>Level ${n}${d.hard?' <span class="vhb">Hard</span>':""}</h3><p>${V.episodeName(n)} · ${d.moves} moves</p><div class="vgls">${goalsHTML(d.goals.map(g=>Object.assign({},g,{need:g.need||0})))}</div>
  <h4 style="text-align:center">Boosters</h4><div class="vpres">${bo("current")}${bo("bubble")}</div>
  <div class="row"><button id="vPlay">Play</button><button class="alt" id="vPreX">Back</button></div>`,{vPlay:()=>startLevel(n),vPreX:null});
 for(const k of["current","bubble"]){const b=$("pb_"+k);if(!b)continue;b.onclick=()=>{if(!(v.bo[k]>0)){buyBooster(k,()=>preLevel(n));return}pre[k]=!pre[k];b.classList.toggle("on",pre[k])}}}
function buyBooster(k,then){const b=BOOST[k];
 TP.modal(`<h3>${b.name}</h3><p>${b.desc}. Get 3 for ${b.p*3} pearls. You have ${fmt(TP.S.pearls)}.</p><div class="row"><button id="vBuyB"${TP.S.pearls<b.p*3?" disabled":""}>Buy 3 · ${b.p*3} pearls</button><button class="alt" id="vBuyX">Not now</button></div>`,
  {vBuyB:()=>{if(TP.S.pearls<b.p*3)return;TP.S.pearls-=b.p*3;vy().bo[k]=(vy().bo[k]||0)+3;TP.SND.buy();TP.save();then&&then()},vBuyX:()=>then&&then()})}

/* ---------- level ---------- */
let disp=[],flyN=0,st=null,cs=40,els=new Map(),busy=false,sel=null,mode=null,hintT=0,extraBuys=0,adUsed=false,startedMoves=false,curN=0;
function startLevel(n){if(lives()<1){livesOffer();return}
 const v=vy(),d=V.levelDef(n);curN=n;st=V.newGame(d);extraBuys=0;adUsed=false;startedMoves=false;mode=null;sel=null;v.plays++;
 disp=st.goals.map(g=>g.have);show("level");renderBoard();drawHUD();
 const bonus=[];for(const k of["current","bubble"])if(pre[k]&&v.bo[k]>0){v.bo[k]--;const m=V.addSpecial(st,k==="current"?V.ROW:V.BOMB);if(m)bonus.push(m)}
 pre={current:false,bubble:false};bonus.forEach(m=>{const el=els.get(m.id);if(el)setTileArt(el,m)});
 const tipKey=d.type;if(!v.tips[tipKey]||n<=2){v.tips[tipKey]=1;tip(n===2?"Match 4 in a row to make a Current. Match 5 for a magic Pearl!":TIPS[d.type],5000)}
 if(n===1&&!v.tips.hand)setTimeout(showHand,600);
 TP.save();resetHint()}
function showHand(){if(!st||startedMoves)return;const ms=V.findMoves(st);const m=ms.find(([a,b])=>a[0]===b[0])||ms[0];if(!m)return;
 const h=document.createElement("div");h.className="vhand hand";h.id="vHand";h.innerHTML=$("hand").innerHTML;
 const[[r1,c1],[r2,c2]]=m;h.style.setProperty("--ax",(c1+.35)*cs+"px");h.style.setProperty("--ay",(r1+.3)*cs+"px");h.style.setProperty("--bx",(c2+.35)*cs+"px");h.style.setProperty("--by",(r2+.3)*cs+"px");$("vBoard").appendChild(h);tip("Swipe this creature to make a row of 3!",6000)}
function bump(i,n){if(!st||!st.goals[i])return;disp[i]=Math.min(st.goals[i].need,(disp[i]||0)+n);const g=$("vGoals").children[i];if(!g)return;const left=Math.max(0,st.goals[i].need-disp[i]);
 g.querySelector("b").textContent=left?left:"✓";g.classList.toggle("done",!left);g.classList.remove("bump");void g.offsetWidth;g.classList.add("bump")}
function fly(el,i){const tgt=$("vGoals").children[i],svg=el.querySelector("svg");if(!tgt||!svg||flyN>=14){setTimeout(()=>bump(i,1),450);return}
 flyN++;const a=el.getBoundingClientRect(),b=tgt.querySelector("svg").getBoundingClientRect(),f=document.createElement("div");f.className="vfly";f.innerHTML=svg.outerHTML;
 Object.assign(f.style,{left:a.left+"px",top:a.top+"px",width:a.width+"px",height:a.height+"px"});document.body.appendChild(f);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transform=`translate(${b.left+b.width/2-a.left-a.width/2}px,${b.top+b.height/2-a.top-a.height/2}px) scale(.5)`}));
 setTimeout(()=>{f.remove();flyN--;bump(i,1);TP.tone(1150+Math.random()*350,.06,"sine",.045)},470)}
function goalFlights(el){const c=+el.dataset.c,s=+el.dataset.s;
 st.goals.forEach((g,i)=>{if(g.k==="collect"&&g.c===c&&s!==V.PEARL&&s!==V.CHEST)fly(el,i);if(g.k==="lock"&&el.querySelector(".vlock"))fly(el,i)})}
function tip(t,ms){const e=$("vTip");e.textContent=t;e.hidden=false;clearTimeout(e._t);e._t=setTimeout(()=>e.hidden=true,ms||3500)}
function measure(){const b=$("vBoard");cs=b.clientWidth/8}
function xy(r,c){return`translate(${c*cs}px,${r*cs}px)`}
function setTileArt(el,p){const s=p.s;el.dataset.s=s||0;el.dataset.c=p.pc!=null?p.pc:p.c;
 el.innerHTML=s===V.PEARL?`<svg viewBox="0 0 100 100"><use href="#vtp"/></svg>`:s===V.CHEST?`<svg viewBox="0 0 100 100"><use href="#vtc"/></svg>`:`<svg viewBox="0 0 100 100"><use href="#vt${p.pc!=null?p.pc:p.c}"/>${OVER[s]||""}</svg>`;
 if(p.lock)el.insertAdjacentHTML("beforeend",`<svg class="vlock" viewBox="0 0 100 100"><use href="#vtl"/></svg>`)}
function makeTile(p,r,c,startRow){const el=document.createElement("div");el.className="vt";el.style.width=el.style.height=cs+"px";setTileArt(el,p);
 el.style.transition="none";el.style.transform=xy(startRow!=null?startRow:r,c);$("vTiles").appendChild(el);els.set(p.id,el);return el}
function renderBoard(){measure();$("vTiles").innerHTML="";els.clear();let cells="";
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){if(!st.mask[r][c])continue;cells+=`<div class="vc${(r+c)%2?" alt":""}${st.sand[r][c]?" sand"+st.sand[r][c]:""}" id="vc${r}_${c}" style="width:${cs}px;height:${cs}px;transform:${xy(r,c)}"></div>`;
  const p=st.g[r][c];if(p)makeTile(p,r,c)}
 $("vCells").innerHTML=cells}
new ResizeObserver(()=>{if(view==="level"&&st&&!busy){renderBoard()}}).observe($("vBoard"));
function drawHUD(){if(!st)return;$("vMoves").textContent=st.moves;$("vMoves").parentElement.classList.toggle("low",st.moves<=5);
 $("vGoals").innerHTML=st.goals.map((g,i)=>{const left=Math.max(0,g.need-(g.k==="score"?g.have:(disp[i]||0))),done=left===0;return`<div class="vg${done?" done":""}">${icon(g.k,g.c)}<b>${done?"✓":g.k==="score"?fmt(left):left}</b></div>`}).join("");
 const s3=st.def.star[1],max=s3*1.08;$("vBar").style.width=Math.min(100,st.score/max*100)+"%";
 $("vS2").style.left=st.def.star[0]/max*100+"%";$("vS3").style.left=s3/max*100+"%";
 $("vS2").className=st.score>=st.def.star[0]?"on":"";$("vS3").className=st.score>=s3?"on":"";$("vScore").textContent=fmt(st.score);
 $("vTrident").innerHTML=`<svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 22V6M6 3v5a6 6 0 0 0 12 0V3M12 2v4" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg><span>Trident</span><b>${vy().bo.trident||0}</b>`;
 $("vWave").innerHTML=`<svg viewBox="0 0 24 24" width="26" height="26"><path d="M2 14c3-4 5 2 8-2s5 2 8-2 3 0 4 0M2 19c3-4 5 2 8-2s5 2 8-2 3 0 4 0" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg><span>Wave</span><b>${vy().bo.wave||0}</b>`;
 $("vTrident").classList.toggle("on",mode==="trident")}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function fxLine(k,r,c){const f=document.createElement("div");f.className="vbeam "+(k==="row"?"h":"v");f.style.transform=k==="row"?`translateY(${r*cs+cs/2}px)`:`translateX(${c*cs+cs/2}px)`;$("vFx").appendChild(f);setTimeout(()=>f.remove(),450)}
function fxRing(r,c,rad){const f=document.createElement("div");f.className="vring";f.style.width=f.style.height=(rad*2+1)*cs+"px";f.style.left=(c-rad)*cs+"px";f.style.top=(r-rad)*cs+"px";$("vFx").appendChild(f);setTimeout(()=>f.remove(),500)}
function floatPts(txt,r,c,big){const f=document.createElement("div");f.className="vpts"+(big?" vbp":"");f.textContent=txt;f.style.left=c*cs+"px";f.style.top=r*cs+"px";$("vFx").appendChild(f);setTimeout(()=>f.remove(),900)}
function praise(word){const p=$("vPraise");p.textContent=word;p.classList.remove("go");void p.offsetWidth;p.classList.add("go")}
async function play(phases){let combo=0;
 for(const ph of phases){
  if(ph.t==="swap"){const a=els.get(ph.ida),b=els.get(ph.idb);a.style.transition=b.style.transition="transform .16s ease";a.style.transform=xy(ph.b[0],ph.b[1]);b.style.transform=xy(ph.a[0],ph.a[1]);await wait(170)}
  else if(ph.t==="clear"){combo=Math.max(combo,ph.combo+1);let cr=0,cc=0,n=0;
   for(const f of ph.fx){if(f.k==="row"||f.k==="col"){fxLine(f.k,f.r,f.c);TP.tone(880,.28,"sawtooth",.04,.35)}else if(f.k==="bomb"){fxRing(f.r,f.c,f.rad);TP.tone(110,.35,"square",.08,.5)}else{fxRing(f.r,f.c,f.k==="all"?4:2);TP.seq([1047,1319,1568,2093],50,"sine",.08,.25)}}
   for(const id of ph.cleared){const el=els.get(id);if(!el)continue;const m=/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(el.style.transform);if(m){cc+=+m[1];cr+=+m[2];n++}
    goalFlights(el);el.classList.add("pop");els.delete(id);setTimeout(()=>el.remove(),240)}
   const si=st.goals.findIndex(g=>g.k==="sand");if(si>=0&&ph.sand.length){const k=ph.sand.length;setTimeout(()=>bump(si,k),250)}
   for(const[r,c,left]of ph.sand){const ce=$(`vc${r}_${c}`);if(ce)ce.className=`vc${(r+c)%2?" alt":""}${left?" sand"+left:""} washed`}
   if(n&&ph.pts)floatPts("+"+fmt(ph.pts),cr/n/cs,cc/n/cs,ph.pts>1500);
   TP.tone(330*Math.pow(2,Math.min(ph.combo,8)/5),.16,"triangle",.11,1.5);window.TPNative&&TPNative.haptic(ph.fx.length>0);
   await wait(200);
   for(const m of ph.made){const el=makeTile(m,m.r,m.c);el.classList.add("born");TP.seq([660,990],60,"sine",.08,.2)}
   drawHUD();if(ph.made.length)await wait(140)}
  else if(ph.t==="fall"){const perCol={};ph.spawned.forEach(s=>perCol[s.c]=(perCol[s.c]||0)+1);
   for(const m of ph.moved){const el=els.get(m.id);if(el){el.style.transition="transform .26s cubic-bezier(.45,0,.75,1.1)";el.style.transform=xy(m.r,m.c)}}
   for(const s of ph.spawned){const el=makeTile(s,s.r,s.c,s.r-perCol[s.c]-.3);void el.offsetWidth;el.style.transition="transform .3s cubic-bezier(.45,0,.75,1.1)";el.style.transform=xy(s.r,s.c)}
   await wait(300)}
  else if(ph.t==="chest"){const ci=st.goals.findIndex(g=>g.k==="chest");for(const g of ph.got){const el=els.get(g.id);if(el){if(ci>=0)fly(el,ci);el.classList.add("lift");els.delete(g.id);setTimeout(()=>el.remove(),600)}}TP.SND.chest();drawHUD();await wait(350)}
  else if(ph.t==="shuffle"){praise("Shuffle!");for(const p of ph.pos){const el=els.get(p.id);if(el){el.style.transition="transform .45s ease";el.style.transform=xy(p.r,p.c)}}await wait(500)}
  else if(ph.t==="convert"){const el=els.get(ph.m.id);if(el){setTileArt(el,ph.m);el.classList.remove("born");void el.offsetWidth;el.classList.add("born")}TP.tone(1200,.08,"square",.04);await wait(90)}
 }
 if(flyN)await wait(480);disp=st.goals.map(g=>g.have);drawHUD();return combo}

/* ---------- input: swipe, or tap one piece then a neighbour ---------- */
let down=null;
function cellAt(e){const b=$("vBoard").getBoundingClientRect(),c=Math.floor((e.clientX-b.left)/cs),r=Math.floor((e.clientY-b.top)/cs);return r>=0&&r<8&&c>=0&&c<8&&st.mask[r][c]?[r,c]:null}
$("vBoard").addEventListener("pointerdown",e=>{if(busy||!st)return;const at=cellAt(e);if(!at)return;e.preventDefault();resetHint();
 if(mode==="trident"){useTrident(at);return}down={at,x:e.clientX,y:e.clientY,id:e.pointerId,done:false};try{$("vBoard").setPointerCapture(e.pointerId)}catch(err){}});
$("vBoard").addEventListener("pointermove",e=>{if(!down||down.done||e.pointerId!==down.id)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(dx,dy)<cs*.35)return;
 down.done=true;const[r,c]=down.at,to=Math.abs(dx)>Math.abs(dy)?[r,c+(dx>0?1:-1)]:[r+(dy>0?1:-1),c];select(null);attempt(down.at,to)});
$("vBoard").addEventListener("pointerup",e=>{if(!down||e.pointerId!==down.id)return;const d=down;down=null;if(d.done)return;
 if(sel&&Math.abs(sel[0]-d.at[0])+Math.abs(sel[1]-d.at[1])===1){const a=sel;select(null);attempt(a,d.at)}else select(sel&&sel[0]===d.at[0]&&sel[1]===d.at[1]?null:d.at)});
$("vBoard").addEventListener("pointercancel",()=>down=null);
function select(at){document.querySelectorAll(".vt.sel").forEach(x=>x.classList.remove("sel"));sel=at;if(at){const p=st.g[at[0]][at[1]];const el=p&&els.get(p.id);if(el)el.classList.add("sel")}}
async function attempt(a,b){if(b[0]<0||b[1]<0||b[0]>7||b[1]>7||!st.mask[b[0]][b[1]])return;
 if(!V.canSwap(st,a,b)){const pa=st.g[a[0]][a[1]],pb=st.g[b[0]][b[1]];if(!pa||!pb)return;busy=true;const ea=els.get(pa.id),eb=els.get(pb.id);
  if(pa.lock||pb.lock){tip("Barnacled creatures can't move. Match next to them!",2200)}
  ea.style.transition=eb.style.transition="transform .12s ease";ea.style.transform=xy(b[0],b[1]);eb.style.transform=xy(a[0],a[1]);TP.tone(180,.12,"square",.05);await wait(130);
  ea.style.transform=xy(a[0],a[1]);eb.style.transform=xy(b[0],b[1]);await wait(130);busy=false;return}
 busy=true;startedMoves=true;const hd=$("vHand");if(hd){hd.remove();vy().tips.hand=1}const ph=V.swap(st,a,b);const combo=await play(ph);
 const big=ph.some(p=>p.big);if(combo>=3||big)praise(PRAISE[Math.min(6,Math.max(combo,big?4:0))]);
 busy=false;afterMove()}
async function useTrident(at){const v=vy();if(!(v.bo.trident>0)){mode=null;drawHUD();buyBooster("trident");return}
 const p=st.g[at[0]][at[1]];if(!p||p.s===V.CHEST)return;busy=true;mode=null;v.bo.trident--;TP.tone(520,.2,"square",.07,.4);await play(V.hammer(st,at[0],at[1]));busy=false;TP.save();afterMove()}
$("vTrident").onclick=()=>{if(busy)return;if(!(vy().bo.trident>0)){buyBooster("trident");return}mode=mode==="trident"?null:"trident";drawHUD();if(mode)tip("Tap any piece to break it",2000)};
$("vWave").onclick=async()=>{if(busy)return;const v=vy();if(!(v.bo.wave>0)){buyBooster("wave");return}busy=true;v.bo.wave--;await play(V.reshuffle(st));busy=false;TP.save();drawHUD()};
function resetHint(){clearTimeout(hintT);document.querySelectorAll(".vt.hint").forEach(x=>x.classList.remove("hint"));
 hintT=setTimeout(()=>{if(view!=="level"||busy||!st||st.won)return;const ms=V.findMoves(st);if(!ms.length)return;const[a,b]=ms[Math.floor(Math.random()*ms.length)];
  [a,b].forEach(([r,c])=>{const p=st.g[r][c],el=p&&els.get(p.id);if(el)el.classList.add("hint")})},curN<=3?3500:7000)}

/* ---------- end of a level ---------- */
async function afterMove(){drawHUD();resetHint();
 if(st.won){busy=true;praise("Level complete!");TP.SND.world();await wait(900);if(st.moves>0){praise("Tide Rush!");await play(V.rush(st))}busy=false;win();return}
 if(st.moves<=0)outOfMoves()}
function win(){const v=vy(),n=curN,stars=V.stars(st),prev=v.stars[n]||0,first=!prev;
 v.stars[n]=Math.max(prev,stars);v.lvl=Math.max(v.lvl,n+1);v.wins++;TP.S.st.vwins++;
 const coins=Math.round(Math.max(150*n,TP.steady()*(60+stars*40))*(first?1:.3)),pearls=Math.max(0,stars-prev)+(first&&n%15===0?10:0)+(first&&n%10===0?3:0);
 let bonus="";if(first&&n%5===0){const k=["trident","wave","current","bubble"][Math.floor(n/5)%4];v.bo[k]=(v.bo[k]||0)+1;bonus=`, +1 ${BOOST[k].name}`}
 if(first&&n%15===0&&TP.goldenEgg())bonus+=", and a Golden egg in your Aquarium";
 TP.S.coins+=coins;TP.S.pearls+=pearls;TP.addXP(10+stars*5);TP.confetti();TP.save();TP.drawQuests();
 const sv=[1,2,3].map(i=>`<i class="${i<=stars?"on":""}" style="animation-delay:${i*.25}s"></i>`).join("");
 TP.modal(`<div class="vbig">${sv}</div><h3>Level ${n} complete!</h3><p>Score ${fmt(st.score)}${stars<3?` · ${fmt(st.def.star[stars===1?0:1])} for the next star`:""}</p><p><b style="color:var(--gold)">+${fmt(coins)} coins${pearls?`, +${pearls} pearl${pearls>1?"s":""}`:""}${bonus}</b></p><div class="row"><button id="vNext">Next level</button><button class="alt" id="vMapB">Map</button></div>`,
  {vNext:()=>{show("map");preLevel(n+1)},vMapB:()=>show("map")});
 for(let i=1;i<=stars;i++)setTimeout(()=>TP.tone(523*Math.pow(1.26,i),.35,"triangle",.13),i*250+120)}
function outOfMoves(){const price=MOVE_PRICES[Math.min(extraBuys,MOVE_PRICES.length-1)],left=st.goals.filter(g=>g.have<g.need);
 const near=left.reduce((a,g)=>a+(g.need-g.have),0);
 TP.modal(`<h3>${near<=5?`So close! Only ${near} left`:"Out of moves!"}</h3><div class="vgls">${left.map(g=>`<div class="vgl">${icon(g.k,g.c)}<span>${g.k==="score"?fmt(g.need-g.have)+" points":(g.need-g.have)+" left"}</span></div>`).join("")}</div><p>Keep playing with 5 more moves?</p>
  <div class="row"><button id="vMore"${TP.S.pearls<price?" disabled":""}>+5 moves · ${price} pearls</button>${adUsed?"":`<button class="alt" id="vMoreAd">Watch ad: +5 moves</button>`}<button class="alt" id="vGive">Give up</button></div>`,
  {vMore:()=>{if(TP.S.pearls<price)return;TP.S.pearls-=price;extraBuys++;st.moves+=5;TP.SND.buy();drawHUD();TP.save()},
   vMoreAd:()=>{adUsed=true;TP.showAd("moves",()=>{st.moves+=5;drawHUD()})},vGive:fail})}
function fail(){loseLife();TP.tone(300,.5,"triangle",.1,.5);const L=lives();
 TP.modal(`<h3>Level ${curN} failed</h3><p>You lost a life. ${L?`${L} left.`:`Next life in ${nextLife()}.`}</p><div class="row"><button id="vRetry">${L?"Try again":"Get lives"}</button><button class="alt" id="vFailMap">Map</button></div>`,
  {vRetry:()=>{if(lives()>0)preLevel(curN);else{show("map");livesOffer()}},vFailMap:()=>show("map")})}
function livesOffer(){const L=lives();
 TP.modal(`<h3>${L?"More lives":"Out of lives"}</h3><p>${L}/${LIFE_MAX} lives. ${L<LIFE_MAX?`Next one in ${nextLife()}.`:""}</p><div class="row"><button id="vRefill"${TP.S.pearls<12||L>=LIFE_MAX?" disabled":""}>Refill all · 12 pearls</button><button class="alt" id="vLifeAd"${L>=LIFE_MAX?" disabled":""}>Watch ad: +1 life</button><button class="alt" id="vLifeX">Wait</button></div>`,
  {vRefill:()=>{if(TP.S.pearls<12)return;TP.S.pearls-=12;vy().lives=LIFE_MAX;vy().lifeT=0;TP.SND.buy();TP.save();drawTop()},vLifeAd:()=>TP.showAd("life",()=>{const v=vy();v.lives=Math.min(LIFE_MAX,v.lives+1);if(v.lives>=LIFE_MAX)v.lifeT=0;drawTop()}),vLifeX:null})}
$("vQuit").onclick=()=>{if(busy)return;if(!startedMoves){show("map");return}
 TP.modal(`<h3>Leave level?</h3><p>You'll lose a life.</p><div class="row"><button class="danger" id="vLeave">Leave</button><button class="alt" id="vStay">Keep playing</button></div>`,{vLeave:()=>{loseLife();show("map")},vStay:null})};

setInterval(()=>{if(view!=="level")drawTop();else if(lives()&&$("vLives"))drawTop()},1000);
drawTop();
window.TPVoyage={show,start:startLevel,render:renderBoard,get st(){return st},get busy(){return busy}};
}
