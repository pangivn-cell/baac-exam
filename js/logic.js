/* ---------- ตรรกศาสตร์ (สร้างโจทย์เอง เฉลยคำนวณด้วยตารางค่าความจริง) ----------
   6 แบบ: ค่าความจริง · สมมูล/นิเสธ · สัจนิรันดร์ · ตัวบ่งปริมาณ · การอ้างเหตุผล · ใครพูดจริงใครพูดเท็จ
   ประพจน์เก็บเป็นต้นไม้: ['v','p'] ['~',A] ['∧',A,B] ['∨',A,B] ['→',A,B] ['↔',A,B] */
const LG={
  V:n=>['v',n],
  N:e=>e[0]==='~'?e[1]:['~',e],          /* นิเสธ ตัด ~~ ทิ้ง */
  B:(op,a,b)=>[op,a,b],
  ev(e,m){switch(e[0]){case'v':return m[e[1]];case'~':return !LG.ev(e[1],m);case'∧':return LG.ev(e[1],m)&&LG.ev(e[2],m);
    case'∨':return LG.ev(e[1],m)||LG.ev(e[2],m);case'→':return !LG.ev(e[1],m)||LG.ev(e[2],m);case'↔':return LG.ev(e[1],m)===LG.ev(e[2],m)}},
  vars(e,s=new Set()){if(e[0]==='v')s.add(e[1]);else for(let i=1;i<e.length;i++)LG.vars(e[i],s);return s},
  rows(vs){const out=[];for(let k=0;k<1<<vs.length;k++){const m={};vs.forEach((v,i)=>m[v]=!(k>>(vs.length-1-i)&1));out.push(m)}return out},
  allVars(...es){const s=new Set();es.forEach(e=>LG.vars(e,s));return [...s].sort()},
  eq(a,b){return LG.rows(LG.allVars(a,b)).every(m=>LG.ev(a,m)===LG.ev(b,m))},
  diffRow(a,b){return LG.rows(LG.allVars(a,b)).find(m=>LG.ev(a,m)!==LG.ev(b,m))},
  taut(e){return LG.rows(LG.allVars(e)).every(m=>LG.ev(e,m))},
  show(e,top=true){if(e[0]==='v')return e[1];
    if(e[0]==='~'){const x=e[1];return '~'+(x[0]==='v'||x[0]==='~'?LG.show(x,false):'('+LG.show(x,true)+')')}
    const s=LG.show(e[1],false)+' '+e[0]+' '+LG.show(e[2],false);return top?s:'('+s+')'},
  /* นิเสธแบบกระจายเข้าไป (เดอมอร์แกน) */
  neg(e){switch(e[0]){case'v':return ['~',e];case'~':return e[1];case'∧':return ['∨',LG.neg(e[1]),LG.neg(e[2])];case'∨':return ['∧',LG.neg(e[1]),LG.neg(e[2])];
    case'→':return ['∧',e[1],LG.neg(e[2])];case'↔':return ['↔',e[1],LG.neg(e[2])]}},
  TF:b=>b?'T':'F',TH:b=>b?'จริง':'เท็จ',
  mrow(m){return Object.keys(m).sort().map(k=>`${k} = ${LG.TF(m[k])}`).join(', ')},
  /* แทนค่าในสูตรให้เห็นทีละชั้น */
  sub(e,m,top=true){if(e[0]==='v')return LG.TF(m[e[1]]);if(e[0]==='~'){return '~'+(e[1][0]==='v'?LG.sub(e[1],m,false):'('+LG.sub(e[1],m)+')')}
    const s=LG.sub(e[1],m,false)+' '+e[0]+' '+LG.sub(e[2],m,false);return top?s:'('+s+')'},
  RULE:{'∧':'p ∧ q จริงเมื่อจริงทั้งคู่','∨':'p ∨ q เท็จเมื่อเท็จทั้งคู่เท่านั้น','→':'p → q เท็จกรณีเดียวคือ T → F','↔':'p ↔ q จริงเมื่อค่าความจริงเหมือนกัน'},
};
/* ประโยคภาษาไทย: [บอกเล่า, ปฏิเสธ] */
const LG_ATOMS=[
  [['ฝนตก','ฝนไม่ตก'],['พื้นเปียก','พื้นไม่เปียก'],['รถติด','รถไม่ติด']],
  [['สมชายขยันอ่านหนังสือ','สมชายไม่ขยันอ่านหนังสือ'],['สมชายสอบผ่าน','สมชายสอบไม่ผ่าน'],['สมชายได้ทุน','สมชายไม่ได้ทุน']],
  [['นิดาออกกำลังกาย','นิดาไม่ออกกำลังกาย'],['นิดาสุขภาพดี','นิดาสุขภาพไม่ดี'],['นิดาไปทำงานได้','นิดาไปทำงานไม่ได้']],
  [['ร้านเปิด','ร้านไม่เปิด'],['มานะซื้อกาแฟ','มานะไม่ซื้อกาแฟ'],['มานะไปทำงานทัน','มานะไปทำงานไม่ทัน']],
  [['ไฟดับ','ไฟไม่ดับ'],['แอร์ไม่ทำงาน','แอร์ทำงาน'],['ห้องร้อน','ห้องไม่ร้อน']],
  [['สุดาตื่นสาย','สุดาไม่ตื่นสาย'],['สุดาไปโรงเรียนสาย','สุดาไม่ไปโรงเรียนสาย'],['สุดาถูกทำโทษ','สุดาไม่ถูกทำโทษ']],
  [['ราคาน้ำมันขึ้น','ราคาน้ำมันไม่ขึ้น'],['ค่าขนส่งแพงขึ้น','ค่าขนส่งไม่แพงขึ้น'],['สินค้าราคาสูงขึ้น','สินค้าราคาไม่สูงขึ้น']],
];
function lgText(e,A){   /* A: {p:[บอกเล่า,ปฏิเสธ]} · ใช้กับสูตรชั้นเดียวที่ข้างในเป็นตัวแปรหรือนิเสธของตัวแปร */
  const lit=x=>x[0]==='v'?A[x[1]][0]:x[0]==='~'&&x[1][0]==='v'?A[x[1][1]][1]:null;
  if(lit(e))return lit(e);
  if(e[0]==='~'){const x=lgText(e[1],A);return x?`ไม่จริงที่ว่า ${x}`:null}
  const a=lit(e[1]),b=lit(e[2]);if(!a||!b)return null;
  return e[0]==='∧'?`${a} และ${b}`:e[0]==='∨'?`${a} หรือ${b}`:e[0]==='→'?`ถ้า${a} แล้ว${b}`:`${a} ก็ต่อเมื่อ${b}`;
}
const LG_OPS=['∧','∨','→','↔'];
function lgLit(v){return Math.random()<.3?['~',LG.V(v)]:LG.V(v)}
function lgRand(vs,depth){   /* สูตรสุ่ม ใช้ตัวแปรใน vs */
  if(depth<=0)return lgLit(rnd(vs));
  const op=rnd(LG_OPS),a=lgRand(vs,depth-1-(Math.random()<.5?1:0)),b=lgRand(vs,depth-1-(Math.random()<.5?1:0));
  const e=[op,a,b];return Math.random()<.15?['~',e]:e;
}
/* ตัวเลือกไม่ซ้ำกัน ทั้งข้อความและค่า (สำหรับข้อที่ต้องมีข้อถูกข้อเดียว) */
function lgPick(cands,n,ok){const out=[],seen=new Set();for(const c of shuffle(cands.slice())){const k=LG.show(c);if(seen.has(k)||!ok(c))continue;seen.add(k);out.push(c);if(out.length===n)break}return out}
function lgMC(stem,ansTxt,distTxt,steps){const d=[...new Set(distTxt.filter(x=>x&&x!==ansTxt))];if(d.length<3)return null;return mkMCtext(stem,ansTxt,d.slice(0,3),steps)}

