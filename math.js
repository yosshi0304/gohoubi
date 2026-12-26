/* =========================================================
   算数の問題（ごほうびアプリ）
   単元ごとに「問題をつくる関数」があり、数字を変えて何回でも出せる。
   gen() は {q:問題文(HTML), a:こたえ, hints:[ヒント…], fig?:SVG} を返す。
   こたえの形：
     {t:"num", v:数, u:"単位"}            数を入れる
     {t:"frac", n:分子, d:分母}            分数を入れる（約分した形がせいかい）
     {t:"ch", o:[えらぶもの…], v:せいかい}  えらぶ
     {t:"set", max:N, v:[数…]}            あてはまる数をぜんぶえらぶ
   ========================================================= */
(function(){
"use strict";
const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const P=a=>a[Math.floor(Math.random()*a.length)];
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b]}return a};
const lcm=(a,b)=>a/gcd(a,b)*b;
const red=(n,d)=>{const g=gcd(n,d)||1;return [n/g,d/g]};
/* 分数の見た目 */
const F=(n,d)=>`<span class="fr"><i>${n}</i><i>${d}</i></span>`;
const MX=(n,d)=>{if(d===1)return String(n);const w=Math.floor(n/d),r=n%d;if(!w)return F(n,d);if(!r)return String(w);return `${w}${F(r,d)}`};
const FR=(n,d)=>{[n,d]=red(n,d);return MX(n,d)};
const fmt=x=>String(Math.round(x*1e6)/1e6);
const num=(v,u)=>({t:"num",v,u:u||""});
const frac=(n,d)=>{[n,d]=red(n,d);return {t:"frac",n,d}};

/* ---- 図 ---- */
const S=(w,h,body)=>`<svg viewBox="0 0 ${w} ${h}" class="mfig" role="img" aria-label="図">${body}</svg>`;
const T=(x,y,s,a)=>`<text x="${x}" y="${y}" text-anchor="${a||"middle"}" class="ml">${s}</text>`;
function triFig(a,b,c){return S(260,170,`<polygon points="30,150 230,150 95,25" class="mp"/>${T(58,140,a)}${T(200,140,b)}${T(97,62,c)}`)}
function quadFig(a,b,c,d){return S(260,170,`<polygon points="25,150 235,150 200,30 70,20" class="mp"/>${T(55,140,a)}${T(208,140,b)}${T(188,58,c)}${T(80,50,d)}`)}
function paraFig(b,h){return S(280,170,`<polygon points="20,140 200,140 260,40 80,40" class="mp"/><line x1="80" y1="40" x2="80" y2="140" class="md"/>${T(110,162,b+"cm")}${T(88,96,h+"cm","start")}`)}
function triAFig(b,h){return S(280,170,`<polygon points="20,140 220,140 150,30" class="mp"/><line x1="150" y1="30" x2="150" y2="140" class="md"/>${T(120,162,b+"cm")}${T(158,92,h+"cm","start")}`)}
function trapFig(a,b,h){return S(280,170,`<polygon points="20,140 260,140 200,40 80,40" class="mp"/><line x1="80" y1="40" x2="80" y2="140" class="md"/>${T(140,32,a+"cm")}${T(140,162,b+"cm")}${T(88,96,h+"cm","start")}`)}
function rhoFig(a,b){return S(280,180,`<polygon points="140,15 255,90 140,165 25,90" class="mp"/><line x1="140" y1="15" x2="140" y2="165" class="md"/><line x1="25" y1="90" x2="255" y2="90" class="md"/>${T(148,55,a+"cm","start")}${T(200,84,b+"cm")}`)}

/* ---- 単元 ---- */
const U=[];
const add=(id,name,group,gen,tip)=>U.push({id,grade:5,name,group,gen,tip});

