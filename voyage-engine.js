/* Voyage: match-3 puzzle engine for Tidepool Merge. Pure logic, no DOM, so a bot can play it for tuning.
   Pieces: {id, c: colour 0-5 (or -1), s: special, lock: barnacle}. Specials: ROW/COL clear a line, BOMB a 3x3, PEARL every piece of one colour, CHEST must reach the bottom. */
(function(root){
"use strict";
const ROW=1,COL=2,BOMB=3,PEARL=4,CHEST=5,R=8,C=8;
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const SHAPES=[
 ["11111111","11111111","11111111","11111111","11111111","11111111","11111111","11111111"],
 ["01111110","11111111","11111111","11111111","11111111","11111111","11111111","01111110"],
 ["00111100","01111110","11111111","11111111","11111111","11111111","01111110","00111100"],
 ["11111111","11111111","11111111","11100111","11100111","11111111","11111111","11111111"],
 ["11100111","11100111","11111111","11111111","11111111","11111111","11100111","11100111"],
 ["11111111","11111111","11011011","11111111","11111111","11011011","11111111","11111111"],
 ["01111110","01111110","11111111","11111111","11111111","11111111","01111110","01111110"],
 ["11111111","11111111","11111111","11111111","01111110","01111110","00111100","00111100"]
];
const SAND=[
 (r,c)=>r>=2&&r<=5&&c>=2&&c<=5,
 (r)=>r>=5,
 (r,c)=>(r+c)%2===0,
 (r,c)=>r===0||r===7||c===0||c===7||r===1||r===6||c===1||c===6,
 (r,c)=>r===c||r===7-c||r+1===c||r===8-c,
 (r)=>r<=2,
 (r,c)=>c<=1||c>=6
];
const EPISODES=["Sunny Shallows","Kelp Forest","Coral Gardens","Sunken Ship","Glow Trench","Abyss Gate","Frozen Shelf","Aurora Deep"];
const episodeOf=n=>Math.floor((n-1)/15);
const episodeName=n=>{const e=episodeOf(n);return EPISODES[e%EPISODES.length]+(e>=EPISODES.length?" "+["II","III","IV","V","VI"][Math.min(4,Math.floor(e/EPISODES.length)-1)]:"")};
const FIRST=["collect","collect","sand","score","collect","locks","sand","chest","sand","mixed"];
const CYCLE=["collect","sand","locks","score","sand","chest","collect","mixed","sand","mixed"];

/* ---------- level design: deterministic from the level number ---------- */
function levelDef(N,tune,easeOverride){
 const n=N>120?21+((N-121)%100):N; // beyond 120, layouts repeat with fresh boards
 const r=mulberry(n*7919+13),hard=n%10===0,type=n<=10?FIRST[n-1]:CYCLE[(n-1)%10];
 const colors=n<=12?5:(hard||r()<.55?6:5);
 const shape=n<=4?0:1+Math.floor(r()*(SHAPES.length-1));
 const d={n:N,src:n,type,colors,shape,hard,goals:[],sandPat:-1,layers:1,locks:0,ease:easeOverride||0};
 const pickCols=k=>{const a=[0,1,2,3,4,5].slice(0,colors);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,k)};
 const scale=1+Math.min(n,120)/60;
 if(type==="collect"){const k=n<5?1:(r()<.5?1:2);pickCols(k).forEach(c=>d.goals.push({k:"collect",c,need:Math.round((k===1?18:12)*scale+r()*6)}))}
 if(type==="sand"||type==="mixed"){d.sandPat=n===3?1:Math.floor(r()*SAND.length);d.layers=n<7?1:(d.sandPat===0||d.sandPat===4||r()<.5?2:1);d.goals.push({k:"sand"})}
 if(type==="mixed")pickCols(1).forEach(c=>d.goals.push({k:"collect",c,need:Math.round(12*scale)}));
 if(type==="locks"){d.locks=Math.min(16,7+Math.floor(n/6));d.goals.push({k:"lock"})}
 if(type==="chest")d.goals.push({k:"chest",need:2+(n>40?1:0)});
 if(type==="score")d.goals.push({k:"score",need:0});
 const t=(tune||root.TPV_TUNE||{})[n],ease=(t&&t[4])||d.ease||0;
 if(ease>=1){d.colors=5;d.layers=1;d.goals.forEach(g=>{if(g.k==="collect"&&g.c>=5)g.c=[0,1,2,3,4].find(x=>!d.goals.some(o=>o.c===x))})}
 if(ease>=2){d.locks=Math.max(5,d.locks-5);d.goals.forEach(g=>{if(g.k==="chest")g.need=2});if(d.sandPat===3||d.sandPat===4)d.sandPat=1}
 if(ease>=3)d.shape=0;
 if(t){d.moves=t[0];d.star=[t[1],t[2]];if(t[3])d.goals.forEach(g=>{if(g.k==="score"||(g.k==="collect"&&type==="collect"))g.need=t[3]})}
 else{const base={collect:22,sand:24,mixed:26,locks:22,chest:24,score:20}[type];d.moves=base-(hard?3:0);d.star=[6000+n*90,9000+n*140];if(type==="score")d.goals[0].need=5000+n*120}
 return d;
}

/* ---------- game state ---------- */
function newGame(def,seed){
 const rnd=mulberry(seed||((Date.now()^(def.n*977))>>>0));
 const st={def,rnd,R,C,mask:[],g:[],sand:[],moves:def.moves,score:0,nextId:1,chestsSpawned:0,goals:def.goals.map(g=>Object.assign({have:0},g)),won:false};
 for(let r=0;r<R;r++){st.mask.push([]);st.g.push([]);st.sand.push([]);for(let c=0;c<C;c++){const on=SHAPES[def.shape][r][c]==="1";st.mask[r].push(on);st.g[r].push(null);st.sand[r].push(on&&def.sandPat>=0&&SAND[def.sandPat](r,c)?def.layers:0)}}
 fillFresh(st);
 if(def.locks){const cells=playable(st);for(let i=0;i<def.locks&&cells.length;i++){const k=Math.floor(rnd()*cells.length);const[r,c]=cells.splice(k,1)[0];st.g[r][c].lock=true}}
 for(const g of st.goals){if(g.k==="sand")g.need=st.sand.flat().reduce((a,b)=>a+b,0);if(g.k==="lock")g.need=def.locks}
 if(!findMoves(st).length)shuffle(st);
 if(def.goals.some(g=>g.k==="chest")){const cols=[...Array(C).keys()].filter(c=>st.mask[0][c]);placeChest(st,cols[Math.floor(rnd()*cols.length)])}
 return st;
}
const playable=st=>{const a=[];for(let r=0;r<R;r++)for(let c=0;c<C;c++)if(st.mask[r][c])a.push([r,c]);return a};
const piece=(st,c,s)=>({id:st.nextId++,c,s:s||0,lock:false});
function placeChest(st,c){for(let r=0;r<R;r++)if(st.mask[r][c]){st.g[r][c]=piece(st,-1,CHEST);st.chestsSpawned++;return}}
const colorAt=(st,r,c)=>{if(r<0||c<0||r>=R||c>=C||!st.mask[r][c])return -2;const p=st.g[r][c];return p&&p.s!==PEARL&&p.s!==CHEST?p.c:-2};
function fillFresh(st){
 for(let tries=0;tries<50;tries++){
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){if(!st.mask[r][c])continue;let col,k=0;
   do{col=Math.floor(st.rnd()*st.def.colors);k++}while(k<30&&((colorAt(st,r,c-1)===col&&colorAt(st,r,c-2)===col)||(colorAt(st,r-1,c)===col&&colorAt(st,r-2,c)===col)));
   st.g[r][c]=piece(st,col)}
  if(findMoves(st).length>=3)return}
}