/* 1) ค่าความจริง: ข้อใดเป็นจริง/เท็จ · หรือ รู้ค่าของสูตรแล้วหาค่าตัวแปร */
function lgTruth(t){
  const vs=t<=2?['p','q']:['p','q','r'];
  if(t>=3&&Math.random()<.45){   /* สูตรเป็นเท็จ/จริง → หาค่าตัวแปรที่เป็นไปได้กรณีเดียว */
    for(let g=0;g<60;g++){const e=lgRand(vs,t>=5?3:2),val=Math.random()<.6?false:true,all=LG.rows(LG.allVars(e)),hit=all.filter(m=>LG.ev(e,m)===val);
      if(hit.length!==1||LG.allVars(e).length!==vs.length)continue;const m=hit[0],ans=LG.mrow(m);
      const dist=shuffle(all.filter(x=>x!==m)).map(LG.mrow);
      return lgMC(`ถ้า ${LG.show(e)} มีค่าความจริงเป็น${LG.TH(val)} ข้อใดถูกต้อง`,ans,dist,[
        [`หาว่ากรณีไหนทำให้ ${LG.show(e)} เป็น${LG.TH(val)}: มีกรณีเดียวคือ ${ans}`,'ไล่จากตัวดำเนินการหลักออกมา'],
        [`ตรวจ: ${LG.sub(e,m)} = ${LG.TF(val)}`,'แทนค่ากลับ'],
        [LG.RULE[e[0]]||'~ กลับค่าความจริง','หลักของตัวดำเนินการหลัก']])}
    return null;
  }
  const m={};vs.forEach(v=>m[v]=Math.random()<.5);if(vs.every(v=>m[v])||vs.every(v=>!m[v]))m[rnd(vs)]=!m[vs[0]];
  const want=Math.random()<.5,dep=t<=1?1:t<=3?2:3;
  const pool=[];for(let g=0;g<80;g++){const e=t<=1?[rnd(LG_OPS),lgLit(vs[0]),lgLit(vs[1])]:lgRand(vs,dep);if(e[0]!=='v'&&e[0]!=='~')pool.push(e)}
  const right=lgPick(pool,1,e=>LG.ev(e,m)===want),wrong=lgPick(pool,3,e=>LG.ev(e,m)!==want&&(!right[0]||LG.show(e)!==LG.show(right[0])));
  if(right.length<1||wrong.length<3)return null;
  const given=vs.map(v=>`${v} เป็น${LG.TH(m[v])}`).join(' ');
  const q=mkMCtext(`กำหนดให้ ${given}\nข้อใดมีค่าความจริงเป็น${LG.TH(want)}`,LG.show(right[0]),wrong.map(e=>LG.show(e)),
    [...[right[0],...wrong].map(e=>[`${LG.show(e)} : แทนค่า ${LG.sub(e,m)} = ${LG.TF(LG.ev(e,m))}`,e===right[0]?'คำตอบ':'']),
     ['จำ: '+[...new Set([right[0],...wrong].map(e=>e[0]==='~'?e[1][0]:e[0]).filter(o=>LG.RULE[o]))].map(o=>LG.RULE[o]).join(' · '),'หลักค่าความจริง']]);
  return q;
}