add("kaku","三角形と四角形の角","図形",()=>{
  const k=R(0,4);
  if(k<=1){const a=R(6,20)*5,b=R(4,Math.min(30,34-a/5))*5,c=180-a-b;
    return {q:`三角形の2つの角が ${a}° と ${b}° です。のこりの角は何度ですか。`,fig:triFig(a+"°",b+"°","？"),a:num(c,"°"),
      hints:["三角形の3つの角の大きさをたすと 180° だよ。",`180 −（${a}＋${b}）を計算しよう。`,`180 − ${a+b} ＝ ${c}`]}}
  if(k<=3){let a,b,c,d;do{a=R(12,26)*5;b=R(12,26)*5;c=R(12,26)*5;d=360-a-b-c}while(d<50||d>160);
    return {q:`四角形の3つの角が ${a}°、${b}°、${c}° です。のこりの角は何度ですか。`,fig:quadFig(a+"°",b+"°",c+"°","？"),a:num(d,"°"),
      hints:["四角形の4つの角の大きさをたすと 360° だよ（三角形2つ分）。",`360 −（${a}＋${b}＋${c}）を計算しよう。`,`360 − ${a+b+c} ＝ ${d}`]}}
  const n=R(5,8),nm={5:"五角形",6:"六角形",7:"七角形",8:"八角形"}[n];
  return {q:`${nm}の角の大きさの和は何度ですか。`,a:num(180*(n-2),"°"),
    hints:[`1つの頂点から対角線をひくと、三角形がいくつできるかな？（${n}−2 ＝ ${n-2}こ）`,`三角形1つは180°。180 × ${n-2} を計算しよう。`,`180 × ${n-2} ＝ ${180*(n-2)}`]};
},"角の和：三角形180°、四角形360°");

add("guki","偶数と奇数","整数",()=>{
  const k=R(0,2);
  if(k<2){const n=P([R(0,30),R(31,200),R(201,2000)]),e=n%2===0;
    return {q:`${n} は偶数ですか、奇数ですか。`,a:{t:"ch",o:["偶数","奇数"],v:e?"偶数":"奇数"},
      hints:["2でわりきれる整数が偶数、わりきれない整数が奇数だよ。0は偶数。",`一の位の数を見よう。一の位が 0,2,4,6,8 なら偶数。`,`${n} の一の位は ${n%10} だから${e?"偶数":"奇数"}。`]}}
  const m=R(10,60),odd=R(0,1);
  return {q:`□にあてはまる数を入れましょう。<br>${odd?"奇数":"偶数"}　${2*m+odd} ＝ 2 × □${odd?" ＋ 1":""}`,a:num(m),
    hints:[odd?"奇数は「2×□＋1」の形で表せるよ。":"偶数は「2×□」の形で表せるよ。",odd?`${2*m+1} から 1 をひいて、2でわろう。`:`${2*m} ÷ 2 を計算しよう。`,`□ ＝ ${m}`]};
},"偶数は2でわりきれる数");

add("baisu","倍数と公倍数","整数",()=>{
  const k=R(0,3);
  if(k===3){const [a,b,c]=P([[2,4,6],[3,5,12],[2,3,4],[4,6,8],[3,4,6],[2,5,6]]),L=lcm(lcm(a,b),c);
    return {q:`(${a}, ${b}, ${c}) の最小公倍数を求めましょう。`,a:num(L),
      hints:[`いちばん大きい ${c} の倍数を順に書いてみよう：${c}, ${c*2}, ${c*3}, …`,`その中で ${a} でも ${b} でもわりきれる、いちばん小さい数をさがそう。`,`${L} は ${a}でも${b}でも${c}でもわりきれるよ。`]}}
  let a,b;do{a=R(2,12);b=R(3,15)}while(a>=b||lcm(a,b)>90||b%a===0&&R(0,2));
  const L=lcm(a,b);
  if(k===2)return {q:`${a} と ${b} の公倍数を、小さいほうから2つ目まで考えます。2つ目の数はいくつですか。`,a:num(L*2),
    hints:[`まず最小公倍数をさがそう。${b} の倍数：${[1,2,3,4,5].map(x=>b*x).join(", ")}, …`,`最小公倍数は ${L}。公倍数は最小公倍数の倍数になっているよ。`,`${L} × 2 ＝ ${L*2}`]};
  return {q:`${a} と ${b} の最小公倍数を求めましょう。`,a:num(L),
    hints:[`大きいほうの ${b} の倍数を順に書いてみよう：${[1,2,3,4].map(x=>b*x).join(", ")}, …`,`その中で ${a} でわりきれる、いちばん小さい数はどれかな？`,`${L} ÷ ${a} ＝ ${L/a}、${L} ÷ ${b} ＝ ${L/b} でわりきれるね。`]};
},"大きいほうの倍数から順にさがす");

