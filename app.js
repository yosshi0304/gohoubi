/* ごほうびアプリ 本体
   記録は Google スプレッドシート（Apps Script）に保存する。
   このファイルは GitHub Pages から配信される。 */
(function(){
"use strict";
const API="https://script.google.com/macros/s/AKfycbw8CGXDYgGfNT4mRqe8bDN6zkloszcrAb_LDUriq2hoa7HFNeI_mc0Zo1XZnlrLC3FfYw/exec";
const LKEY="gohoubi";
const {TESTS,LOOK}=window.QDATA;
const PARTS=window.PARTS||{};
const pOf=c=>{const d=PARTS[c];return d?{op:d[0],p:[...d.slice(1)]}:null};
const PREV={};for(const c in PARTS){PREV[[...PARTS[c].slice(1)].sort().join("")]=c}
const PNAME={"⿰":["ひだり","みぎ"],"⿱":["うえ","した"]};

/* ---- build questions ---- */
function parseQ(s,t,g,i){
  let m=s.match(/^(.*?)\[([^:\]]+):([^\]]+)\](.*)$/);
  const base={id:t.id+":"+g.id+"-"+(i+1),tid:t.id,gid:g.id,gname:g.name,n:i+1,v:t.vertical};
  if(m)return Object.assign(base,{t:"k",pre:m[1],word:m[2],ans:[...m[2]],yomi:m[3],post:m[4]});
  m=s.match(/^(.*?)\{([^:}]+):([^}]+)\}(.*)$/);
  const o=m[3].split("|");
  return Object.assign(base,{t:"o",pre:m[1],word:o[0],ans:[o[0]],opts:o,yomi:m[2],post:m[4]});
}
const ALL=[];
TESTS.forEach(t=>{t.items=[];t.units=[];t.groups.forEach(g=>{const it=g.qs.map((s,i)=>parseQ(s,t,g,i));t.items.push(...it);
  for(let a=0;a<it.length;a+=10){const part=it.slice(a,a+10);const multi=it.length>10;
    t.units.push({key:t.id+":"+g.id+(multi?"-"+(a/10+1):""),title:g.name,sub:multi?`${a+1}〜${a+part.length}`:`${part.length}問`,items:part})}});
  t.chars=[...new Set(t.items.filter(q=>q.t==="k").flatMap(q=>q.ans))];ALL.push(...t.items)});
const BYID=Object.fromEntries(ALL.map(q=>[q.id,q]));
const TBYID=Object.fromEntries(TESTS.map(t=>[t.id,t]));

const sh=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const dkey=(d=new Date())=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const dshow=k=>{const [y,m,d]=k.split("-").map(Number);return m+"/"+d+"（"+"日月火水木金土"[new Date(y,m-1,d).getDay()]+"）"};
const tshow=ts=>{const d=new Date(ts);return (d.getMonth()+1)+"/"+d.getDate()+" "+d.getHours()+":"+pad(d.getMinutes())};
const RANK=["はずれ","1等","2等","3等","がんばり券","おうちの人から","交換所"];
/* 学年：数字で持つ（小1〜6＝1〜6、中1〜3＝7〜9、未就学はマイナス、親＝99） */
const GRADES=[[-6,"0歳"],[-5,"1歳"],[-4,"2歳"],[-3,"年少（3〜4歳）"],[-2,"年中（4〜5歳）"],[-1,"年長（5〜6歳）"],[1,"小学1年"],[2,"小学2年"],[3,"小学3年"],[4,"小学4年"],[5,"小学5年"],[6,"小学6年"],[7,"中学1年"],[8,"中学2年"],[9,"中学3年"],[99,"おとな（親）"]];
const gradeLabel=g=>{const x=GRADES.find(z=>z[0]===g);return x?x[1].replace(/（.*）/,""):""};
const COLORS=["#ee6a1c","#d6336c","#2f6fe0","#1f9a55","#8a4fd8"];
const app=document.getElementById("app");
const $=id=>document.getElementById(id);

/* =========================================================
   保存のしくみ
   docs: { key: {rev, obj} }   key = "app" か "p:<子どものid>"
   ========================================================= */
const local=(()=>{try{return JSON.parse(localStorage.getItem(LKEY))||{}}catch(e){return {}}})();
const saveLocal=()=>{try{localStorage.setItem(LKEY,JSON.stringify(local))}catch(e){}};
local.docs=local.docs||{};local.dirty=local.dirty||[];local.logs=local.logs||[];
let docs=local.docs, inflight=false, timer=null, online=true, view="";
function setSync(t,off){const s=$("sync");s.textContent=t;s.classList.toggle("off",!!off)}
function updSync(){if(!local.code){setSync("");return}
  if(!online)setSync("オフライン・あとで保存",true);else if(inflight||local.dirty.length)setSync("保存中…");else setSync("保存ずみ");}
async function api(body){
  const r=await fetch(API,{method:"POST",body:JSON.stringify(Object.assign({code:local.code},body))});
  if(!r.ok)throw new Error("http "+r.status);
  return r.json();
}
/* ---------- ふりがな ----------
   その子の学年に合わせて、まだ習っていない漢字の上に小さく読みを出す。
   all=ぜんぶ、B=いまの学年から上、C=1つ上の学年から、none=なし */
const FU=window.FURI||{g:{},r:{}},KG={},FIDX={};
for(const k in FU.g)for(const c of FU.g[k])KG[c]=+k;
for(const k in FU.r)(FIDX[k[0]]=FIDX[k[0]]||[]).push(k);
for(const c in FIDX)FIDX[c].sort((a,b)=>b.length-a.length);
const FURI_LV=[["all","ぜんぶの漢字"],["B","いまの学年の漢字から上（おすすめ）"],["C","1つ上の学年の漢字から"],["none","つけない"]];
const furiDef=g=>g==null?"all":g<1?"all":g===99?"none":"B";
function furiLv(){if(!P)return "all";return (D&&D.opt&&D.opt.furiLv)||furiDef(P.grade)}
function furiNeed(w,lv,gr){return [...w].some(c=>{if(!/[\u4e00-\u9fff々]/.test(c))return false;if(lv==="all")return true;const g=KG[c];if(!g)return true;return lv==="B"?g>=gr:g>gr})}
const FSKIP=".fz,ruby,rt,script,style,textarea,input,select,option,svg,.tile,.tray,.box,.blank,.ans,.bs,.pex,.nofuri,#clock";
function furiText(t,lv,gr){let o="",i=0,hit=false;
  while(i<t.length){const c=t[i],L=FIDX[c];let k=null;if(L)for(const x of L)if(t.startsWith(x,i)){k=x;break}
    if(!k){o+=esc(c);i++;continue}
    let p=0;for(const [a,l,y] of FU.r[k]){o+=esc(k.slice(p,a));const w=k.substr(a,l);if(furiNeed(w,lv,gr)){o+=`<ruby>${esc(w)}<rt>${esc(y)}</rt></ruby>`;hit=true}else o+=esc(w);p=a+l}
    o+=esc(k.slice(p));i+=k.length}
  return hit?o:null}
function furiApply(root){
  const lv=furiLv();if(lv==="none"||!root)return;const gr=P?(P.grade<1?1:P.grade):1;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>/[\u4e00-\u9fff]/.test(n.nodeValue)&&!(n.parentElement&&n.parentElement.closest(FSKIP))?1:2});
  const list=[];while(w.nextNode())list.push(w.currentNode);
  for(const n of list){const h=furiText(n.nodeValue,lv,gr);if(h==null)continue;const sp=document.createElement("span");sp.className="fz";sp.innerHTML=h;n.replaceWith(sp)}
}
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType===3){if(n.parentElement&&!n.parentElement.closest(FSKIP))furiApply(n.parentElement)}else if(n.nodeType===1&&!n.closest(FSKIP))furiApply(n)}}).observe(document.body,{childList:true,subtree:true});

function toast(t){const e=$("toast");e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,3500)}
function commit(keys,logs){
  keys.forEach(k=>{if(!local.dirty.includes(k))local.dirty.push(k)});
  if(logs)local.logs.push(...[].concat(logs));
  saveLocal();updSync();clearTimeout(timer);timer=setTimeout(flush,700);
}
async function flush(){
  if(inflight||!local.dirty.length||!local.code)return;
  inflight=true;updSync();
  const keys=local.dirty.slice(),logs=local.logs.slice();
  const send=keys.map(k=>({key:k,baseRev:(docs[k]&&docs[k].rev)||0,json:JSON.stringify(docs[k]?docs[k].obj:{})}));
  try{
    const r=await api({action:"save",docs:send,log:logs});
    if(r.error==="bad_code"){inflight=false;local.code="";saveLocal();setupScreen("家族コードが合いません。もう一度入れてください。");return}
    online=true;
    (r.saved||[]).forEach(s=>{if(docs[s.key])docs[s.key].rev=s.rev});
    local.dirty=local.dirty.filter(k=>!keys.includes(k));
    if(r.conflicts&&r.conflicts.length){
      r.conflicts.forEach(c=>{docs[c.key]={rev:c.rev,obj:JSON.parse(c.json||"{}")}});
      local.logs=local.logs.slice(logs.length);
      toast("ほかの端末で記録が変わっていたので、新しい記録にそろえました。もう一度やってね。");
      refreshView();
    }else local.logs=local.logs.slice(logs.length);
    saveLocal();
  }catch(e){online=false;setTimeout(flush,15000)}
  inflight=false;updSync();
  if(local.dirty.length&&online)setTimeout(flush,300);
}
async function loadAll(silent){
  if(!local.code)return false;
  if(local.dirty.length){await flush();if(local.dirty.length)return false}
  try{
    const r=await api({action:"load"});
    if(r.error==="bad_code"){local.code="";saveLocal();setupScreen("家族コードが合いません。もう一度入れてください。");return false}
    online=true;const nd={};
    (r.docs||[]).forEach(d=>{try{nd[d.key]={rev:d.rev,obj:JSON.parse(d.json||"{}")}}catch(e){}});
    docs=local.docs=nd;saveLocal();updSync();
    if(!silent)refreshView();
    return true;
  }catch(e){online=false;updSync();return false}
}
window.addEventListener("online",()=>{online=true;flush()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&["who","home","parent","mine","study","mathmenu"].includes(view))loadAll()});

/* ---------- データの形 ---------- */
const ALLDAYS=[0,1,2,3,4,5,6];
const DEF_TASKS=()=>[
  {id:"t6",name:"おきる",stars:2,late:1,freq:"daily",mode:"at",by:"06:30",days:ALLDAYS.slice()},
  {id:"t1",name:"宿題",stars:2,late:1,freq:"daily",mode:"dur",dur:20,days:[1,2,3,4,5]},
  {id:"t5",name:"習い事の宿題",stars:2,late:1,freq:"daily",mode:"dur",dur:30,days:ALLDAYS.slice()},
  {id:"t2",name:"お手伝い",stars:1,late:1,freq:"any",mode:"none",days:ALLDAYS.slice()},
  {id:"t3",name:"習い事",stars:1,late:1,freq:"any",mode:"none",days:ALLDAYS.slice()},
  {id:"t4",name:"ねる",stars:2,late:1,freq:"daily",mode:"at",by:"21:00",days:ALLDAYS.slice()}];
const newKid=()=>({pet:{on:false,type:"",name:"",exp:0,food:0,hearts:5,lastAct:"",acc:{},seenLv:0,decayFor:"",decayN:0},run:{},skip:{},stars:0,lose:0,prizes:[],acts:[],tasks:DEF_TASKS(),weak:[],best:{},seen:{},days:{},mdays:{},free:{},bonusLog:{},
  opt:{mode:"parts",furi:true,shuf:true,mv:2},
  cfg:{ver:5,start:"16:00",cost:3,p:[10,20,40],m:[60,30,10],shop:[[2,10],[5,30],[10,60]],st:{daily:3,bonus:2},ms:[[2,2],[4,2],[6,2],[8,2],[10,2]],yen:0.5,dayMax:180,carry:60,pass:70,bonusMin:9,writeOK:false}});
function fixKid(d){d=d||{};const n=newKid();
  /* 最初の甘めの設定のままなら、きびしめの設定に入れかえる */
  if(d.cfg&&!d.cfg.ver){const c=d.cfg,same=JSON.stringify([c.cost,c.shop,c.st])===JSON.stringify([3,[[2,5],[5,15],[9,30]],{daily:3,bonus:2,half:2,all:2}]);
    if(same){c.cost=5;c.shop=[[3,5],[8,15],[15,30]];c.st={daily:2,bonus:1,half:1,all:1}}c.ver=2;
    if(d.tasks&&JSON.stringify(d.tasks.map(t=>[t.id,t.stars]))===JSON.stringify([["t1",2],["t2",1],["t3",2],["t4",1]])){d.tasks=DEF_TASKS()}}
  /* きびしめの設定のままなら、もとのレートにもどす（ver3） */
  if(d.cfg&&d.cfg.ver===2){const c=d.cfg;
    if(c.cost===5)c.cost=3;
    if(JSON.stringify(c.shop)===JSON.stringify([[3,5],[8,15],[15,30]]))c.shop=[[2,5],[5,15],[9,30]];
    if(c.st&&c.st.daily===2&&c.st.bonus===1){c.st.daily=3;c.st.bonus=2}
    if(JSON.stringify(c.ms)===JSON.stringify([[2,1],[4,1]]))c.ms=[[2,2],[4,2]];
    c.ver=3}
  /* ver4：自由れんしゅうのごほうびを10セットまでふやす・券のルール */
  if(d.cfg&&d.cfg.ver===3){const c=d.cfg;if(JSON.stringify(c.ms)===JSON.stringify([[2,2],[4,2]]))c.ms=[[2,2],[4,2],[6,2],[8,2],[10,2]];c.ver=4}
  /* ver5：★1あたりの時間を約2倍に（1日3時間にとどきやすく）、おこづかいは1分0.5円 */
  if(d.cfg&&d.cfg.ver===4){const c=d.cfg;
    if(JSON.stringify(c.shop)===JSON.stringify([[2,5],[5,15],[9,30]]))c.shop=[[2,10],[5,30],[10,60]];
    if(JSON.stringify(c.m)===JSON.stringify([30,15,5]))c.m=[60,30,10];
    if(c.yen===1)c.yen=0.5;c.ver=5}
  if(d.opt&&d.opt.mv!==2){d.opt.mode="parts";d.opt.mv=2}
  for(const k in n)if(d[k]==null)d[k]=n[k];
  d.cfg=Object.assign(n.cfg,d.cfg);d.cfg.st=Object.assign(newKid().cfg.st,d.cfg.st);d.opt=Object.assign(newKid().opt,d.opt);
  d.tasks.forEach(t=>{if(!t.mode)t.mode=t.by?"at":"none";if(t.late==null)t.late=1;if(!Array.isArray(t.days))t.days=ALLDAYS.slice();if(t.dur==null)t.dur=20});
  d.pet=Object.assign(newKid().pet,d.pet||{});d.pet.acc=d.pet.acc||{};
  return d}
const A=()=>{if(!docs.app)docs.app={rev:0,obj:{}};const a=docs.app.obj;a.profiles=a.profiles||[];a.status=a.status||{};a.pin=a.pin||"";return a};
const kidDoc=id=>{const k="p:"+id;if(!docs[k])docs[k]={rev:0,obj:newKid()};docs[k].obj=fixKid(docs[k].obj);return docs[k].obj};
const PURP=()=>{const a=A();return a.purposes&&a.purposes.length?a.purposes:["ゲーム","iPad","アマプラ","ネットフリックス"]};
const active=t=>(A().status[t.id]||"on")==="on";

let P=null,D=null,S=null;
const myKey=()=>"p:"+P.id;
const save=()=>{if(P)commit([myKey()])};
function useProfile(id){P=A().profiles.find(p=>p.id===id)||null;D=P?kidDoc(P.id):null;
  document.documentElement.style.setProperty("--or",P?P.color:"#ee6a1c");
  $("ttl").textContent=P?P.name+"のごほうび":"ごほうびアプリ";$("who").hidden=!P;}