/* ---------- matching ---------- */
function findRuns(st){const runs=[];
 for(let r=0;r<R;r++){let c=0;while(c<C){const col=colorAt(st,r,c);if(col<0){c++;continue}let e=c+1;while(e<C&&colorAt(st,r,e)===col)e++;if(e-c>=3)runs.push({dir:"h",cells:Array.from({length:e-c},(_,i)=>[r,c+i])});c=e}}
 for(let c=0;c<C;c++){let r=0;while(r<R){const col=colorAt(st,r,c);if(col<0){r++;continue}let e=r+1;while(e<R&&colorAt(st,e,c)===col)e++;if(e-r>=3)runs.push({dir:"v",cells:Array.from({length:e-r},(_,i)=>[r+i,c])});r=e}}
 return runs}
function groupRuns(runs){const groups=[];
 for(const run of runs){const keys=new Set(run.cells.map(([r,c])=>r*C+c));const hit=groups.filter(g=>[...keys].some(k=>g.keys.has(k)));
  const g={keys,runs:[run]};for(const h of hit){h.keys.forEach(k=>g.keys.add(k));g.runs.push(...h.runs);groups.splice(groups.indexOf(h),1)}groups.push(g)}
 return groups}
function canSwap(st,a,b){const pa=st.g[a[0]][a[1]],pb=st.g[b[0]][b[1]];
 if(!pa||!pb||pa.lock||pb.lock)return false;
 if(pa.s===CHEST&&pb.s===CHEST)return false;
 if((pa.s&&pa.s!==CHEST&&pb.s&&pb.s!==CHEST)||(pa.s===PEARL&&pb.s!==CHEST)||(pb.s===PEARL&&pa.s!==CHEST))return true;
 st.g[a[0]][a[1]]=pb;st.g[b[0]][b[1]]=pa;const ok=lineAt(st,a[0],a[1])||lineAt(st,b[0],b[1]);st.g[a[0]][a[1]]=pa;st.g[b[0]][b[1]]=pb;return ok}