add("yakusu","約数と公約数","整数",()=>{
  if(R(0,1)){const n=P([12,16,18,20,24,28,30,32,36,40,42,45,48]),v=[];for(let i=1;i<=n;i++)if(n%i===0)v.push(i);
    const pr=v.filter(x=>x*x<=n).map(x=>`${x}×${n/x}`).join("、");
    return {q:`${n} の約数をぜんぶえらびましょう。`,a:{t:"set",max:n,v},
      hints:[`かけ算で ${n} になる2つの数の組をさがそう。1 × ${n} から始めるよ。`,`組は ${pr}`,`約数は ${v.join(", ")}（${v.length}こ）`]}}
  const [a,b]=P([[8,12],[12,18],[16,24],[18,27],[21,56],[9,27],[15,25],[24,36],[16,36],[16,40],[20,30],[14,21],[9,12],[6,10],[7,12]]),G=gcd(a,b);
  const da=[];for(let i=1;i<=a;i++)if(a%i===0)da.push(i);
  return {q:`${a} と ${b} の最大公約数を求めましょう。`,a:num(G),
    hints:[`小さいほうの ${a} の約数を書こう：${da.join(", ")}`,`その中で ${b} もわりきれる数はどれかな？`,`いちばん大きいのは ${G}`]};
},"小さいほうの約数から、両方をわりきる数をさがす");

add("warifrac","わり算と分数","分数",()=>{
  const k=R(0,2);
  if(k===0){let a,b;do{a=R(1,15);b=R(2,12)}while(a%b===0);
    return {q:`${a} ÷ ${b} の商を分数で表しましょう。`,a:frac(a,b),
      hints:["わり算の商は分数で表せるよ：○ ÷ △ ＝ △分の○",`わられる数 ${a} が分子、わる数 ${b} が分母。`,`${a} ÷ ${b} ＝ ${F(a,b)}${gcd(a,b)>1||a>b?` ＝ ${FR(a,b)}`:""}`]}}
  if(k===1){let a,b;do{a=R(1,12);b=R(2,12)}while(a%b===0);
    return {q:`□にあてはまる数を入れましょう。<br>${F(a,b)} ＝ ${a} ÷ □`,a:num(b),
      hints:["分数は「分子 ÷ 分母」のわり算で表せるよ。",`${F(a,b)} の分母は ${b}`,`□ ＝ ${b}`]}}
  const [w,u,who]=P([["さとう","kg","人"],["ジュース","L","人"],["リボン","m","本"]]);let a,b;do{a=R(2,9);b=R(3,9)}while(a%b===0);
  return {q:`${a}${u}の${w}を ${b}${who}で同じように分けます。1${who}分は何${u}ですか。分数で答えましょう。`,a:frac(a,b),
    hints:["1つ分を求めるのはわり算だよ。",`式は ${a} ÷ ${b}`,`${a} ÷ ${b} ＝ ${FR(a,b)}（${u}）`]};
},"○÷△＝△分の○");