function logRow(kind,text,stars,name,d){return {at:Date.now(),name:name||(P&&P.name)||"",kind,text,stars,left:(d||D)?(d||D).stars:""}}
function addStars(n,kind,text,d,name){d=d||D;d.stars=Math.max(0,(d.stars||0)+n);if(n>0)petGain(d,n);return logRow(kind,text,n,name,d)}
function give(min,rank,note,d){(d||D).prizes.unshift({id:Date.now()+Math.random(),rank,min,at:Date.now(),used:null,uses:[],note:note||""})}
const spent=p=>(p.uses||[]).reduce((s,u)=>s+u.min,0)+(p.used&&!(p.uses&&p.uses.length)?p.min:0);
const left=p=>p.rank>0?Math.max(0,p.min-spent(p)):0;
/* 券のルール：1日に使えるのは dayMax 分まで。前の日までの券は carry 分までしか持ちこせない（夜0時に多い分がきえる） */
const dayStart=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime()};
function usedToday(d){d=d||D;const t0=dayStart();return d.prizes.reduce((s,p)=>s+(p.uses||[]).filter(u=>!u.exp&&u.yen==null&&u.at>=t0).reduce((a,u)=>a+u.min,0),0)}
function capLeft(d){d=d||D;const mx=d.cfg.dayMax;return mx>0?Math.max(0,mx-usedToday(d)):Infinity}
function rollTickets(d){d=d||D;const k=dkey();if(d.tkDay===k)return null;
  const first=!d.tkDay;d.tkDay=k;
  if(first){d.prizes.forEach(p=>{if(left(p)>0)p.keep=1});return []}
  const cr=d.cfg.carry;if(!(cr>=0)||d.cfg.carry===""||cr>=99999)return [];
  const t0=dayStart();let keep=cr,gone=0;const now=Date.now(),yen=d.cfg.yen||0;
  d.prizes.filter(p=>!p.keep&&p.at<t0&&left(p)>0).sort((x,y)=>y.at-x.at).forEach(p=>{const l=left(p);if(keep>=l){keep-=l;return}
    const x=l-keep;keep=0;gone+=x;p.uses=p.uses||[];
    p.uses.push(yen?{at:now,min:x,to:"おこづかい（自動）",yen:Math.floor(x*yen),exp:true}:{at:now,min:x,to:`きえた（持ちこしは${cr}分まで）`,exp:true});if(!left(p))p.used=now});
  if(!gone)return [];
  if(yen){const y=Math.floor(gone*yen);d.bank=(d.bank||0)+y;d.lastAuto={at:now,min:gone,yen:y};
    return [logRow("おこづかい（自動）",`持ちこし${cr}分をこえた ${gone}分→${y}円（たまっている：${d.bank}円）`,"",d===D&&P?P.name:"",d)]}
  return [logRow("券がきえた",`持ちこし${cr}分をこえた ${gone}分`,"",d===D&&P?P.name:"",d)];
}
const RULEV=3;
const yenOf=(m,d)=>Math.floor(m*((d||D).cfg.yen||0));
function ruleText(){const c=D.cfg,mx=c.dayMax,cr=c.carry;return `<ul class="rules">
  ${mx>0?`<li>時間券を使えるのは、<b>1日${mx%60?mx+"分":mx/60+"時間"}まで</b>。</li>`:""}
  ${cr>=0&&cr<99999?`<li>使わなかった券は、<b>つぎの日に${cr%60?cr+"分":cr/60+"時間"}まで</b>時間のまま持ちこせるよ。${c.yen?`それより多い分は、夜0時に<b>自動でおこづかい</b>になって、たまっていくよ。`:"それより多い分は、夜0時にきえちゃう。"}</li><li>持ちこした分はずっとのこるから、持っている券がそれより多くなることもあるけど、使えるのは1日${mx%60?mx+"分":mx/60+"時間"}まで。</li>`:""}
  <li>そのかわり、勉強をがんばるほど★がふえるよ！ 漢字れんしゅう・算数れんしゅうは、あわせて ${c.ms.map(m=>`${m[0]}セットで★${m[1]}`).join("、")}。</li>
  <li>「今日の漢字10問」「今日の算数10問」は、それぞれクリアで★${c.st.daily}。</li>
  ${c.yen?`<li>おこづかいは <b>1分＝${c.yen}円</b>（${Math.round(60*c.yen)}円で1時間ぶん）。その日のうちなら、自分で券をおこづかいにかえることもできるよ（1日の上限には入らない）。</li>`:""}</ul>`}
function showRules(force){
  if(!force&&D.ruleSeen===RULEV)return;
  const ov=document.createElement("div");ov.className="ov";
  ov.innerHTML=`<div class="dlg"><b>時間券のルール</b>${ruleText()}<div class="acts" style="margin:0"><button class="btn main" id="rok">わかった！</button></div></div>`;
  document.body.appendChild(ov);ov.querySelector("#rok").onclick=()=>{ov.remove();if(D.ruleSeen!==RULEV){D.ruleSeen=RULEV;save()}};
}

/* ---------- 時計 ---------- */
function tick(){const d=new Date();$("clock").textContent=`${d.getMonth()+1}月${d.getDate()}日（${"日月火水木金土"[d.getDay()]}）${d.getHours()}:${pad(d.getMinutes())}`}
tick();setInterval(tick,15000);

function refreshView(){
  if(!local.code)return;
  if(P&&!A().profiles.some(p=>p.id===P.id))useProfile(null);
  if(P)D=kidDoc(P.id);
  if(view==="who")who();else if(view==="home")home();else if(view==="study")study();else if(view==="mathmenu")mathMenu();else if(view==="mine")mine();else if(view==="pet")pet();else if(view==="parent")parent(parent.sel);
}

/* ---------- はじめての接続 ---------- */
function setupScreen(msg){
  view="setup";document.body.classList.remove("quiz");useProfile(null);
  app.innerHTML=`<h2 style="margin-top:6px">はじめに</h2>
  <p>この端末をおうちの記録（スプレッドシート）につなぎます。おうちの人が決めた<b>家族コード</b>を入れてください。</p>
  <form class="setup" id="sf"><input id="fc" type="password" autocomplete="off" placeholder="家族コード" aria-label="家族コード">
  <span class="err" id="se">${esc(msg||"")}</span>
  <button class="btn main">つなぐ</button></form>
  <p class="note">家族コードは、スプレッドシートの Apps Script の8行目に書いたものです。一度入れれば、この端末では次から入れなくて大丈夫です。</p>`;
  $("sf").onsubmit=async e=>{e.preventDefault();const v=$("fc").value.trim();if(!v)return;
    $("se").textContent="つないでいます…";local.code=v;
    try{const r=await api({action:"ping"});if(!r.ok){$("se").textContent="家族コードが合いません。";local.code="";return}
      saveLocal();await loadAll(true);who();}
    catch(err){local.code="";$("se").textContent="つながりませんでした。インターネットにつながっているか確かめてください。"}};
}

/* ---------- だれがやる？ ---------- */
function who(){
  view="who";S=null;document.body.classList.remove("quiz");useProfile(null);
  const a=A(),td=dkey();
  const wait=a.profiles.reduce((s,p)=>s+kidDoc(p.id).acts.filter(x=>x.st==="wait").length,0);
  app.innerHTML=`<div class="who-t">だれがやる？</div>
  <div class="plist">
    ${a.profiles.map(p=>{const d=kidDoc(p.id),x=d.days[td];return `<button class="pcard" style="--pc:${esc(p.color)}" data-p="${esc(p.id)}"><b>${esc(p.name)}</b><span>${gradeLabel(p.grade)} ・ ★${d.stars}</span>${TESTS.some(t=>t.grade===p.grade)?`<span class="${x&&x.done?"ok":""}">${x&&x.done?"今日の10問 クリア！":"今日の10問 まだ"}</span>`:`<span>やること ${d.acts.filter(z=>z.st!=="no"&&dkey(new Date(z.at))===td).length}こ</span>`}</button>`}).join("")}
    <button class="padd" id="add">＋ 名前を登録する</button>
  </div>
  ${a.profiles.length?"":`<p class="note">はじめに、おうちの人といっしょに名前を登録してね。</p>`}
  ${wait?`<p class="gift" style="font-size:15px;margin-top:16px">おうちの人へ：確認まちが${wait}件あります。「おうちの人」から確認してください。</p>`:""}
  <div class="foot"><span class="note" style="margin:0">記録はおうちのスプレッドシートに保存されます。</span><button class="btn s" id="parent">おうちの人</button></div>`;
  app.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{useProfile(b.dataset.p);home()});
  $("add").onclick=()=>askPin(()=>editProfile(null),"名前を登録する");
  $("parent").onclick=()=>askPin(()=>parent(),"おうちの人のページ");
  window.scrollTo(0,0);
}
function editProfile(p,back){
  view="edit";S=null;
  const isNew=!p;p=p||{name:"",grade:5,color:COLORS[A().profiles.length%COLORS.length]};
  let color=p.color;
  app.innerHTML=`<div class="top"><button class="back" id="back">← もどる</button></div>
  <h2 style="margin-top:6px">${isNew?"名前を登録する":"登録を変える"}</h2>
  <form class="form" id="f">
    <label>名前<input type="text" id="nm" maxlength="12" value="${esc(p.name)}" placeholder="例：お兄ちゃん、はな" autocomplete="off"></label>
    <label>学年<select id="gr">${GRADES.map(([g,l])=>`<option value="${g}" ${g===p.grade?"selected":""}>${l}${TESTS.some(t=>t.grade===g)?"（問題あり）":""}</option>`).join("")}</select></label>
    <div><b style="font-size:15px">色</b><div class="colors">${COLORS.map(c=>`<button type="button" data-c="${c}" style="background:${c}" aria-pressed="${c===color}" aria-label="色"></button>`).join("")}</div></div>
    <span class="err" id="er"></span>
    <div class="acts" style="margin:0"><button class="btn main">${isNew?"登録する":"保存する"}</button></div>
  </form>`;
  $("back").onclick=back||who;
  app.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{color=b.dataset.c;app.querySelectorAll("[data-c]").forEach(x=>x.setAttribute("aria-pressed",x===b))});
  $("f").onsubmit=e=>{e.preventDefault();const nm=$("nm").value.trim();if(!nm){$("er").textContent="名前を入れてください";return}
    const keys=["app"];
    if(isNew){const id="u"+Date.now();A().profiles.push({id,name:nm,grade:+$("gr").value,color});kidDoc(id);keys.push("p:"+id)}
    else{p.name=nm;p.grade=+$("gr").value;p.color=color}
    commit(keys,[logRow("登録",isNew?"名前を登録":"登録を変更","",nm)]);(back||who)();};
}

/* ---------- ホーム ---------- */
const ALLG=()=>P&&P.grade===99;
const myTests=()=>TESTS.filter(t=>ALLG()||t.grade===P.grade);
const myActive=()=>myTests().filter(active);
const MU=(window.MATH&&window.MATH.units)||[];
const myMath=()=>MU.filter(u=>(ALLG()||u.grade===P.grade)&&(A().status["m:"+u.id]||"on")==="on");
const weak=()=>new Set(D.weak);
function todayFree(){if(!D.free||D.free.date!==dkey())D.free={date:dkey(),pass:{},rewards:{},bonus:false};return D.free}
function freeCount(){const F=todayFree(),keys=new Set([...myTests().flatMap(t=>t.units.map(u=>u.key)),...myMath().map(u=>"m:"+u.id)]);return Object.keys(F.pass).filter(k=>keys.has(k)).length}
function tprog(t){const F=todayFree(),n=t.units.length,done=t.units.filter(u=>F.pass[u.key]).length;F.rewards[t.id]=F.rewards[t.id]||[0,0];return{n,done,r:F.rewards[t.id]}}
function todayDay(){
  const k=dkey();
  if(!D.days[k]){
    const pool10=myActive().flatMap(t=>t.items);
    if(!pool10.length)return null;
    const w=sh(D.weak.filter(id=>BYID[id]&&pool10.includes(BYID[id]))).slice(0,4);
    const rest=sh(pool10.filter(q=>!w.includes(q.id))).sort((a,b)=>(D.seen[a.id]||0)-(D.seen[b.id]||0)).slice(0,10-w.length).map(q=>q.id);
    D.days[k]={ids:sh([...w,...rest]),res:[],done:false,perfect:false};save();
  }
  return D.days[k];
}
const hm=ts=>{const d=new Date(ts);return d.getHours()+":"+pad(d.getMinutes())};
const hm2=s=>{const [h,m]=String(s).split(":").map(Number);return h+"時"+(m?m+"分":"")};
const toMin=s=>{const [h,m]=String(s||"0:0").split(":").map(Number);return (h||0)*60+(m||0)};
const mhm=m=>Math.floor(m/60)+":"+pad(m%60);
const nowMin=()=>{const n=new Date();return n.getHours()*60+n.getMinutes()};
/* 今日のスケジュール：スタート時刻から「かかる時間」を足していく。今日はなしの項目はつめる */
function plan(d,date){d=d||D;date=date||new Date();const k=dkey(date),dow=date.getDay(),skip=(d.skip&&d.skip[k])||[],st=toMin(d.cfg.start||"16:00");let cur=st;
  return d.tasks.map(t=>{const off=!(t.days||ALLDAYS).includes(dow),sk=skip.includes(t.id);let end=null;
    if(!off&&!sk){if(t.mode==="dur"){end=cur+(+t.dur||0);cur=end}else if(t.mode==="at"&&t.by){end=toMin(t.by);cur=Math.max(st,end)}}
    return {t,off,sk,end}})}
const doneToday=t=>D.acts.filter(x=>x.task===t.id&&x.st!=="no"&&dkey(new Date(x.at))===dkey());
/* ---------- なかま育成 ---------- */
const dayDiff=(a,b)=>Math.round((new Date(b+"T00:00:00")-new Date(a+"T00:00:00"))/86400000);
function petGain(d,n){const p=d.pet;if(!p||!p.on||!p.type)return;const t=dkey();
  if(p.lastAct!==t){p.hearts=Math.min(5,(p.hearts??5)+1);p.lastAct=t;p.decayFor=t;p.decayN=0}
  p.exp+=n*10;p.food+=n;}
function petDaily(){const p=D.pet;if(!p||!p.on||!p.type||!p.lastAct)return false;
  const target=Math.max(0,dayDiff(p.lastAct,dkey())-1),done=p.decayFor===p.lastAct?p.decayN:0,delta=target-done;
  if(delta>0){p.hearts=Math.max(0,(p.hearts??5)-delta);p.decayFor=p.lastAct;p.decayN=target;return true}return false}
function petLevelUp(){const p=D.pet;if(!p||!p.on||!p.type)return;const i=PET.info(p.exp);
  if(i.lv>(p.seenLv||0)){const old=PET.info(0);const prevStage=p.seenStage??0;p.seenLv=i.lv;p.seenStage=i.stage;save();
    toast(i.stage>prevStage?`${p.name}が「${PET.STAGES[i.stage]}」になった！`:`${p.name}がレベル${i.lv}になった！`)}}
const PETMSG=["きょうもがんばったね！","いっしょにいるとたのしいな","つぎはなにする？","すごい！ちょうしいいね","ごはんおいしい！","レベルアップまであとすこし！"];
const PETSAD=["さみしかったよ…","きょうはいっしょにがんばろう？","ごはん、ほしいな…"];
function petCard(){const p=D.pet;if(!p||!p.on)return "";
  if(!p.type)return `<section class="petcard"><div class="pfig">${PET.preview("dragon").replace('class="petsvg"','class="petsvg"')}</div><div><b>なかまをえらぼう！</b><span class="note" style="margin:0">がんばると育つ、自分だけのなかま</span><button class="btn main" id="pet">えらぶ</button></div></section>`;
  const i=PET.info(p.exp);
  return `<section class="petcard"><div class="pfig">${PET.svg(p,{bob:false})}</div><div><b>${esc(p.name)}</b><span class="note" style="margin:0">${i.stage?`レベル${i.lv}・${PET.STAGES[i.stage]}`:"たまご"}　${hearts(p.hearts)}</span><span class="note" style="margin:0">ごはん ${p.food}こ</span><button class="btn main" id="pet">会いにいく</button></div></section>`}