/* 2) สมมูล / นิเสธ (สัญลักษณ์ หรือ ประโยคภาษาไทย) */
const LG_EQUIV=[   /* [ชื่อกฎ, เปลี่ยนรูป] */
  ['p → q ≡ ~p ∨ q',e=>e[0]==='→'?['∨',LG.N(e[1]),e[2]]:null],
  ['p → q ≡ ~q → ~p (แย้งสลับที่)',e=>e[0]==='→'?['→',LG.N(e[2]),LG.N(e[1])]:null],
  ['p ∨ q ≡ ~p → q',e=>e[0]==='∨'?['→',LG.N(e[1]),e[2]]:null],
  ['p ∧ q ≡ ~(p → ~q)',e=>e[0]==='∧'?['~',['→',e[1],LG.N(e[2])]]:null],
  ['p ∧ q ≡ ~(~p ∨ ~q) (เดอมอร์แกน)',e=>e[0]==='∧'?['~',['∨',LG.N(e[1]),LG.N(e[2])]]:null],
  ['p ∨ q ≡ ~(~p ∧ ~q) (เดอมอร์แกน)',e=>e[0]==='∨'?['~',['∧',LG.N(e[1]),LG.N(e[2])]]:null],
  ['p ↔ q ≡ (p → q) ∧ (q → p)',e=>e[0]==='↔'?['∧',['→',e[1],e[2]],['→',e[2],e[1]]]:null],
  ['p ↔ q ≡ ~p ↔ ~q',e=>e[0]==='↔'?['↔',LG.N(e[1]),LG.N(e[2])]:null],
];
function lgTraps(e){   /* ตัวลวงที่คนชอบตอบผิด + สุ่มดัดแปลง */
  const [o,a,b]=e,out=[];
  if(o==='→')out.push(['→',b,a],['→',LG.N(a),LG.N(b)],['∨',a,LG.N(b)],['∧',LG.N(a),b],['∨',LG.N(a),LG.N(b)],['→',a,LG.N(b)],['∧',a,LG.N(b)]);
  if(o==='∧'||o==='∨'){const p=o==='∧'?'∨':'∧';out.push([p,a,b],[o,LG.N(a),LG.N(b)],[p,LG.N(a),LG.N(b)],['→',a,b],['→',LG.N(a),b],[o,LG.N(a),b])}
  if(o==='↔')out.push(['→',a,b],['↔',a,LG.N(b)],['∧',a,b],['∨',['∧',a,b],['∧',LG.N(a),b]]);
  out.push(['~',e],[o==='→'?'↔':'→',a,b]);return out;
}
function lgEquiv(t){
  const set=rnd(LG_ATOMS),A={p:set[0],q:set[1],r:set[2]},isNeg=Math.random()<.5,text=t<=3?Math.random()<.6:Math.random()<.3;
  const ops=t<=1?['→','∧','∨']:LG_OPS,o=rnd(text?ops.filter(x=>x!=='↔'||t>=3):ops);
  let a=LG.V('p'),b=LG.V('q');if(t>=3&&Math.random()<.4)b=LG.N(b);if(t>=4&&!text&&Math.random()<.5)a=['∧',LG.V('p'),LG.V('r')];
  const e=[o,a,b],target=isNeg?LG.neg(e):e;
  let ans,rule;
  if(isNeg){ans=target;rule=o==='→'?'~(p → q) ≡ p ∧ ~q':o==='∧'?'~(p ∧ q) ≡ ~p ∨ ~q (เดอมอร์แกน)':o==='∨'?'~(p ∨ q) ≡ ~p ∧ ~q (เดอมอร์แกน)':'~(p ↔ q) ≡ p ↔ ~q'}
  else{const rs=shuffle(LG_EQUIV.filter(r=>r[1](e)));if(!rs.length)return null;rule=rs[0][0];ans=rs[0][1](e)}
  if(text&&!lgText(ans,A))return null;
  const fmt=x=>text?lgText(x,A):LG.show(x);
  const traps=lgPick([...lgTraps(e),...(isNeg?[e,['~',a],LG.neg(a)?[o,LG.neg(a),LG.neg(b)]:null].filter(Boolean):[]),...Array.from({length:30},()=>lgRand(LG.allVars(e),2))],12,
    x=>!LG.eq(x,target)&&LG.allVars(x).length===LG.allVars(e).length&&(!text||!!lgText(x,A)));
  const dist=[...new Set(traps.map(fmt))].filter(s=>s!==fmt(ans));if(dist.length<3)return null;
  const src=text?`"${lgText(e,A)}"`:LG.show(e);
  const stem=isNeg?(text?`ข้อใดเป็นนิเสธของข้อความ ${src}`:`ข้อใดเป็นนิเสธของ ${src}`):(text?`ข้อความ ${src} สมมูลกับข้อใด`:`ข้อใดสมมูลกับ ${src}`);
  const pick=dist.slice(0,3),wrongTr=traps.find(x=>fmt(x)===pick[0]),dr=wrongTr&&LG.diffRow(wrongTr,target);
  const steps=[[`ใช้กฎ ${rule}`,isNeg?'นิเสธ':'รูปแบบที่สมมูลกัน'],
    [`${isNeg?'นิเสธของ ':''}${text?src:LG.show(e)} ${isNeg?'คือ':'≡'} ${fmt(ans)}`,'คำตอบ'],
    ...(text?[[`เขียนเป็นสัญลักษณ์: p = ${A.p[0]}, q = ${A.q[0]} → ${isNeg?'~('+LG.show(e)+') ≡ ':LG.show(e)+' ≡ '}${LG.show(ans)}`,'แปลงเป็นสัญลักษณ์']]:[]),
    ...(dr?[[`ตัวลวง "${pick[0]}" ใช้ไม่ได้: เมื่อ ${LG.mrow(dr)} ค่าความจริงไม่ตรงกับ${isNeg?'นิเสธ':'โจทย์'}`,'ตรวจด้วยตารางค่าความจริง']]:[])];
  return mkMCtext(stem,fmt(ans),pick,steps);
}