add("bunshosu","分数と小数","分数",()=>{
  if(R(0,1)){const d=P([2,4,5,8,10,20,25]);let n;do{n=R(1,d*2)}while(n%d===0);
    const v=n/d;return {q:`${MX(n,d)} を小数で表しましょう。`,a:num(v),
      hints:[`分数を小数にするには、分子 ÷ 分母。`,`${n} ÷ ${d} を計算しよう。`,`${n} ÷ ${d} ＝ ${fmt(v)}`]}}
  const [n,d]=P([[1,4],[3,4],[1,2],[2,5],[3,5],[1,5],[4,5],[1,8],[3,8],[7,10],[9,10],[3,10],[6,5],[9,4],[13,10],[8,5]]);
  const den=d===8?1000:d===4?100:10,top=n*den/d,dec=fmt(n/d);
  return {q:`${dec} を分数で表しましょう。`,a:frac(n,d),
    hints:[`0.1＝${F(1,10)}、0.01＝${F(1,100)} を使おう。`,`${dec} ＝ ${F(top,den)}`,`約分すると ${FR(n,d)}`]};
},"分子÷分母で小数に");

add("yakubun","約分","分数",()=>{
  let n,d;do{d=R(2,12);n=R(1,d*1.5|0)}while(gcd(n,d)!==1||n===d);const k=R(2,6),N=n*k,D=d*k;
  return {q:`${F(N,D)} を約分しましょう。`,a:frac(N,D),
    hints:[`分子 ${N} と分母 ${D} を、同じ数でわっていこう。`,`${N} と ${D} の最大公約数は ${gcd(N,D)}`,`${N}÷${k}＝${n}、${D}÷${k}＝${d} → ${MX(n,d)}`]};
},"分子と分母を最大公約数でわる");

add("hikaku","分数の大きさくらべ","分数",()=>{
  let a,b,c,d;do{b=R(2,10);d=R(2,12);a=R(1,b-1);c=R(1,d-1)}while(b===d||gcd(a,b)!==1||gcd(c,d)!==1);
  const L=lcm(b,d),x=a*L/b,y=c*L/d,v=x>y?"＞":x<y?"＜":"＝";
  return {q:`どちらが大きいですか。□にあてはまる記号をえらびましょう。<br>${F(a,b)} □ ${F(c,d)}`,a:{t:"ch",o:["＞","＜","＝"],v},
    hints:["分母をそろえる（通分する）と、くらべやすいよ。",`${b} と ${d} の最小公倍数は ${L}。${F(a,b)}＝${F(x,L)}、${F(c,d)}＝${F(y,L)}`,`${x} と ${y} をくらべると ${F(a,b)} ${v} ${F(c,d)}`]};
},"通分してから分子をくらべる");

function addsub(sub){let a,b,c,d,n,D;
  do{b=R(2,10);d=R(2,10);a=R(1,b-1);c=R(1,d-1);D=lcm(b,d);n=sub?a*D/b-c*D/d:a*D/b+c*D/d}while(b===d||gcd(a,b)!==1||gcd(c,d)!==1||D>60||n<=0);
  const x=a*D/b,y=c*D/d,op=sub?"−":"＋";
  return {q:`計算しましょう。<br>${F(a,b)} ${op} ${F(c,d)}`,a:frac(n,D),
    hints:[`分母がちがうので、そろえよう（通分）。${b} と ${d} の最小公倍数は ${D}`,`${F(x,D)} ${op} ${F(y,D)} ＝ ${F(n,D)}`,gcd(n,D)>1||n>D?`さいごに約分や帯分数を考えて ${FR(n,D)}`:`約分できないので ${FR(n,D)}`]}}
add("tasu","分数のたし算","分数",()=>addsub(false),"通分してから分子をたす。さいごに約分");
add("hiku","分数のひき算","分数",()=>addsub(true),"通分してから分子をひく。さいごに約分");