function lineAt(st,r,c){const col=colorAt(st,r,c);if(col<0)return false;let h=1,v=1;
 for(let x=c-1;colorAt(st,r,x)===col;x--)h++;for(let x=c+1;colorAt(st,r,x)===col;x++)h++;
 for(let y=r-1;colorAt(st,y,c)===col;y--)v++;for(let y=r+1;colorAt(st,y,c)===col;y++)v++;return h>=3||v>=3}
function findMoves(st){const m=[];for(let r=0;r<R;r++)for(let c=0;c<C;c++){if(!st.mask[r][c])continue;
 if(c+1<C&&st.mask[r][c+1]&&canSwap(st,[r,c],[r,c+1]))m.push([[r,c],[r,c+1]]);
 if(r+1<R&&st.mask[r+1][c]&&canSwap(st,[r,c],[r+1,c]))m.push([[r,c],[r+1,c]])}return m}

/* ---------- clearing, specials, gravity ---------- */
function blast(st,seed,fx){ // seed: array of [r,c]; expands through specials; returns Set of keys
 const out=new Set(),q=[...seed],fired=new Set();
 const add=(r,c)=>{if(r<0||c<0||r>=R||c>=C||!st.mask[r][c])return;const k=r*C+c;if(out.has(k))return;out.add(k);q.push([r,c])};
 seed.forEach(([r,c])=>out.add(r*C+c));
 while(q.length){const[r,c]=q.shift(),p=st.g[r][c];if(!p||!p.s||p.s===CHEST||fired.has(p.id))continue;fired.add(p.id);
  if(p.s===ROW){fx.push({k:"row",r,c});for(let x=0;x<C;x++)add(r,x)}
  else if(p.s===COL){fx.push({k:"col",r,c});for(let y=0;y<R;y++)add(y,c)}
  else if(p.s===BOMB){fx.push({k:"bomb",r,c,rad:1});for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)add(y,x)}
  else if(p.s===PEARL){const col=commonColor(st);fx.push({k:"pearl",r,c,col});for(let y=0;y<R;y++)for(let x=0;x<C;x++){const o=st.g[y][x];if(o&&o.c===col&&o.s!==CHEST)add(y,x)}}}
 return out}