/* 3) สัจนิรันดร์ */
const LG_TAUT=[
  e=>['∨',e.p,LG.N(e.p)],e=>['→',['∧',e.p,e.q],e.p],e=>['→',e.p,['∨',e.p,e.q]],
  e=>['→',['∧',['→',e.p,e.q],e.p],e.q],e=>['→',['∧',['→',e.p,e.q],LG.N(e.q)],LG.N(e.p)],
  e=>['→',['∧',['→',e.p,e.q],['→',e.q,e.r]],['→',e.p,e.r]],e=>['↔',['→',e.p,e.q],['→',LG.N(e.q),LG.N(e.p)]],
  e=>['→',['∧',['∨',e.p,e.q],LG.N(e.p)],e.q],e=>['↔',['~',['∧',e.p,e.q]],['∨',LG.N(e.p),LG.N(e.q)]],
  e=>['↔',['→',e.p,e.q],['∨',LG.N(e.p),e.q]],e=>['~',['∧',e.p,LG.N(e.p)]],
];
const LG_NOTT=[   /* รูปที่คนชอบเข้าใจผิดว่าเป็นสัจนิรันดร์ */
  e=>['→',['∧',['→',e.p,e.q],e.q],e.p],e=>['→',['∧',['→',e.p,e.q],LG.N(e.p)],LG.N(e.q)],e=>['→',e.p,['∧',e.p,e.q]],
  e=>['↔',['→',e.p,e.q],['→',e.q,e.p]],e=>['→',['∨',e.p,e.q],e.p],e=>['↔',['~',['∧',e.p,e.q]],['∧',LG.N(e.p),LG.N(e.q)]],
  e=>['→',['→',e.p,e.q],['→',LG.N(e.p),LG.N(e.q)]],e=>['∧',e.p,LG.N(e.p)],e=>['↔',['→',e.p,e.q],['∨',e.p,LG.N(e.q)]],
  e=>['→',['∧',['∨',e.p,e.q],e.p],LG.N(e.q)],
];
function lgTaut(t){
  const nm=shuffle(['p','q','r']),E={p:LG.V(nm[0]),q:LG.V(nm[1]),r:LG.V(nm[2])};
  if(t>=4&&Math.random()<.4)E.q=LG.N(E.q);
  const askNot=Math.random()<.3,T=shuffle(LG_TAUT.map(f=>f(E))).filter(LG.taut),F=shuffle(LG_NOTT.map(f=>f(E))).filter(x=>!LG.taut(x));
  const easy=x=>LG.allVars(x).length<=(t<=2?2:3);
  const ans=(askNot?F:T).filter(easy)[0],dist=(askNot?T:F).filter(easy).slice(0,3);if(!ans||dist.length<3)return null;
  const fr=askNot?LG.rows(LG.allVars(ans)).find(m=>!LG.ev(ans,m)):null;
  const steps=askNot?[[`${LG.show(ans)} เป็นเท็จได้เมื่อ ${LG.mrow(fr)}: ${LG.sub(ans,fr)} = F`,'หากรณีที่ทำให้เป็นเท็จ'],['ข้ออื่นเป็นจริงทุกกรณี (สัจนิรันดร์)','ตรวจตารางค่าความจริง']]
    :[[`ลองให้ ${LG.show(ans)} เป็นเท็จ: ต้องหาค่าตัวแปรที่ทำให้เป็นเท็จ แต่หาไม่ได้ ทุกกรณีเป็นจริง`,'วิธีสมมติให้เป็นเท็จ'],
      ...dist.slice(0,3).map(x=>{const m=LG.rows(LG.allVars(x)).find(r=>!LG.ev(x,r));return [`${LG.show(x)} เป็นเท็จเมื่อ ${LG.mrow(m)}`,'จึงไม่ใช่สัจนิรันดร์']})];
  return mkMCtext(askNot?'ข้อใดไม่เป็นสัจนิรันดร์':'ข้อใดเป็นสัจนิรันดร์',LG.show(ans),dist.map(x=>LG.show(x)),steps);
}