add("taibun","帯分数のたし算・ひき算","分数",()=>{
  const sub=R(0,1);let w1,a,b,w2,c,d,D,N1,N2;
  do{b=R(2,9);d=R(2,9);a=R(1,b-1);c=R(1,d-1);w1=R(1,4);w2=R(1,3);D=lcm(b,d);N1=(w1*b+a)*D/b;N2=(w2*d+c)*D/d}
  while(gcd(a,b)!==1||gcd(c,d)!==1||D>40||(sub&&N1<=N2)||b===d&&R(0,1));
  const n=sub?N1-N2:N1+N2,op=sub?"−":"＋",x=a*D/b,y=c*D/d;
  return {q:`計算しましょう。<br>${w1}${F(a,b)} ${op} ${w2}${F(c,d)}`,a:frac(n,D),
    hints:[`まず分数の部分を通分しよう（分母を ${D} に）。${w1}${F(x,D)} ${op} ${w2}${F(y,D)}`,
      sub&&x<y?`${F(x,D)} から ${F(y,D)} はひけないので、${w1} から1くり下げて ${w1-1}${F(x+D,D)} にしよう。`:`整数どうし、分数どうしを${sub?"ひこう":"たそう"}。`,
      `こたえは ${FR(n,D)}`]};
},"整数と分数に分けて計算。くり下がりに注意");

add("shosubun","分数と小数のまじった計算","分数",()=>{
  const sub=R(0,1);let t,a,b,n,D;
  do{t=R(1,9);b=P([2,3,4,5,6,8]);a=R(1,b-1);D=lcm(10,b);n=sub?(R(0,1)?a*D/b-t*D/10:t*D/10-a*D/b):t*D/10+a*D/b}while(gcd(a,b)!==1||n<=0);
  const fFirst=sub&&a*D/b-t*D/10===n,op=sub?"−":"＋";
  const left=fFirst?F(a,b):`0.${t}`,right=fFirst?`0.${t}`:F(a,b);
  return {q:`計算しましょう。答えは分数で表しましょう。<br>${left} ${op} ${right}`,a:frac(n,D),
    hints:[`小数を分数にしよう：0.${t} ＝ ${F(t,10)}`,`通分すると分母は ${D}。${F(t*D/10,D)} と ${F(a*D/b,D)}`,`こたえは ${FR(n,D)}`]};
},"小数を分数になおしてから計算");

add("jikan","時間と分数","分数",()=>{
  if(R(0,2)){const m=P([10,12,15,20,25,30,35,36,40,45,48,50,6,80,90,100,110]);
    return {q:`${m}分は何時間ですか。分数で答えましょう。`,a:frac(m,60),
      hints:["1時間は60分。1分は60分の1時間だよ。",`${m}分 ＝ ${F(m,60)}時間`,`約分すると ${FR(m,60)}時間`]}}
  const [n,d]=P([[1,4],[3,4],[1,3],[2,3],[1,6],[5,6],[1,5],[2,5],[3,10],[7,12],[5,4],[3,2]]),m=60*n/d;
  return {q:`${MX(n,d)}時間は何分ですか。`,a:num(m,"分"),
    hints:["1時間は60分だよ。",`60 × ${F(n,d)} を計算しよう（60 ÷ ${d} × ${n}）`,`60 ÷ ${d} × ${n} ＝ ${m}`]};
},"1時間＝60分。○分＝60分の○時間");

add("heikin","平均","くらべ方",()=>{
  const k=R(0,3);
  if(k<=1){const c=R(4,6),[u,lo,hi]=P([["点",60,100],["m",70,80],["dL",6,14],["g",50,60],["人",3,12],["さつ",2,9]]);let xs,s;
    do{xs=Array.from({length:c},()=>R(lo,hi));s=xs.reduce((a,b)=>a+b,0)}while(Math.round(s/c*10)!==s/c*10);
    return {q:`次の平均を求めましょう。<br>${xs.map(x=>x+u).join("　")}`,a:num(s/c,u),
      hints:["平均 ＝ 合計 ÷ こ数",`合計は ${xs.join("＋")} ＝ ${s}`,`${s} ÷ ${c} ＝ ${fmt(s/c)}`]}}
  if(k===2){const a=R(10,20),dd=R(8,15);return {q:`1日に平均 ${a}ページずつ本を読みます。${a*dd}ページの本を読み終わるのは何日目ですか。`,a:num(dd,"日"),
    hints:["合計 ÷ 平均 ＝ 日数",`${a*dd} ÷ ${a}`,`${a*dd} ÷ ${a} ＝ ${dd}`]}}
  const a=R(3,8),dd=P([5,7,10,20,30]);return {q:`1日に平均 ${a}回ずつ練習します。${dd}日間では何回練習することになりますか。`,a:num(a*dd,"回"),
    hints:["平均 × こ数 ＝ 合計",`${a} × ${dd}`,`${a} × ${dd} ＝ ${a*dd}`]};
},"平均＝合計÷こ数");