const hearts=n=>`<span class="hearts">${[0,1,2,3,4].map(k=>`<i class="${k<(n??5)?"on":""}"></i>`).join("")}</span>`;
function pet(){
  view="pet";S=null;document.body.classList.remove("quiz");const p=D.pet;
  if(!p.type){let pick="dragon";
    app.innerHTML=`<div class="top"><button class="back" id="back">← もどる</button></div>
    <h2 style="margin-top:6px">なかまをえらぼう</h2><p class="note" style="margin-top:0">やくそくや勉強をがんばると、ごはんとけいけん値がもらえて、たまごから育っていくよ。えらべるのは1回だけ！</p>
    <div class="petpick">${Object.entries(PET.TYPES).map(([k,t])=>`<button data-pt="${k}" aria-pressed="${k===pick}">${PET.preview(k)}<b>${t.name}</b></button>`).join("")}</div>
    <form class="form" id="pf" style="margin-top:12px"><label>名前をつけてね<input type="text" id="pn" maxlength="10" placeholder="例：ドラちゃん" autocomplete="off"></label><span class="err" id="pe"></span><button class="btn main">この子にする</button></form>`;
    $("back").onclick=home;
    app.querySelectorAll("[data-pt]").forEach(b=>b.onclick=()=>{pick=b.dataset.pt;app.querySelectorAll("[data-pt]").forEach(x=>x.setAttribute("aria-pressed",x===b))});
    $("pf").onsubmit=e=>{e.preventDefault();const nm=$("pn").value.trim();if(!nm){$("pe").textContent="名前を入れてね";return}
      Object.assign(p,{type:pick,name:nm,exp:0,food:0,hearts:5,lastAct:dkey(),decayFor:dkey(),decayN:0,acc:{},seenLv:0,seenStage:0,born:Date.now()});
      commit([myKey()],[logRow("なかま",`${PET.TYPES[pick].name}の「${nm}」をえらんだ`,0)]);pet()};
    window.scrollTo(0,0);return;}
  if(petDaily())save();
  const i=PET.info(p.exp),sad=p.hearts<=2&&i.stage>0;
  app.innerHTML=`<div class="top"><button class="back" id="back">← もどる</button></div>
  <div class="petroom">
    <div class="bubble" id="bub">${esc(i.stage===0?"…（たまごがゆれている）":sad?PETSAD[0]:PETMSG[Math.floor(Math.random()*PETMSG.length)])}</div>
    <div class="pbig" id="pbig">${PET.svg(p)}</div>
    <h2 style="margin:4px 0 0">${esc(p.name)} <span class="note" style="font-size:15px">${PET.TYPES[p.type].name}</span></h2>
    <div class="note" style="margin:2px 0 8px;font-weight:700">${i.stage?`レベル${i.lv}・${PET.STAGES[i.stage]}`:"たまご（もうすぐ生まれる？）"}</div>
    <div class="rw"><div class="rwbar"><i style="width:${i.cur/i.need*100}%"></i></div><span>${i.stage?"つぎのレベルまで":"生まれるまで"} あと${i.need-i.cur}</span></div>
    <div class="pstat"><span>げんき ${hearts(p.hearts)}</span><span>ごはん <b>${p.food}</b>こ</span></div>
    <div class="acts"><button class="btn y" id="feed1" ${p.food?"":"disabled"}>ごはんをあげる</button><button class="btn" id="feed5" ${p.food>=5?"":"disabled"}>5こまとめて</button></div>
    <p class="note">★をもらうと、同じ数だけごはんがもらえて、けいけん値もたまるよ（★はへらないよ）。ごはんをあげると、げんきとけいけん値がふえるよ。なにもしない日がつづくと、げんきがへってさみしそうになっちゃう。</p>
    ${i.stage?`<h3>きせかえ</h3><div class="accs">${PET.ACC.map(a=>i.lv>=a.lv?`<label><input type="checkbox" data-acc="${a.id}" ${p.acc[a.id]?"checked":""}>${a.name}</label>`:`<span class="lockacc">${a.name}（レベル${a.lv}で）</span>`).join("")}</div>`:""}
  </div>`;
  $("back").onclick=home;
  const feed=n=>{n=Math.min(n,p.food);if(!n)return;p.food-=n;p.exp+=n*5;p.hearts=Math.min(5,(p.hearts??5)+n);
    if(p.lastAct!==dkey()){p.lastAct=dkey();p.decayFor=dkey();p.decayN=0}
    commit([myKey()],[logRow("なかま",`${p.name}にごはん${n}こ`,0)]);pet();petLevelUp();const b=$("pbig");if(b){b.classList.remove("yum");void b.offsetWidth;b.classList.add("yum")}$("bub").textContent="おいしい！ありがとう！"};
  $("feed1").onclick=()=>feed(1);$("feed5").onclick=()=>feed(5);
  $("pbig").onclick=()=>{const b=$("pbig");b.classList.remove("yum");void b.offsetWidth;b.classList.add("yum");$("bub").textContent=i.stage===0?"…ゆらゆら":(p.hearts<=2?PETSAD:PETMSG)[Math.floor(Math.random()*(p.hearts<=2?PETSAD:PETMSG).length)]};
  app.querySelectorAll("[data-acc]").forEach(c=>c.onchange=()=>{p.acc[c.dataset.acc]=c.checked;if(c.dataset.acc==="hat"&&c.checked)p.acc.crown=false;if(c.dataset.acc==="crown"&&c.checked)p.acc.hat=false;save();pet()});
  petLevelUp();window.scrollTo(0,0);
}
function home(){
  view="home";S=null;document.body.classList.remove("quiz");
  const t=D.days[dkey()],done=t&&t.done,prog=t&&!t.done&&t.res.length?t.res.length:0;
  const own=D.prizes.filter(p=>left(p)>0),mins=own.reduce((s,p)=>s+left(p),0);
  const wait=D.acts.filter(x=>x.st==="wait");
  const cal=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=dkey(d),x=D.days[k];
    const st=D.acts.filter(a=>a.st==="ok"&&dkey(new Date(a.at))===k).length;
    cal.push(`<div class="${x&&x.done?(x.perfect?"pf":"ok"):""}${i===0?" now":""}">${d.getMonth()+1}/${d.getDate()}<b>${x&&x.done?(x.perfect?"★":"○"):"・"}</b>${(D.mdays||{})[k]&&D.mdays[k].done?`<span style="font-size:11px">算数${D.mdays[k].perfect?"★":"○"}</span>`:""}${st?`<span style="font-size:11px">やること${st}</span>`:""}</div>`)}
  app.innerHTML=`
  <div class="starbox">
    <div><div class="lbl" style="font-weight:700;color:var(--soft)">あつめた★</div><div class="n"><i></i>${D.stars}<small>こ</small></div></div>
    <div class="side">
      <button class="btn y" id="gacha" ${D.stars>=D.cfg.cost?"":"disabled"}>ガチャ（★${D.cfg.cost}）</button>
      <button class="btn" id="shop">交換所</button>
      <button class="btn" id="mine">持っている券 ${mins}分</button>
    </div>
    ${wait.length?`<div class="sub">おうちの人の確認まち：${wait.length}件（★${wait.reduce((s,x)=>s+x.stars,0)}）</div>`:""}
  </div>
  ${petCard()}
  <h2>今日のやくそく <span class="note" style="font-size:14px">${esc(D.cfg.start||"16:00")}スタート</span></h2>
  ${taskList()}
  ${myTests().length||myMath().length?`<h2>勉強</h2>
  <div class="study">
    ${myTests().length?`<section class="today${done?" done":""}">
      <div class="tt"><b>今日の漢字10問</b><span class="st">${done?`クリア！ ${t.res.filter(Boolean).length}/${t.ids.length}問正解`:prog?`${prog}/${t.ids.length}問まで進んでいるよ`:myActive().length?`クリアで★${D.cfg.st.daily}`:""}</span></div>
      ${done?`<span class="st">また明日ね</span>`:myActive().length?`<button class="btn main" id="daily" style="min-height:52px;font-size:19px">${prog?"つづきから":"はじめる"}</button>`:`<span class="st">いまのテストがありません</span>`}
    </section>
    <section class="today" style="border-color:var(--line);background:var(--paper)">
      <div class="tt"><b>漢字れんしゅう</b></div>
      <span class="st">セットで${D.cfg.bonusMin}問以上正解なら★${D.cfg.st.bonus}（1日1回）</span>
      <button class="btn" id="free" style="min-height:52px;font-size:19px">えらぶ</button>
    </section>`:""}
    ${myMath().length?(()=>{const m=(D.mdays||{})[dkey()],md=m&&m.done,mp=m&&!m.done&&m.res.length?m.res.length:0;return `<section class="today${md?" done":""}">
      <div class="tt"><b>今日の算数10問</b><span class="st">${md?`クリア！ ${m.res.filter(Boolean).length}/10問正解`:mp?`${mp}/10問まで進んでいるよ`:`クリアで★${D.cfg.st.daily}`}</span></div>
      ${md?`<span class="st">また明日ね</span>`:`<button class="btn main" id="mdaily" style="min-height:52px;font-size:19px">${mp?"つづきから":"はじめる"}</button>`}
    </section>`})():""}
    ${myMath().length?`<section class="today" style="border-color:var(--line);background:var(--paper)">
      <div class="tt"><b>算数れんしゅう</b></div>
      <span class="st">数字が毎回かわるよ。ヒントもあるよ</span>
      <button class="btn" id="math" style="min-height:52px;font-size:19px">えらぶ</button>
    </section>`:""}
  </div>`:""}
  <div class="cal" aria-label="この1週間">${cal.join("")}</div>
  <div class="foot"><span class="note" style="margin:0">記録はおうちのスプレッドシートに保存されます。</span><button class="btn s" id="parent">おうちの人</button></div>`;
  if($("daily"))$("daily").onclick=()=>start("daily");
  if(D.pet&&D.pet.on&&petDaily())save();
  {const lg=rollTickets();if(lg){commit([myKey()],lg);if(lg.length)toast(D.lastAuto&&Date.now()-D.lastAuto.at<5000?`持ちこせない${D.lastAuto.min}分が、おこづかい${D.lastAuto.yen}円になったよ！`:"持ちこせる時間をこえた券がきえました");}}
  setTimeout(()=>{if(view==="home")showRules()},400);
  if($("pet"))$("pet").onclick=pet;
  if(D.pet&&D.pet.on)setTimeout(petLevelUp,300);
  if($("free"))$("free").onclick=study;if($("math"))$("math").onclick=mathMenu;if($("mdaily"))$("mdaily").onclick=()=>mathStart("daily");$("gacha").onclick=gacha;$("shop").onclick=shop;$("mine").onclick=mine;
  $("parent").onclick=()=>askPin(()=>parent(P.id),"おうちの人のページ");
  app.querySelectorAll("[data-tk]").forEach(b=>b.onclick=()=>taskDone(D.tasks.find(x=>x.id===b.dataset.tk),b.dataset.end===""?null:+b.dataset.end));
  app.querySelectorAll("[data-sk]").forEach(b=>b.onclick=()=>setSkip(b.dataset.sk,true));
  app.querySelectorAll("[data-unsk]").forEach(b=>b.onclick=()=>setSkip(b.dataset.unsk,false));
  app.querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>startRun(b.dataset.start));
  app.querySelectorAll("[data-stop]").forEach(b=>b.onclick=()=>stopRun(b.dataset.stop));
  window.scrollTo(0,0);
}
function taskList(){
  const PL=plan(),now=nowMin();let next=null;
  const act=PL.filter(x=>!x.off&&!x.sk),sk=PL.filter(x=>x.sk),off=PL.filter(x=>x.off&&!x.sk);
  const rows=act.map(({t,end})=>{const dn=doneToday(t),ok=dn.filter(x=>x.st==="ok").length,wt=dn.filter(x=>x.st==="wait").length,lock=t.freq==="daily"&&dn.length>0;
    const tm=t.mode==="dur"&&!lock,run=tm?runOf(t.id):null;
    const over=!lock&&!tm&&end!=null&&now>end;if(!lock&&!next&&t.freq==="daily"&&(end==null||end>=now))next=t.id;
    const done=dn.map(x=>`${hm(x.at)} ★${x.stars}${x.took?`（${x.took}分）`:x.timed?(x.late?"（おくれ）":"（時間どおり）"):""} ${x.st==="ok"?"OK":"確認まち"}`).join("・");
    return `<div class="task${lock?(ok?" done":" wait"):""}${next===t.id?" next":""}">
      <span>${end!=null?`<span class="tt2">〜${mhm(end)}</span>`:""}<b>${esc(t.name)}${next===t.id?`<span class="by">いまはこれ</span>`:""}</b><span class="meta">${t.mode==="dur"?`${t.dur}分でできたら★${t.stars}（こえたら★${t.late}）`:end!=null?`★${t.stars}（おくれたら★${t.late}）`:`★${t.stars}`} ・ ${t.freq==="daily"?"1日1回":"何回でも"}</span>${run?`<br><span class="st run" data-run="${run}" data-dur="${t.dur}" data-late="${t.late}">はかっています</span>`:""}${done?`<br><span class="st ${wt?"wait":"ok"}">${done}</span>`:""}${over?`<br><span class="st" style="color:var(--red)">${mhm(end)}をすぎたよ。いまおわっても★${t.late}</span>`:""}</span>
      <span class="tb">${tm&&!run?`<button class="btn s y" data-start="${esc(t.id)}">はじめる</button>`:`<button class="btn s main" data-tk="${esc(t.id)}" data-end="${end==null?"":end}" ${lock?"disabled":""}>${lock?(ok?"できた！":"確認まち"):"おわった！"}</button>`}${run?`<button class="lk" data-stop="${esc(t.id)}">やりなおす</button>`:!dn.length&&t.freq==="daily"?`<button class="lk" data-sk="${esc(t.id)}">今日はなし</button>`:""}</span></div>`}).join("");
  return `<div class="tasks">${rows||`<p class="note">おうちの人が「やること」を決めると、ここに出ます。</p>`}</div>
  ${sk.length?`<p class="note">今日はなし：${sk.map(({t})=>`${esc(t.name)} <button class="lk" data-unsk="${esc(t.id)}">もどす</button>`).join("　")}</p>`:""}
  ${off.length?`<p class="note">今日はお休みの日：${off.map(({t})=>esc(t.name)).join("・")}</p>`:""}`;
}
/* 「かかる時間」の項目は、はじめる→おわった！で、かかった時間をはかる */
function runOf(id){D.run=D.run||{};const r=D.run[id];if(r&&dkey(new Date(r))!==dkey()){delete D.run[id];return null}return r||null}
function startRun(id){D.run=D.run||{};D.run[id]=Date.now();const t=D.tasks.find(x=>x.id===id);commit([myKey()],[logRow("やること",`${t?t.name:""}：スタート`,0)]);home()}
function stopRun(id){if(D.run)delete D.run[id];commit([myKey()]);home()}
const mmss=ms=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+":"+pad(s%60)};
setInterval(()=>document.querySelectorAll("[data-run]").forEach(e=>{const el=Date.now()-(+e.dataset.run),lim=(+e.dataset.dur)*60000;
  e.textContent=el<=lim?`はかっています ${mmss(el)}（あと${mmss(lim-el)}）`:`${e.dataset.dur}分をこえたよ ${mmss(el)}（おわったら★${e.dataset.late}）`;e.classList.toggle("over",el>lim)}),1000);
function setSkip(id,on){const k=dkey();D.skip=D.skip||{};let a=D.skip[k]||[];a=on?[...new Set([...a,id])]:a.filter(x=>x!==id);D.skip[k]=a;
  Object.keys(D.skip).sort().slice(0,-14).forEach(x=>delete D.skip[x]);
  const t=D.tasks.find(x=>x.id===id);commit([myKey()],[logRow("やること",`${t?t.name:""}${on?"：今日はなし":"：やっぱりやる"}`,0)]);home()}