/* 4) ประโยคเปิดและตัวบ่งปริมาณ */
const LG_PRED=[
  k=>({s:`x > ${k}`,f:x=>x>k}),k=>({s:`x < ${k}`,f:x=>x<k}),k=>({s:k?`x ${k<0?'-':'+'} ${Math.abs(k)} > 0`:'x > 0',f:x=>x+k>0}),k=>({s:`x² > ${Math.abs(k)}`,f:x=>x*x>Math.abs(k)}),
  ()=>({s:'x² = x',f:x=>x*x===x}),()=>({s:'x เป็นจำนวนคู่',f:x=>x%2===0}),()=>({s:'x² ≥ 0',f:x=>x*x>=0}),k=>({s:`x ≤ ${k}`,f:x=>x<=k}),
  ()=>({s:'x + 1 > x',f:()=>true}),()=>({s:'x² + 1 = 0',f:()=>false}),k=>({s:`|x| < ${Math.abs(k)+1}`,f:x=>Math.abs(x)<Math.abs(k)+1}),
];
const LG_QTEXT=[   /* [ประโยค ∀, นิเสธที่ถูก, ตัวลวง...] */
  ['นักเรียนทุกคนชอบคณิตศาสตร์','มีนักเรียนบางคนไม่ชอบคณิตศาสตร์','นักเรียนทุกคนไม่ชอบคณิตศาสตร์','มีนักเรียนบางคนชอบคณิตศาสตร์','ไม่มีนักเรียนคนใดชอบคณิตศาสตร์'],
  ['พนักงานทุกคนมาทำงานตรงเวลา','มีพนักงานบางคนมาทำงานไม่ตรงเวลา','พนักงานทุกคนมาทำงานไม่ตรงเวลา','มีพนักงานบางคนมาทำงานตรงเวลา','ไม่มีพนักงานคนใดมาทำงานตรงเวลา'],
  ['มีนกบางตัวบินไม่ได้','นกทุกตัวบินได้','นกทุกตัวบินไม่ได้','มีนกบางตัวบินได้','ไม่มีนกตัวใดบินได้'],
  ['มีคนไทยบางคนไม่กินเผ็ด','คนไทยทุกคนกินเผ็ด','คนไทยทุกคนไม่กินเผ็ด','มีคนไทยบางคนกินเผ็ด','ไม่มีคนไทยคนใดกินเผ็ด'],
  ['ลูกค้าทุกคนที่กู้เงินต้องมีผู้ค้ำประกัน','มีลูกค้าบางคนที่กู้เงินแต่ไม่มีผู้ค้ำประกัน','ลูกค้าทุกคนที่กู้เงินไม่ต้องมีผู้ค้ำประกัน','มีลูกค้าบางคนที่ไม่กู้เงินและไม่มีผู้ค้ำประกัน','ลูกค้าที่ไม่กู้เงินทุกคนไม่ต้องมีผู้ค้ำประกัน'],
  ['ผลไม้ทุกชนิดมีวิตามินซี','มีผลไม้บางชนิดไม่มีวิตามินซี','ผลไม้ทุกชนิดไม่มีวิตามินซี','มีผลไม้บางชนิดมีวิตามินซี','ไม่มีผลไม้ชนิดใดมีวิตามินซี'],
];
const LG_QSYM=[   /* [ประโยค, นิเสธที่ถูก, ตัวลวง..., กฎ] */
  ['∀x[P(x)]','∃x[~P(x)]','∀x[~P(x)]','∃x[P(x)]','~∃x[~P(x)]','~∀x[P(x)] ≡ ∃x[~P(x)]'],
  ['∃x[P(x)]','∀x[~P(x)]','∃x[~P(x)]','∀x[P(x)]','~∀x[~P(x)]','~∃x[P(x)] ≡ ∀x[~P(x)]'],
  ['∀x[P(x) → Q(x)]','∃x[P(x) ∧ ~Q(x)]','∃x[P(x) → ~Q(x)]','∀x[P(x) ∧ ~Q(x)]','∃x[~P(x) → ~Q(x)]','~∀x[P(x) → Q(x)] ≡ ∃x[~(P(x) → Q(x))] ≡ ∃x[P(x) ∧ ~Q(x)]'],
  ['∃x[P(x) ∧ Q(x)]','∀x[~P(x) ∨ ~Q(x)]','∀x[~P(x) ∧ ~Q(x)]','∃x[~P(x) ∨ ~Q(x)]','∃x[~P(x) ∧ ~Q(x)]','~∃x[P(x) ∧ Q(x)] ≡ ∀x[~(P(x) ∧ Q(x))] ≡ ∀x[~P(x) ∨ ~Q(x)]'],
  ['∀x[P(x) ∨ Q(x)]','∃x[~P(x) ∧ ~Q(x)]','∃x[~P(x) ∨ ~Q(x)]','∀x[~P(x) ∧ ~Q(x)]','∃x[P(x) ∧ Q(x)]','~∀x[P(x) ∨ Q(x)] ≡ ∃x[~P(x) ∧ ~Q(x)]'],
  ['∃x[P(x) → Q(x)]','∀x[P(x) ∧ ~Q(x)]','∀x[P(x) → ~Q(x)]','∃x[P(x) ∧ ~Q(x)]','∀x[~P(x) → Q(x)]','~∃x[P(x) → Q(x)] ≡ ∀x[~(P(x) → Q(x))] ≡ ∀x[P(x) ∧ ~Q(x)]'],
];
function lgQuant(t){
  const kind=t<=2?rnd(['val','val','text']):rnd(['val','text','sym']);
  if(kind==='text'){const r=rnd(LG_QTEXT),isAll=!/^มี/.test(r[0]);
    return mkMCtext(`ข้อใดเป็นนิเสธของข้อความ "${r[0]}"`,r[1],r.slice(2,5),[
      [isAll?'นิเสธของ "ทุก…" คือ "มีบาง…ที่ไม่…" (∀x[P(x)] → ∃x[~P(x)])':'นิเสธของ "มีบาง…" คือ "ทุก…ไม่…" (∃x[P(x)] → ∀x[~P(x)])','เปลี่ยนตัวบ่งปริมาณ แล้วนิเสธข้างใน'],
      [`จึงได้ "${r[1]}"`,'คำตอบ'],['ระวัง: "ทุกคนไม่…" ไม่ใช่นิเสธของ "ทุกคน…" เพราะแค่มีบางคนไม่… ก็ทำให้ประโยคเดิมเป็นเท็จแล้ว','ตัวลวงที่พบบ่อย']])}
  if(kind==='sym'){const r=rnd(LG_QSYM);
    return mkMCtext(`ข้อใดเป็นนิเสธของ ${r[0]}`,r[1],r.slice(2,5),[[`ใช้กฎ ${r[5]}`,'นิเสธของตัวบ่งปริมาณ: ∀ ↔ ∃ แล้วนิเสธข้างใน'],[`คำตอบคือ ${r[1]}`,'คำตอบ']])}
  const U=rnd(t<=2?[[1,2,3,4,5],[0,1,2,3],[-1,0,1,2]]:[[-2,-1,0,1,2],[-3,-1,0,1,3],[-2,-1,1,2],[0,1,2,3,4,5]]);
  const want=Math.random()<.6;
  for(let g=0;g<60;g++){
    const cands=Array.from({length:14},()=>{const P=rnd(LG_PRED)(rnd(U)),Q=rnd(['∀','∃']);const val=Q==='∀'?U.every(P.f):U.some(P.f);
      const wit=Q==='∀'?U.find(x=>!P.f(x)):U.find(P.f);return {s:`${Q}x[${P.s}]`,val,Q,P,wit}});
    const uniq=[...new Map(cands.map(c=>[c.s,c])).values()];
    const right=uniq.filter(c=>c.val===want),wrong=uniq.filter(c=>c.val!==want);if(!right.length||wrong.length<3)continue;
    const r=right[0],ws=wrong.slice(0,3),ps=(s,w)=>s.replace(/x/g,w<0?`(${w})`:String(w)),why=c=>c.Q==='∀'?(c.val?`ทุกค่าใน U ทำให้ ${c.P.s} เป็นจริง`:`x = ${c.wit} ทำให้ ${ps(c.P.s,c.wit)} เป็นเท็จ`)
      :(c.val?`x = ${c.wit} ทำให้ ${ps(c.P.s,c.wit)} เป็นจริง`:`ไม่มีค่าใดใน U ทำให้ ${c.P.s} เป็นจริง`);
    return mkMCtext(`กำหนดเอกภพสัมพัทธ์ U = {${U.join(', ')}}\nข้อใดมีค่าความจริงเป็น${LG.TH(want)}`,r.s,ws.map(c=>c.s),[
      ['∀x[P(x)] จริงเมื่อทุกค่าใน U ทำให้ P(x) จริง · ∃x[P(x)] จริงเมื่อมีอย่างน้อยหนึ่งค่า','หลักตัวบ่งปริมาณ'],
      ...[r,...ws].map(c=>[`${c.s} เป็น${LG.TH(c.val)}: ${why(c)}`,c===r?'คำตอบ':''])]);
  }
  return null;
}

