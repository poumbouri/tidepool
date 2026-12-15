/* Telegram Mini App bridge for Tidepool Merge.
   Outside Telegram it simply starts the game, so the same files also work as a normal website. */
(function(){
"use strict";
/* After creating your bot with @BotFather, put its link here (used by the Share button). */
const BOT_LINK="https://t.me/TidepoolMergeBot/Play";
const KEY="tidepool-v2",CHUNK=3800;
const tg=window.Telegram&&window.Telegram.WebApp;
const inTG=!!(tg&&tg.initData);

const SCRIPTS=["game.js","voyage-levels.js","voyage-engine.js","voyage.js"];
function startGame(){let i=0;const next=()=>{if(i>=SCRIPTS.length){afterGame();return}const s=document.createElement("script");s.src=SCRIPTS[i++];s.onload=next;document.body.appendChild(s)};next()}
if(!inTG){startGame();return}

/* ---------- look and feel ---------- */
tg.ready();tg.expand();
try{if(tg.isVersionAtLeast("7.7"))tg.disableVerticalSwipes()}catch(e){}   // dragging creatures down must not close the game
try{tg.setHeaderColor("#0a3550");tg.setBackgroundColor("#06243a")}catch(e){}
try{if(tg.isVersionAtLeast("8.0")&&tg.platform!=="tdesktop"&&tg.platform!=="macos"&&tg.platform!=="web"&&tg.platform!=="weba")tg.requestFullscreen()}catch(e){}
const hap=tg.HapticFeedback;
window.TPNative={ads:false,haptic(strong){try{hap.impactOccurred(strong?"medium":"light")}catch(e){}}};
/* ---------- invites: your share link carries your player id; friends who open it get a welcome gift ---------- */
const me=tg.initDataUnsafe&&tg.initDataUnsafe.user,myRef=me&&me.id?"ref_"+me.id:"";
window.TPInviteLink=BOT_LINK+(myRef?"?startapp="+myRef:"");
const sp=tg.initDataUnsafe&&tg.initDataUnsafe.start_param;
if(sp&&/^ref_\d+$/.test(sp)&&sp!==myRef)window.TPInvite={from:sp.slice(4)};
window.TPShare=text=>{
 tg.openTelegramLink("https://t.me/share/url?url="+encodeURIComponent(window.TPInviteLink)+"&text="+encodeURIComponent(text))};

/* ---------- cloud save: progress follows the player to every device ---------- */
const cloud=tg.CloudStorage&&tg.isVersionAtLeast("6.9")?tg.CloudStorage:null;
const cget=keys=>new Promise(res=>{try{cloud.getItems(keys,(err,v)=>res(err?null:v))}catch(e){res(null)}});
const cset=(k,v)=>new Promise(res=>{try{cloud.setItem(k,v,()=>res())}catch(e){res()}});
async function cloudLoad(){
 if(!cloud)return;
 const head=await cget(["save_n"]);const n=head&&parseInt(head.save_n,10);if(!n)return;
 const parts=await cget(Array.from({length:n},(_,i)=>"save_"+i));if(!parts)return;
 const txt=Array.from({length:n},(_,i)=>parts["save_"+i]||"").join("");
 try{const remote=JSON.parse(txt);let local=null;try{local=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  if(!local||(remote.last||0)>(local.last||0))localStorage.setItem(KEY,txt)}catch(e){}
}
let lastUp="";
async function cloudSave(){
 if(!cloud)return;let txt;try{txt=localStorage.getItem(KEY)}catch(e){return}
 if(!txt||txt===lastUp)return;lastUp=txt;
 const n=Math.ceil(txt.length/CHUNK);
 for(let i=0;i<n;i++)await cset("save_"+i,txt.slice(i*CHUNK,(i+1)*CHUNK));
 await cset("save_n",String(n));
}

/* ---------- after the game starts ---------- */
function afterGame(){
 if(!inTG)return;
 setInterval(cloudSave,15000);
 document.addEventListener("visibilitychange",()=>{if(document.hidden){try{TP.save()}catch(e){}cloudSave()}});
 try{tg.onEvent("deactivated",()=>{try{TP.save()}catch(e){}cloudSave()})}catch(e){}
 // Telegram's back arrow closes pop-ups
 const bb=tg.BackButton,modal=document.getElementById("modal");
 if(bb){bb.onClick(()=>{try{TP.closeTop()}catch(e){}});
  setInterval(()=>{const open=modal.classList.contains("open");if(open!==bb.isVisible)open?bb.show():bb.hide()},300)}
}

const timeout=new Promise(r=>setTimeout(r,2500));
Promise.race([cloudLoad(),timeout]).then(startGame);
})();
