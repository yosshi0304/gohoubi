/* なかま育成：キャラクターの絵（オリジナル）と成長の計算
   window.PET にまとめて、app.js から使う */
(function(){
"use strict";
const TYPES={
  dragon:{name:"ドラゴン",c:"#55b86a",d:"#3a8f4d",b:"#c9efb4"},
  cat:{name:"ねこ",c:"#f2a03d",d:"#c97a1e",b:"#ffe3bd"},
  robot:{name:"ロボット",c:"#8aa6cc",d:"#5d7aa3",b:"#dfe9f6"},
  bunny:{name:"うさぎ",c:"#f3a9c4",d:"#d77d9f",b:"#ffe4ee"}
};
const STAGES=["たまご","あかちゃん","こども","おとな","でんせつ"];
/* レベル：たまごは30で生まれる。その後は 30+レベル×15 ずつ */
function info(exp){
  exp=exp||0;
  if(exp<30)return{lv:0,stage:0,cur:exp,need:30};
  let lv=1,rest=exp-30;
  while(rest>=30+lv*15){rest-=30+lv*15;lv++}
  const stage=lv>=20?4:lv>=10?3:lv>=5?2:1;
  return{lv,stage,cur:rest,need:30+lv*15};
}
const ACC=[{id:"ribbon",name:"リボン",lv:3},{id:"hat",name:"ぼうし",lv:6},{id:"cape",name:"マント",lv:10},{id:"crown",name:"かんむり",lv:15}];

function eyes(sad,x1,x2,y,r){
  if(sad)return `<path d="M${x1-r} ${y} q${r} ${r*.9} ${2*r} 0" stroke="#2a2420" stroke-width="${r*.45}" fill="none" stroke-linecap="round"/><path d="M${x2-r} ${y} q${r} ${r*.9} ${2*r} 0" stroke="#2a2420" stroke-width="${r*.45}" fill="none" stroke-linecap="round"/><path d="M${x2+r*.2} ${y+r*1.2} q${r*.6} ${r*1.3} 0 ${r*1.9} q${-r*.6} ${-r*.6} 0 ${-r*1.9}z" fill="#7cc4ff"/>`;
  return `<circle cx="${x1}" cy="${y}" r="${r}" fill="#2a2420"/><circle cx="${x2}" cy="${y}" r="${r}" fill="#2a2420"/><circle cx="${x1+r*.35}" cy="${y-r*.4}" r="${r*.38}" fill="#fff"/><circle cx="${x2+r*.35}" cy="${y-r*.4}" r="${r*.38}" fill="#fff"/>`;
}
function mouth(sad,x,y,w){
  return sad?`<path d="M${x-w} ${y+w*.5} q${w} ${-w*.9} ${2*w} 0" stroke="#2a2420" stroke-width="${w*.32}" fill="none" stroke-linecap="round"/>`
    :`<path d="M${x-w} ${y} q${w} ${w*1.1} ${2*w} 0" stroke="#2a2420" stroke-width="${w*.32}" fill="#e2626b" stroke-linecap="round"/>`;
}
function egg(t,p){
  const cr=Math.min(1,p);
  return `<g><ellipse cx="100" cy="190" rx="46" ry="8" fill="#000" opacity=".1"/>
  <path d="M100 40 C140 40 158 110 156 140 C154 175 130 192 100 192 C70 192 46 175 44 140 C42 110 60 40 100 40Z" fill="#fffaf0" stroke="${t.d}" stroke-width="4"/>
  <circle cx="80" cy="100" r="11" fill="${t.c}"/><circle cx="122" cy="125" r="14" fill="${t.c}"/><circle cx="92" cy="160" r="9" fill="${t.c}"/><circle cx="125" cy="78" r="7" fill="${t.c}"/>
  <path d="M70 70 q8 -18 22 -22" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>
  ${cr>.5?`<path d="M80 115 l10 10 l-6 10 l12 8" stroke="#6b5a48" stroke-width="3" fill="none" stroke-linecap="round"/>`:""}
  ${cr>.8?`<path d="M118 150 l-8 8 l8 6 l-6 9" stroke="#6b5a48" stroke-width="3" fill="none" stroke-linecap="round"/>`:""}</g>`;
}
function body(type,stage,sad,acc){
  const t=TYPES[type]||TYPES.dragon,s=[0,.72,.86,1,1.04][stage]||1;
  const C=t.c,Dk=t.d,B=t.b;let back="",front="",head="";
  // 足・体・顔は共通の形。種類ごとに耳・角・しっぽなどを足す
  if(type==="dragon"){
    back+=`<path d="M135 150 q40 10 48 -20 q-6 16 -20 8 q-10 22 -34 22z" fill="${C}" stroke="${Dk}" stroke-width="3"/>`;
    if(stage>=2)back+=`<path d="M60 105 q-40 -30 -44 -2 q14 -6 20 4 q8 -12 26 6z" fill="${B}" stroke="${Dk}" stroke-width="3"/><path d="M140 105 q40 -30 44 -2 q-14 -6 -20 4 q-8 -12 -26 6z" fill="${B}" stroke="${Dk}" stroke-width="3"/>`;
    head+=`<path d="M76 52 l-6 -20 l16 12z" fill="#fff3c4" stroke="${Dk}" stroke-width="3" stroke-linejoin="round"/><path d="M124 52 l6 -20 l-16 12z" fill="#fff3c4" stroke="${Dk}" stroke-width="3" stroke-linejoin="round"/>`;
    if(stage>=3)head+=`<path d="M100 40 l-5 -12 l10 0z" fill="#fff3c4" stroke="${Dk}" stroke-width="2"/>`;
  }else if(type==="cat"){
    back+=`<path d="M138 160 q42 -6 36 -50 q-2 -10 -9 -6 q4 36 -30 42z" fill="${C}" stroke="${Dk}" stroke-width="3"/><path d="M160 125 l10 4 M163 112 l10 2" stroke="${Dk}" stroke-width="3"/>`;
    head+=`<path d="M64 62 l2 -34 l26 20z" fill="${C}" stroke="${Dk}" stroke-width="3" stroke-linejoin="round"/><path d="M136 62 l-2 -34 l-26 20z" fill="${C}" stroke="${Dk}" stroke-width="3" stroke-linejoin="round"/><path d="M70 55 l1 -16 l12 9z" fill="#ffc7c7"/><path d="M130 55 l-1 -16 l-12 9z" fill="#ffc7c7"/>`;
    front+=`<path d="M58 92 l-18 -4 M58 99 l-18 3 M142 92 l18 -4 M142 99 l18 3" stroke="${Dk}" stroke-width="2.5" stroke-linecap="round"/>`;
  }else if(type==="robot"){
    head+=`<line x1="100" y1="42" x2="100" y2="22" stroke="${Dk}" stroke-width="4"/><circle cx="100" cy="18" r="7" fill="#ffcf3f" stroke="${Dk}" stroke-width="3"/>`;
    back+=`<rect x="34" y="118" width="16" height="34" rx="8" fill="${C}" stroke="${Dk}" stroke-width="3"/><rect x="150" y="118" width="16" height="34" rx="8" fill="${C}" stroke="${Dk}" stroke-width="3"/>`;
    if(stage>=2)front+=`<circle cx="100" cy="148" r="8" fill="#ffcf3f" stroke="${Dk}" stroke-width="3"/>`;
  }else{
    head+=`<path d="M78 56 c-10 -40 4 -52 14 -46 c8 6 4 30 0 46z" fill="${C}" stroke="${Dk}" stroke-width="3"/><path d="M122 56 c10 -40 -4 -52 -14 -46 c-8 6 -4 30 0 46z" fill="${C}" stroke="${Dk}" stroke-width="3"/><path d="M84 50 c-5 -26 2 -34 6 -30 c3 4 1 20 -1 30z" fill="#ffd4e3"/><path d="M116 50 c5 -26 -2 -34 -6 -30 c-3 4 -1 20 1 30z" fill="#ffd4e3"/>`;
    back+=`<circle cx="146" cy="160" r="12" fill="#fff" stroke="${Dk}" stroke-width="3"/>`;
  }
  const robot=type==="robot";
  const torso=robot?`<rect x="56" y="112" width="88" height="66" rx="16" fill="${C}" stroke="${Dk}" stroke-width="4"/><rect x="72" y="124" width="56" height="40" rx="10" fill="${B}"/>`
    :`<ellipse cx="100" cy="146" rx="46" ry="40" fill="${C}" stroke="${Dk}" stroke-width="4"/><ellipse cx="100" cy="152" rx="28" ry="26" fill="${B}"/>`;
  const feet=`<ellipse cx="78" cy="184" rx="15" ry="9" fill="${C}" stroke="${Dk}" stroke-width="3"/><ellipse cx="122" cy="184" rx="15" ry="9" fill="${C}" stroke="${Dk}" stroke-width="3"/>`;
  const face=robot?`<rect x="52" y="48" width="96" height="70" rx="20" fill="${C}" stroke="${Dk}" stroke-width="4"/><rect x="62" y="60" width="76" height="44" rx="12" fill="#26324a"/>`
    :`<ellipse cx="100" cy="88" rx="50" ry="42" fill="${C}" stroke="${Dk}" stroke-width="4"/>`;
  const fx=robot?(sad?eyes(true,84,116,80,6).replace(/#2a2420/g,"#8ff7ff"):`<rect x="76" y="72" width="14" height="14" rx="4" fill="#8ff7ff"/><rect x="110" y="72" width="14" height="14" rx="4" fill="#8ff7ff"/>`)+(sad?`<path d="M88 98 q12 -8 24 0" stroke="#8ff7ff" stroke-width="3" fill="none"/>`:`<path d="M88 94 q12 10 24 0" stroke="#8ff7ff" stroke-width="3" fill="none"/>`)
    :eyes(sad,80,120,84,stage<=1?8:7)+mouth(sad,100,100,8)+(sad?"":`<ellipse cx="68" cy="100" rx="8" ry="5" fill="#ff8b8b" opacity=".55"/><ellipse cx="132" cy="100" rx="8" ry="5" fill="#ff8b8b" opacity=".55"/>`);
  let accs="";
  if(acc.cape&&stage>=1)back=`<path d="M62 116 q-16 50 -6 72 l88 0 q10 -22 -6 -72z" fill="#d93a4a" stroke="#9e2331" stroke-width="3"/>`+back;
  if(acc.ribbon)accs+=`<path d="M100 118 l-18 -10 l0 20z M100 118 l18 -10 l0 20z" fill="#ff5fa2" stroke="#c93277" stroke-width="2.5" stroke-linejoin="round"/><circle cx="100" cy="118" r="5" fill="#ff8cc0" stroke="#c93277" stroke-width="2"/>`;
  if(acc.hat)accs+=`<rect x="76" y="20" width="48" height="28" rx="4" fill="#2f3542"/><rect x="66" y="44" width="68" height="8" rx="4" fill="#2f3542"/><rect x="76" y="36" width="48" height="6" fill="#e2626b"/>`;
  else if(acc.crown)accs+=`<path d="M72 46 l6 -24 l12 14 l10 -18 l10 18 l12 -14 l6 24z" fill="#ffd23f" stroke="#c99400" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="36" r="4" fill="#e2626b"/>`;
  let glow="";
  if(stage===4)glow=`<circle cx="100" cy="110" r="92" fill="url(#gl)"/>`+[[24,40],[176,56],[30,150],[172,160],[100,10]].map(([x,y])=>`<path d="M${x} ${y-8} l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2z" fill="#ffd23f"/>`).join("");
  return `${glow}<ellipse cx="100" cy="192" rx="52" ry="8" fill="#000" opacity=".1"/><g transform="translate(100 120) scale(${s}) translate(-100 -120)" ${sad?'filter="url(#sad)"':""}>${back}${feet}${torso}${head}${face}${fx}${front}${accs}</g>`;
}
function svg(pet,opts){
  opts=opts||{};
  const i=info(pet.exp),sad=(pet.hearts??5)<=2&&i.stage>0;
  const acc=pet.acc||{};
  const inner=i.stage===0?egg(TYPES[pet.type]||TYPES.dragon,i.cur/i.need):body(pet.type,i.stage,sad,acc);
  return `<svg viewBox="0 0 200 200" role="img" aria-label="${(TYPES[pet.type]||{}).name||"なかま"}" class="petsvg${opts.bob===false?"":" bob"}">
  <defs><radialGradient id="gl"><stop offset="0" stop-color="#fff6b0"/><stop offset="1" stop-color="#fff6b0" stop-opacity="0"/></radialGradient>
  <filter id="sad"><feColorMatrix type="saturate" values=".45"/></filter></defs>${inner}</svg>`;
}
function preview(type){return svg({type,exp:30+45+60,hearts:5,acc:{}},{bob:false})}
window.PET={TYPES,STAGES,ACC,info,svg,preview};
})();