/* 5) การอ้างเหตุผล: เหตุ → ผลที่สรุปได้แน่นอน (ตรวจด้วยตารางค่าความจริง) */
const LG_ARG=[   /* [ชื่อ, เหตุ(สูตร), คำอธิบาย] */
  ['MP',()=>LG.V('q'),()=>[['→',LG.V('p'),LG.V('q')],LG.V('p')],'ถ้า p แล้ว q และ p จริง → q จริงแน่นอน (Modus Ponens)'],
  ['MT',()=>['~',LG.V('p')],()=>[['→',LG.V('p'),LG.V('q')],['~',LG.V('q')]],'ถ้า p แล้ว q แต่ q ไม่เกิด → p ไม่เกิดแน่นอน (Modus Tollens)'],
  ['DS',()=>LG.V('q'),()=>[['∨',LG.V('p'),LG.V('q')],['~',LG.V('p')]],'p หรือ q อย่างน้อยหนึ่งอย่าง เมื่อ p ไม่จริง → q ต้องจริง'],
  ['AC',()=>null,()=>[['→',LG.V('p'),LG.V('q')],LG.V('q')],'ถ้า p แล้ว q แต่ q เกิดได้จากเหตุอื่น จึงสรุปว่า p จริงไม่ได้ (ผิดแบบยืนยันผล)'],
  ['DA',()=>null,()=>[['→',LG.V('p'),LG.V('q')],['~',LG.V('p')]],'ถ้า p แล้ว q แต่ p ไม่เกิด ไม่ได้บอกว่า q จะไม่เกิด (ผิดแบบปฏิเสธเหตุ)'],
  ['HS',()=>LG.V('r'),()=>[['→',LG.V('p'),LG.V('q')],['→',LG.V('q'),LG.V('r')],LG.V('p')],'ถ้า p แล้ว q, ถ้า q แล้ว r (ส่งต่อกันเป็นทอด) และ p จริง → r จริง'],
  ['HT',()=>['~',LG.V('p')],()=>[['→',LG.V('p'),LG.V('q')],['→',LG.V('q'),LG.V('r')],['~',LG.V('r')]],'ถ้า p แล้ว q แล้ว r เป็นทอด แต่ r ไม่เกิด → p ไม่เกิดแน่นอน'],
  ['CH',()=>['→',LG.V('p'),LG.V('r')],()=>[['→',LG.V('p'),LG.V('q')],['→',LG.V('q'),LG.V('r')]],'ถ้า p แล้ว q และถ้า q แล้ว r → ถ้า p แล้ว r (ตรรกบทแบบส่งต่อ)'],
];
function lgArgue(t){
  const forms=t<=1?['MP','MT','DS','AC']:t<=2?['MP','MT','DS','AC','DA','CH']:['MT','DS','AC','DA','HS','HT','CH'];
  const F=LG_ARG.find(x=>x[0]===rnd(forms)),goal=F[1](),prem=F[2](),set=rnd(LG_ATOMS),A={p:set[0],q:set[1],r:set[2]};
  const text=t<=3||Math.random()<.5,fmt=x=>text?lgText(x,A):LG.show(x);
  const vs=LG.allVars(...prem),rows=LG.rows(vs).filter(m=>prem.every(e=>LG.ev(e,m)));
  const valid=c=>rows.every(m=>LG.ev(c,m));
  const cands=[...vs.flatMap(v=>[LG.V(v),['~',LG.V(v)]]),...(F[0]==='CH'?[['→',LG.V('p'),LG.V('r')],['→',LG.V('r'),LG.V('p')],['→',['~',LG.V('p')],['~',LG.V('r')]]]:[])];
  if(goal&&!valid(goal))return null;   /* กันพลาด: ผลที่ตั้งใจต้องสมเหตุสมผลจริง */
  if(!goal&&cands.some(c=>valid(c)&&!prem.some(e=>LG.show(e)===LG.show(c))))return null;
  const bad=shuffle(cands.filter(c=>!valid(c)));
  const NONE='สรุปแน่นอนไม่ได้';
  const ans=goal?fmt(goal):NONE;
  const dist=[...new Set([...(ans===NONE?[]:[NONE]),...bad.map(fmt)])].filter(x=>x&&x!==ans);if(dist.length<3)return null;
  const premTxt=prem.map((e,i)=>`${i+1}. ${fmt(e)}`).join('\n');
  return mkMCtext(`เหตุ:\n${premTxt}\nข้อใดเป็นผลที่สรุปได้อย่างสมเหตุสมผล`,ans,dist.slice(0,3),[
    ...(text?[[`ให้ p = ${A.p[0]}, q = ${A.q[0]}${vs.includes('r')?`, r = ${A.r[0]}`:''} → เหตุคือ ${prem.map(e=>LG.show(e)).join(' , ')}`,'แปลงเป็นสัญลักษณ์']]:[]),
    [F[3],'รูปแบบการอ้างเหตุผล'],
    [ans===NONE?'กรณีที่เหตุทุกข้อเป็นจริงมีมากกว่าหนึ่งแบบ ผลที่ถามจึงจริงบ้างเท็จบ้าง สรุปแน่นอนไม่ได้':`ทุกกรณีที่เหตุเป็นจริงทั้งหมด "${ans}" เป็นจริงเสมอ จึงสมเหตุสมผล`,'ตรวจด้วยตารางค่าความจริง']]);
}