add("tani","単位量あたりの大きさ","くらべ方",()=>{
  const k=R(0,3);
  if(k===0){let a,b;do{a=R(6,20);b=R(8,40)}while(Math.round(b/a*10)!==b/a*10||b%a===0&&R(0,1));
    return {q:`${a}㎡の部屋に ${b}人います。1㎡あたり何人ですか。`,a:num(b/a,"人"),
      hints:["1㎡あたりの人数 ＝ 人数 ÷ 面積",`${b} ÷ ${a}`,`${b} ÷ ${a} ＝ ${fmt(b/a)}`]}}
  if(k===1){const n=R(2,6),p=R(6,30)*10;return {q:`${n}さつで ${n*p}円のノートがあります。1さつあたり何円ですか。`,a:num(p,"円"),
    hints:["1さつあたりのねだん ＝ 代金 ÷ さつ数",`${n*p} ÷ ${n}`,`${n*p} ÷ ${n} ＝ ${p}`]}}
  if(k===2){const L=R(15,45),km=R(8,20);return {q:`ガソリン ${L}L で ${L*km}km 走る自動車があります。ガソリン1Lあたり何km走りますか。`,a:num(km,"km"),
    hints:["1Lあたりの道のり ＝ 道のり ÷ ガソリンの量",`${L*km} ÷ ${L}`,`${L*km} ÷ ${L} ＝ ${km}`]}}
  let a1,b1,a2,b2;do{a1=R(8,20);a2=R(8,20);b1=R(10,30);b2=R(10,30)}while(a1===a2||b1*a2===b2*a1||Math.abs(b1/a1-b2/a2)<.15);
  const v=b1/a1>b2/a2?"Aの部屋":"Bの部屋";
  return {q:`Aの部屋は ${a1}㎡に ${b1}人、Bの部屋は ${a2}㎡に ${b2}人います。こんでいるのはどちらですか。`,a:{t:"ch",o:["Aの部屋","Bの部屋"],v},
    hints:["1㎡あたりの人数でくらべよう（人数 ÷ 面積）。",`A：${b1} ÷ ${a1} ＝ ${fmt(Math.round(b1/a1*100)/100)}…　B：${b2} ÷ ${a2} ＝ ${fmt(Math.round(b2/a2*100)/100)}…`,`1㎡あたりの人数が多いほうがこんでいる → ${v}`]};
},"1つ分あたりにそろえてくらべる");

add("hayasa","速さ","くらべ方",()=>{
  const k=R(0,3);
  if(k===0){const t=R(2,5),s=R(4,9)*10;return {q:`${t}時間で ${s*t}km 走る自動車の時速は何kmですか。`,a:num(s,"km"),
    hints:["速さ ＝ 道のり ÷ 時間",`${s*t} ÷ ${t}`,`時速 ${s}km`]}}
  if(k===1){const s=R(5,9)*10,t=R(2,6);return {q:`分速 ${s}m で ${t*10}分歩くと、何m進みますか。`,a:num(s*t*10,"m"),
    hints:["道のり ＝ 速さ × 時間",`${s} × ${t*10}`,`${s} × ${t*10} ＝ ${s*t*10}`]}}
  if(k===2){const s=P([40,50,60,80]),t=R(2,6);return {q:`時速 ${s}km で走ると、${s*t}km 進むのに何時間かかりますか。`,a:num(t,"時間"),
    hints:["時間 ＝ 道のり ÷ 速さ",`${s*t} ÷ ${s}`,`${t}時間`]}}
  const s=R(3,9)*10;return {q:`分速 ${s}m は時速何kmですか。`,a:num(s*60/1000,"km"),
    hints:["1時間は60分。まず1時間に何m進むか考えよう。",`${s} × 60 ＝ ${s*60}m`,`${s*60}m ＝ ${fmt(s*60/1000)}km`]};
},"速さ＝道のり÷時間");