function commonColor(st){const n=Array(6).fill(0);for(const row of st.g)for(const p of row)if(p&&p.c>=0&&p.s!==CHEST)n[p.c]++;return n.indexOf(Math.max(...n))}
function applyClear(st,keys,combo,ev){
 const cleared=[];let pts=0;
 for(const k of keys){const r=Math.floor(k/C),c=k%C,p=st.g[r][c];
  if(st.sand[r][c]>0&&(p||true)){st.sand[r][c]--;goal(st,"sand",1);ev.sand.push([r,c,st.sand[r][c]])}
  if(!p||p.s===CHEST)continue;
  if(p.lock){goal(st,"lock",1)}
  if(p.c>=0)st.goals.forEach(g=>{if(g.k==="collect"&&g.c===p.c)g.have++});
  st.g[r][c]=null;cleared.push(p.id);pts+=60}
 st.score+=pts*(1+combo);ev.cleared.push(...cleared);ev.pts=(ev.pts||0)+pts*(1+combo);return cleared.length}
const goal=(st,k,n)=>st.goals.forEach(g=>{if(g.k===k)g.have+=n});
function gravity(st){const moved=[],spawned=[];
 const chestGoal=st.goals.find(g=>g.k==="chest");
 for(let c=0;c<C;c++){const rows=[];for(let r=0;r<R;r++)if(st.mask[r][c])rows.push(r);
  const ps=rows.map(r=>st.g[r][c]).filter(Boolean);const empty=rows.length-ps.length;
  rows.forEach((r,i)=>{const p=i<empty?null:ps[i-empty];st.g[r][c]=p;if(p)moved.push({id:p.id,r,c})});
  for(let i=empty-1;i>=0;i--){let p;
   const onBoard=countChests(st);
   if(chestGoal&&st.chestsSpawned<chestGoal.need&&onBoard<2&&st.rnd()<.12){p=piece(st,-1,CHEST);st.chestsSpawned++}
   else p=piece(st,Math.floor(st.rnd()*st.def.colors));
   st.g[rows[i]][c]=p;spawned.push({id:p.id,r:rows[i],c,from:i-empty,pc:p.c,s:p.s})}}
 return{moved,spawned}}
const countChests=st=>st.g.flat().filter(p=>p&&p.s===CHEST).length;
function collectChests(st){const got=[];for(let c=0;c<C;c++){let br=-1;for(let r=R-1;r>=0;r--)if(st.mask[r][c]){br=r;break}
 const p=br>=0&&st.g[br][c];if(p&&p.s===CHEST){st.g[br][c]=null;goal(st,"chest",1);got.push({id:p.id,r:br,c})}}return got}
