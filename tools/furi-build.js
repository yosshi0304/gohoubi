/* ふりがなデータを作るスクリプト（開発用。アプリからは使わない）
   使い方: npm i kuromoji@0.1.2 してから  node tools/furi-build.js
   アプリの文字（app.js / math.js / tests.js / pet.js）から日本語の文を取り出し、
   漢字の読みを形態素解析でつけて furi.js に書き出す。 */
const fs=require("fs"),path=require("path"),kuromoji=require("kuromoji");
const ROOT=path.join(__dirname,"..");
const GR=JSON.parse(fs.readFileSync(path.join(__dirname,"grades.json"),"utf8"));
const OVR=fs.existsSync(path.join(__dirname,"furi-fix.json"))?JSON.parse(fs.readFileSync(path.join(__dirname,"furi-fix.json"),"utf8")):{};
const FIX=[["問","とい","もん"],["帯","おび","たい"],["上底","あげぞこ","じょうてい"],["底","そこ","てい"],["歳","とし","さい"],["等","ひとし","とう"],["所","しょ","じょ"],["球","たま","きゅう"],["二色","にしき","にしょく"],["道","どう","みち"]];
const isK=c=>/[\u4e00-\u9fff々〆]/.test(c);
const kata2hira=s=>s.replace(/[\u30a1-\u30f6]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60));
const RUN=/[ぁ-んァ-ヶー一-龯々〆、。！？「」『』（）・〜…\u3000ｗ]+/g;
const dictPath=path.join(require.resolve("kuromoji"),"..","..","dict");
kuromoji.builder({dicPath:dictPath}).build((err,tk)=>{
  if(err)throw err;
  /* 1文に読みをつけて、漢字のかたまりごとに [開始, 長さ, よみ] を返す */
  function spans(text){
    const out=[];let pos=0;
    for(const t of tk.tokenize(text)){
      const s=t.surface_form,r=kata2hira(t.reading&&t.reading!=="*"?t.reading:"");const st=pos;pos+=s.length;
      if(!/[\u4e00-\u9fff々〆]/.test(s)||!r)continue;
      /* 送りがなとそろえて、漢字の部分だけの読みを出す */
      const parts=s.match(/[\u4e00-\u9fff々〆]+|[^\u4e00-\u9fff々〆]+/g);
      const re=new RegExp("^"+parts.map(p=>isK(p[0])?"(.+?)":kata2hira(p).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("")+"$");
      const m=r.match(re);
      if(m){let off=st,gi=1;for(const p of parts){if(isK(p[0])){out.push([off,p.length,m[gi++]])}off+=p.length}}
      else out.push([st,s.length,r]);
    }
    /* 形態素解析がまちがえやすい読みを直す */
    return out.map(([a,l,y])=>{const w=text.substr(a,l),f=FIX.find(x=>x[0]===w&&(x[1]===y||x[1]==="*"));return [a,l,f?f[2]:y]});
  }
  const runs=new Map();
  const addRun=(str,sp)=>{if(!str||!isKStr(str))return;const key=str;if(!runs.has(key))runs.set(key,sp)};
  const isKStr=s=>/[\u4e00-\u9fff々〆]/.test(s);
  /* テストの問題文：答えを入れた文全体で読み、前と後ろに分ける */
  global.window={};require(path.join(ROOT,"tests.js"));
  for(const t of window.QDATA.TESTS)for(const g of t.groups){
    addRun(g.name,spans(g.name));
    for(const q of g.qs){
      let m=q.match(/^(.*?)\[([^:\]]+):([^\]]+)\](.*)$/),pre,word,post;
      if(m){pre=m[1];word=m[2];post=m[4]}else{m=q.match(/^(.*?)\{([^:}]+):([^}]+)\}(.*)$/);pre=m[1];word=m[3].split("|")[0];post=m[4]}
      const full=pre+word+post,sp=spans(full);
      const cut=(a,b)=>sp.filter(x=>x[0]>=a&&x[0]+x[1]<=b).map(x=>[x[0]-a,x[1],x[2]]);
      addRun(pre,cut(0,pre.length));addRun(post,cut(pre.length+word.length,full.length));
    }
  }
  /* プログラムの中の文字 */
  for(const f of ["app.js","math.js","pet.js","index.html"]){
    const src=fs.readFileSync(path.join(ROOT,f),"utf8").replace(/\/\*[\s\S]*?\*\//g,"");
    for(const r of src.match(RUN)||[])addRun(r,spans(r));
  }
  /* 手で直した読み */
  for(const k in OVR)runs.set(k,OVR[k]);
  const obj={};for(const [k,v] of runs)if(v.length)obj[k]=v;
  const js="/* ふりがなデータ（tools/furi-build.js で作成）。g=学年ごとの漢字、r=文ごとの読み */\nwindow.FURI="+JSON.stringify({g:GR,r:obj})+";\n";
  fs.writeFileSync(path.join(ROOT,"furi.js"),js);
  console.log("runs",Object.keys(obj).length,"bytes",js.length);
});