/* 6) ใครพูดจริง ใครพูดเท็จ (คนพูดจริงพูดจริงเสมอ คนพูดเท็จพูดเท็จเสมอ) */
function lgLiar(t){
  const nm=shuffle(['สมชาย','นิดา','มานะ','สุดา','วิชัย','ปิยะ','อรุณ','กานดา']).slice(0,t<=2?2:3),n=nm.length;
  const say=(i)=>{const o=[...Array(n).keys()].filter(j=>j!==i),j=rnd(o),k=o.find(x=>x!==j);
    const L=[[`${nm[j]}พูดเท็จ`,a=>!a[j]],[`${nm[j]}พูดจริง`,a=>a[j]],[`ฉันกับ${nm[j]}พูดจริงทั้งคู่`,a=>a[i]&&a[j]],[`ฉันกับ${nm[j]}มีคนพูดเท็จอย่างน้อยหนึ่งคน`,a=>!a[i]||!a[j]],
      [`ฉันกับ${nm[j]}พูดจริงหรือเท็จเหมือนกัน`,a=>a[i]===a[j]],[`ฉันกับ${nm[j]}คนหนึ่งพูดจริง อีกคนพูดเท็จ`,a=>a[i]!==a[j]]];
    if(n>2)L.push([`${nm[j]}กับ${nm[k]}พูดเท็จทั้งคู่`,a=>!a[j]&&!a[k]],[`ในพวกเราสามคน มีคนพูดจริงคนเดียว`,a=>a.filter(Boolean).length===1],
      [`ในพวกเราสามคน มีคนพูดเท็จอย่างน้อยสองคน`,a=>a.filter(x=>!x).length>=2],[`${nm[j]}หรือ${nm[k]} มีอย่างน้อยหนึ่งคนพูดจริง`,a=>a[j]||a[k]]);
    return rnd(L)};
  const all=[];for(let k=0;k<1<<n;k++)all.push([...Array(n).keys()].map(i=>!!(k>>i&1)));
  const desc=a=>{const tr=nm.filter((_,i)=>a[i]);return !tr.length?'ไม่มีใครพูดจริงเลย':tr.length===n?'พูดจริงทุกคน':tr.length===1?`${tr[0]}คนเดียว`:tr.join('และ')};
  const cs=a=>{const d=desc(a);return d==='ไม่มีใครพูดจริงเลย'?'ทุกคนพูดเท็จ':d==='พูดจริงทุกคน'?'ทุกคนพูดจริง':'คนพูดจริงคือ '+d};
  for(let g=0;g<200;g++){
    const S=nm.map((_,i)=>say(i)),ok=all.filter(a=>a.every((v,i)=>v===S[i][1](a)));
    if(ok.length!==1)continue;const sol=ok[0];
    if(/สามคน/.test(S.map(s=>s[0]).join(''))&&t<4&&Math.random()<.5)continue;
    const others=all.filter(a=>a!==sol),dist=shuffle(others).map(desc);
    const stmt=nm.map((x,i)=>`${x}พูดว่า "${S[i][0]}"`).join('\n');
    const bad=others.slice(0,n===2?3:4).map(a=>{const i=a.findIndex((v,i)=>v!==S[i][1](a));return [`ถ้า${cs(a)} → คำพูดของ${nm[i]}${a[i]?'ต้องจริง แต่กลายเป็นเท็จ':'ต้องเท็จ แต่กลายเป็นจริง'} ขัดแย้ง`,'ลองทีละกรณี']});
    return mkMCtext(`มี ${n} คน แต่ละคนพูดจริงเสมอหรือพูดเท็จเสมอ\n${stmt}\nใครพูดจริง`,desc(sol),dist,[
      ['คนพูดจริง: สิ่งที่พูดต้องจริง · คนพูดเท็จ: สิ่งที่พูดต้องเท็จ → ลองสมมติทีละกรณีแล้วดูว่าขัดแย้งไหม','วิธีคิด'],
      ...bad,[`ถ้า${cs(sol)} → ทุกคำพูดตรงกับสถานะของแต่ละคน ไม่ขัดแย้ง (มีกรณีเดียว)`,'คำตอบ']]);
  }
  return null;
}