function taskDone(tk,end){
  const run=tk.mode==="dur"?runOf(tk.id):null,ms=run?Date.now()-run:0,took=run?Math.max(1,Math.round(ms/60000)):null;
  const late=run?ms>tk.dur*60000:(end!=null&&nowMin()>end),stars=late?tk.late:tk.stars;
  const ov=document.createElement("div");ov.className="ov";
  ov.innerHTML=`<form class="dlg"><b>「${esc(tk.name)}」おわった？</b><span class="note" style="margin:0;font-weight:700">${run?(late?`${took}分かかったよ（目標${tk.dur}分）。 `:`${took}分でできた！（目標${tk.dur}分） `):end==null?"":late?`${mhm(end)}をすぎたので `:`${mhm(end)}までにできた！ `}おうちの人がOKすると★${stars}もらえるよ。</span>
  ${A().pin?`<span class="note" style="margin:0">おうちの人がいっしょなら、いま暗証番号を入れてOK</span><input id="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="暗証番号">`:""}
  <span class="err" id="err"></span>
  <div class="acts" style="margin:0;flex-direction:column">${A().pin?`<button class="btn main">いまOKする</button>`:""}<button type="button" class="btn y" id="later">あとでOKしてもらう</button><button type="button" class="btn" id="cx">やめる</button></div></form>`;
  document.body.appendChild(ov);
  const tag=run?`・${took}分（目標${tk.dur}分）`:end==null?"":late?"・おくれ":"・時間どおり";
  const add=st=>{const a={id:"a"+Date.now(),task:tk.id,name:tk.name,stars,at:Date.now(),st,timed:!!run||end!=null,late,took};if(run&&D.run)delete D.run[tk.id];D.acts.unshift(a);D.acts=D.acts.slice(0,300);
    const logs=[logRow("やること",tk.name+tag+(st==="ok"?"（その場でOK）":"（確認まち）"),0)];
    if(st==="ok"){a.okAt=Date.now();logs[0]=addStars(stars,"やること",tk.name+tag+"（その場でOK）")}
    commit([myKey()],logs);ov.remove();home();toast(st==="ok"?`★${stars}もらったよ！`:"おうちの人の確認まちに入れたよ");};
  ov.querySelector("#cx").onclick=()=>ov.remove();
  ov.querySelector("#later").onclick=()=>add("wait");
  ov.querySelector("form").onsubmit=e=>{e.preventDefault();const v=ov.querySelector("#pin").value.trim();if(v!==A().pin){ov.querySelector("#err").textContent="番号がちがいます";return}add("ok")};
}

/* ---------- 自由れんしゅう ---------- */
function study(){
  view="study";S=null;document.body.classList.remove("quiz");
  const act=myActive(),old=myTests().filter(x=>!active(x)),F=todayFree();
  const wk=ALL.filter(q=>weak().has(q.id)&&myTests().some(x=>x.id===q.tid));
  const fc=freeCount(),msMax=Math.max(1,...D.cfg.ms.map(m=>m[0])),msGot=F.ms||[];
  const setBtns=ts=>ts.map(x=>{return `<h3>${esc(x.name)}</h3><div class="sets">${x.units.map(u=>`<button class="set${F.pass[u.key]?" pass":""}" data-u="${esc(u.key)}"><b>${esc(u.title)}</b><span>${u.sub}</span>${F.pass[u.key]?`<span class="best">✓ 今日クリア${D.best[u.key]!=null?` ・ さいこう ${D.best[u.key]}/${u.items.length}`:""}</span>`:D.best[u.key]!=null?`<span class="best" style="color:var(--soft)">さいこう ${D.best[u.key]}/${u.items.length}</span>`:""}</button>`).join("")}</div>`}).join("");
  app.innerHTML=`<div class="top"><button class="back" id="back">← もどる</button></div>
  <h2 style="margin-top:6px">漢字れんしゅう</h2>
  <div class="opts">
    <div class="seg" role="group" aria-label="れんしゅう方法">
      <button data-mode="pick" aria-pressed="${D.opt.mode==="pick"}">漢字をえらぶ</button>
      <button data-mode="parts" aria-pressed="${D.opt.mode==="parts"}">パーツでくみたてる</button>
      <button data-mode="write" aria-pressed="${D.opt.mode==="write"}">紙に書く</button>
    </div>
    <label class="ck"><input type="checkbox" id="o-furi" ${D.opt.furi?"checked":""}>こたえの読みがな</label>
    <label class="ck"><input type="checkbox" id="o-shuf" ${D.opt.shuf?"checked":""}>じゅんばんをまぜる</label>
  </div>
  <div class="rw" style="margin-top:12px"><div class="rwbar"><i style="width:${Math.min(100,fc/msMax*100)}%"></i>${D.cfg.ms.map(m=>`<b style="left:${m[0]/msMax*100}%"></b>`).join("")}</div><span>今日クリアしたセット ${fc}こ　${D.cfg.ms.map((m,i)=>`${m[0]}セットで★${m[1]}${msGot[i]?"（もらった）":""}`).join("・")}</span></div>
  <p class="note">セットで${D.cfg.bonusMin}問以上正解すると★${D.cfg.st.bonus}（1日1回）。${D.cfg.pass}%以上正解でセットは「クリア」。クリアの数は毎日0時にリセットされます。${D.cfg.writeOK?"":"<br>★がもらえるのは「漢字をえらぶ」「パーツでくみたてる」のときです。"}</p>
  <div class="sets">
    ${act.length?`<button class="set hot" data-u="rand"><b>ランダム10問</b><span>いまのテストから（★なし）</span></button>`:""}
    ${wk.length?`<button class="set hot" data-u="weak"><b>にがてな問題</b><span>${wk.length}問（★なし）</span></button>`:""}
  </div>
  ${setBtns(act)}
  ${old.length?`<details class="old"><summary>おわったテスト（${old.length}）</summary>${setBtns(old)}</details>`:""}
  ${myTests().length?"":`<p class="note">${gradeLabel(P.grade)}の問題はまだありません。</p>`}`;
  $("back").onclick=home;
  app.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{D.opt.mode=b.dataset.mode;save();study()});
  $("o-furi").onchange=e=>{D.opt.furi=e.target.checked;save()};
  $("o-shuf").onchange=e=>{D.opt.shuf=e.target.checked;save()};
  app.querySelectorAll("[data-u]").forEach(b=>b.onclick=()=>start(b.dataset.u));
  window.scrollTo(0,0);
}

function pool(q){
  if(q.t==="o")return sh(q.opts);
  const t=TBYID[q.tid],p=new Set(q.ans);
  q.ans.forEach(c=>{for(const x of (LOOK[c]||""))if(p.size<9)p.add(x)});
  for(const c of sh(t.items.filter(x=>x.gid===q.gid&&x.t==="k").flatMap(x=>x.ans))){if(p.size>=15)break;p.add(c)}
  for(const c of sh(t.chars)){if(p.size>=20)break;p.add(c)}
  return sh([...p]);
}


/* ---------- quiz ---------- */
const mode=()=>S&&S.key==="daily"?"pick":D.opt.mode;
function start(key,items){
  let title,i=0,res=[];
  if(key==="daily"){const t=todayDay();if(!t)return home();items=t.ids.map(id=>BYID[id]).filter(Boolean);res=t.res.slice(0,items.length);i=res.length;title="今日の10問"}
  else if(!items){
    if(key==="rand"){items=sh(myActive().flatMap(t=>t.items)).slice(0,10);title="ランダム10問"}
    else if(key==="weak"){items=sh(ALL.filter(q=>weak().has(q.id)&&myTests().some(x=>x.id===q.tid))).slice(0,10);title="にがてな問題"}
    else{const u=myTests().flatMap(t=>t.units).find(x=>x.key===key);if(!u)return home();items=D.opt.shuf?sh(u.items):u.items.slice();title=u.title+"（"+u.sub+"）"}
  }else title="まちがえた問題";
  S={key,title,items,i,res,fill:[],tiles:[],done:false,shown:false,mode:key==="daily"?"pick":D.opt.mode};
  view="quiz";document.body.classList.add("quiz");window.scrollTo(0,0);
  if(S.i>=S.items.length)return result();
  ask();
}
function ask(){const q=S.items[S.i];S.fill=q.ans.map(()=>null);S.done=false;S.shown=false;S.tiles=mode()==="pick"?pool(q):[];if(mode()==="parts")pprep(q);draw()}
/* パーツでくみたてる：いまの1文字ぶんのタイルを用意 */
function pprep(q){
  S.sel=[];const k=S.fill.indexOf(null);S.pk=k;
  if(q.t==="o"||k<0){S.ptiles=q.t==="o"?sh(q.opts):[];S.pp=null;return}
  const c=q.ans[k],d=pOf(c);S.pp=d;
  if(!d){const p=new Set([c]);for(const x of (LOOK[c]||""))if(p.size<4)p.add(x);for(const x of sh(TBYID[q.tid].chars))if(p.size<8)p.add(x);S.ptiles=sh([...p]);return}
  const p=new Set(d.p);
  for(const x of (LOOK[c]||"")){const e=pOf(x);if(e)e.p.forEach(y=>{if(p.size<5)p.add(y)})}
  const near=TBYID[q.tid].items.filter(x=>x.gid===q.gid&&x.t==="k").flatMap(x=>x.ans).map(pOf).filter(Boolean).flatMap(e=>e.p);
  for(const y of sh(near))if(p.size<7)p.add(y);
  for(const y of sh(Object.values(PARTS).flatMap(v=>[...v.slice(1)])))if(p.size<8)p.add(y);
  S.ptiles=sh([...p]);
}
function slotText(q,k){const M=mode();
  if(M==="parts")return S.fill[k]||"";
  if(M==="pick"){if(S.done)return S.fill[k]||"";return S.fill[k]!=null?S.tiles[S.fill[k]]:""}
  return S.shown?q.ans[k]:"";}
function slotCls(q,k){const M=mode(),cur=S.fill.indexOf(null);
  if(M==="parts"){if(S.done)return S.fill[k]===q.ans[k]?" ok":" ng";return (k===cur?" cur":"")+((S.fill[k]||"").length>1?" mix":"")}
  if(M==="pick"){if(S.done)return S.fill[k]===q.ans[k]?" ok":" ng";return k===cur?" cur":""}
  return S.shown?" ok":"";}
function sentence(q){
  const furi=S.key==="daily"||D.opt.furi||S.done||S.shown;
  let body;
  if(q.t==="k")body=`${esc(q.pre)}<span class="blank"><span class="rb">${furi?esc(q.yomi):""}</span><span class="boxes">${q.ans.map((c,k)=>`<span class="box k${slotCls(q,k)}" data-b="${k}">${esc(slotText(q,k))}</span>`).join("")}</span></span>${esc(q.post)}`;
  else body=`${esc(q.pre)}<span class="ul">${esc(q.yomi)}</span>${esc(q.post)}<br><span class="paren">（<span class="in${slotCls(q,0)}" data-b="0">${esc(slotText(q,0))}</span>）</span>`;
  return q.v?`<div class="vt"><div class="sent k">${body}</div></div>`:`<div class="sent k">${body}</div>`;
}
function draw(){
  const q=S.items[S.i],M=mode();
  const cur=S.fill.indexOf(null);
  const dots=S.items.length<=10?`<div class="dots">${S.items.map((_,k)=>`<i class="${k<S.res.length?(S.res[k]?"ok":"ng"):""}${k===S.i?" now":""}"></i>`).join("")}</div>`:`<b style="color:var(--or)">${S.i+1} / ${S.items.length}</b>`;
  let fb="",acts="",tray="";
  const right=S.done&&S.fill.every((f,k)=>f===q.ans[k]);
  if(M==="parts"){
    if(S.done){
      fb=`<div class="fb ${right?"ok":"ng"} pop">${right?"せいかい！":verdict(q)+"　正しくは"} <span class="ans">${esc(q.word)}</span><span class="yomi">${q.t==="k"?esc(q.yomi):""}</span></div>`;
      if(q.t==="k"){const ex=q.ans.map(c=>{const d=pOf(c);return d?`<span class="pex"><b>${esc(c)}</b>＝${d.p.map(esc).join("＋")}</span>`:""}).join("");if(ex)fb+=`<div class="pexs">${ex}</div>`}
      acts=`<button class="btn main" id="next">${S.i<S.items.length-1?"つぎの問題へ":"けっかを見る"}</button>`;
    }else{
      const d=S.pp,nm=d&&(PNAME[d.op]||["そと","なか"]);
      if(q.t==="o")fb=`<p class="wnote">線の言葉を、正しい漢字と送りがなでえらぼう。</p>`;
      else if(cur<0)fb=`<p class="wnote">できたかな？「こたえあわせ」をおそう。</p>`;
      else if(d)fb=`<div class="build"><span class="bl">${cur+1}文字め：パーツを2つえらんで漢字をつくろう</span><div class="bx ${d.op==="⿱"?"tb":"lr"}">${[0,1].map(i=>`<span class="bs${S.sel[i]!=null?" on":""}">${S.sel[i]!=null?esc(S.ptiles[S.sel[i]]):`<small>${nm[i]}</small>`}</span>`).join("")}</div></div>`;
      else fb=`<p class="wnote">${cur+1}文字めは、分けられない漢字だよ。そのままえらぼう。</p>`;
      acts=`<button class="btn" id="del">けす</button><button class="btn main" id="chk" ${cur!==-1?"disabled":""}>こたえあわせ</button>`;
    }
    const used=new Set(S.sel||[]);
    tray=S.done||(q.t==="k"&&cur<0)?"":`<div class="tray${q.t==="o"?" w":""}${S.pp?" pt":""}">${S.ptiles.map((c,k)=>`<button class="tile${used.has(k)?" used":""}" data-pt="${k}" ${used.has(k)?"disabled":""}>${esc(c)}</button>`).join("")}</div>`;
  }else if(M==="pick"){
    if(S.done){
      fb=`<div class="fb ${right?"ok":"ng"} pop">${right?"せいかい！":verdict(q)+"　正しくは"} <span class="ans">${esc(q.word)}</span><span class="yomi">${q.t==="k"?esc(q.yomi):""}</span></div>`;
      acts=`<button class="btn main" id="next">${S.i<S.items.length-1?"つぎの問題へ":"けっかを見る"}</button>`;
    }else{
      fb=q.t==="o"?`<p class="wnote">線の言葉を、正しい漢字と送りがなでえらぼう。</p>`:"";
      acts=`<button class="btn" id="del">${q.ans.length>1?"1文字けす":"けす"}</button><button class="btn main" id="chk" ${cur!==-1?"disabled":""}>こたえあわせ</button>`;
    }
    const used=new Set(S.done?[]:S.fill.filter(x=>x!=null));
    tray=`<div class="tray${q.t==="o"?" w":""}">${S.tiles.map((c,k)=>{const h=S.done&&(q.t==="o"?c===q.word:q.ans.includes(c));return `<button class="tile${used.has(k)?" used":""}${h?" hint":""}" data-t="${k}" ${S.done||used.has(k)?"disabled":""}>${esc(c)}</button>`}).join("")}</div>`;
  }else{
    if(!S.shown){fb=`<p class="wnote">${q.t==="o"?"線の言葉を、漢字と送りがなでノートに書こう。":"ノートや紙にこの漢字を書いてから、こたえを見よう。"}</p>`;acts=`<button class="btn main" id="show">こたえを見る</button>`}
    else{fb=`<p class="wnote">書いた漢字はあっていたかな？ 形もよく見てみよう。</p>`;acts=`<button class="btn g" id="ok">あっていた ○</button><button class="btn r" id="ng">まちがえた ×</button>`}
  }
  app.innerHTML=`
  <div class="top"><button class="back" id="back">← もどる</button>${dots}</div>
  <div class="card">
    <span class="qno">${S.i+1}</span><span class="qset">${esc(S.title)}${["rand","weak","retry","daily"].includes(S.key)?" ・ "+esc(q.gname):""}</span>
    ${sentence(q)}
    ${fb}
  </div>
  <div class="acts">${acts}</div>
  ${tray}`;
  const $=id=>app.querySelector("#"+id);
  $("back").onclick=S.key==="daily"?home:study;
  app.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>{let k=S.fill.indexOf(null);if(k<0){if(q.ans.length===1)k=0;else return}S.fill[k]=+b.dataset.t;draw()});
  if(M==="pick"&&!S.done)app.querySelectorAll("[data-b]").forEach(b=>b.onclick=()=>{const k=+b.dataset.b;if(S.fill[k]!=null){S.fill[k]=null;draw()}});
  app.querySelectorAll("[data-pt]").forEach(b=>b.onclick=()=>{const t=S.ptiles[+b.dataset.pt];
    if(q.t==="o"||!S.pp){S.fill[q.t==="o"?0:S.pk]=t;pprep(q);return draw()}
    S.sel.push(+b.dataset.pt);
    if(S.sel.length>=2){const got=S.sel.map(i=>S.ptiles[i]);const mk=PREV[got.slice().sort().join("")];S.fill[S.pk]=mk||got.join("");pprep(q)}
    draw()});
  if(M==="parts"&&!S.done)app.querySelectorAll("[data-b]").forEach(b=>b.onclick=()=>{const k=+b.dataset.b;if(S.fill[k]!=null){S.fill[k]=null;pprep(q);draw()}});
  if($("del"))$("del").onclick=()=>{if(M==="parts"&&S.sel&&S.sel.length){S.sel.pop();return draw()}for(let k=S.fill.length-1;k>=0;k--)if(S.fill[k]!=null){S.fill[k]=null;break}if(M==="parts")pprep(q);draw()};
  if($("chk"))$("chk").onclick=()=>{S.done=true;if(M!=="parts")S.fill=S.fill.map(f=>S.tiles[f]);const ok=S.fill.every((f,k)=>f===q.ans[k]);mark(q,ok);draw()};
  if($("next"))$("next").onclick=next;
  if($("show"))$("show").onclick=()=>{S.shown=true;draw()};
  if($("ok"))$("ok").onclick=()=>{mark(q,true);next()};
  if($("ng"))$("ng").onclick=()=>{mark(q,false);next()};
}
function mark(q,ok){
  S.res.push(ok);
  const w=weak();if(ok)w.delete(q.id);else w.add(q.id);D.weak=[...w];
  D.seen[q.id]=(D.seen[q.id]||0)+1;
  if(S.key==="daily"){const t=D.days[dkey()];if(t)t.res=S.res.slice()}
  save();
}
/* 1問ごとのひとこと：どれくらい近かったかで分ける */
function verdict(q){
  const got=S.fill,ans=q.ans;
  const look=(a,b)=>a&&b&&((LOOK[a]||"").includes(b)||(LOOK[b]||"").includes(a));
  if(q.t==="o"){const g=got[0]||"";
    if(g[0]===q.word[0])return "おしい！ 漢字は合っているよ。送りがなをよく見よう。";
    if(look(g[0],q.word[0]))return "おしい！ 形のにている漢字だね。";
    return "ざんねん！ 漢字がちがうよ。";}
  const k=ans.filter((c,i)=>got[i]===c).length;
  if(mode()==="parts"&&k<ans.length){const hit=ans.some((c,i)=>{const d=pOf(c),g=got[i]||"";if(!d||g===c)return false;const gp=pOf(g)?pOf(g).p:[...g];return gp.some(x=>d.p.includes(x))});
    if(hit)return k>0?`おしい！ ${k}文字は合っていて、ほかもパーツが1つ合っているよ。`:"おしい！ パーツが1つは合っているよ。";}
  if(k>0)return `おしい！ ${ans.length}文字のうち${k}文字は合っているよ。`;
  if(ans.some((c,i)=>look(c,got[i])))return "おしい！ 形のにている漢字だね。";
  return "ざんねん！ ちがう漢字だよ。";
}
/* 自由れんしゅうの★（漢字・算数で共通） */
function freeReward(key,n,t,logs){
  const F=todayFree(),lines=[];
  if(n>=D.cfg.bonusMin&&!F.bonus){F.bonus=true;D.bonusLog[dkey()]=1;logs.push(addStars(D.cfg.st.bonus,"勉強",`セットで${n}問正解`));lines.push(`${D.cfg.bonusMin}問以上正解！ ★${D.cfg.st.bonus}ゲット！`)}
  if(n*100>=t*D.cfg.pass){
    const first=!F.pass[key];F.pass[key]=true;
    const fc=freeCount();F.ms=F.ms||[];
    if(first)lines.push(`このセットをクリア！（今日 ${fc}セットめ）`);
    D.cfg.ms.forEach((m,i)=>{if(fc>=m[0]&&!F.ms[i]){F.ms[i]=1;logs.push(addStars(m[1],"勉強",`れんしゅう ${m[0]}セットクリア`));lines.push(`今日${m[0]}セットクリア！ ★${m[1]}ゲット！`)}});
    const nx=D.cfg.ms.find((m,i)=>!F.ms[i]);if(nx)lines.push(`あと${nx[0]-fc}セットで ★${nx[1]}もらえるよ`);
  }else lines.push(`${D.cfg.pass}%以上正解でこのセットはクリアになるよ。`);
  return lines;
}
/* 終わったときのひとこと：点数で6段階 */
function scoreMsg(n,t){
  if(n===t)return "ぜんもん正解！ すごい！ この調子でいこう。";
  if(t-n===1)return "おしい！ あと1問でぜんもん正解。まちがえた1問をもう一度見ておこう。";
  if(n>=t*.7)return "よくできました！ まちがえた問題をもう一度たしかめよう。";
  if(n>=t*.4)return "半分くらいできたね。まちがえた問題を見なおして、もう一回ちょうせんしよう。";
  if(n>0)return "まだまだこれから。答えをよく見て、少しずつおぼえていこう。";
  return "今日はむずかしかったね。まずは答えをじっくり見て、もう一度やってみよう。";
}
function next(){if(S.i<S.items.length-1){S.i++;ask()}else result()}

function result(){
  view="result";document.body.classList.remove("quiz");
  const n=S.res.filter(Boolean).length,t=S.items.length;
  let gift="";const logs=[];
  if(S.key==="daily"){
    const day=D.days[dkey()];
    if(day&&!day.done){
      day.done=true;day.perfect=n===t;day.at=Date.now();
      logs.push(addStars(D.cfg.st.daily,"勉強",`今日の10問クリア（${n}/${t}）`));
      gift=`<div class="gift pop">今日の10問クリア！ ★${D.cfg.st.daily}ゲット！<small>また明日やろうね。</small></div>`;
    }
  }else if(!["rand","weak","retry"].includes(S.key)){D.best[S.key]=Math.max(D.best[S.key]??0,n);
    const tst0=myTests().find(x=>x.units.some(u=>u.key===S.key));
    const noRw=tst0&&S.mode==="write"&&!D.cfg.writeOK;const tst=noRw?null:tst0;
    const F=todayFree();const lines=[];
    if(noRw)gift=`<div class="gift" style="border-color:var(--line);background:var(--paper)">「紙に書く」は自分で○をつけるので、★はもらえないよ。★は「漢字をえらぶ」か「パーツでくみたてる」でちょうせんしよう。</div>`;
    if(tst)lines.push(...freeReward(S.key,n,t,logs));
    if(lines.length)gift+=`<div class="gift pop">${lines.join("<br>")}</div>`;
  }
  if(logs.length)commit([myKey()],logs);else save();
  const wrong=S.items.filter((_,k)=>!S.res[k]);
  app.innerHTML=`
  <div class="top"><button class="back" id="back">← もどる</button></div>
  <div class="score"><b>${n}</b><span>/ ${t} 問 正解</span></div>
  <p class="msg">${scoreMsg(n,t)}</p>
  ${gift}
  <ul class="rl">${S.items.map((q,k)=>`<li><span class="m ${S.res[k]?"ok":"ng"}">${S.res[k]?"○":"×"}</span><span class="s">${esc(q.pre)}${q.t==="k"?`<em>${esc(q.word)}</em>`:`${esc(q.yomi)}`}${esc(q.post)}${q.t==="o"?` → <em>${esc(q.word)}</em>`:""}</span><span class="y">${q.t==="k"?esc(q.yomi):""}</span></li>`).join("")}</ul>
  <div class="acts">
    ${D.stars>=D.cfg.cost?`<button class="btn y" id="gacha">ガチャをひく（★${D.cfg.cost}）</button>`:""}
    ${wrong.length?`<button class="btn main" id="retry">まちがえた ${wrong.length}問をもう一度</button>`:""}
    ${!["retry","weak","daily"].includes(S.key)?`<button class="btn" id="again">同じ問題をもう一度</button>`:""}
    ${S.key!=="daily"?`<button class="btn" id="list">れんしゅう問題の一覧へ</button>`:""}
    <button class="btn" id="home">はじめの画面へ</button>
  </div>`;
  const key=S.key;
  $("back").onclick=key==="daily"?home:study;$("home").onclick=home;if($("list"))$("list").onclick=study;
  if($("gacha"))$("gacha").onclick=gacha;
  if($("retry"))$("retry").onclick=()=>start("retry",sh(wrong));
  if($("again"))$("again").onclick=()=>start(key);
  window.scrollTo(0,0);
}

/* ---------- 算数れんしゅう ---------- */
const HOT=new Set(["tasu","hiku","taibun","shosubun","jikan","yakubun"]);
let MS=null;
function mathMenu(){
  view="mathmenu";MS=null;S=null;document.body.classList.remove("quiz");
  const F=todayFree(),fc=freeCount(),msMax=Math.max(1,...D.cfg.ms.map(m=>m[0])),msGot=F.ms||[];
  const groups=[...new Set(myMath().map(u=>u.group))];
  app.innerHTML=`<div class="top"><button class="back" id="back">← もどる</button></div>
  <h2 style="margin-top:6px">算数れんしゅう</h2>
  <div class="rw" style="margin-top:4px"><div class="rwbar"><i style="width:${Math.min(100,fc/msMax*100)}%"></i>${D.cfg.ms.map(m=>`<b style="left:${m[0]/msMax*100}%"></b>`).join("")}</div><span>今日クリアしたセット ${fc}こ（漢字とあわせて）　${D.cfg.ms.map((m,i)=>`${m[0]}セットで★${m[1]}${msGot[i]?"（もらった）":""}`).join("・")}</span></div>
  <p class="note">1セット10問。数字は毎回かわるよ。まちがえても1回やりなおせるよ。こまったら「ヒント」をおそう。<br><span class="hottag">にがて</span>はドリルで×が多かったところ。</p>
  ${groups.map(g=>`<h3>${esc(g)}</h3><div class="sets">${myMath().filter(u=>u.group===g).map(u=>{const k="m:"+u.id;return `<button class="set${F.pass[k]?" pass":""}" data-m="${u.id}"><b>${esc(u.name)}${HOT.has(u.id)?` <span class="hottag">にがて</span>`:""}</b><span>${esc(u.tip||"")}</span>${F.pass[k]?`<span class="best">✓ 今日クリア${D.best[k]!=null?` ・ さいこう ${D.best[k]}/10`:""}</span>`:D.best[k]!=null?`<span class="best" style="color:var(--soft)">さいこう ${D.best[k]}/10</span>`:""}</button>`}).join("")}</div>`).join("")}`;
  $("back").onclick=home;
  app.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>mathStart(b.dataset.m));
  window.scrollTo(0,0);
}
/* 今日の算数10問：にがての単元を多めに、1単元2問まで */
function mathDay(){
  const k=dkey();D.mdays=D.mdays||{};
  for(const x in D.mdays)if(x!==k&&D.mdays[x].items)D.mdays[x]={done:D.mdays[x].done,perfect:D.mdays[x].perfect};
  if(!D.mdays[k]){const us=myMath();if(!us.length)return null;
    const bag=us.flatMap(u=>{const b=D.best["m:"+u.id];const w=1+(HOT.has(u.id)?1:0)+(b!=null&&b<7?1:0);return Array(w).fill(u)});
    const cnt={},items=[];
    for(const u of sh(bag.concat(sh(bag)))){if(items.length>=10)break;if((cnt[u.id]||0)>=2)continue;cnt[u.id]=(cnt[u.id]||0)+1;const g=u.gen();g.un=u.name;g.uid=u.id;items.push(g)}
    D.mdays[k]={items:sh(items),res:[],done:false,perfect:false};save()}
  return D.mdays[k];
}
function mathStart(id,items){
  if(id==="daily"&&!items){const t=mathDay();if(!t)return home();MS={u:{id:"daily",name:"今日の算数10問"},items:t.items,i:Math.min(t.res.length,t.items.length),res:t.res.slice(),daily:true};
    view="math";document.body.classList.add("quiz");window.scrollTo(0,0);if(MS.i>=MS.items.length)return mResult();return mAsk()}
  const u=id==="daily"?{id:"daily",name:"今日の算数10問"}:MU.find(x=>x.id===id);if(!u)return mathMenu();
  if(!items){items=[];const seen=new Set();for(let g=0;items.length<10&&g<200;g++){const x=u.gen();if(seen.has(x.q)&&g<150)continue;seen.add(x.q);items.push(x)}}
  MS={u,items,i:0,res:[],retry:!!arguments[1]};view="math";document.body.classList.add("quiz");window.scrollTo(0,0);mAsk();
}
function mAsk(){const a0=MS.items[MS.i].a;Object.assign(MS,{tries:0,hn:0,inp:{w:"",n:"",d:"",m:a0.t==="multi"?a0.p.map(()=>""):[]},foc:a0.t==="multi"?"m0":"w",sel:new Set(),done:false,ok:false,msg:""});mDraw()}
const mF=window.MATH?window.MATH:{};
function mAns(a){if(a.t==="multi")return a.p.map(x=>`${x.pre?esc(x.pre)+" ":""}${x.v}${esc(x.post||"")}`).join(" ");if(a.t==="num")return mF.fmt(a.v)+(a.u||"");if(a.t==="frac"){const m=mF.MX(a.n,a.d);return a.n>a.d&&a.d>1?`${m}（${mF.F(a.n,a.d)}）`:m}if(a.t==="set")return a.v.join(", ");return esc(a.v)}
function mDraw(){
  const q=MS.items[MS.i],a=q.a;
  const dots=`<div class="dots">${MS.items.map((_,k)=>`<i class="${k<MS.res.length?(MS.res[k]?"ok":"ng"):""}${k===MS.i?" now":""}"></i>`).join("")}</div>`;
  let ans="",pad="";
  if(a.t==="num")ans=`<div class="mans"><span class="mb on">${esc(MS.inp.w)||"&nbsp;"}</span><span class="mu">${esc(a.u||"")}</span></div>`;
  if(a.t==="frac")ans=`<div class="mans"><span class="mb${MS.foc==="w"?" on":""}" data-f="w">${esc(MS.inp.w)||"<small>整数</small>"}</span><span class="mfr"><span class="mb${MS.foc==="n"?" on":""}" data-f="n">${esc(MS.inp.n)||"<small>分子</small>"}</span><span class="mbar"></span><span class="mb${MS.foc==="d"?" on":""}" data-f="d">${esc(MS.inp.d)||"<small>分母</small>"}</span></span><span class="mu">${esc(a.u||"")}</span></div><p class="mnote">整数がないときは、分子と分母だけでいいよ。</p>`;
  if(a.t==="multi")ans=`<div class="mans">${a.p.map((x,i)=>`${x.pre?`<span class="mu">${esc(x.pre)}</span>`:""}<span class="mb${MS.foc==="m"+i?" on":""}" data-f="m${i}">${esc(MS.inp.m[i])||"&nbsp;"}</span>${x.post?`<span class="mu">${esc(x.post)}</span>`:""}`).join("")}</div>${a.p.length>1?`<p class="mnote">マスをタップするか「→」で、つぎのマスへ。</p>`:""}`;
  if(!MS.done){
    if(a.t==="multi")pad=`<div class="kpad">${["7","8","9","4","5","6","1","2","3","0","→","⌫"].map(k=>`<button class="tile" data-k="${k}">${k}</button>`).join("")}</div>`;
    if(a.t==="num"||a.t==="frac")pad=`<div class="kpad">${["7","8","9","4","5","6","1","2","3","0",a.t==="num"?".":"→","⌫"].map(k=>`<button class="tile" data-k="${k}">${k}</button>`).join("")}</div>`;
    if(a.t==="ch")pad=`<div class="tray w">${a.o.map(o=>`<button class="tile" data-c="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
    if(a.t==="set")pad=`<div class="nset">${Array.from({length:a.max},(_,k)=>k+1).map(k=>`<button class="tile${MS.sel.has(k)?" on":""}" data-s="${k}">${k}</button>`).join("")}</div>`;
  }
  const hints=q.hints.slice(0,MS.done?q.hints.length:MS.hn);
  let fb="";
  if(MS.done)fb=`<div class="fb ${MS.ok?"ok":"ng"} pop">${MS.ok?(MS.tries?"せいかい！ やりなおしてできたね。":"せいかい！"):"ざんねん。こたえは"} <span class="ans">${mAns(a)}</span></div>`;
  else if(MS.msg)fb=`<div class="fb ng pop" style="background:var(--paper)">${MS.msg}</div>`;
  app.innerHTML=`
  <div class="top"><button class="back" id="back">← もどる</button>${dots}</div>
  <div class="card mcard">
    <span class="qno">${MS.i+1}</span><span class="qset">${esc(MS.u.name)}${q.un&&MS.u.id==="daily"?" ・ "+esc(q.un):""}</span>
    <div class="mq">${q.q}</div>${q.fig||""}
    ${ans}
    ${hints.length?`<ol class="mh">${hints.map(h=>`<li>${h}</li>`).join("")}</ol>`:""}
    ${fb}
  </div>
  <div class="acts">${MS.done?`<button class="btn main" id="next">${MS.i<MS.items.length-1?"つぎの問題へ":"けっかを見る"}</button>`:
    `${MS.hn<q.hints.length-1?`<button class="btn" id="hint">ヒント（あと${q.hints.length-1-MS.hn}）</button>`:""}${a.t==="ch"?"":`<button class="btn main" id="chk">こたえあわせ</button>`}`}</div>
  ${pad}`;
  const $$=id=>app.querySelector("#"+id);
  $$("back").onclick=MS.daily?home:mathMenu;
  if($$("next"))$$("next").onclick=()=>{if(MS.i<MS.items.length-1){MS.i++;mAsk()}else mResult()};
  if($$("hint"))$$("hint").onclick=()=>{MS.hn++;mDraw()};
  if($$("chk"))$$("chk").onclick=mCheck;
  app.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{MS.foc=b.dataset.f;mDraw()});
  app.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{const k=b.dataset.k;
    if(a.t==="multi"){const i=+MS.foc.slice(1);let v=MS.inp.m[i];
      if(k==="⌫")v=v.slice(0,-1);else if(k==="→"){MS.foc="m"+((i+1)%a.p.length);return mDraw()}else if(v.length<7)v=(v==="0"?"":v)+k;
      MS.inp.m[i]=v;MS.msg="";return mDraw()}
    const f=a.t==="num"?"w":MS.foc;let v=MS.inp[f];
    if(k==="⌫")v=v.slice(0,-1);else if(k==="→"){MS.foc={w:"n",n:"d",d:"w"}[MS.foc];return mDraw()}
    else if(k==="."){if(!v.includes("."))v=(v||"0")+"."}else if(v.length<7)v=(v==="0"?"":v)+k;
    MS.inp[f]=v;MS.msg="";mDraw()});
  app.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{MS.inp.w=b.dataset.c;mCheck()});
  app.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{const k=+b.dataset.s;MS.sel.has(k)?MS.sel.delete(k):MS.sel.add(k);mDraw()});
}
function mCheck(){
  const q=MS.items[MS.i],a=q.a,I=MS.inp;let ok=false;
  if(a.t==="num"){if(I.w===""){MS.msg="こたえを入れてね。";return mDraw()}ok=Math.abs(parseFloat(I.w)-a.v)<1e-9}
  else if(a.t==="ch")ok=I.w===a.v;
  else if(a.t==="multi"){if(I.m.some(x=>x==="")){MS.msg="ぜんぶのマスに数を入れてね。";return mDraw()}ok=a.p.every((x,i)=>+I.m[i]===x.v)}
  else if(a.t==="set"){if(!MS.sel.size){MS.msg="あてはまる数をタップしてね。";return mDraw()}ok=MS.sel.size===a.v.length&&a.v.every(x=>MS.sel.has(x))}
  else{const w=+(I.w||0),hasF=I.n!==""||I.d!=="";
    if(I.w===""&&!hasF){MS.msg="こたえを入れてね。";return mDraw()}
    if(hasF&&(I.n===""||I.d==="")){MS.msg="分子と分母の両方を入れてね。";return mDraw()}
    const n=+(I.n||0),d=+(I.d||1);
    if(d===0){MS.msg="分母に0は使えないよ。";return mDraw()}
    const eq=(w*d+n)*a.d===a.n*d;
    if(eq&&hasF&&mF.gcd(n,d)!==1){MS.msg="おしい！ 大きさは合っているよ。約分しよう。";return mDraw()}
    if(eq&&hasF&&w>0&&n>=d){MS.msg="おしい！ 大きさは合っているよ。分数の部分が1より小さくなるように、整数に直そう。";return mDraw()}
    ok=eq}
  if(ok){MS.done=true;MS.ok=true}
  else{MS.tries++;
    if(MS.tries>=2){MS.done=true;MS.ok=false}
    else{MS.msg=`ちがうみたい。もう1回やってみよう！${MS.hn<q.hints.length-1?"「ヒント」も見てみよう。":""}`;MS.inp={w:"",n:"",d:"",m:a.t==="multi"?a.p.map(()=>""):[]};MS.foc=a.t==="multi"?"m0":"w";MS.sel=new Set();if(a.t==="ch")MS.inp.w=""}}
  if(MS.done){MS.res.push(MS.ok);const sid="m:"+(q.uid||MS.u.id);D.seen[sid]=(D.seen[sid]||0)+1;if(MS.daily){const t=D.mdays[dkey()];if(t)t.res=MS.res.slice()}save()}
  mDraw();
}
function mResult(){
  view="result";document.body.classList.remove("quiz");
  const n=MS.res.filter(Boolean).length,t=MS.items.length,key="m:"+MS.u.id,logs=[];let gift="";
  if(MS.daily){const day=D.mdays[dkey()];
    if(day&&!day.done){day.done=true;day.perfect=n===t;logs.push(addStars(D.cfg.st.daily,"勉強",`今日の算数10問クリア（${n}/${t}）`));
      gift=`<div class="gift pop">今日の算数10問クリア！ ★${D.cfg.st.daily}ゲット！<small>また明日やろうね。</small></div>`}}
  else if(!MS.retry){D.best[key]=Math.max(D.best[key]??0,n);const lines=freeReward(key,n,t,logs);if(lines.length)gift=`<div class="gift pop">${lines.join("<br>")}</div>`}
  if(logs.length)commit([myKey()],logs);else save();
  const wrong=MS.items.filter((_,k)=>!MS.res[k]),id=MS.u.id;
  app.innerHTML=`
  <div class="top"><button class="back" id="back">← もどる</button></div>
  <div class="score"><b>${n}</b><span>/ ${t} 問 正解</span></div>
  <p class="msg">${scoreMsg(n,t)}</p>
  ${gift}
  <ul class="rl">${MS.items.map((q,k)=>`<li><span class="m ${MS.res[k]?"ok":"ng"}">${MS.res[k]?"○":"×"}</span><span class="s">${q.q.replace(/^.*?<br>/,"")}</span><span class="y">${mAns(q.a)}</span></li>`).join("")}</ul>
  <div class="acts">
    ${D.stars>=D.cfg.cost?`<button class="btn y" id="gacha">ガチャをひく（★${D.cfg.cost}）</button>`:""}
    ${wrong.length?`<button class="btn main" id="retry">まちがえた ${wrong.length}問をもう一度</button>`:""}
    ${MS.daily||MS.u.id==="daily"?"":`<button class="btn" id="again">数字をかえてもう一度</button>`}
    <button class="btn" id="mm">算数のれんしゅう一覧へ</button>
    <button class="btn" id="hm">はじめの画面へ</button>
  </div>`;
  $("back").onclick=MS.daily?home:mathMenu;$("mm").onclick=mathMenu;$("hm").onclick=home;
  if($("gacha"))$("gacha").onclick=gacha;
  if($("retry"))$("retry").onclick=()=>mathStart(id,wrong.map(q=>Object.assign({},q)));
  if($("again"))$("again").onclick=()=>mathStart(id);
  window.scrollTo(0,0);
}

/* ---------- ガチャ ---------- */
const CAP=["#ff6b6b","#ffc928","#4fb3ff","#6dd47e","#ff9f43","#c38cff"];
function machine(color){
  let r=7,balls="";
  const pos=[[150,95],[118,108],[182,108],[100,140],[140,135],[180,140],[205,128],[124,165],[166,168],[200,160],[96,170],[150,190],[180,192],[118,192]];
  pos.forEach(([x,y],i)=>{const c=CAP[(i*r)%CAP.length];r+=3;balls+=`<g><circle cx="${x}" cy="${y}" r="17" fill="${c}"/><path d="M${x-17} ${y} a17 17 0 0 0 34 0z" fill="#fff" opacity=".55"/><circle cx="${x-6}" cy="${y-7}" r="4" fill="#fff" opacity=".7"/></g>`});
  return `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid meet" role="img" aria-label="ガチャのマシーン">
  <ellipse cx="150" cy="388" rx="110" ry="10" fill="var(--line)"/>
  <rect x="60" y="215" width="180" height="170" rx="18" fill="var(--or)"/>
  <rect x="60" y="215" width="180" height="22" fill="#000" opacity=".18"/>
  <circle cx="150" cy="140" r="98" fill="var(--paper)" stroke="var(--ink)" stroke-width="5"/>
  <g class="balls">${balls}</g>
  <path d="M85 75 a98 98 0 0 1 50 -30" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".8"/>
  <rect x="98" y="262" width="104" height="40" rx="8" fill="#fff" opacity=".95"/>
  <text x="150" y="290" text-anchor="middle" font-size="22" font-weight="900" fill="var(--or)" font-family="Zen Maru Gothic">ガチャ</text>
  <g class="handle"><circle cx="150" cy="335" r="26" fill="#fff" stroke="var(--ink)" stroke-width="4"/><rect x="144" y="311" width="12" height="48" rx="6" fill="var(--ink)"/></g>
  <rect x="196" y="320" width="34" height="40" rx="6" fill="var(--ink)" opacity=".85"/>
  <g class="drop"><circle cx="213" cy="342" r="14" fill="${color}"/><path d="M199 342 a14 14 0 0 0 28 0z" fill="#fff" opacity=".6"/></g>
  </svg>`;
}
function draw1(){
  const [p1,p2,p3]=D.cfg.p;let r;
  if(D.lose>=3&&p1+p2+p3>0){const s=p1+p2+p3,x=Math.random()*s;r=x<p1?1:x<p1+p2?2:3}
  else{const x=Math.random()*100;r=x<p1?1:x<p1+p2?2:x<p1+p2+p3?3:0}
  D.lose=r?0:D.lose+1;return r;
}
function gacha(){
  view="gacha";S=null;document.body.classList.remove("quiz");
  const c=D.cfg,odds=`1等 +${c.m[0]}分（${c.p[0]}%）・2等 +${c.m[1]}分（${c.p[1]}%）・3等 +${c.m[2]}分（${c.p[2]}%）・はずれ（${Math.max(0,100-c.p.reduce((a,b)=>a+b,0))}%）`;
  const can=()=>D.stars>=c.cost;
  app.innerHTML=`
  <div class="top"><button class="back" id="back">← もどる</button></div>
  <div class="ginfo"><span>★${D.stars}こ（1回 ★${c.cost}）</span><span>${D.lose>=3?"つぎは3等以上が出るよ！":D.lose?`はずれ ${D.lose}回つづき（3回で次は必ず当たり）`:""}</span></div>
  <div class="gfig" id="fig">${machine(CAP[0])}</div>
  <div id="out"></div>
  <div class="acts"><button class="btn y" id="turn" style="min-height:58px;font-size:22px" ${can()?"":"disabled"}>${can()?`★${c.cost}つかって まわす`:"★がたりないよ"}</button></div>
  <p class="odds">${odds}</p>`;
  $("back").onclick=home;
  $("turn").onclick=()=>{
    if(!can())return;
    const r=draw1();const logs=[addStars(-c.cost,"ガチャ",r?`${RANK[r]} ＋${c.m[r-1]}分`:"はずれ")];
    if(r)give(c.m[r-1],r);
    commit([myKey()],logs);
    const col=r===1?"#ffc928":r===2?"#ff6b6b":r===3?"#6dd47e":"#b9b0a6";
    $("fig").innerHTML=machine(col);$("turn").disabled=true;$("out").innerHTML="";
    const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(()=>$("fig").classList.add("spin"));
    setTimeout(()=>{
      $("out").innerHTML=`<div class="prize r${r} pop"><span class="rk">${RANK[r]}</span><span class="mm">${r?`＋${c.m[r-1]}分の時間券`:"ざんねん… また★をあつめよう"}</span>${r?`<span class="note" style="margin:0">「持っている券」にしまったよ</span>`:""}</div>`;
      const b=$("turn");b.disabled=!can();b.textContent=can()?`もう1回（★${D.stars}こ）`:"★がたりないよ";b.onclick=gacha;
      $("out").scrollIntoView({behavior:"smooth",block:"nearest"});
    },reduce?200:2400);
  };
  window.scrollTo(0,0);
}
function shop(){
  view="shop";S=null;document.body.classList.remove("quiz");
  app.innerHTML=`<div class="top"><button class="back" id="back">← もどる</button></div>
  <h2 style="margin-top:6px">交換所　★${D.stars}こ</h2>
  <p class="note">★を、かならず時間券にかえられるよ。ガチャよりも確実だけど、大当たりはないよ。</p>
  <div class="shop">${D.cfg.shop.map(([cost,min],i)=>`<button data-s="${i}" ${D.stars>=cost?"":"disabled"}><b>＋${min}分</b><span>★${cost}</span></button>`).join("")}</div>
  <div id="sq"></div>`;
  $("back").onclick=home;
  app.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{const [cost,min]=D.cfg.shop[+b.dataset.s];
    $("sq").innerHTML=`<div class="gift" style="margin-top:14px">★${cost}を ＋${min}分の券にかえる？<div class="acts"><button class="btn" id="sn">やめる</button><button class="btn main" id="sy">かえる</button></div></div>`;
    $("sn").onclick=()=>$("sq").innerHTML="";
    $("sy").onclick=()=>{if(D.stars<cost)return;const l=addStars(-cost,"交換所",`＋${min}分の券と交換`);give(min,6);commit([myKey()],[l]);toast(`＋${min}分の券をもらったよ！`);shop()}});
  window.scrollTo(0,0);
}

/* ---------- 持っている券 ---------- */
function mine(){
  view="mine";S=null;document.body.classList.remove("quiz");
  const list=D.prizes.filter(p=>p.rank>0).sort((x,y)=>(left(y)>0)-(left(x)>0)||y.at-x.at),own=list.filter(p=>left(p)>0);
  const usesTxt=p=>(p.uses||[]).map(u=>`${tshow(u.at)} ${esc(u.to)} ${u.min}分`).join("、");
  app.innerHTML=`
  <div class="top"><button class="back" id="back">← もどる</button></div>
  <h2 style="margin-top:6px">持っている券　のこり${own.reduce((s,p)=>s+left(p),0)}分</h2>${D.cfg.yen?`<p class="note" style="margin-top:0;font-weight:700">おこづかいにすると ${yenOf(own.reduce((s,p)=>s+left(p),0))}円 ぶん（1分＝${D.cfg.yen}円）</p>`:""}
  ${D.cfg.yen||D.bank?`<div class="rulebox" style="border-color:var(--grn)"><b>たまっているおこづかい：${D.bank||0}円</b><span class="note" style="margin:0">おうちの人からもらってね</span></div>`:""}
  <div class="rulebox"><b>今日あと ${capLeft()===Infinity?"せいげんなし":capLeft()+"分"}使えるよ</b><button class="btn s" id="rules">ルールを見る</button></div>
  <p class="note">ゲーム・iPad・アマプラや、おこづかいに分けて使えるよ。つかうときは、おうちの人に暗証番号を入れてもらってね。</p>
  ${list.length?`<ul class="pl">${list.slice(0,60).map(p=>{const l=left(p);return `<li class="${l?"":"used"}"><span class="tk">${l===p.min?"＋"+p.min:"のこり"+l}分</span><span><b>${RANK[p.rank]||"券"}${p.note?" ・ "+esc(p.note):""}</b>${l&&l<p.min?`<span class="d">（${p.min}分のうち）</span>`:""}<br><span class="d">${tshow(p.at)}にもらった${usesTxt(p)?" ・ 使った："+usesTxt(p):""}</span></span>${l?`<button class="btn s" data-use="${p.id}">つかう</button>`:`<span class="d">つかった</span>`}</li>`}).join("")}</ul>`:`<p class="note">まだ券はないよ。★をあつめてガチャや交換所で手に入れよう。</p>`}`;
  $("back").onclick=home;$("rules").onclick=()=>showRules(true);
  app.querySelectorAll("[data-use]").forEach(b=>b.onclick=()=>useTicket(D.prizes.find(x=>String(x.id)===b.dataset.use)));
  window.scrollTo(0,0);
}
function useTicket(p){
  const cap=capLeft(),l=left(p),opts=[...new Set([5,10,15,20,30,45,60,90,120].filter(m=>m<l).concat([l]))];
  const PL=[...PURP().filter(x=>x!=="おこづかい"),"おこづかい"],yen=D.cfg.yen||0;let to=PL[0];
  const ov=document.createElement("div");ov.className="ov";
  ov.innerHTML=`<form class="dlg"><b>のこり${left(p)}分の券をつかう</b>${cap<l?`<span class="note" style="margin:0;color:var(--red);font-weight:700">時間として使えるのは今日あと${cap}分まで（おこづかいにはぜんぶかえられるよ）</span>`:""}
  <span class="note" style="margin:0">なにに使う？</span>
  <div class="purp">${PL.map((x,i)=>`<button type="button" data-to="${i}" aria-pressed="${i===0}">${esc(x)}${x==="おこづかい"?`（1分＝${yen}円）`:""}</button>`).join("")}</div>
  <span class="note" style="margin:0">何分使う？（のこりは あとで使えるよ）</span>
  <select id="um">${opts.map(m=>`<option value="${m}" ${m===l?"selected":""}>${m}分${m===left(p)?"（ぜんぶ）":""}</option>`).join("")}</select>
  <span class="note" id="yenv" style="margin:0;font-weight:900;color:var(--grn)" hidden></span>
  ${A().pin?`<span class="note" style="margin:0">おうちの人の暗証番号</span><input id="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="暗証番号">`:`<span class="err">先に「おうちの人」のページで暗証番号を決めてください。</span>`}
  <span class="err" id="err"></span>
  <div class="acts" style="margin:0"><button type="button" class="btn" id="cx">やめる</button><button class="btn main" ${A().pin?"":"disabled"}>つかう</button></div></form>`;
  document.body.appendChild(ov);
  const showYen=()=>{const v=ov.querySelector("#yenv"),m=parseInt(ov.querySelector("#um").value)||l;v.hidden=to!=="おこづかい";v.textContent=`→ おこづかい ${yenOf(m)}円`};
  ov.querySelector("#um").onchange=showYen;
  ov.querySelectorAll("[data-to]").forEach(b=>b.onclick=()=>{to=PL[+b.dataset.to];ov.querySelectorAll("[data-to]").forEach(x=>x.setAttribute("aria-pressed",x===b));showYen()});
  ov.querySelector("#cx").onclick=()=>ov.remove();
  ov.querySelector("form").onsubmit=e=>{e.preventDefault();if(!A().pin)return;
    const pin=ov.querySelector("#pin");if(pin.value.trim()!==A().pin){ov.querySelector("#err").textContent="番号がちがいます";pin.value="";return}
    const m=Math.min(l,parseInt(ov.querySelector("#um").value)||l),at=Date.now();
    if(to!=="おこづかい"&&m>cap){ov.querySelector("#err").textContent=cap>0?`時間として使えるのは今日あと${cap}分までだよ`:`今日はもう${D.cfg.dayMax}分つかったよ。おこづかいにはかえられるよ`;pin.value="";return}
    p.uses=p.uses||[];if(p.used&&!p.uses.length)p.uses.push({at:p.used,min:p.min,to:"（前の記録）"});
    const u={at,min:m,to};if(to==="おこづかい"){u.yen=yenOf(m);D.bank=(D.bank||0)+u.yen}p.uses.push(u);if(!left(p))p.used=at;
    commit([myKey()],[logRow("券を使う",to==="おこづかい"?`おこづかい ${m}分→${yenOf(m)}円（たまっている：${D.bank}円）`:`${to} ${m}分`,"")]);ov.remove();mine();toast(to==="おこづかい"?`おこづかい ${yenOf(m)}円 ふえたよ！（たまっている：${D.bank}円）`:`${to} ${m}分 いってらっしゃい！`)};
}

/* ---------- 暗証番号 ---------- */
function askPin(ok,title,setNew){
  const first=!A().pin||!!setNew;
  const ov=document.createElement("div");ov.className="ov";
  ov.innerHTML=`<form class="dlg"><b>${esc(title)}</b><span class="note" style="margin:0">${first?"おうちの人が4けたの暗証番号を決めてください。":"おうちの人の暗証番号を入れてください。"}</span>
  <input id="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="暗証番号">
  ${first?`<input id="pin2" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="もう一度" placeholder="もう一度">`:""}
  <span class="err" id="err"></span>
  <div class="acts" style="margin:0"><button type="button" class="btn" id="cx">やめる</button><button class="btn main">OK</button></div></form>`;
  document.body.appendChild(ov);
  const f=ov.querySelector("form"),pin=ov.querySelector("#pin");pin.focus();
  ov.querySelector("#cx").onclick=()=>ov.remove();
  f.onsubmit=e=>{e.preventDefault();const v=pin.value.trim();
    if(!/^\d{4}$/.test(v)){ov.querySelector("#err").textContent="4けたの数字を入れてください";return}
    if(first){if(v!==ov.querySelector("#pin2").value.trim()){ov.querySelector("#err").textContent="2回目の数字がちがいます";return}A().pin=v;commit(["app"])}
    else if(v!==A().pin){ov.querySelector("#err").textContent="番号がちがいます";pin.value="";return}
    ov.remove();ok();};
}

/* ---------- 前のアプリの記録を移す ---------- */
function convertOld(o){
  /* 漢字れんしゅう（兄妹版）のバックアップ → 子どもごとのデータ */
  const out=[];
  const one=(name,grade,color,d)=>{const k=fixKid({});
    k.prizes=(d.prizes||[]).filter(p=>p.rank>0).map(p=>Object.assign({uses:[]},p));
    k.days=d.days||{};k.weak=d.weak||[];k.seen=d.seen||{};k.best=d.best||{};k.lose=d.lose||0;
    if(d.opt)k.opt=Object.assign(k.opt,d.opt);
    k.stars=(d.tickets||0)*k.cfg.cost;
    out.push({name,grade,color,data:k,tickets:d.tickets||0});};
  if(o&&Array.isArray(o.profiles))o.profiles.forEach(p=>one(p.name,p.grade,p.color,p.data||{}));
  else if(o&&o.days&&Array.isArray(o.prizes)){
    const mp=id=>"g5a:"+id,d={};
    d.weak=(o.weak||[]).map(mp);d.seen=Object.fromEntries(Object.entries(o.seen||{}).map(([k,v])=>[mp(k),v]));
    d.days=Object.fromEntries(Object.entries(o.days||{}).map(([k,x])=>[k,Object.assign({},x,{ids:(x.ids||[]).map(mp)})]));
    d.prizes=o.prizes;d.tickets=o.tickets;d.lose=o.lose;one("5年生",5,COLORS[0],d)}
  return {kids:out,pin:o&&o.pin,purposes:o&&o.purposes,status:o&&o.status};
}

/* ---------- おうちの人のページ ---------- */
function parent(pid){
  view="parent";S=null;document.body.classList.remove("quiz");
  const a=A();const back=()=>{if(P)home();else who()};
  const sel=a.profiles.find(p=>p.id===pid)||a.profiles[0];parent.sel=sel&&sel.id;
  const allWait=a.profiles.flatMap(p=>kidDoc(p.id).acts.filter(x=>x.st==="wait").map(x=>({p,x})));
  let kid="";
  if(sel){
    const d=kidDoc(sel.id),tot=d.prizes.filter(p=>p.rank>0);
    const usedMin=tot.reduce((s,p)=>s+Math.min(p.min,spent(p)),0),ownMin=tot.reduce((s,p)=>s+left(p),0);
    const by={},byY={};tot.forEach(p=>(p.uses||[]).forEach(u=>{by[u.to]=(by[u.to]||0)+u.min;if(u.yen)byY[u.to]=(byY[u.to]||0)+u.yen}));
    const c=d.cfg;
    kid=`
    <div class="wallet">
      <div class="pane"><span class="lbl">★</span><span class="big">${d.stars}<small>こ</small></span><span class="lbl">のこりの時間券 ${ownMin}分</span></div>
      <div class="pane"><span class="lbl">これまでに使った時間</span><span class="big">${usedMin}<small>分</small></span><span class="lbl">${Object.keys(by).length?esc(Object.entries(by).map(([k,v])=>k+" "+v+"分"+(byY[k]?`（${byY[k]}円）`:"")).join("・")):"まだ使っていません"}</span></div>
    </div>
    <h3>★と時間券をわたす</h3>
    <form class="pset" id="gs"><div class="prow"><span>★</span><input type="number" id="gsn" value="1" min="-99" max="99" inputmode="numeric"><button class="btn s main">★をわたす（マイナスでへらす）</button></div></form>
    <form class="pset" id="gv" style="margin-top:8px">
      <div class="prow"><span>時間券</span><select id="gvm">${[5,10,15,20,30,45,60,90,120].map(m=>`<option value="${m}" ${m===15?"selected":""}>${m}分</option>`).join("")}</select><select id="gvk"><option value="5">おうちの人から</option><option value="4">がんばり券</option></select></div>
      <div class="prow"><span>枚数</span><select id="gvc">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<option value="${n}">${n}枚</option>`).join("")}</select><span class="note" style="margin:0" id="gvt">合計15分</span></div>
      <div class="prow"><span>メモ</span><input id="gvn" class="inp" maxlength="20" placeholder="例：お手伝い、前の分" style="grid-column:span 2"></div>
      <div class="acts" style="margin:0"><button class="btn main">${esc(sel.name)}に時間券をわたす</button></div>
    </form>
    <h3>1日のやくそく（やること）</h3>
    <p class="note" style="margin:0 0 6px">上から順に並びます。「かかる時間」にすると、スタート時刻から順に「〜4:20」のように時刻を計算します。「決まった時刻」は「21:00にねる」のようなものに使います。時間どおりなら左の★、おくれたら右の★がもらえます。</p>
    <div class="pv">${(()=>{const pl=plan(d).filter(x=>!x.off&&!x.sk);return `<b>今日の予定</b>：${pl.map(x=>(x.end!=null?"〜"+mhm(x.end)+" ":"")+esc(x.t.name)).join(" → ")||"なし"}`})()}</div>
    <form id="tf">
      <div class="prow"><span>スタート</span><input type="time" id="tstart" class="inp" value="${esc(d.cfg.start||"16:00")}"><span class="note" style="margin:0">「かかる時間」の計算をはじめる時刻</span></div>
      ${d.tasks.map((t,i)=>`<div class="ted2">
        <div class="r1"><button type="button" class="btn s" data-up="${i}" ${i?"":"disabled"} aria-label="上へ">↑</button><button type="button" class="btn s" data-dn="${i}" ${i<d.tasks.length-1?"":"disabled"} aria-label="下へ">↓</button><input class="inp" data-tn="${i}" value="${esc(t.name)}" maxlength="16" aria-label="名前"><button type="button" class="btn s r" data-td="${i}">けす</button></div>
        <div class="r2"><select data-tm="${i}" class="inp"><option value="none" ${t.mode==="none"?"selected":""}>時間なし</option><option value="dur" ${t.mode==="dur"?"selected":""}>かかる時間</option><option value="at" ${t.mode==="at"?"selected":""}>決まった時刻</option></select>
          <label class="tl" data-show="dur" ${t.mode==="dur"?"":"hidden"}><input data-tdur="${i}" type="number" min="1" max="300" value="${t.dur||20}" inputmode="numeric" class="inp">分</label>
          <label class="tl" data-show="at" ${t.mode==="at"?"":"hidden"}><input data-tb="${i}" type="time" value="${esc(t.by||"")}" class="inp">まで</label></div>
        <div class="r2"><label class="tl">時間どおり★<input data-ts="${i}" type="number" min="0" max="20" value="${t.stars}" inputmode="numeric" class="inp"></label><label class="tl">おくれ★<input data-tl="${i}" type="number" min="0" max="20" value="${t.late}" inputmode="numeric" class="inp"></label><select data-tq="${i}" class="inp"><option value="daily" ${t.freq==="daily"?"selected":""}>1日1回</option><option value="any" ${t.freq==="any"?"selected":""}>何回でも</option></select></div>
        <div class="days">${"日月火水木金土".split("").map((w,k)=>`<label><input type="checkbox" data-tw="${i}" value="${k}" ${(t.days||ALLDAYS).includes(k)?"checked":""}>${w}</label>`).join("")}</div>
      </div>`).join("")}
      <div class="acts" style="margin:0"><button type="button" class="btn" id="tadd">＋ やることを足す</button><button class="btn main">やくそくを保存</button></div><span class="note" id="tm"></span></form>
    <h3>ふりがな</h3>
    <div class="prow" style="grid-template-columns:1fr"><select id="flv" class="inp">${FURI_LV.map(([v,t])=>`<option value="${v}" ${(d.opt.furiLv||furiDef(sel.grade))===v?"selected":""}>${t}</option>`).join("")}</select></div>
    <p class="note" style="margin:2px 0 0">「いまの学年の漢字から上」は、${gradeLabel(sel.grade)}で習う漢字と、それより上の学年の漢字に読みがつきます。学年を変えると、自動でその学年に合わせます。</p>
    <h3>おこづかい</h3>
    <div class="prow" style="grid-template-columns:1fr auto"><span><b style="font-size:20px">${d.bank||0}円</b><span class="note" style="margin:0 0 0 8px">まだわたしていない分</span></span>${d.bank?`<button class="btn s" id="paid">わたした（0円にもどす）</button>`:""}</div>
    <h3>ごほうびの設定</h3>
    <form class="pset" id="cf">
      <div class="prow"><span>ガチャ</span><input type="number" id="cost" min="1" max="50" value="${c.cost}" inputmode="numeric"><span class="note" style="margin:0">★で1回</span></div>
      <div class="prow"><span></span><span class="note" style="margin:0">出る確率（%）</span><span class="note" style="margin:0">のびる時間（分）</span></div>
      ${[0,1,2].map(i=>`<div class="prow"><span>${i+1}等</span><input type="number" min="0" max="100" id="p${i}" value="${c.p[i]}" inputmode="numeric"><input type="number" min="0" max="240" id="m${i}" value="${c.m[i]}" inputmode="numeric"></div>`).join("")}
      <div class="prow"><span></span><span class="note" style="margin:0">交換所 ★</span><span class="note" style="margin:0">→ 分</span></div>
      ${[0,1,2].map(i=>`<div class="prow"><span>交換${i+1}</span><input type="number" min="1" max="99" id="sc${i}" value="${(c.shop[i]||[0,0])[0]}" inputmode="numeric"><input type="number" min="0" max="240" id="sm${i}" value="${(c.shop[i]||[0,0])[1]}" inputmode="numeric"></div>`).join("")}
      <div class="prow"><span></span><span class="note" style="margin:0">勉強でもらえる★</span><span></span></div>
      <div class="prow"><span>10問</span><input type="number" min="0" max="20" id="s_daily" value="${c.st.daily}" inputmode="numeric"><span class="note" style="margin:0">今日の10問クリア</span></div>
      <div class="prow"><span>ボーナス</span><input type="number" min="0" max="20" id="s_bonus" value="${c.st.bonus}" inputmode="numeric"><span class="note" style="margin:0">セットで<input type="number" id="bm" min="1" max="10" value="${c.bonusMin}" style="width:3.4em;display:inline-block">問以上（1日1回）</span></div>
      ${[0,1,2,3,4].map(i=>`<div class="prow"><span>れんしゅう${i+1}</span><input type="number" min="0" max="20" id="ms_s${i}" value="${(c.ms[i]||[0,0])[1]}" inputmode="numeric"><span class="note" style="margin:0">今日<input type="number" id="ms_n${i}" min="0" max="30" value="${(c.ms[i]||[0,0])[0]}" style="width:3.4em;display:inline-block">セットクリアで（0でなし）</span></div>`).join("")}
      <div class="prow"><span>おこづかい</span><input type="number" min="0" max="100" step="0.1" id="yen" value="${c.yen||0}" inputmode="decimal"><span class="note" style="margin:0">円＝時間券1分（0でおこづかいなし）</span></div>
      <div class="prow"><span>1日の上限</span><input type="number" min="0" max="1440" id="dmx" value="${c.dayMax||0}" inputmode="numeric"><span class="note" style="margin:0">分まで券を使える（0で上限なし）</span></div>
      <div class="prow"><span>持ちこし</span><input type="number" min="0" max="1440" id="cry" value="${c.carry>=0&&c.carry<99999?c.carry:""}" inputmode="numeric"><span class="note" style="margin:0">分までつぎの日に持ちこせる（空らんで上限なし）</span></div>
      <div class="prow"><span>クリア</span><input type="number" min="0" max="100" id="ps" value="${c.pass}" inputmode="numeric"><span class="note" style="margin:0">%以上正解でセットクリア</span></div>
      <label class="ck"><input type="checkbox" id="wok" ${c.writeOK?"checked":""}>「紙に書く」（自分で○をつける）でも★を出す</label>
      <span class="note" id="cfm" style="margin:0">ガチャ1回で平均 ${(c.p[0]*c.m[0]+c.p[1]*c.m[1]+c.p[2]*c.m[2])/100}分</span>
      <div class="acts" style="margin:0"><button class="btn main">設定を保存</button></div>
    </form>
    <h3>さいきんの記録</h3>
    <div class="scroll"><table class="hist"><tbody>${[...d.acts.slice(0,15).map(x=>({at:x.at,t:`${esc(x.name)}（${x.st==="ok"?"OK":x.st==="no"?"ちがう":"確認まち"}）`,v:"★"+x.stars})),...d.prizes.slice(0,15).map(p=>({at:p.at,t:esc(RANK[p.rank]||"券")+(p.note?" ・ "+esc(p.note):""),v:p.rank?`＋${p.min}分`:""}))].sort((x,y)=>y.at-x.at).slice(0,20).map(r=>`<tr><td class="n">${tshow(r.at)}</td><td>${r.t}</td><td class="n">${r.v}</td></tr>`).join("")||`<tr><td>まだ記録はありません。</td></tr>`}</tbody></table></div>
    <p class="note">すべての記録は、スプレッドシートの「記録」シートに1行ずつ入っています。</p>
    <h3>なかま育成</h3>
    <label class="ck"><input type="checkbox" id="peton" ${d.pet.on?"checked":""}>なかま育成をつかう（キャラクターを育てる）</label>
    ${d.pet.type?`<p class="note" style="margin:4px 0">いまのなかま：${esc(d.pet.name)}（${PET.TYPES[d.pet.type].name}・レベル${PET.info(d.pet.exp).lv}・ごはん${d.pet.food}こ）</p><div class="acts" style="margin-top:4px"><button class="btn s" id="petrs">なかまを最初からえらびなおす</button></div>`:""}
    <h3>登録</h3>
    <div class="acts"><button class="btn" id="edp">名前・学年・色を変える</button><button class="btn r" id="delp">${esc(sel.name)}を消す</button></div>`;
  }
  app.innerHTML=`
  <div class="top"><button class="back" id="back">← もどる</button></div>
  <h2 style="margin-top:6px">おうちの人のページ</h2>
  <h3>確認まち（${allWait.length}件）</h3>
  ${allWait.length?`<div class="wait-list">${allWait.map(({p,x})=>`<div class="wrow"><span><b>${esc(p.name)}：${esc(x.name)}</b> ★${x.stars}<br><span class="d">${tshow(x.at)}</span></span><button class="btn s g" data-ok="${esc(p.id)}|${esc(x.id)}">OK</button><button class="btn s" data-no="${esc(p.id)}|${esc(x.id)}">ちがう</button></div>`).join("")}</div>${allWait.length>1?`<div class="acts" style="margin-top:0"><button class="btn g" id="okall">ぜんぶOK</button></div>`:""}`:`<p class="note">確認まちはありません。</p>`}
  ${a.profiles.length?`<h2>子どもごと</h2><div class="ptabs">${a.profiles.map(p=>`<button style="--pc:${esc(p.color)}" data-sel="${esc(p.id)}" aria-pressed="${sel&&p.id===sel.id}">${esc(p.name)}</button>`).join("")}</div>${kid}`:`<p class="note">まだ名前が登録されていません。</p>`}
  <h2>テスト</h2>
  <p class="note" style="margin-top:0">「いま」のテストから今日の10問が出ます。テストが終わったら「おわりにする」を押してください。新しいテストは、Claudeにプリントの写真を送ると追加します。</p>
  ${TESTS.map(t=>`<div class="trow"><span><b>${esc(t.name)}<span class="tag ${active(t)?"on":"off"}">${active(t)?"いま":"おわり"}</span></b><span class="note" style="margin:0">${gradeLabel(t.grade)} ・ ${t.items.length}問</span></span><button class="btn s" data-tg="${t.id}">${active(t)?"おわりにする":"いまにもどす"}</button></div>`).join("")}
  ${MU.length?`<p class="note" style="margin:10px 0 4px">算数れんしゅう（${[...new Set(MU.map(u=>gradeLabel(u.grade)))].join("・")}）：かくすと、子どもの画面に出なくなります。</p>`+MU.map(u=>{const on=(a.status["m:"+u.id]||"on")==="on";return `<div class="trow"><span><b>${esc(u.name)}<span class="tag ${on?"on":"off"}">${on?"出す":"かくす"}</span></b></span><button class="btn s" data-mg="${u.id}">${on?"かくす":"出す"}</button></div>`}).join(""):""}
  <h2>券の使いみち</h2>
  <form class="pset" id="pp"><input id="ppv" class="inp" value="${esc(PURP().join("、"))}"><span class="note" style="margin:0">「、」で区切って入れてください（8こまで）。</span>
  <div class="acts" style="margin:0"><button class="btn">使いみちを保存</button></div><span class="note" id="ppm" style="margin:0"></span></form>
  <h2>前のアプリ（漢字れんしゅう）の記録を移す</h2>
  <p class="note" style="margin-top:0">前のアプリで保存したバックアップのファイル（kanji-backup-日付.json）をえらぶと、名前が同じ子どもに記録を足します。ガチャ券は1枚につき★${a.profiles[0]?kidDoc(a.profiles[0].id).cfg.cost:3}こに、時間券はそのまま移ります。</p>
  <input type="file" id="oldf" accept=".json,.txt,application/json,text/plain"><div id="oldm" class="note"></div>
  <h2>この端末</h2>
  <div class="acts"><button class="btn" id="chpin">暗証番号を変える</button><button class="btn" id="relink">家族コードを入れなおす</button></div>`;
  $("back").onclick=back;
  app.querySelectorAll("[data-sel]").forEach(b=>b.onclick=()=>parent(b.dataset.sel));
  const judge=(pidx,ok)=>{const [p_,x_]=pidx.split("|");const p=a.profiles.find(z=>z.id===p_),d=kidDoc(p_),x=d.acts.find(z=>z.id===x_);if(!x||x.st!=="wait")return null;
    x.st=ok?"ok":"no";x.okAt=Date.now();return ok?addStars(x.stars,"やること",x.name+"（あとでOK）",d,p.name):logRow("やること",x.name+"（ちがう）",0,p.name,d)};
  app.querySelectorAll("[data-ok]").forEach(b=>b.onclick=()=>{const l=judge(b.dataset.ok,true);if(l)commit(["p:"+b.dataset.ok.split("|")[0]],[l]);parent(sel&&sel.id)});
  app.querySelectorAll("[data-no]").forEach(b=>b.onclick=()=>{const l=judge(b.dataset.no,false);if(l)commit(["p:"+b.dataset.no.split("|")[0]],[l]);parent(sel&&sel.id)});
  if($("okall"))$("okall").onclick=()=>{const keys=new Set(),logs=[];allWait.forEach(({p,x})=>{const l=judge(p.id+"|"+x.id,true);if(l){logs.push(l);keys.add("p:"+p.id)}});commit([...keys],logs);parent(sel&&sel.id)};
  app.querySelectorAll("[data-mg]").forEach(b=>b.onclick=()=>{const k="m:"+b.dataset.mg;a.status[k]=(a.status[k]||"on")==="on"?"off":"on";commit(["app"]);parent(sel&&sel.id)});
  app.querySelectorAll("[data-tg]").forEach(b=>b.onclick=()=>{const t=TESTS.find(x=>x.id===b.dataset.tg);a.status[t.id]=active(t)?"off":"on";commit(["app"]);parent(sel&&sel.id)});
  $("pp").onsubmit=e=>{e.preventDefault();const v=$("ppv").value.split(/[、,，]/).map(x=>x.trim()).filter(Boolean).slice(0,8);if(v.length){a.purposes=v;commit(["app"]);$("ppm").textContent="保存しました"}};
  $("chpin").onclick=()=>askPin(()=>parent(sel&&sel.id),"新しい暗証番号",true);
  $("relink").onclick=()=>{local.code="";saveLocal();setupScreen()};
  $("oldf").onchange=e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{
    try{let txt=String(r.result).trim();const o=JSON.parse(txt.startsWith("{")?txt:decodeURIComponent(escape(atob(txt))));const cv=convertOld(o);
      if(!cv.kids.length)throw 0;
      $("oldm").innerHTML=`${cv.kids.map(k=>`${esc(k.name)}（ガチャ券${k.tickets}枚→★${k.data.stars}、時間券${k.data.prizes.filter(p=>left(p)>0).length}枚）`).join("、")} が入っています。 <button class="btn s main" id="oldgo">この記録を足す</button>`;
      $("oldgo").onclick=()=>{const keys=["app"],logs=[];
        cv.kids.forEach(k=>{let p=a.profiles.find(z=>z.name===k.name);
          if(!p){p={id:"u"+Date.now()+Math.random().toString(36).slice(2,6),name:k.name,grade:k.grade||5,color:k.color||COLORS[a.profiles.length%COLORS.length]};a.profiles.push(p)}
          const d=kidDoc(p.id);d.stars+=k.data.stars;
          k.data.prizes.forEach(x=>{if(!d.prizes.some(y=>y.id===x.id))d.prizes.push(x)});d.prizes.sort((x,y)=>y.at-x.at);
          for(const dk in k.data.days)if(!d.days[dk])d.days[dk]=k.data.days[dk];
          d.weak=[...new Set([...d.weak,...k.data.weak])];
          for(const q in k.data.seen)d.seen[q]=Math.max(d.seen[q]||0,k.data.seen[q]);
          for(const q in k.data.best)d.best[q]=Math.max(d.best[q]??0,k.data.best[q]);
          keys.push("p:"+p.id);logs.push(logRow("移行",`前のアプリから記録を移した（★${k.data.stars}）`,k.data.stars,p.name,d))});
        if(!a.pin&&cv.pin)a.pin=cv.pin;if(!a.purposes&&cv.purposes)a.purposes=cv.purposes;
        commit(keys,logs);toast("前の記録を移しました");parent(sel&&sel.id)};
    }catch(err){$("oldm").textContent="読みこめませんでした。前のアプリのバックアップのファイルか確かめてください。"}};r.readAsText(f)};
  if(sel){const d=kidDoc(sel.id),key="p:"+sel.id;
    $("gs").onsubmit=e=>{e.preventDefault();const n=parseInt($("gsn").value)||0;if(!n)return;commit([key],[addStars(n,"おうちの人",n>0?`★を${n}こわたした`:`★を${-n}こへらした`,d,sel.name)]);toast(`${sel.name}の★を${n>0?"ふやしました":"へらしました"}`);parent(sel.id)};
    const gvt=()=>$("gvt").textContent=`合計${(parseInt($("gvm").value)||0)*(parseInt($("gvc").value)||1)}分`;$("gvm").onchange=gvt;$("gvc").onchange=gvt;
    $("gv").onsubmit=e=>{e.preventDefault();const m=parseInt($("gvm").value)||15,n=parseInt($("gvc").value)||1,note=$("gvn").value.trim();for(let i=0;i<n;i++)give(m,+$("gvk").value,note,d);commit([key],[logRow("おうちの人",`時間券 ＋${m}分×${n}枚${note?"（"+note+"）":""}`,"",sel.name,d)]);toast(`時間券（${m}分×${n}枚）をわたしました`);parent(sel.id)};
    const q=(a,i)=>app.querySelector(`[${a}="${i}"]`);
    const readTasks=()=>d.tasks.map((t,i)=>({id:t.id,name:(q("data-tn",i).value.trim()||t.name),
      stars:Math.max(0,Math.min(20,parseInt(q("data-ts",i).value)||0)),late:Math.max(0,Math.min(20,parseInt(q("data-tl",i).value)||0)),
      freq:q("data-tq",i).value,mode:q("data-tm",i).value,dur:Math.max(1,Math.min(300,parseInt(q("data-tdur",i).value)||20)),
      by:(q("data-tb",i).value||"").slice(0,5),days:[...app.querySelectorAll(`[data-tw="${i}"]:checked`)].map(x=>+x.value)}));
    const saveT=()=>{d.tasks=readTasks();d.cfg.start=($("tstart").value||"16:00").slice(0,5);commit([key])};
    app.querySelectorAll("[data-tm]").forEach(sl=>sl.onchange=()=>{const box=sl.parentElement;box.querySelectorAll("[data-show]").forEach(x=>x.hidden=x.dataset.show!==sl.value)});
    $("tadd").onclick=()=>{saveT();d.tasks.push({id:"t"+Date.now(),name:"新しいやること",stars:2,late:1,freq:"daily",mode:"dur",dur:20,days:ALLDAYS.slice()});commit([key]);parent(sel.id);setTimeout(()=>{const l=app.querySelectorAll("[data-tn]");if(l.length)l[l.length-1].scrollIntoView({block:"center"})},50)};
    app.querySelectorAll("[data-up],[data-dn]").forEach(b=>b.onclick=()=>{saveT();const i=+(b.dataset.up??b.dataset.dn),j=b.dataset.up!=null?i-1:i+1;[d.tasks[i],d.tasks[j]]=[d.tasks[j],d.tasks[i]];commit([key]);const y=scrollY;parent(sel.id);scrollTo(0,y)});
    app.querySelectorAll("[data-td]").forEach(b=>b.onclick=()=>{saveT();d.tasks.splice(+b.dataset.td,1);commit([key]);const y=scrollY;parent(sel.id);scrollTo(0,y)});
    $("tf").onsubmit=e=>{e.preventDefault();saveT();const y=scrollY;parent(sel.id);scrollTo(0,y);toast("やくそくを保存しました")};
    $("cf").onsubmit=e=>{e.preventDefault();const num=(id,lo,hi,df)=>{const v=parseInt($(id).value);return Math.max(lo,Math.min(hi,isNaN(v)?df:v))};
      const p=[0,1,2].map(i=>num("p"+i,0,100,0)),m=[0,1,2].map(i=>num("m"+i,0,240,0));
      if(p.reduce((x,y)=>x+y,0)>100){$("cfm").textContent="確率の合計が100%をこえています";return}
      const c=d.cfg;c.cost=num("cost",1,50,3);c.p=p;c.m=m;
      c.shop=[0,1,2].map(i=>[num("sc"+i,1,99,1),num("sm"+i,0,240,0)]).filter(x=>x[1]>0);
      c.st={daily:num("s_daily",0,20,0),bonus:num("s_bonus",0,20,0)};c.ms=[0,1,2,3,4].map(i=>[num("ms_n"+i,0,30,0),num("ms_s"+i,0,20,0)]).filter(x=>x[0]>0&&x[1]>0).sort((x,y)=>x[0]-y[0]);c.yen=(v=>isNaN(v)?0:Math.max(0,Math.min(100,Math.round(v*10)/10)))(parseFloat($("yen").value));
      c.dayMax=num("dmx",0,1440,0);c.carry=$("cry").value.trim()===""?99999:num("cry",0,1440,60);c.bonusMin=num("bm",1,10,9);c.pass=num("ps",0,100,70);c.writeOK=$("wok").checked;
      commit([key],[logRow("設定","ごほうびの設定を変更","",sel.name,d)]);$("cfm").textContent=`保存しました（ガチャ1回で平均 ${(p[0]*m[0]+p[1]*m[1]+p[2]*m[2])/100}分）`};
    $("peton").onchange=e=>{d.pet.on=e.target.checked;commit([key],[logRow("設定",`なかま育成を${d.pet.on?"つかう":"つかわない"}`,"",sel.name,d)]);toast(d.pet.on?"なかま育成をつかうようにしました":"なかま育成をとめました")};
    if($("petrs"))$("petrs").onclick=()=>{const b=$("petrs");if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="レベルも0にもどります。もう一度おすと決定";return}d.pet.type="";d.pet.exp=0;d.pet.food=0;d.pet.seenLv=0;d.pet.seenStage=0;commit([key]);parent(sel.id)};
    $("flv").onchange=e=>{d.opt.furiLv=e.target.value;commit([key],[logRow("設定",`ふりがなを「${FURI_LV.find(x=>x[0]===e.target.value)[1]}」に`,"",sel.name,d)]);toast("ふりがなの設定を保存しました")};
    if($("paid"))$("paid").onclick=()=>{const b=$("paid");if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent=`${d.bank}円わたした？ もう一度おすと決定`;return}
      const y=d.bank;d.bank=0;commit([key],[logRow("おこづかい",`${y}円をわたした`,"",sel.name,d)]);toast(`${y}円わたしました`);parent(sel.id)};
    $("edp").onclick=()=>editProfile(sel,()=>parent(sel.id));
    $("delp").onclick=()=>{const b=$("delp");if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="記録も見えなくなります。もう一度おすと消します";return}
      a.profiles=a.profiles.filter(p=>p.id!==sel.id);if(P&&P.id===sel.id)useProfile(null);commit(["app"],[logRow("登録","登録を消した","",sel.name,d)]);parent()};
  }
  window.scrollTo(0,0);
}

/* ---------- はじまり ---------- */
$("who").onclick=who;
updSync();
if(!local.code)setupScreen();
else{if(docs.app)who();else app.innerHTML=`<p class="note">記録をよみこんでいます…</p>`;
  loadAll(true).then(ok=>{if(ok||docs.app)who();else if(!docs.app)app.innerHTML=`<p class="err">記録をよみこめませんでした。インターネットにつながっているか確かめて、もう一度開いてください。</p>`})}
setInterval(()=>{if(local.dirty.length)flush()},20000);
})();