/* cascade until stable. pref: cells where a new special should appear (the swapped cells). */
function settle(st,phases,pref,startCombo){let combo=startCombo||0;
 for(let guard=0;guard<60;guard++){
  const runs=findRuns(st);
  if(!runs.length){const got=collectChests(st);if(got.length){phases.push({t:"chest",got});phases.push(Object.assign({t:"fall"},gravity(st)));continue}break}
  const groups=groupRuns(runs),fx=[],make=[],seed=[];
  for(const g of groups){const cells=[...g.keys].map(k=>[Math.floor(k/C),k%C]);seed.push(...cells);
   const hasH=g.runs.some(x=>x.dir==="h"),hasV=g.runs.some(x=>x.dir==="v"),longest=g.runs.reduce((a,x)=>x.cells.length>a.cells.length?x:a);
   let s=0;if(longest.cells.length>=5)s=PEARL;else if(hasH&&hasV)s=BOMB;else if(longest.cells.length===4)s=longest.dir==="h"?ROW:COL;
   if(s){let at=(pref||[]).find(([r,c])=>g.keys.has(r*C+c))||longest.cells[Math.floor(longest.cells.length/2)];
    const p0=st.g[at[0]][at[1]];make.push({r:at[0],c:at[1],col:s===PEARL?-1:p0.c,s})}}
  const keys=blast(st,seed,fx),ev={cleared:[],sand:[],fx,made:[],combo};
  applyClear(st,keys,combo,ev);
  for(const m of make){if(st.g[m.r][m.c])continue;const p=piece(st,m.col,m.s);st.g[m.r][m.c]=p;ev.made.push({id:p.id,r:m.r,c:m.c,pc:p.c,s:p.s})}
  phases.push(Object.assign({t:"clear"},ev));
  phases.push(Object.assign({t:"fall"},gravity(st)));
  pref=null;combo++}
 if(!findMoves(st).length){shuffle(st);phases.push({t:"shuffle",pos:allPos(st)})}
 checkWin(st);return combo}
const allPos=st=>{const a=[];for(let r=0;r<R;r++)for(let c=0;c<C;c++){const p=st.g[r][c];if(p)a.push({id:p.id,r,c})}return a};
function shuffle(st){const cells=playable(st).filter(([r,c])=>{const p=st.g[r][c];return p&&!p.s&&!p.lock});
 for(let t=0;t<40;t++){const ps=cells.map(([r,c])=>st.g[r][c]);for(let i=ps.length-1;i>0;i--){const j=Math.floor(st.rnd()*(i+1));[ps[i],ps[j]]=[ps[j],ps[i]]}
  cells.forEach(([r,c],i)=>st.g[r][c]=ps[i]);if(!findRuns(st).length&&findMoves(st).length)return}
 cells.forEach(([r,c])=>st.g[r][c].c=Math.floor(st.rnd()*st.def.colors));if(findRuns(st).length||!findMoves(st).length)shuffle(st)}
function checkWin(st){st.goals.forEach(g=>{if(g.k==="score")g.have=st.score});st.won=st.goals.every(g=>g.have>=g.need);return st.won}

/* ---------- player actions: each returns animation phases ---------- */
function swap(st,a,b){if(st.won||st.moves<=0||!canSwap(st,a,b))return null;
 const pa=st.g[a[0]][a[1]],pb=st.g[b[0]][b[1]],phases=[{t:"swap",a,b,ida:pa.id,idb:pb.id}];
 st.g[a[0]][a[1]]=pb;st.g[b[0]][b[1]]=pa;st.moves--;
 const sa=pa.s&&pa.s!==CHEST,sb=pb.s&&pb.s!==CHEST;
 if(sa||sb){ // special swaps fire without needing a line
  const fx=[],ev={cleared:[],sand:[],fx,made:[],combo:0,big:true};let keys;
  const P=b,other=(pa.s===PEARL?pb:pa),pearl=pa.s===PEARL?pa:pb.s===PEARL?pb:null;
  if(pearl&&other.s===PEARL){fx.push({k:"all",r:P[0],c:P[1]});keys=new Set(playable(st).map(([r,c])=>r*C+c))}
  else if(pearl){const col=other.c,targets=[];fx.push({k:"pearl",r:P[0],c:P[1],col});
   for(let r=0;r<R;r++)for(let c=0;c<C;c++){const o=st.g[r][c];if(o&&o.c===col&&o.s!==CHEST&&o!==pearl){if(other.s&&!o.s)o.s=other.s===BOMB?BOMB:(st.rnd()<.5?ROW:COL);targets.push([r,c])}}
   const pk=pa===pearl?b:a;targets.push(pk);pearl.s=0;pearl.c=-1;keys=blast(st,targets,fx)}
  else if(sa&&sb){const both=[pa.s,pb.s],[r,c]=b,seed=[];pa.s=0;pb.s=0;
   if(both.includes(BOMB)&&both.every(x=>x===BOMB)){fx.push({k:"bomb",r,c,rad:2});for(let y=r-2;y<=r+2;y++)for(let x=c-2;x<=c+2;x++)if(y>=0&&x>=0&&y<R&&x<C&&st.mask[y][x])seed.push([y,x])}
   else if(both.includes(BOMB)){for(let d=-1;d<=1;d++){fx.push({k:"row",r:r+d,c},{k:"col",r,c:c+d});for(let x=0;x<C;x++)if(r+d>=0&&r+d<R&&st.mask[r+d][x])seed.push([r+d,x]);for(let y=0;y<R;y++)if(c+d>=0&&c+d<C&&st.mask[y][c+d])seed.push([y,c+d])}}
   else{fx.push({k:"row",r,c},{k:"col",r,c});for(let x=0;x<C;x++)if(st.mask[r][x])seed.push([r,x]);for(let y=0;y<R;y++)if(st.mask[y][c])seed.push([y,c])}
   keys=blast(st,seed,fx)}
  else{const sp=sa?b:a;keys=blast(st,[sp],fx);const rest=findRuns(st);rest.forEach(run=>run.cells.forEach(([r,c])=>keys.add(r*C+c)))}
  applyClear(st,keys,0,ev);phases.push(Object.assign({t:"clear"},ev));phases.push(Object.assign({t:"fall"},gravity(st)));
  settle(st,phases,null,1)}
 else settle(st,phases,[a,b],0);
 return phases}