const LG_KINDS=[[lgTruth,'ค่าความจริง'],[lgEquiv,'สมมูลและนิเสธ'],[lgTaut,'สัจนิรันดร์'],[lgQuant,'ตัวบ่งปริมาณ'],[lgArgue,'การอ้างเหตุผล'],[lgLiar,'ใครพูดจริงใครพูดเท็จ']];
function genLogic1(t){
  const w=t<=1?[3,2,0,1,3,2]:t<=2?[3,3,1,2,3,2]:[2,3,2,2,3,2],tot=w.reduce((a,b)=>a+b,0);
  for(let g=0;g<30;g++){let r=Math.random()*tot,i=0;while(r>=w[i]){r-=w[i];i++}
    let q=null;try{q=LG_KINDS[i][0](t)}catch(e){q=null}
    if(q&&q.choices.length===4&&new Set(q.choices).size===4&&q.answer>=0){q.topic=LG_KINDS[i][1];return q}}
  return null;
}
function genLogic(level,n){return many(()=>genLogic1(level),n)}
/* วิชา "ตรรกศาสตร์" ที่แอดมินเพิ่มเอง (id สุ่ม): ผูกตัวสร้างนี้ตามชื่อ (core.js rebuildSubjects เรียกด้วย) */
function attachLogicGen(){for(const s of SUBJ)if(s.group==='gen'&&/^ตรรกศาสตร์/.test(String(s.name).trim())&&s.id!=='logic'){LOCAL[s.id]=genLogic;s.ai=false;s.calcGen=true;s.desc=s.desc&&s.desc!=='ตรรกศาสตร์'?s.desc:'ประพจน์และค่าความจริง สมมูล/นิเสธ สัจนิรันดร์ ตัวบ่งปริมาณ การอ้างเหตุผล และโจทย์ใครพูดจริงใครพูดเท็จ · ระบบสร้างโจทย์เอง เฉลยคำนวณด้วยตารางค่าความจริง'}}
if(typeof SUBJ!=='undefined'&&SUBJ.length)attachLogicGen();