add("menseki","面積（平行四辺形・三角形・台形・ひし形）","図形",()=>{
  const k=R(0,3);
  if(k===0){const b=R(4,12),h=R(3,10);return {q:"平行四辺形の面積を求めましょう。",fig:paraFig(b,h),a:num(b*h,"㎠"),
    hints:["平行四辺形の面積 ＝ 底辺 × 高さ",`${b} × ${h}`,`${b} × ${h} ＝ ${b*h}`]}}
  if(k===1){let b,h;do{b=R(4,14);h=R(3,10)}while(b*h%2);return {q:"三角形の面積を求めましょう。",fig:triAFig(b,h),a:num(b*h/2,"㎠"),
    hints:["三角形の面積 ＝ 底辺 × 高さ ÷ 2",`${b} × ${h} ÷ 2`,`${b*h} ÷ 2 ＝ ${b*h/2}`]}}
  if(k===2){let a,b,h;do{a=R(2,8);b=R(a+2,14);h=R(3,10)}while((a+b)*h%2);return {q:"台形の面積を求めましょう。",fig:trapFig(a,b,h),a:num((a+b)*h/2,"㎠"),
    hints:["台形の面積 ＝（上底 ＋ 下底）× 高さ ÷ 2",`（${a} ＋ ${b}）× ${h} ÷ 2`,`${a+b} × ${h} ÷ 2 ＝ ${(a+b)*h/2}`]}}
  let a,b;do{a=R(4,14);b=R(4,14)}while(a*b%2);return {q:"ひし形の面積を求めましょう。",fig:rhoFig(a,b),a:num(a*b/2,"㎠"),
    hints:["ひし形の面積 ＝ 対角線 × 対角線 ÷ 2",`${a} × ${b} ÷ 2`,`${a*b} ÷ 2 ＝ ${a*b/2}`]};
},"三角形・台形・ひし形は ÷2 をわすれずに");

add("shosu","小数のかけ算・わり算","計算",()=>{
  if(R(0,1)){const a=R(11,99)/10,b=R(11,59)/10,v=Math.round(a*b*100)/100;
    return {q:`計算しましょう。<br>${fmt(a)} × ${fmt(b)}`,a:num(v),
      hints:["小数点がないものとして、整数のかけ算をしよう。",`${Math.round(a*10)} × ${Math.round(b*10)} ＝ ${Math.round(a*10)*Math.round(b*10)}`,`小数点の右のけた数は 1＋1＝2 けた → ${fmt(v)}`]}}
  const q=R(11,95)/10,d=R(12,49)/10,x=Math.round(q*d*100)/100;
  return {q:`わりきれるまで計算しましょう。<br>${fmt(x)} ÷ ${fmt(d)}`,a:num(q),
    hints:["わる数が整数になるように、わる数とわられる数の小数点を同じだけ右にうつそう。",`${fmt(x)} ÷ ${fmt(d)} → ${fmt(x*10)} ÷ ${Math.round(d*10)}`,`${fmt(x*10)} ÷ ${Math.round(d*10)} ＝ ${fmt(q)}`]};
},"小数点の位置に気をつける");

window.MATH={units:U,gcd,red,F,MX,FR,fmt};
})();