function hammer(st,r,c){const p=st.g[r][c];if(!p||p.s===CHEST)return null;const fx=[],ev={cleared:[],sand:[],fx,made:[],combo:0};
 if(p.lock)p.lock=false;const keys=blast(st,[[r,c]],fx);applyClear(st,keys,0,ev);const ph=[Object.assign({t:"clear"},ev),Object.assign({t:"fall"},gravity(st))];settle(st,ph,null,1);return ph}
function reshuffle(st){shuffle(st);return[{t:"shuffle",pos:allPos(st)}]}
function addSpecial(st,s){const cells=playable(st).filter(([r,c])=>{const p=st.g[r][c];return p&&!p.s&&!p.lock});if(!cells.length)return null;
 const[r,c]=cells[Math.floor(st.rnd()*cells.length)],p=st.g[r][c];p.s=s===ROW?(st.rnd()<.5?ROW:COL):s;return{id:p.id,r,c,s:p.s,pc:p.c}}
/* Tide Rush: leftover moves become line blasts, like a victory lap */
function rush(st){const phases=[];let n=Math.min(st.moves,15);
 while(n-->0){const m=addSpecial(st,ROW);st.moves--;if(m)phases.push({t:"convert",m});st.score+=500}
 for(let guard=0;guard<10;guard++){const sp=[];for(let r=0;r<R;r++)for(let c=0;c<C;c++){const p=st.g[r][c];if(p&&p.s&&p.s!==CHEST)sp.push([r,c])}
  if(!sp.length)break;const fx=[],ev={cleared:[],sand:[],fx,made:[],combo:1};applyClear(st,blast(st,sp,fx),1,ev);phases.push(Object.assign({t:"clear"},ev));phases.push(Object.assign({t:"fall"},gravity(st)));settle(st,phases,null,2)}
 st.moves=0;return phases}
function stars(st){const s=st.def.star;return st.won?(st.score>=s[1]?3:st.score>=s[0]?2:1):0}

const api={ROW,COL,BOMB,PEARL,CHEST,R,C,levelDef,newGame,findMoves,canSwap,swap,hammer,reshuffle,addSpecial,rush,stars,checkWin,episodeName,episodeOf,EPISODES,mulberry};
root.TPV=api;if(typeof module!=="undefined")module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
