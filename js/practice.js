/* practice.js — หน้าทำข้อสอบ สอบจริง (Mock) กันโกง ประวัติสอบ */
/* ---------- round ---------- */
function subj(){if(SUBJ_REDIRECT[P.subject])P.subject=SUBJ_REDIRECT[P.subject];return subjById(P.subject)||SUBJ[0]}
/* ---------- เตรียมชุดถัดไปไว้ล่วงหน้า ----------
   ระหว่างทำข้อสอบชุดนี้ ระบบสร้างชุดถัดไป (วิชา ระดับ จำนวนข้อเดียวกัน) ไว้เบื้องหลัง กด สร้างโจทย์ชุดใหม่ แล้วได้ทันที
   ทำเฉพาะวิชาที่ต้องใช้ AI · เปลี่ยนวิชา/ระดับ/จำนวนข้อ ชุดที่เตรียมไว้จะไม่ถูกใช้ */
let PREFETCH=null;
const pfKey=(s,level,n)=>`${s.id}|${level}|${n}`;
function prefetchNext(){
  const s=subj();if(!activeAI()||!R||R.subject!==s.id||(!s.ai&&!cardMixCount(s,P.count)))return;
  const key=pfKey(s,lvOf(s.id),P.count);if(PREFETCH&&PREFETCH.key===key)return;
  const ctl=new AbortController(),pf={key,ctl,items:null,err:null};
  pf.p=makeItems(s,lvOf(s.id),P.count,{signal:ctl.signal,weak:(P.weak[s.id]||[]).slice(-5)}).then(it=>{pf.items=it}).catch(e=>{pf.err=e});
  if(PREFETCH)PREFETCH.ctl.abort();PREFETCH=pf;
}
async function takePrefetch(s,level,n){
  const pf=PREFETCH;if(!pf||pf.key!==pfKey(s,level,n))return null;
  PREFETCH=null;await pf.p;
  return pf.items&&pf.items.length?pf.items.filter(q=>!qMastered(q)):null;
}
/* ---------- ทำต่อ: จำชุดที่ทำค้างไว้ในเครื่อง (ปิดเว็บแล้วกลับมาก็ต่อข้อเดิมได้) ---------- */
const RUN_KEY='exam-run',RUN_TTL=3*864e5;
function saveRun(){
  /* ชุดที่ยังไม่ได้ตอบสักข้อ (เช่น ชุดที่สร้างเองตอนเปิดเว็บ) ไม่ทับชุดที่ทำค้างไว้ */
  if(!R||R.status!=='play'||!R.items.length||!R.picks.some(p=>p!=null))return;
  try{localStorage.setItem(RUN_KEY,JSON.stringify({subject:R.subject,level:R.level,mode:R.mode,items:R.items,picks:R.picks,i:R.i,t0:R.t0,at:Date.now()}))}catch(e){}
}
function clearRun(){try{localStorage.removeItem(RUN_KEY)}catch(e){}}
/* ชุดที่ทำค้างของวิชานี้ (ยังมีข้อที่ไม่ได้ตอบ) → {n, next: ลำดับข้อถัดไปที่ยังไม่ตอบ} */
function runOf(id){
  let r=null;
  if(R&&R.subject===id&&R.status==='play'&&R.items.length&&R.picks.some(p=>p!=null))r=R;
  else try{const x=JSON.parse(localStorage.getItem(RUN_KEY)||'null');if(x&&x.subject===id&&Date.now()-x.at<RUN_TTL&&Array.isArray(x.items)&&x.items.length)r=x}catch(e){}
  if(!r)return null;
  const j=r.items.findIndex((_,k)=>r.picks[k]==null);
  return j<0?null:{run:r,n:r.items.length,next:j+1};
}
/* ทำต่อจากข้อแรกที่ยังไม่ตอบ · ไม่มีชุดค้าง = false (ให้เริ่มชุดใหม่) */
function resumeRun(id){
  const x=runOf(id);if(!x)return false;
  P.subject=id;save();
  if(x.run!==R){if(genCtl){genCtl.abort();genCtl=null}if(R&&R.moreCtl)R.moreCtl.abort();
    R={...x.run,picks:x.run.picks.slice(),status:'play',go:true,t0:x.run.t0||Date.now()};delete R.at}
  R.i=x.next-1;
  setView('practice');renderSide();
  return true;
}
async function start(go){
  if(genCtl){genCtl.abort();genCtl=null}
  if(R&&R.moreCtl){R.moreCtl.abort();R.moreCtl=null}
  const s=subj(),level=lvOf(s.id),n=P.count;
  R={subject:s.id,level,mode:P.mode,items:[],picks:[],i:0,status:'loading',go:go===true};
  const ai=!!activeAI(),nb=bankFor(s).length;
  /* ข้อมูลผลิตภัณฑ์โหลดตอนใช้วิชานี้ครั้งแรก */
  if(s.psc&&!PSC){const my=R;R.status='pscload';render();try{await loadPSC()}catch(e){if(R!==my)return;R.status='error';R.code=e&&e.code;R.err=errCopy(e&&e.code,'โหลดข้อมูลผลิตภัณฑ์');render();return}if(R!==my)return}
  /* calcSubj (questions.js): ใช้ตัวสร้างเสมอแม้เปิด AI */
  const calcOnly=calcSubj(s);
  if(!ai||s.scene||s.sets||s.mixOf||calcOnly||(!s.ai&&!s.psc&&!cardMixCount(s,n)&&!nb)){
    if(s.ai&&!nb){R.status='needai';render();return}
    R.items=mixAll(offlineItems(s,level,n));R.status='play';R.t0=Date.now();render();return}
  if(!R.go){R.status='idle';render();return}
  render();
  const my=R;genCtl=new AbortController();
  try{
    const pre=await takePrefetch(s,level,n);
    /* ข้อแรกขึ้นทันที: สร้าง 2 ข้อก่อนให้เริ่มทำได้เลย ที่เหลือสร้างต่อเบื้องหลัง */
    const quick=!(pre&&pre.length>=Math.ceil(n*.6))&&n>=4;
    const items=pre&&pre.length>=Math.ceil(n*.6)?pre:await makeItems(s,level,n,{fast:quick,signal:genCtl.signal,weak:(P.weak[s.id]||[]).slice(-5),onProg:d=>{const el=document.getElementById('genp');if(el)el.textContent=`ได้แล้ว ${d} จาก ${n} ข้อ`}});
    if(R!==my)return;
    if(!items.length){R.status='error';R.err='ได้โจทย์ที่ใช้ไม่ได้ ลองสร้างชุดใหม่อีกครั้ง';render();return}
    R.items=items;R.status='play';R.t0=Date.now();
    /* ชุดที่ได้ยังไม่ครบตามจำนวนที่ตั้ง (สร้างเร็ว 2 ข้อแรก หรือชุดที่เตรียมไว้ล่วงหน้าไม่ครบ) สร้างเพิ่มเบื้องหลังจนครบ */
    if(items.length<n)loadMore(my,s,level,n);
    render();
  }catch(e){
    if(R!==my)return;const code=e&&e.code;
    if(code==='cancelled')return;
    R.status=HIDE_CODES.includes(code)||code==='no_ai'?'needai':'error';
    R.err=code==='need_figs'?'วิชานี้ต้องใช้รูปโจทย์จากเอกสาร อัปโหลดเอกสารแนวข้อสอบมิติสัมพันธ์ (เลือกกลุ่มความรู้ความสามารถทั่วไป) ในคลังความรู้ก่อน AI วาดรูปโจทย์ใหม่เองไม่ได้':code==='no_vision'?'วิชานี้ต้องใช้ AI ที่ดูรูปได้ ตั้งค่า Gemini หรือ OpenAI key':code==='no_doc'?'ไม่พบเอกสารนี้ในคลังความรู้แล้ว':code==='doc_empty'?'เอกสารนี้ยังไม่มีข้อความ (น่าจะเป็นไฟล์สแกน) ไปที่คลังความรู้แล้วกด ประมวลผลด้วย AI ก่อน':errCopy(code,'สร้างโจทย์');
    render();
  }finally{if(R===my)genCtl=null}
}

/* สร้างข้อที่เหลือของชุดต่อเบื้องหลัง แล้วต่อท้ายชุดที่กำลังทำ */
async function loadMore(my,s,level,n){
  const ctl=new AbortController();my.more=true;my.target=n;my.moreCtl=ctl;
  try{
    const have=new Set(my.items.map(qKey));let waiting=false;
    /* AI อาจได้โจทย์น้อยกว่าที่ขอ หรือซ้ำกับข้อที่มีแล้ว: ลองเพิ่มสูงสุด 3 รอบจนครบ */
    for(let t=0;t<3&&my.items.length<n;t++){
      const rest=await makeItems(s,level,n-my.items.length+1,{signal:ctl.signal,weak:(P.weak[s.id]||[]).slice(-5)});
      if(R!==my)return;
      waiting=waiting||my.i>=my.items.length-1;let add=0;
      for(const q of rest)if(my.items.length<n&&!have.has(qKey(q))){have.add(qKey(q));my.items.push(q);add++}
      if(add&&VIEW==='practice'&&my.status==='play'){if(waiting){render();waiting=false}else{const m=document.getElementById('pmeta');if(m)m.textContent=`ข้อ ${my.i+1} จาก ${my.items.length}`}}
    }
    my.more=false;my.moreCtl=null;
    if(my.items.length<n)toast(`สร้างได้ ${my.items.length} จาก ${n} ข้อ (โจทย์ของวิชานี้ไม่พอ หรือ AI สร้างไม่ครบ)`,'bad');
    if(VIEW==='practice'&&my.status==='play'&&waiting)render();else{const m=document.getElementById('pmeta');if(m)m.textContent=`ข้อ ${my.i+1} จาก ${my.items.length}`}
  }catch(e){
    if(R!==my||(e&&e.code==='cancelled'))return;
    my.more=false;my.moreCtl=null;toast(`สร้างข้อที่เหลือไม่สำเร็จ ชุดนี้มี ${my.items.length} ข้อ`,'bad');if(VIEW==='practice'&&my.status==='play')render();
  }
}

/* ---------- render ---------- */
function givenHTML(x){return `<div class="given"><span class="k">ถ้า</span><span class="eq">${esc(`${c(x.k,x.X)} > ${x.H} > ${x.M} ≯ ${x.R} + ${x.S}`)} &nbsp;<span class="k">และ</span></span><span></span><span class="eq">${esc(`${x.X} = ${x.Y} > ${x.Q} > ${FR[x.k]}${x.H}`)}</span><span class="note">ทุกตัวอักษรมีค่ามากกว่าศูนย์</span></div>`}
function mergedHTML(x,hl){
  const ch=[c(x.k,x.X),c(x.k,x.Y),c(x.k,x.Q),x.H,x.M,`${x.R}+${x.S}`],ops=['=','>','>','>','≯'];
  const lo=hl?Math.min(...hl):-1,hi=hl?Math.max(...hl):-1;let h='';
  ch.forEach((v,i)=>{const cls=!hl?'':(hl.includes(i)?' hl':(i>lo&&i<hi?'':' dim'));h+=`<span class="chip${cls}">${esc(v)}</span>`;
    if(i<ops.length){const oc=!hl?'':(i>=lo&&i<hi?' hl':' dim');h+=`<span class="op${oc}">${esc(ops[i])}</span>`}});
  return `<div class="row">${h}</div>`}
function questionHTML(q){
  if(q.kind==='ineq2'){const L=q.lines;let g=`<div class="given"><span class="k">ถ้า</span>`;L.forEach((l,i)=>{g+=`${i?'<span></span>':''}<span class="eq">${esc(l)}${i<L.length-1?' &nbsp;<span class="k">และ</span>':''}</span>`});g+=`<span class="note">ทุกตัวอักษรมีค่ามากกว่าศูนย์</span></div>`;
    return g+(q.fmt==='tfu'?`<div class="ask"><div class="lab">ข้อสรุป</div><div class="st">${esc(q.text)}</div></div>`:`<div class="ask"><div class="lab">คำถาม</div><div class="st2">${esc(q.text)}</div></div>`)}
  if(q.kind==='ineq')return `${givenHTML(q.ctx)}<div class="ask"><div class="lab">ข้อสรุป</div><div class="st">${esc(q.text)}</div></div>`;
  return `${q.pool?'<p class="origtag pooltag">♻ โจทย์จากคลังกลาง (ไม่ใช้เครดิต AI)</p>':''}${q.retry?'<p class="origtag retrytag">🔁 ข้อที่เคยตอบผิด ลองตอบใหม่อีกครั้ง</p>':''}${q.orig?'<p class="origtag">ข้อสอบจริงจากคลัง</p>':''}${q.sub==='eng'&&q.engPart!=null&&typeof ENG_PARTS!=='undefined'?`<p class="origtag">Part ${q.engPart+1}: ${ENG_PARTS[q.engPart][0]} · ${ENG_PARTS[q.engPart][1]}</p>`:''}${q.fig&&!String(q.stem||'').includes(`[รูป ${q.fig}]`)?figHTML(q.fig):''}${q.svg?`<figure class="qsvgw">${q.svg}</figure>`:''}${q.viz?renderViz(q.viz):''}<div class="stem">${figText(q.stem)}</div>`;
}
function choicesHTML(q,pick,locked){
  const mc=!isTFU(q),pics=mc&&q.chSvg;
  return `<div class="choices${mc?' mc':''}${pics?' pics':''}">${q.choices.map((t,j)=>{
    let cls='ch';if(locked){if(j===q.answer)cls+=' right';else if(j===pick)cls+=' wrong'}else if(j===pick)cls+=' sel';
    return `<button class="${cls}" data-j="${j}" ${locked?'disabled':''} aria-pressed="${j===pick}">${pics?`<b>${TH[j]}</b><span class="chsvg">${q.chSvg[j]}</span>`:mc?`<b>${TH[j]}</b><span>${figText(t,'qfig chfig')}</span>`:esc(t)}</button>`}).join('')}</div>`;
}
/* ---------- วิธีคิดแบบละเอียด (โจทย์คำนวณ) ----------
   เฉลยเดิมของโจทย์คำนวณมักสั้น 2–4 ขั้น คนพื้นฐานคณิตอ่อนตามไม่ทัน → ให้ AI เขียนเฉลย 2 แบบ (ยึดคำตอบเดิม ห้ามเปลี่ยน)
   1) สูตรลัด/วิธีลัด สำหรับทำให้ทันเวลาสอบ: สูตร → แทนค่า → คิดเลข
   2) วิธีคิดแบบเห็นภาพ ไม่ต้องใช้ตัวแปร x: มองเป็นช่อง/ส่วน ทีละขั้น มีข้อสังเกตกำกับ
   ทำครั้งเดียวต่อข้อ เก็บไว้ในเครื่อง (สูงสุด 400 ข้อ) เปิดเฉลยข้อเดิมอีกครั้งไม่ต้องรอ AI */
const CALCD_KEY='exam-calc-detail4',CALCD_BUSY={},CALCD_Q={},CALCD_OPEN=new Set();
let CALCD={};try{CALCD=JSON.parse(localStorage.getItem(CALCD_KEY)||'{}')||{};['exam-calc-detail','exam-calc-detail2','exam-calc-detail3'].forEach(x=>localStorage.removeItem(x))}catch(e){CALCD={}}
function isCalcQ(q){
  if(!q||!Array.isArray(q.choices)||q.choices.length<2||q.kind==='ineq'||qPic(q))return false;
  const dig=q.choices.filter(c=>/\d/.test(String(c))).length,nums=(String(q.stem||'').match(/\d+(?:[.,]\d+)*/g)||[]).length;
  /* ตัวเลือกเป็นนิพจน์คำนวณ (เช่น 1+2+7+9 = 62 ในโจทย์ "ข้อใดไม่ถูกต้อง") ก็นับเป็นโจทย์คำนวณ แม้โจทย์จะมีตัวเลขน้อย */
  const expr=q.choices.filter(c=>/\d\s*[+\-−×÷*/x]\s*\d/.test(String(c))).length;
  return dig>=Math.ceil(q.choices.length*.75)&&(nums>=2||expr>=2);
}
/* ข้อความคณิต: {ตัวเศษ}/{ตัวส่วน} และ 12/3 แสดงเป็นเศษส่วนซ้อนบนล่าง · **คำ** เป็นตัวหนา */
function mathHTML(t){
  const fr=(a,b)=>`<span class="fr"><span>${a.trim()}</span><span>${b.trim()}</span></span>`;
  return esc(String(t||'')).replace(/\{([^{}]+)\}\s*\/\s*\{([^{}]+)\}/g,(_,a,b)=>fr(a,b)).replace(/\{([^{}]+)\}\s*\/\s*(\d+(?:\.\d+)?)/g,(_,a,b)=>fr(a,b)).replace(/(\d+(?:\.\d+)?)\s*\/\s*\{([^{}]+)\}/g,(_,a,b)=>fr(a,b)).replace(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g,(_,a,b)=>fr(a,b)).replace(/[{}]/g,'');
}
const richHTML=t=>mathHTML(t).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');
const strArr=a=>(Array.isArray(a)?a:[]).map(x=>String(x&&typeof x==='object'?x.text||x.say||'':x||'').trim()).filter(Boolean);
/* เฉลยแบบใหม่ (v4): เข้าใจก่อนสูตร — โจทย์ถามอะไร → แนวคิด → ทีละขั้นพร้อมเหตุผล → เทคนิคจากคลิป → วิธีลัด → กับดัก → ตรวจคำตอบ */
function calcdBody4(d){
  let h='';
  if(d.ask||d.given.length)h+=`<p class="ch4">🎯 โจทย์ถามอะไร</p>${d.ask?`<p style="margin:0">${richHTML(d.ask)}</p>`:''}${d.given.length?`<p class="lbl" style="margin:0">ข้อมูลที่โจทย์ให้</p><ul class="cpts">${d.given.map(x=>`<li>${richHTML(x)}</li>`).join('')}</ul>`:''}`;
  if(d.idea)h+=`<p class="ch4">💡 แนวคิด</p><p class="cidea">${richHTML(d.idea)}</p>`;
  if(d.steps.length)h+=`<p class="ch4">🧩 คิดทีละขั้น</p><ol class="csteps">${d.steps.map(s=>`<li><b>${richHTML(s.head)}</b>${s.why?`<p class="cwhy">เพราะ ${richHTML(s.why.replace(/^เพราะ\s*/,''))}</p>`:''}${s.math?`<div class="cmath">${richHTML(s.math)}</div>`:''}${s.note?`<p class="cnote">${richHTML(s.note)}</p>`:''}</li>`).join('')}</ol>`;
  const v=d.video;
  if(v&&v.vid&&v.how)h+=`<div class="cvid"><p class="ch4">🎬 เทคนิคจากคลิป${v.name?`: ${esc(v.name)}`:''}</p><p style="margin:0">${richHTML(v.how)}</p><a class="ghost" href="${esc(typeof ytAt==='function'?ytAt(v.vid,v.t):'https://www.youtube.com/watch?v='+v.vid)}" target="_blank" rel="noopener">▶ ดูผู้สอนอธิบาย${v.t!=null&&typeof fmtT==='function'?` (นาที ${fmtT(v.t)})`:''}</a></div>`;
  const sc=d.short;
  if(sc&&sc.formula){
    h+=`<p class="ch4">⚡ ${esc(sc.name||'วิธีลัดตอนสอบ')}</p><div class="fmla"><div>${richHTML(sc.formula)}</div></div>`;
    if(sc.given.length)h+=`<ul class="cpts">${sc.given.map(x=>`<li>${richHTML(x)}</li>`).join('')}</ul>`;
    if(sc.calc.length)h+=`<div class="fmla">${sc.calc.map(x=>`<div>${richHTML(x)}</div>`).join('')}</div>`;
    if(sc.when)h+=`<p class="cnote">ใช้ได้เมื่อ: ${richHTML(sc.when)}</p>`;
  }
  if(d.trap)h+=`<p class="ctrap">⚠️ <b>ระวัง:</b> ${richHTML(d.trap)}</p>`;
  if(d.check)h+=`<p class="ccheck">✅ <b>ตรวจคำตอบ:</b> ${richHTML(d.check)}</p>`;
  if(d.tip)h+=`<p class="src" style="margin:0">💡 ${richHTML(d.tip)}</p>`;
  return h;
}
function calcdBody(d,k){
  if(d&&d.v===4)return calcdBody4(d);
  let h='';const sc=d.short;
  if(sc&&sc.formula){
    h+=`<p class="ch4">⚡ ${esc(sc.name||'สูตรลัด')}</p><div class="fmla"><div>${richHTML(sc.formula)}</div></div>`;
    if(sc.given.length)h+=`<p class="lbl" style="margin:0">วิธีแทนค่าจากโจทย์</p><ul class="cpts">${sc.given.map(x=>`<li>${richHTML(x)}</li>`).join('')}</ul>`;
    if(sc.calc.length)h+=`<div class="fmla">${sc.calc.map(x=>`<div>${richHTML(x)}</div>`).join('')}</div>`;
    if(sc.when)h+=`<p class="cnote">ใช้ได้เมื่อ: ${richHTML(sc.when)}</p>`;
  }
  /* แสดงสูตรลัดก่อน วิธีคิดแบบอื่นซ่อนไว้ กดปุ่ม "อธิบายเพิ่มเติม" จึงแสดง (ไม่มีสูตรลัด = แสดงวิธีคิดเลย) */
  const more=!!(sc&&sc.formula),open=!more||CALCD_OPEN.has(k);
  let m='';const v=d.vis;
  if(v&&v.steps.length){
    m+=`<p class="ch4">🧩 ${esc(v.title||'วิธีคิดแบบเห็นภาพ')}</p>${v.intro?`<p style="margin:0">${richHTML(v.intro)}</p>`:''}
      <ol class="csteps">${v.steps.map(s=>`<li><b>${richHTML(s.head)}</b>${s.points.length?`<ul class="cpts">${s.points.map(x=>`<li>${richHTML(x)}</li>`).join('')}</ul>`:''}${s.math?`<div class="cmath">${richHTML(s.math)}</div>`:''}${s.note?`<p class="cnote">${richHTML(s.note)}</p>`:''}</li>`).join('')}</ol>`;
  }
  if(m)h+=`<div class="calcmore" data-cmore="${esc(k)}"${open?'':' hidden'}>${more?'<hr class="csep">':''}${m}</div>`;
  /* ตรวจคำตอบ: เข้าใจง่ายที่สุด แสดงตั้งแต่แรกเสมอ (ไม่ซ่อนไว้ใต้ อธิบายเพิ่มเติม) */
  if(d.check)h+=`<p class="ccheck">✅ <b>ตรวจคำตอบ:</b> ${richHTML(d.check)}</p>`;
  if(d.tip)h+=`<p class="src" style="margin:0">💡 ${richHTML(d.tip)}</p>`;
  return h;
}
function calcdHTML(q){
  /* เฉลยละเอียดที่ตัวสร้างโจทย์เขียนมาให้แล้ว (เช่น ตาราง 5 ข้อ): ใช้ทันที ไม่ต้องรอ AI */
  if(q&&q.calcd&&q.calcd.v===4){const k=qKey(q);CALCD_Q[k]=q;return `<div class="calcd">${calcdBody(q.calcd,k)}</div>`}
  if(!isCalcQ(q))return '';
  const k=qKey(q),d=CALCD[k];CALCD_Q[k]=q;
  if(d)return `<div class="calcd">${calcdBody(d,k)}</div>`;
  /* โจทย์บวกเลขล้วน: ระบบคิดเองทันที ไม่ต้องรอ และไม่ต้องมี AI */
  {const loc=sumLocalDetail(q,exprFacts(q));if(loc){CALCD[k]=loc;return `<div class="calcd">${calcdBody(loc,k)}</div>`}}
  if(!activeAI())return '';
  if(CALCD_BUSY[k]==='err')return `<div class="calcd" data-calcd="${esc(k)}"><p class="src">เตรียมวิธีคิดแบบละเอียดไม่สำเร็จ <button type="button" class="ghost" data-calcretry="${esc(k)}">ลองอีกครั้ง</button></p></div>`;
  setTimeout(()=>calcdLoad(k),0);
  return `<div class="calcd" data-calcd="${esc(k)}"><p class="src"><span class="spin sm" aria-hidden="true"></span> AI กำลังเขียนวิธีคิดแบบละเอียด ทีละขั้นพร้อมเหตุผล…</p></div>`;
}
/* ตัวเลือกที่เป็นสมการ (เช่น 1+2+7 = 10): คำนวณค่าจริงเองในเครื่อง ส่งให้ AI เป็นข้อเท็จจริง กัน AI บวกเลขผิด
   ประเมินเฉพาะข้อความที่มีแต่ตัวเลขและเครื่องหมาย + − × ÷ ( ) เท่านั้น */
function exprFacts(q){
  const out=[];
  (q.choices||[]).forEach((c,i)=>{const m=String(c).match(/^\s*([\d\s+\-−×÷*/x.,()]+?)\s*=\s*(-?[\d.,]+)\s*$/);if(!m)return;
    const e=m[1].replace(/−/g,'-').replace(/[×x]/g,'*').replace(/÷/g,'/').replace(/,/g,'');if(!/^[\d\s+\-*/.()]+$/.test(e))return;
    let v;try{v=Function('return ('+e+')')()}catch(x){return}if(typeof v!=='number'||!isFinite(v))return;
    const want=+m[2].replace(/,/g,'');v=Math.round(v*1e6)/1e6;out.push({i,v,want,ok:Math.abs(v-want)<1e-9})});
  return out.length>=2?out:null;
}
/* โจทย์บวกเลขหลายตัว (ตัวเลือกเป็น 1+2+7+... = 62): ระบบเขียนวิธีคิดเองทั้งหมด ไม่ใช้ AI (ถูกแน่นอน ไม่เสียโควตา)
   สูตรลัด: หาช่วงเลขเรียงกัน → (ต้น + ปลาย) × จำนวนตัว ÷ 2 · ที่เหลือจับคู่ให้ได้ 10 · เลขซ้ำใช้คูณ */
function sumParts(nums){
  /* ช่วงเลขเรียงติดกันยาวสุด (เพิ่มหรือลดทีละ 1) อย่างน้อย 4 ตัว */
  let best=null;
  for(let i=0;i<nums.length;i++)for(const d of [1,-1]){let j=i;while(j+1<nums.length&&nums[j+1]-nums[j]===d)j++;
    if(j-i+1>=4&&(!best||j-i>best.j-best.i))best={i,j}}
  const run=best?nums.slice(best.i,best.j+1):[],rest=best?[...nums.slice(0,best.i),...nums.slice(best.j+1)]:nums.slice();
  /* จับคู่ให้ได้ 10 */
  const left=rest.slice(),pairs=[];
  for(let a=1;a<=5;a++){const b=10-a;
    for(;;){const ia=left.indexOf(a);if(ia<0)break;left.splice(ia,1);const ib=left.indexOf(b);if(ib<0){left.splice(ia,0,a);break}left.splice(ib,1);pairs.push([a,b])}}
  /* ตัวที่เหลือ: เลขซ้ำรวมเป็นคูณ */
  const cnt=new Map();for(const n of left)cnt.set(n,(cnt.get(n)||0)+1);
  const groups=[...cnt.entries()].sort((x,y)=>y[0]-x[0]);
  return{run,pairs,groups};
}
function sumLines(nums){
  const {run,pairs,groups}=sumParts(nums),lines=[],tot=[];
  if(run.length){const a=Math.min(...run),b=Math.max(...run),n=run.length,v=(a+b)*n/2;
    lines.push(`เลขเรียง ${run.join(' + ')} (${a} ถึง ${b} มี ${b} − ${a} + 1 = ${n} ตัว) = {(${a} + ${b}) × ${n}}/{2} = {${a+b} × ${n}}/{2} = ${v}`);tot.push(v)}
  if(pairs.length){lines.push(`จับคู่ให้ได้ 10: ${pairs.map(p=>`(${p[0]} + ${p[1]})`).join(' ')} = 10 × ${pairs.length} = ${10*pairs.length}`);tot.push(10*pairs.length)}
  if(groups.length){const parts=groups.map(([n,c])=>c>1?`${n} × ${c}`:`${n}`),vals=groups.map(([n,c])=>n*c);
    const rs=vals.reduce((x,y)=>x+y,0),rep=groups.some(g=>g[1]>1);lines.push(`ตัวที่เหลือ: ${parts.join(' + ')}${rep?` = ${vals.join(' + ')}`:''}${vals.length>1||rep?` = ${rs}`:''}`);tot.push(vals.reduce((x,y)=>x+y,0))}
  const sum=nums.reduce((x,y)=>x+y,0);
  lines.push(`รวม: ${tot.join(' + ')} = **${sum}**`);
  return{lines,sum,run};
}
function sumLocalDetail(q,facts){
  const nums=c=>String(c).split('=')[0].split('+').map(x=>+x.trim());
  if(!facts||facts.length!==q.choices.length||!q.choices.every(c=>/^[\d\s+]+=\s*\d+\s*$/.test(String(c))))return null;
  const neg=/ไม่ถูกต้อง|ไม่ใช่|ผิด|ยกเว้น/.test(q.stem),a=q.answer,fa=facts.find(f=>f.i===a);if(!fa)return null;
  const L=sumLines(nums(q.choices[a])),wrote=fa.want;
  const short={name:L.run.length?'สูตรลัดผลบวกเลขเรียง + จับคู่ให้ได้ 10':'จับคู่ให้ได้ 10',
    formula:L.run.length?'ผลบวกเลขเรียง = {(ต้น + ปลาย) × จำนวนตัว}/{2}':'หาคู่ที่บวกกันได้ 10 ก่อน (1+9, 2+8, 3+7, 4+6, 5+5) เลขซ้ำใช้คูณ แล้วค่อยบวกตัวที่เหลือ',
    given:[`ข้อ ${TH[a]}. ${q.choices[a]}`],calc:[...L.lines,neg?(fa.ok?`ได้ ${L.sum} ตรงกับที่เขียน`:`ได้ ${L.sum} แต่เขียนไว้ ${wrote} → **ข้อ ${TH[a]}. ไม่ถูกต้อง**`):`ได้ ${L.sum} ตรงกับที่เขียน → **ข้อ ${TH[a]}. ถูกต้อง**`],
    when:L.run.length?'มีเลขเรียงกันหลายตัว เช่น 9+8+7+6+5+4 ใช้สูตรได้ทันทีโดยไม่ต้องบวกทีละตัว':'บวกเลขหลักเดียวหลายตัวในเวลาจำกัด'};
  /* วิธีคิดเพิ่มเติม: ข้ออื่นทีละข้อ ด้วยเทคนิคเดียวกัน */
  const steps=q.choices.map((c,i)=>{if(i===a)return null;const f=facts.find(x=>x.i===i),M=sumLines(nums(c));
    return{head:`ข้อ ${TH[i]}. ${c}`,points:M.lines.slice(0,-1),math:`รวม = ${M.sum} ${f.ok?'ตรงกับที่เขียน ✓':`แต่เขียนไว้ ${f.want} ✗`}`,note:''}}).filter(Boolean);
  const check=facts.map(f=>`${TH[f.i]}. ${f.v}${f.ok?' ✓':` (เขียน ${f.want}) ✗`}`).join(' · ');
  return{short,vis:{title:'ตรวจข้ออื่นด้วยวิธีเดียวกัน',intro:'ใช้เลขเรียงกับจับคู่ 10 เหมือนกันทุกข้อ',steps},check:`ค่าจริงทุกข้อ: ${check}`,
    tip:'ดูหลักหน่วยก่อนก็ช่วยตัดตัวเลือกได้เร็ว · คู่ที่ได้ 10 คือ 1+9, 2+8, 3+7, 4+6, 5+5',at:Date.now(),local:1};
}
async function calcdLoad(k){
  const q=CALCD_Q[k];if(!q||CALCD[k]||CALCD_BUSY[k]===1)return;CALCD_BUSY[k]=1;
  const old=(q.steps||[]).map(x=>Array.isArray(x)?x[0]:x).filter(Boolean),facts=exprFacts(q);
  /* โจทย์บวกเลขล้วน: ระบบเขียนเฉลยเองทั้งหมด ไม่ใช้ AI */
  {const loc=sumLocalDetail(q,facts);if(loc){CALCD[k]=loc;try{localStorage.setItem(CALCD_KEY,JSON.stringify(CALCD))}catch(e){}CALCD_BUSY[k]=0;
    document.querySelectorAll('[data-calcd]').forEach(el=>{if(el.dataset.calcd===k)el.outerHTML=calcdHTML(q)});return}}
  /* ตัวเลขที่เฉลยที่ดีต้องมี: ค่าจริงของข้อที่เป็นคำตอบ (โจทย์สมการ) หรือตัวเลขในตัวเลือกที่ถูก */
  const fa=facts&&facts.find(f=>f.i===q.answer),need=fa?[String(fa.v)]:(String(q.choices[q.answer]).match(/\d+(?:\.\d+)?/g)||[]).slice(0,2);
  /* เทคนิคจากคลิปบทเรียนที่ใกล้กับโจทย์ (ถ้ามี) */
  const tech=typeof vlTechFor==='function'?vlTechFor(q):[];
  const neg=/ไม่ถูกต้อง|ไม่ใช่|ผิด|ยกเว้น/.test(q.stem);
  const prompt=`เขียนเฉลยข้อสอบคำนวณข้อนี้ให้ "คนที่ไม่เคยเรียนเรื่องนี้มาก่อน" อ่านแล้วเข้าใจวิธีคิด และนำไปทำข้อใหม่แนวเดียวกันได้เอง
โจทย์: ${q.stem}
ตัวเลือก: ${q.choices.map((c,i)=>`${TH[i]}. ${c}`).join('  ')}
คำตอบที่ถูก: ${TH[q.answer]}. ${q.choices[q.answer]} (คำตอบนี้ถูกต้องแล้ว ห้ามเปลี่ยน)
${old.length?`เฉลยเดิมแบบย่อ (คนอ่านบ่นว่าเข้าใจยาก): ${old.join(' / ')}\n`:''}${facts?`ค่าจริงของแต่ละตัวเลือก (ระบบคำนวณแล้ว ถูกต้องแน่นอน ใช้ตัวเลขนี้): ${facts.map(f=>`${TH[f.i]}. ได้ ${f.v} ${f.ok?'ตรงกับที่เขียน ✓':`แต่เขียนไว้ ${f.want} ✗`}`).join(' · ')}\n`:''}${neg?`โจทย์นี้ถามหาข้อที่ "ไม่ถูกต้อง/ไม่ใช่" คำตอบที่ถูกคือข้อที่ผิด ต้องแสดงว่าข้อนั้นผิดอย่างไร และข้ออื่นถูกอย่างไร
`:''}${tech.length?`เทคนิคจากคลิปบทเรียนในระบบ (ผู้สอนจริงสอนไว้) ถ้าเข้ากับโจทย์นี้จริง ให้ใช้เป็นวิธีหลักใน steps และบอกใน video ว่าใช้ตัวไหน ถ้าไม่เข้ากับโจทย์ ห้ามฝืนใช้:
${tech.map((t,i)=>`[T${i+1}] ${t.title}: ${t.fact}`).join('\n')}
`:''}หลักการเขียน (สำคัญที่สุด):
- เริ่มจากความเข้าใจก่อนสูตร: บอกว่าโจทย์ถามอะไร ข้อมูลที่ให้มามีอะไร และ "แนวคิด" ว่าทำไมถึงคิดแบบนี้ ด้วยภาษาพูดง่ายๆ เปรียบกับเรื่องในชีวิตประจำวันได้ถ้าช่วยให้เห็นภาพ
- steps 4–8 ขั้น 1 ขั้น = 1 การกระทำ ห้ามรวมหลายการคำนวณไว้ในขั้นเดียว ห้ามข้ามขั้น แม้ขั้นจะดูง่าย
- ทุกขั้นต้องมี why = เหตุผลว่าทำไมต้องทำขั้นนี้ (ไม่ใช่แค่บอกว่าทำอะไร) ตัวเลขทุกตัวที่ใช้ต้องบอกว่ามาจากไหน (จากโจทย์ หรือจากขั้นก่อน)
- คิดเลขให้เห็นจริงทุกบรรทัด การคูณหารเลขหลายหลักให้แตกให้เห็น เช่น 24 × 15 = 24 × 10 + 24 × 5 = 240 + 120 = 360
- ศัพท์เฉพาะ (ต้นทุน กำไรร้อยละ อัตราส่วน ดอกเบี้ย ฯลฯ) ต้องอธิบายความหมายสั้นๆ ตอนใช้ครั้งแรก
- ใช้การให้เหตุผลจริงจากโจทย์ ห้ามใช้วิธีนำตัวเลือกมาลองแทน (การลองแทนใช้ได้เฉพาะใน check)
- short = วิธีลัด/สูตรสำหรับทำให้ทันเวลาสอบ (ใส่หลังจากเข้าใจแล้ว) ต้องแทนค่าแล้วได้คำตอบจริง ถ้าโจทย์แนวนี้ไม่มีวิธีลัดที่ถูกต้อง ให้ short เป็น null
- trap = กับดักหรือความผิดพลาดที่คนมักทำกับโจทย์นี้ และตัวลวงในตัวเลือกมาจากความผิดพลาดแบบไหน 1–2 ประโยค
- check = ตรวจคำตอบโดยแทนกลับในเงื่อนไขโจทย์ให้เห็นว่าเป็นจริง เขียนตัวเลขให้เห็น · tip = วิธีจำสำหรับโจทย์แนวนี้ 1 ประโยค
รูปแบบเลข: ใช้ × ÷ + − = เศษส่วนเขียน {ตัวเศษ}/{ตัวส่วน} หรือ 60/3 ร้อยละเขียน % คำสำคัญหรือคำตอบสุดท้ายครอบด้วย **คำ** ได้ ไม่ใช้ * เป็นเครื่องหมายคูณ ไม่ใช้ LaTeX ไม่ต้องใส่เลขข้อหน้าขั้น ภาษาไทยทั้งหมด
${NAME_RULE}
ตอบเป็น JSON เท่านั้น: {"ask":"โจทย์ถามอะไร 1 ประโยค","given":["ข้อมูลที่โจทย์ให้"],"idea":"แนวคิดหลัก 1–3 ประโยค","steps":[{"head":"ทำอะไร","why":"ทำไม","math":"บรรทัดคำนวณ","note":""}],"short":{"name":"","formula":"","given":[""],"calc":[""],"when":""},"video":{"use":"${tech.length?'T1 หรือ ว่าง':''}","how":"ใช้เทคนิคจากคลิปกับข้อนี้อย่างไร"},"trap":"","check":"","tip":""}`;
  try{
    let hit=null;try{hit=await calcCentralGet('v4'+k)}catch(e){}   /* มีคนให้ AI เขียนข้อนี้ไว้แล้ว: ใช้จากคลังกลาง ไม่เสียโควตา AI */
    let r=hit;
    /* AI ตอบเป็นขั้นตอนลอยๆ ไม่มีตัวเลขจริงของข้อนี้ หรือขั้นตอนน้อยเกิน (ข้ามขั้น) → ขอใหม่ 1 ครั้ง */
    const real=o=>!need.length||need.some(n=>JSON.stringify([o&&o.steps,o&&o.short,o&&o.check]).includes(n));
    const enough=o=>Array.isArray(o&&o.steps)&&o.steps.length>=3;
    for(let t=0;!r&&t<2;t++){const x=await aiJSON(t?prompt+'\nคำตอบรอบก่อนสั้นเกินหรือไม่มีตัวเลขจริง ต้องแยกเป็นขั้นย่อยอย่างน้อย 4 ขั้น และคิดเลขจริงของข้อนี้ให้เห็นทุกบรรทัด':prompt)||{};if((real(x)&&enough(x))||t)r=x}
    r=r||{};
    const S=v=>String(v||'').trim(),clean=v=>S(v).replace(/^\s*(ขั้นที่\s*)?\d+[.)]\s*/,'');
    const s0=r.short&&typeof r.short==='object'?r.short:null;
    const short=s0&&S(s0.formula)?{name:S(s0.name),formula:S(s0.formula),given:strArr(s0.given),calc:strArr(s0.calc),when:S(s0.when)}:null;
    const steps=(Array.isArray(r.steps)?r.steps:[]).map(x=>x&&typeof x==='object'?{head:clean(x.head||x.text),why:S(x.why),math:S(x.math),note:S(x.note)}:{head:clean(x),why:'',math:'',note:''}).filter(x=>x.head||x.math).slice(0,12);
    if(!steps.length&&!short)throw{code:'ai_bad_out'};
    /* เทคนิคจากคลิปที่ AI เลือกใช้: เก็บรหัสคลิป+นาทีไว้ในเฉลย (คนอื่นที่ได้เฉลยนี้จากคลังกลางกดดูคลิปได้เลย) */
    let video=r.video&&r.video.vid?r.video:null;
    if(!hit){const m=String(r.video&&r.video.use||'').match(/T(\d)/),t=m&&tech[+m[1]-1];video=t&&S(r.video.how)?{vid:t.vid,t:t.t,name:t.name,title:t.title,how:S(r.video.how)}:null}
    CALCD[k]={v:4,ask:S(r.ask),given:strArr(r.given),idea:S(r.idea),steps,short,video,trap:S(r.trap),check:S(r.check),tip:S(r.tip).slice(0,240),at:Date.now()};
    const ks=Object.keys(CALCD);if(ks.length>400)ks.sort((a,b)=>CALCD[a].at-CALCD[b].at).slice(0,ks.length-400).forEach(x=>delete CALCD[x]);
    try{localStorage.setItem(CALCD_KEY,JSON.stringify(CALCD))}catch(e){}
    if(!hit)calcCentralPut('v4'+k,CALCD[k]);
    CALCD_BUSY[k]=0;
  }catch(e){CALCD_BUSY[k]='err'}
  document.querySelectorAll('[data-calcd]').forEach(el=>{if(el.dataset.calcd===k)el.outerHTML=calcdHTML(q)});
}
/* คลังกลางเฉลยละเอียด (Google Drive): ไฟล์ calcd_<shard>.json ในโฟลเดอร์ baac-data
   อ่าน: ค้นรายชื่อไฟล์ด้วย API key (จำไว้ 15 นาที) แล้วดึงไฟล์ shard ที่ข้อนี้อยู่ · เขียน: ส่งผ่านตัวรับไฟล์ (Apps Script calcput) ข้อละครั้งเดียว */
const CALCC={dir:'',idx:null,idxAt:0,sh:new Map()};
const calcShard=k=>(parseInt(djb(k),36)%64).toString(36).padStart(2,'0');
async function calcIdx(){
  if(CALCC.idx&&Date.now()-CALCC.idxAt<15*60e3)return CALCC.idx;
  if(typeof ME==='undefined'||!ME)return null;
  try{if(typeof ensureSrcDirs==='function')await ensureSrcDirs()}catch(e){}
  const d=typeof driveUp==='function'&&driveUp();if(!d||!d.id)return null;
  const list=async q=>{const r=await fetch(`${DRIVE_API}?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&pageSize=200&key=${FB_CFG.apiKey}`);if(!r.ok)throw{code:'drive_list'};return (await r.json()).files||[]};
  if(!CALCC.dir){const f=await list(`'${d.id}' in parents and name='baac-data' and trashed=false`);CALCC.dir=f[0]&&f[0].id||'';if(!CALCC.dir)return null}
  const m={};for(const f of await list(`'${CALCC.dir}' in parents and name contains 'calcd_' and trashed=false`))m[f.name]={id:f.id,t:f.modifiedTime||''};
  CALCC.idx=m;CALCC.idxAt=Date.now();return m;
}
async function calcCentralGet(k){
  const idx=await calcIdx(),f=idx&&idx['calcd_'+calcShard(k)+'.json'];if(!f)return null;
  const ck=f.id+'|'+f.t;let data=CALCC.sh.get(ck);
  if(!data){const r=await driveMedia(f.id,f.t);if(!r.ok)return null;
    data=await r.json();CALCC.sh.set(ck,data);if(CALCC.sh.size>12)CALCC.sh.delete(CALCC.sh.keys().next().value)}
  const it=data&&data.items&&data.items[k];return it&&typeof it==='object'?it:null;
}
async function calcCentralPut(k,d){
  const up=typeof driveUp==='function'&&driveUp();if(!up||!up.up||typeof ME==='undefined'||!ME)return;
  const {at,...val}=d;
  try{const j=await upCall(up.up,{a:'calcput',idToken:await idTok(),shard:calcShard(k),key:k,val:JSON.stringify(val)});if(j&&j.ok)CALCC.idxAt=0}catch(e){}
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-calcretry]');if(!b)return;const k=b.dataset.calcretry;CALCD_BUSY[k]=0;const el=b.closest('[data-calcd]');if(el&&CALCD_Q[k])el.outerHTML=calcdHTML(CALCD_Q[k])});
/* ---------- แปลข้อสอบภาษาอังกฤษ (ข้อจากไฟล์/คลังกลางที่ยังไม่มีคำแปล) ----------
   ให้ AI แปลโจทย์ + ความหมายของทุกตัวเลือก + ศัพท์น่าจำ + หลักที่ใช้ตอบ ยึดคำตอบเดิม · ข้อละครั้งเดียว
   เก็บในเครื่อง (สูงสุด 600 ข้อ) และคลังกลาง คนอื่นเปิดข้อเดียวกันไม่ต้องใช้ AI อีก · ข้อที่ระบบสร้างเองมีคำแปลในตัว (engTr) ไม่เรียก */
const ENGD_KEY='exam-eng-tr3',ENGD_BUSY={},ENGD_Q={};
let ENGD={};try{ENGD=JSON.parse(localStorage.getItem(ENGD_KEY)||'{}')||{}}catch(e){ENGD={}}
const isEngQ=q=>!!q&&!q.engTr&&Array.isArray(q.choices)&&q.choices.length>=2&&!q.chSvg&&(q.sub==='eng'||/^eng_/.test(q.sub||'')||(typeof engText==='function'&&engText(String(q.stem||'')+' '+q.choices.join(' '))));
/* แปลทีละประโยค: อังกฤษบรรทัดบน ไทยบรรทัดล่าง · คำศัพท์น่าจำ: คำ (ชนิด) = ความหมาย */
function biHTML(lines){if(!lines||!lines.length)return '';
  return `<p class="ch4">📖 แปลทีละประโยค</p><ol class="bil">${lines.map(([en,th])=>`<li><span class="en">${esc(en)}</span><span class="th">${esc(th)}</span></li>`).join('')}</ol>`}
function vocabHTML(list){if(!list||!list.length)return '';
  return `<p class="ch4">📚 คำศัพท์น่าจำ</p><ul class="voc">${list.map(x=>{const m=String(x).match(/^(.+?) ((?:n|v|adj|adv|prep|conj|phr)\.(?:\/(?:n|v|adj|adv)\.)?) = (.+)$/);return m?`<li><b>${esc(m[1])}</b> <i>${esc(m[2])}</i> ${esc(m[3])}</li>`:`<li>${esc(x)}</li>`}).join('')}</ul>`}
function engLearnHTML(q){if(!q||(!q.biling&&!q.vocab))return '';return `<div class="calcd">${biHTML(q.biling)}${vocabHTML(q.vocab)}</div>`}
function engdBody(d,q){
  let h=`<p class="ch4">🇹🇭 แปลโจทย์และคำศัพท์</p>`;
  if(d.lines&&d.lines.length)h+=biHTML(d.lines.map(x=>[x.en,x.th]));
  else if(d.tr)h+=`<p style="margin:0"><b>แปลโจทย์:</b> ${esc(d.tr)}</p>`;
  if(d.q&&d.q!==d.tr&&!(d.lines&&d.lines.length))h+=`<p style="margin:0"><b>คำถาม:</b> ${esc(d.q)}</p>`;
  if(d.choices&&d.choices.length)h+=`<p class="lbl" style="margin:0">ความหมายของแต่ละตัวเลือก</p><ul class="cpts">${q.choices.map((c,i)=>{const x=d.choices[i]||{};return `<li${i===q.answer?' class="ok"':''}><b>${TH[i]}. ${esc(c)}</b>${x.th?` = ${esc(x.th)}`:''}${x.why?` <span class="src">(${i===q.answer?'✓ ':''}${esc(x.why)})</span>`:''}</li>`}).join('')}</ul>`;
  if(d.words&&d.words.length)h+=vocabHTML(d.words.map(w=>`${w.w} ${/^(n|v|adj|adv|prep|conj|phr)\.$/.test(w.pos||'')?w.pos:'phr.'} = ${w.th}`));
  if(d.point)h+=`<p class="cnote">💡 ${esc(d.point)}</p>`;
  return h;
}
function engdHTML(q){
  if(!isEngQ(q))return '';
  /* รหัสรวมข้อที่เป็นคำตอบ: แก้เฉลยแล้ว คำแปล/เหตุผลชุดเก่า (ที่ติ๊กข้อเดิมว่าถูก) จะไม่ถูกนำมาใช้ */
  const k=qKey(q)+'#'+q.answer,d=ENGD[k];ENGD_Q[k]=q;
  if(d)return `<div class="calcd">${engdBody(d,q)}</div>`;
  if(!activeAI())return '';
  if(ENGD_BUSY[k]==='err')return `<div class="calcd" data-engd="${esc(k)}"><p class="src">แปลโจทย์ไม่สำเร็จ <button type="button" class="ghost" data-engretry="${esc(k)}">ลองอีกครั้ง</button></p></div>`;
  setTimeout(()=>engdLoad(k),0);
  return `<div class="calcd" data-engd="${esc(k)}"><p class="src"><span class="spin sm" aria-hidden="true"></span> กำลังแปลโจทย์และคำศัพท์เป็นภาษาไทย…</p></div>`;
}
async function engdLoad(k){
  const q=ENGD_Q[k];if(!q||ENGD[k]||ENGD_BUSY[k]===1)return;ENGD_BUSY[k]=1;
  const prompt=`แปลข้อสอบภาษาอังกฤษข้อนี้เป็นภาษาไทย สำหรับคนที่พื้นฐานภาษาอังกฤษอ่อน
หลักการแปล: แปลตามความหมายให้เป็นภาษาไทยที่คนไทยพูดจริง อ่านลื่น ไม่แปลคำต่อคำ ไม่เรียงตามโครงสร้างอังกฤษ เช่น "A large number of people were killed in the accident yesterday." = "มีผู้เสียชีวิตจำนวนมากจากอุบัติเหตุเมื่อวานนี้" (ไม่ใช่ "จำนวนมากของคนถูกฆ่าในอุบัติเหตุ") · "Do you mind if I open the window?" = "ขอเปิดหน้าต่างได้ไหม คุณจะรังเกียจไหม" · ชื่อเฉพาะคงไว้เป็นภาษาอังกฤษ · ตัวเลือกที่เป็นคำไวยากรณ์ (is/are/was/were, in/on/at) ไม่ต้องแปลเป็นคำไทยตรงๆ ให้บอกหน้าที่แทน เช่น were = verb to be อดีต ใช้กับประธานพหูพจน์
โจทย์: ${q.stem}
ตัวเลือก: ${q.choices.map((c,i)=>`${TH[i]}. ${c}`).join('  ')}
คำตอบที่ถูก: ${TH[q.answer]}. ${q.choices[q.answer]} (คำตอบนี้ถูกต้องแล้ว ห้ามเปลี่ยน)
ตอบเป็น JSON เท่านั้น:
{"lines":[{"en":"ประโยคภาษาอังกฤษจากโจทย์ ทีละประโยค (รวมบทความ บทสนทนา และคำถาม ใส่คำตอบที่ถูกลงในช่องว่าง)","th":"คำแปลภาษาไทยของประโยคนั้น"}],"tr":"แปลโจทย์ทั้งหมดเป็นภาษาไทยแบบเข้าใจง่าย (มีบทความหรือบทสนทนาให้แปลทั้งหมด ช่องว่างเขียนเป็น ____ ถ้าโจทย์ไม่มีคำสั่ง ให้บอกด้วยว่าโจทย์ต้องการให้ทำอะไร)","q":"แปลเฉพาะคำถามท้ายบทความ (ไม่มีบทความให้เว้นว่าง)","choices":[{"th":"ความหมายภาษาไทยของตัวเลือกนี้","why":"ทำไมถูกหรือผิด 1 ประโยคสั้น"}],"words":[{"w":"คำศัพท์ภาษาอังกฤษในโจทย์หรือตัวเลือกที่ควรรู้ (รูปพื้นฐาน)","pos":"n. หรือ v. หรือ adj. หรือ adv. หรือ prep. หรือ conj. หรือ phr.","th":"ความหมายภาษาไทย"}],"point":"หลักไวยากรณ์ ความหมาย หรือเทคนิคที่ใช้ตอบข้อนี้ 1–2 ประโยค"}
กติกา: choices ต้องมี ${q.choices.length} รายการ เรียงตามตัวเลือก ก ข ค ง · lines แยกทุกประโยคไม่ข้าม (บทความยาวก็แยกครบ) · words 6–15 คำ เลือกคำที่ยากหรือสำคัญ รวมวลีที่ใช้บ่อย · ภาษาไทยทั้งหมด ยกเว้นคำศัพท์ที่ยกมา · ห้ามใช้ markdown`;
  try{
    let hit=null;try{hit=await calcCentralGet('en3'+k)}catch(e){}
    let r=hit||await aiJSON(prompt)||{};
    const S=v=>String(v||'').trim();
    const choices=(Array.isArray(r.choices)?r.choices:[]).slice(0,q.choices.length).map(x=>x&&typeof x==='object'?{th:S(x.th),why:S(x.why)}:{th:S(x),why:''});
    const words=(Array.isArray(r.words)?r.words:[]).map(x=>x&&typeof x==='object'?{w:S(x.w),pos:S(x.pos),th:S(x.th)}:null).filter(x=>x&&x.w&&x.th).slice(0,16);
    const lines=(Array.isArray(r.lines)?r.lines:[]).map(x=>x&&typeof x==='object'?{en:S(x.en),th:S(x.th)}:null).filter(x=>x&&x.en&&x.th).slice(0,40);
    if(!S(r.tr)&&!choices.length&&!lines.length)throw{code:'ai_bad_out'};
    ENGD[k]={lines,tr:S(r.tr),q:S(r.q),choices,words,point:S(r.point).slice(0,300),at:Date.now()};
    const ks=Object.keys(ENGD);if(ks.length>600)ks.sort((a,b)=>ENGD[a].at-ENGD[b].at).slice(0,ks.length-600).forEach(x=>delete ENGD[x]);
    try{localStorage.setItem(ENGD_KEY,JSON.stringify(ENGD))}catch(e){}
    if(!hit)calcCentralPut('en3'+k,ENGD[k]);
    ENGD_BUSY[k]=0;
  }catch(e){ENGD_BUSY[k]='err'}
  document.querySelectorAll('[data-engd]').forEach(el=>{if(el.dataset.engd===k)el.outerHTML=engdHTML(q)});
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-engretry]');if(!b)return;const k=b.dataset.engretry;ENGD_BUSY[k]=0;const el=b.closest('[data-engd]');if(el&&ENGD_Q[k])el.outerHTML=engdHTML(ENGD_Q[k])});
/* ---------- สาระที่ควรจำ (บรรณารักษ์) ----------
   ข้อสอบเป็นทางเข้าสู่เนื้อหา: หลังตอบ แสดงบัตรความรู้จากเอกสารต้นทางของข้อนั้น (ห้องสมุด = คลังเอกสาร, หนังสือ = วิชา)
   ข้อที่ AI สร้างจากบัตร → บัตรนั้น · ข้อสอบจริงจากเอกสาร → บัตรความรู้หน้าเดียวกัน/หน้าใกล้กัน (ไม่เกิน 2 ใบ) */
function learnCards(q){
  const c=q&&q.card&&CARDS.find(x=>x.id===q.card);if(!c)return[];
  if(c.type!=='q')return[c];
  const near=CARDS.filter(x=>x.docId===c.docId&&x.type!=='q'&&x.fact&&c.page!=null&&Math.abs(+x.page-(+c.page))<=1);
  near.sort((a,b)=>Math.abs(+a.page-(+c.page))-Math.abs(+b.page-(+c.page))||(b.imp||2)-(a.imp||2));
  if(near.length)return near.slice(0,2);
  return relatedCards(q,c);
}
/* ข้อสอบจากไฟล์แนวข้อสอบล้วน (ไม่มีบัตรความรู้หน้าเดียวกัน): หาบัตรความรู้ในวิชาเดียวกันที่เนื้อหาใกล้กับโจทย์+คำตอบที่ถูกที่สุด
   วัดความใกล้ด้วยชุดอักษร 3 ตัวติดกัน (ใช้กับภาษาไทยที่ไม่มีช่องว่างได้) · จำผลไว้ต่อข้อ */
const TRI=new Map(),RELC=new Map();
const tri=t=>{const s=String(t||'').toLowerCase().replace(/[\s"'“”‘’.,:;!?()\[\]\-_/0-9]+/g,'');const o=new Set();for(let i=0;i+3<=s.length;i++)o.add(s.slice(i,i+3));return o};
const triOf=c=>{let v=TRI.get(c.id);if(!v){v=tri((c.title||'')+' '+(c.fact||''));TRI.set(c.id,v)}return v};
function relatedCards(q,c){
  const key=c.id;if(RELC.has(key))return RELC.get(key);
  const name=q.subName||'',want=tri(q.stem+' '+(q.choices||[])[q.answer]);if(want.size<8){RELC.set(key,[]);return[]}
  const pool=CARDS.filter(x=>x.type!=='q'&&x.fact&&(x.docId===c.docId||(name&&typeof inSubj==='function'&&inSubj(x,name))));
  const sc=pool.map(x=>{const t=triOf(x);let n=0;for(const g of want)if(t.has(g))n++;return[x,n/want.size]}).filter(([,v])=>v>=0.22).sort((a,b)=>b[1]-a[1]);
  const out=sc.slice(0,2).map(([x])=>x);RELC.set(key,out);return out;
}
function learnHTML(q){
  const cs=learnCards(q);if(!cs.length)return '';
  return `<details class="learn" open><summary>📘 สาระที่ควรจำจากเอกสาร</summary>${cs.map(c=>`<div class="lcard"><b>${esc(c.title||c.topic||'')}</b><p>${esc(String(c.fact||'').slice(0,600))}</p><p class="src">${esc(cardCite(c))}</p></div>`).join('')}</details>`;
}
function explainHTML(q,pick){
  const ok=pick===q.answer;
  let h=`<div class="explain"><p class="verdict ${ok?'good':'bad'}">${pick==null?'ไม่ได้ตอบ':ok?'ถูกต้อง':'ยังไม่ใช่'} · เฉลย ${isTFU(q)?'':TH[q.answer]+(q.chSvg?'':'. ')}${q.chSvg?'':esc(String(q.choices[q.answer]).replace(FIG_TOK,'').trim())}</p>`;
  if(q.kind==='ineq'){const x=q.ctx;h+=`<p class="lbl">แถวรวม <span class="src">(มาจาก: คูณ ${x.k} ทุกตัวในบรรทัดล่างให้ ${FR[x.k]}${esc(x.H)} เป็น ${esc(x.H)} แล้วต่อกับบรรทัดบนตรง ${esc(x.H)})</span></p>${mergedHTML(x,q.hl)}`}
  if(q.exSvg)h+=`<figure class="qsvgw">${q.exSvg}</figure>`;
  if(q.expViz)h+=renderViz(q.expViz);
  if(!q.exSvg&&!q.svg&&typeof seriesSvg==='function'){const sv=seriesSvg(q);if(sv)h+=`<figure class="qsvgw svw">${sv}</figure>`}   /* อนุกรม: ตารางผลต่าง/ลูกศร (serviz.js) */
  if(q.steps.length)h+=`<ol class="steps">${q.steps.map(([t,s])=>`<li>${esc(t)}${s?` <span class="src">(มาจาก: ${esc(s)})</span>`:''}</li>`).join('')}</ol>`;
  h+=calcdHTML(q);
  h+=engLearnHTML(q);
  h+=engdHTML(q);
  if(q.ansAI)h+=`<p class="kwarn" style="margin:0">เฉลยข้อนี้ AI ดูจากรูปเอง เพราะเอกสารไม่มีเฉลย อาจผิดได้ ถ้าสงสัยให้ถาม AI ด้านล่าง หรือแก้บัตรความรู้ในคลังความรู้</p>`;
  if(q.fixed&&!q.fixed.balance)h+=`<p class="kwarn" style="margin:0">✔ ข้อนี้ถูกแก้แล้วหลังมีผู้แย้งเฉลยและ AI ตรวจซ้ำ 2 รอบ${q.fixed.why?`: ${esc(q.fixed.why)}`:''}${(q.fixed.sources||[]).length?` · แหล่ง: ${q.fixed.sources.slice(0,3).map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>`).join(', ')}`:''}${typeof isReviewerMe==='function'&&isReviewerMe()?` <button class="ghost" type="button" data-unfix="${esc(q.origKey||'')}">ยกเลิกการแก้</button>`:''}</p>`;
  h+=learnHTML(q);
  if(q.cite)h+=`<p class="cite">${q.citeUrl?'📚 ศึกษาเพิ่มเติม':'📄 อ้างอิง'}: ${esc(q.cite)}${q.by?` · อัปโหลดโดย ${esc(q.by)}`:''}${/^https:\/\//.test(q.citeUrl||'')?pscLinkHTML(q.citeUrl):''}</p>`;
  if(q.card&&typeof srcBtn==='function')h+=srcBtn(q);
  {const rp=typeof cloudCardOf==='function'&&cloudCardOf(q),dc=isMC(q)&&q.stem&&(q.card&&CARDS.some(x=>x.id===q.card&&x.type==='q')||q.poolId||q.pool||q.gen==='ai'||q.orig)?qdelRef(q):'';
   const sk=q.card&&CARDS.some(x=>x.id===q.card)?q.card:'',on=sk&&SKIPT['c:'+sk];
   const ed=isMC(q)&&q.stem&&typeof isReviewerMe==='function'&&isReviewerMe()?qdelRef(q):'';
   if(rp||dc||sk||ed)h+=`<div class="btnrow" style="justify-content:flex-start">${ed?`<button class="ghost" type="button" data-qedit="${ed}">✏️ แก้ข้อนี้</button>`:''}${sk?`<button class="ghost" type="button" data-qskip="${esc(sk)}" aria-pressed="${!!on}">${on?'↩ ยกเลิกการข้ามแนวนี้':'⏭ ข้ามคำถามแนวนี้'}</button>`:''}${rp?`<button class="ghost" type="button" data-rpt="${esc(q.card)}">⚑ รายงานเฉลยผิด</button>`:''}${dc?`<button class="ghost" type="button" data-qdel="${dc}">🗑 ลบข้อสอบข้อนี้</button>`:''}</div>`}
  return h+`</div>`;
}
function askHTML(id,q,pick){
  const ok=pick===q.answer;
  return `<div class="askbox" id="ab-${id}" ${activeAI()?'':'hidden'}>
   <p class="lbl">สงสัยตรงไหน ถามแย้งได้เลย</p>
   <div class="quick">${!ok&&pick!=null?`<button type="button" class="qk" data-q="ทำไมไม่ตอบว่า ${esc(q.choices[pick])}">ทำไมไม่ตอบว่า ${esc(q.choices[pick])}</button>`:''}<button type="button" class="qk" data-more>อธิบายเพิ่มเติม</button><button type="button" class="qk" data-verify>⚖ ตรวจว่าเฉลยถูกไหม</button></div>
   <div class="thread"></div>
   <form class="askform"><label for="ai-${id}" class="lbl">พิมพ์คำถามของคุณ</label><textarea id="ai-${id}" rows="2" placeholder="เช่น ถ้าคิดอีกแบบ ข้อนี้น่าจะตอบอีกข้อไม่ใช่เหรอ (Enter ส่ง · Shift+Enter ขึ้นบรรทัดใหม่)"></textarea><div class="askrow"><label class="webt"${canWeb()?'':' hidden'}><input type="checkbox" class="webchk"> ค้นเว็บประกอบ</label><span class="asknote"></span><button type="button" class="stop" hidden>หยุด</button><button type="submit" class="send">ถาม</button></div></form>
  </div>`;
}
function rulesFor(q,pick){
  let ctx;
  if(q.kind==='ineq'){const x=q.ctx;ctx=`โจทย์:\nบรรทัดบน: ${c(x.k,x.X)} > ${x.H} > ${x.M} ≯ ${x.R} + ${x.S}\nบรรทัดล่าง: ${x.X} = ${x.Y} > ${x.Q} > ${FR[x.k]}${x.H}\nทุกตัวอักษรมีค่ามากกว่าศูนย์ (≯ แปลว่า ไม่มากกว่า)\nแถวรวม (คูณ ${x.k} ทุกตัวในบรรทัดล่างแล้วต่อตรง ${x.H}): ${c(x.k,x.X)} = ${c(x.k,x.Y)} > ${c(x.k,x.Q)} > ${x.H} > ${x.M} ≯ ${x.R} + ${x.S}\nข้อสรุปที่ถาม: ${q.text}\nความหมาย: จริง = โจทย์ยืนยันว่าถูก, ไม่จริง = โจทย์ยืนยันว่าผิด, สรุปไม่ได้ = โจทย์ไม่ได้ยืนยันทั้งสองทาง`}
  else if(q.kind==='ineq2')ctx=`โจทย์ (เงื่อนไขสัญลักษณ์):\n${q.lines.map((l,i)=>`บรรทัดที่ ${i+1}: ${l}`).join('\n')}\nทุกตัวอักษรมีค่ามากกว่าศูนย์ (≯ แปลว่า ไม่มากกว่า, ≮ แปลว่า ไม่น้อยกว่า)\n${q.fmt==='tfu'?`ข้อสรุปที่ถาม: ${q.text}\nความหมาย: จริง = โจทย์ยืนยันว่าถูก, ไม่จริง = โจทย์ยืนยันว่าผิด, สรุปไม่ได้ = โจทย์ไม่ได้ยืนยันทั้งสองทาง`:`คำถาม: ข้อใดสรุปได้ถูกต้องแน่นอน\nตัวเลือก: ${q.choices.map((t,j)=>`${TH[j]}. ${t}`).join(' | ')}`}\nคำตอบถูกตรวจด้วยการคำนวณทางคณิตศาสตร์แล้ว ถูกต้องแน่นอน`;
  else ctx=`วิชา: ${q.subName||subj().name}${q.topic&&q.topic!==q.subName?` (หัวข้อ ${q.topic})`:''}\nโจทย์: ${q.stem}${q.desc?`\nรูปประกอบ (ระบบวาดเองจากข้อมูลนี้ เฉลยคำนวณจากข้อมูลจริง): ${q.desc}`:''}\nตัวเลือก: ${q.choices.map((t,j)=>`${TH[j]}. ${t}`).join(' | ')}`;
  return `คุณคือติวเตอร์ข้อสอบราชการไทย กำลังช่วยนักเรียนที่เพิ่งตอบข้อนี้

${ctx}
เฉลยที่ถูกต้อง: ${q.choices[q.answer]}
เหตุผลในเฉลย: ${q.steps.map(s=>s[0]).join(' / ')}
นักเรียนตอบว่า: ${pick==null?'ไม่ได้ตอบ':q.choices[pick]}
${q.srcText?`
เนื้อหาจากเอกสารอ้างอิง [${q.cite}]:
${q.srcText}
`:''}
วิธีตอบ:
${q.srcText?`- อธิบายโดยอิงเนื้อหาจากเอกสารอ้างอิงข้างบนเป็นหลัก ปิดท้ายทุกคำตอบด้วยบรรทัด "อ้างอิง: ${q.cite}" ถ้าเอกสารไม่ได้พูดถึงสิ่งที่ถาม ให้บอกตรงๆ ว่าเอกสารไม่ได้ระบุ\n`:isSpecSub(q.sub)||(q.subName&&SPEC.some(x=>x[1]===q.subName))?'- ปิดท้ายทุกคำตอบด้วยบรรทัด "อ้างอิง: " ตามด้วยชื่อกฎหมาย มาตรา หรือหลักการที่ใช้ และบอกว่าไม่ได้มาจากเอกสารในคลังความรู้\n':''}
- ตอบคำถามทันทีตั้งแต่ประโยคแรก ห้ามชม ห้ามปลอบ ห้ามทักทาย ห้ามขึ้นต้นด้วยคำอย่าง "หนูทำได้ดีแล้ว" "คำถามดีมาก" "เข้าใจได้ที่สงสัย" และห้ามเรียกผู้ถามว่าหนู
- ถ้าถูกถามซ้ำหรือยังไม่เข้าใจ ห้ามตอบซ้ำแบบเดิม ให้อธิบายด้วยวิธีใหม่ ยกตัวอย่างหรือหลักฐานใหม่ ถ้าไม่มีข้อมูลเพิ่มให้บอกตรงๆ
- ถ้ามีข้อมูลจากการค้นเว็บ ใช้เฉพาะแหล่งที่เชื่อถือได้ และบอกว่ามาจากไหน
- ตอบเป็นภาษาไทย สั้น กระชับ ไม่เกินประมาณ 8 บรรทัด ภาษาพูดง่ายๆ
- ห้ามใช้ markdown เช่น ** หรือ # หรือตาราง ถ้าแบ่งขั้นให้ขึ้นบรรทัดใหม่ขึ้นต้นด้วย ① ② ③
- ห้ามข้ามขั้น ทุกครั้งที่มีค่าหรือพจน์ที่ไม่ได้อยู่ในโจทย์ตรงๆ ต้องบอกว่ามาจากไหน
- ถ้าเฉลยถูกต้อง และนักเรียนแย้ง ให้ชี้ตรงๆ ว่าเหตุผลพลาดตรงไหน ถ้าตรวจแล้วพบว่าเฉลยผิดจริง ให้ยอมรับตรงๆ และบอกคำตอบที่ถูก
- ไม่ต้องแทนตัวเลขสมมติ เว้นแต่นักเรียนขอ
- ถ้าคำถามไม่เกี่ยวกับข้อนี้ ตอบสั้นๆ แล้วชวนกลับมาที่ข้อนี้`;
}
/* บทสนทนาแต่ละข้อเก็บไว้นอกหน้า: หน้าถูกวาดใหม่ (ซิงก์ทุก 3 นาที กลับมาที่แท็บ) แล้วบทสนทนาไม่หาย */
/* ข้ามคำถามแนวนี้: บัตร/ข้อต้นทางแทบไม่ถูกหยิบมาอีก (เหลือเฉพาะเมื่อวิชานั้นไม่มีข้ออื่นแล้ว) หน้าเอกสารเดียวกันถูกหยิบน้อยลงด้วย */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-qskip]');if(!b)return;e.preventDefault();
  const c=CARDS.find(x=>x.id===b.dataset.qskip);if(!c)return;const k='c:'+c.id,pk=pageKey(c);
  if(SKIPT[k]){delete SKIPT[k];if(pk&&!CARDS.some(x=>x!==c&&SKIPT['c:'+x.id]&&pageKey(x)===pk))delete SKIPT[pk];saveSkipT();toast('ยกเลิกการข้ามแล้ว คำถามแนวนี้จะกลับมาตามปกติ')}
  else{SKIPT[k]=Date.now();if(pk)SKIPT[pk]=Date.now();saveSkipT();toast('ข้ามคำถามแนวนี้แล้ว จะแทบไม่แสดงอีก')}
  const on=!!SKIPT[k];document.querySelectorAll(`[data-qskip="${CSS.escape(c.id)}"]`).forEach(x=>{x.setAttribute('aria-pressed',on);x.textContent=on?'↩ ยกเลิกการข้ามแนวนี้':'⏭ ข้ามคำถามแนวนี้'})});
const ASKST=new Map();
function askState(q,pick){
  const k=(q.origKey||qKey(q))+'|'+pick;let st=ASKST.get(k);
  if(!st){st={k,msgs:[],turns:[],rules:rulesFor(q,pick),ctxDone:!!q.srcText||!CARDS.length,web:canWeb(),draft:'',busy:false,ctl:null,note:''};ASKST.set(k,st)}
  return st;
}
function paintAsk(id,st){
  const box=document.getElementById('ab-'+id);if(!box||box.dataset.k!==st.k)return;
  const thread=box.querySelector('.thread');thread.textContent='';
  for(const m of st.msgs){
    const d=document.createElement('div');d.className='msg '+m.cls;d.textContent=m.text;
    if(m.sources&&m.sources.length){const sd=document.createElement('div');sd.className='msrc';sd.append('แหล่งข้อมูล: ');
      m.sources.forEach((x,i)=>{if(i)sd.append(' · ');const a=document.createElement('a');a.href=x.url;a.target='_blank';a.rel='noopener';a.textContent=x.title||x.url;sd.append(a)});d.append(sd)}
    thread.append(d);
  }
  box.querySelector('.asknote').textContent=st.note;
  box.querySelector('.send').disabled=st.busy;box.querySelector('.stop').hidden=!st.busy;
  box.querySelectorAll('.qk').forEach(k=>k.disabled=st.busy);
}
function wireAsk(id,q,pick){
  const box=document.getElementById('ab-'+id);if(!box||box.dataset.w)return;box.dataset.w='1';
  const st=askState(q,pick);box.dataset.k=st.k;
  const form=box.querySelector('form'),inp=box.querySelector('textarea'),stop=box.querySelector('.stop'),web=box.querySelector('.webchk');
  inp.value=st.draft;inp.oninput=()=>{st.draft=inp.value};
  /* Enter = ถาม · Shift+Enter = ขึ้นบรรทัดใหม่ (ระหว่างพิมพ์ไทยด้วย IME ที่ยังเลือกคำอยู่ ไม่ส่ง) */
  inp.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(inp.value.trim())form.requestSubmit()}};
  if(web){web.checked=st.web;web.onchange=()=>{st.web=web.checked}}
  const paint=()=>paintAsk(id,st);
  /* questions without their own source: pull related knowledge cards (meaning-based) on the first question asked */
  async function addCtx(text){
    if(st.ctxDone)return;st.ctxDone=true;
    try{const hits=await searchCards(`${q.stem||qLabel(q)}\n${text}`,4);
      if(hits.length)st.rules+=`\n\nความรู้จากคลังความรู้ที่อาจเกี่ยวข้อง (ใช้เฉพาะถ้าเกี่ยวข้องจริง ถ้าใช้ให้ปิดท้ายด้วย "อ้างอิง:" ตามด้วยป้ายในวงเล็บเหลี่ยม):\n${hits.map(c=>`[${cardCite(c)}] ${c.title}: ${c.fact}`).join('\n')}`}catch(e){}
  }
  async function ask(text,force){
    text=text.trim();if(!text||(!activeAI()&&!localUp())||st.busy)return;
    st.note='';st.msgs.push({cls:'me',text});st.turns.push({role:'user',content:text});st.turns=st.turns.slice(-10);
    const m={cls:'ai wait',text:'กำลังคิด...'};st.msgs.push(m);st.busy=true;st.ctl=new AbortController();paint();
    const signal=st.ctl.signal;
    try{
      await addCtx(text);
      if(force||(isMC(q)&&DISPUTE.test(text))){
        /* ผู้ใช้แย้งเฉลย: ตรวจ 2 รอบ ถ้าผิดจริงแก้ทั้งระบบ */
        const res=await verifyDispute(q,pick,text,{signal,onStep:t=>{m.text=t;paint()}});
        m.sources=res.sources;
        if(res.verdict==='correct')m.text=`ตรวจแล้ว เฉลยถูก: ${q.choices[q.answer]}\n${res.reason}`;
        else if(res.verdict==='unsure')m.text=`ตรวจ 3 รอบแล้วผลยังไม่ตรงกัน ยังสรุปไม่ได้ว่าเฉลยผิด จึงยังไม่แก้\n${res.reason}${typeof cloudCardOf==='function'&&cloudCardOf(q)?'\nถ้ามั่นใจ กด "รายงานเฉลยผิด" ให้ผู้ตรวจดูอีกครั้ง':''}`;
        else if(computedQ(q))m.text=`ผลตรวจบอกว่า${res.verdict==='bad_question'?'โจทย์มีปัญหา':'เฉลยอาจผิด'}: ${res.reason}\nข้อนี้ระบบคำนวณเฉลยด้วยโปรแกรม จึงไม่แก้อัตโนมัติ แจ้งผู้พัฒนาผ่านเมนูติดต่อผู้พัฒนาได้`;
        else{
          const shared=await applyCorrection(q,res);const p=res.prop;
          m.text=`${res.tie?'ตรวจ 3 รอบ ผลส่วนใหญ่ (2 ใน 3) ตรงกัน':'ตรวจ 2 รอบตรงกัน'}: ${res.verdict==='bad_question'?'โจทย์/ตัวเลือกเดิมมีปัญหา แก้โจทย์แล้ว':'เฉลยเดิมผิด'}\nคำตอบที่ถูก: ${p.choices[p.answer]}\n${res.reason}\n${shared?'แก้ในระบบแล้ว ทุกคนจะได้ข้อที่แก้แล้ว':(typeof ME!=='undefined'&&ME)?'แก้ในเครื่องนี้แล้ว แต่ส่งให้ทุกคนไม่สำเร็จ (ฐานข้อมูลยังไม่เปิดสิทธิ์ส่วนนี้)':'แก้ในเครื่องนี้แล้ว (เข้าสู่ระบบเพื่อแก้ให้ทุกคน)'}`;
          st.rules=rulesFor(q,pick);
          setTimeout(()=>{if(typeof render==='function'&&R&&R.items&&R.items.includes(q))render()},50);
        }
      }else{
        let first=st.rules;if(q.fig&&canVision()){const im=await figForAI(q.fig);if(im)first={text:st.rules+'\n\nภาพที่แนบคือรูปประกอบของโจทย์ข้อนี้ ดูรูปจริงก่อนตอบ',images:[im]}}
        const input=[{role:'user',content:first},...st.turns];
        let done=false;
        if(st.web&&canWeb()){
          m.text='กำลังค้นข้อมูลจากเว็บ...';paint();
          try{const r=await aiWeb(input,{signal});m.text=r.text;m.sources=r.sources;done=true}
          catch(e){if(e&&e.code==='cancelled')throw e;st.note=e&&['quota','no_credit'].includes(e.code)?'ค้นเว็บไม่ได้ (โควตา AI หลักหมด) ตอบจากความรู้ของ AI แทน':'ค้นเว็บไม่สำเร็จ ตอบจากความรู้ของ AI แทน'}
        }
        if(!done){m.text=await aiText(input,{signal,onText:({text})=>{m.cls='ai';m.text=text;paint()}});
          if(LAST_AI&&LAST_AI!==activeAI())st.note=`${AINAME[activeAI()]||'AI หลัก'}ใช้ไม่ได้ตอนนี้ ข้อนี้ตอบโดย ${AINAME[LAST_AI]||LAST_AI}${st.web?' (ไม่ได้ค้นเว็บ)':''}`}
      }
      m.cls='ai';st.turns.push({role:'assistant',content:m.text});
    }catch(e){
      const code=e&&e.code;
      /* ตอบไม่ได้: แสดงในบทสนทนาเลย ไม่ปล่อยคำถามค้างไว้เฉยๆ และไม่เก็บคำถามที่ไม่มีคำตอบไว้ในบริบท */
      if(e&&e.text){m.cls='ai';m.text=e.text}
      else if(code==='cancelled')st.msgs.splice(st.msgs.indexOf(m),1);
      else{m.cls='ai err';m.text='ตอบไม่ได้: '+(code==='quota'?'โควตาฟรีของ AI หมดแล้ว (กลับมาเองทุก 60 นาที หรือวันถัดไป) ลองถามใหม่ภายหลัง หรือเพิ่ม AI ตัวอื่นในตั้งค่า AI ระบบจะสลับไปใช้ให้เอง':errCopy(code,'ถาม'))+(localUp()?'':'\nถ้าเครื่องที่ติดตั้ง AI ในเครื่องเปิดอยู่ ให้ถามจากเครื่องนั้นได้')}
      if(!(e&&e.text)&&st.turns.length&&st.turns[st.turns.length-1].role==='user')st.turns.pop();
      if(HIDE_CODES.includes(code)||code==='no_ai'){const b2=document.getElementById('ab-'+id);if(b2)b2.hidden=true;return}
      st.note='';
    }finally{st.busy=false;st.ctl=null;paint()}
  }
  form.onsubmit=e=>{e.preventDefault();const t=inp.value;inp.value='';st.draft='';ask(t)};
  inp.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}};
  stop.onclick=()=>st.ctl&&st.ctl.abort();
  box.querySelectorAll('.qk[data-q]').forEach(k=>k.onclick=()=>ask(k.dataset.q));
  /* อธิบายเพิ่มเติม: โจทย์คำนวณ = เปิดวิธีคิดแบบอื่นที่เตรียมไว้แล้ว (ไม่ต้องถาม AI ซ้ำ) · ข้ออื่น = ให้ AI อธิบายเพิ่มให้ง่ายขึ้น */
  const mb=box.querySelector('[data-more]');
  if(mb)mb.onclick=()=>{
    if(isCalcQ(q)){const k=qKey(q),els=[...document.querySelectorAll('[data-cmore]')].filter(e=>e.dataset.cmore===k);
      if(els.length){const show=els[0].hidden;els.forEach(e=>e.hidden=!show);if(show){CALCD_OPEN.add(k);els[0].scrollIntoView({block:'nearest',behavior:'smooth'})}else CALCD_OPEN.delete(k);return}
      if(!CALCD[k]&&CALCD_BUSY[k]===1){CALCD_OPEN.add(k);toast('กำลังเตรียมวิธีคิด จะแสดงให้เมื่อเสร็จ');return}}
    ask('อธิบายข้อนี้เพิ่มเติมให้ละเอียดและเข้าใจง่ายขึ้น ยกตัวอย่างประกอบ');
  };
  const vb=box.querySelector('[data-verify]');if(vb){if(!isMC(q))vb.hidden=true;vb.onclick=()=>ask(`ตรวจว่าเฉลยข้อนี้ถูกไหม${pick!=null&&pick!==q.answer?` (คำตอบที่เลือก: ${q.choices[pick]})`:''}`,true)}
  paint();
}

var SIDE_OPEN=null;
function renderSide(){
  if(!SIDE_OPEN)SIDE_OPEN=Object.assign({gen:false,spec:false},P.sideOpen||{});
  const btn=(s,f,sub,car)=>{
    const cur=subjById(P.subject),on=VIEW==='practice'&&(s.id===P.subject||(!!cur&&!!cur.child&&cur.child===s.id&&!sub));
    return `<button class="subj${sub?' ssub':''}" data-s="${s.id}" aria-current="${on}" title="${esc(subjDisp(s))}"${f?` data-f="${esc((s.name+' '+s.desc+' '+(s.kw||[]).join(' ')).toLowerCase())}"`:''}><span class="sn">${esc(subjDisp(s))}</span>${car||''}</button>`;
  };
  /* หมวดทั่วไป: วิชาหลัก (กลุ่มคณิต ภาษาไทย ภาษาอังกฤษ) แล้วตามด้วยวิชาย่อยเยื้องเข้าไป · วิชาอื่นที่ไม่อยู่ในกลุ่มต่อท้าย */
  const top=[...SUBJ_MIX.filter(m=>!m.parent),...SUBJ.filter(s=>s.group==='gen'&&!s.child&&!s.parent)];
  /* วิชาย่อยแสดงทีละวิชาหลัก (ลูกศรข้างชื่อ) · ค่าเริ่มต้น = วิชาหลักของวิชาที่ทำอยู่ */
  if(SIDE_OPEN.sub===undefined){const rt=subjRoot(subj());SIDE_OPEN.sub=rt&&subjKids(rt).length?rt.id:null}
  const genHTML=top.map(r=>{const ks=subjKids(r),op=SIDE_OPEN.sub===r.id;
    return btn(r,false,false,ks.length?`<span class="sxcar" role="button" tabindex="0" data-sx="${esc(r.id)}" aria-expanded="${op}" aria-label="${op?'ย่อ':'แสดง'}วิชาย่อยของ ${esc(subjDisp(r))}">${op?'▾':'▸'}</span>`:'')+(op?ks.map(k=>btn(k,false,true)).join(''):'')}).join('');
  const gen=SUBJ.filter(s=>s.group==='gen'&&!s.child),spec=SUBJ.filter(s=>s.group==='spec'),fin=SUBJ.filter(s=>s.group==='fin');
  /* หมวดของวิชาที่กำลังทำ: มีกรอบรอบทั้งหมวด ให้รู้ว่ากำลังทำหมวดไหน */
  const curG=(subj()||{}).group;
  const grp=(g,label,list,extra,html)=>`<div class="sgrp${curG===g?' gcur':''}"><button class="ghead" data-g="${g}" aria-expanded="${!!SIDE_OPEN[g]}"><span class="gl">${label}</span><span class="gc">${list.length}</span><span class="caret" aria-hidden="true">▾</span></button>
    <div class="gbody" ${SIDE_OPEN[g]?'':'hidden'}>${extra||''}<div class="slist">${html||list.map(x=>btn(x,g==='spec')).join('')}</div>${g==='spec'?'<p class="src ddnone" hidden>ไม่พบหัวข้อที่ค้นหา</p>':''}</div></div>`;
  document.getElementById('subjects').innerHTML=grp('gen','ความรู้ความสามารถทั่วไป',gen,'',genHTML)+grp('spec',SPEC_LABEL,spec,`<input class="tx" type="search" id="ddq" placeholder="ค้นหาหัวข้อ เช่น หนี้, PDPA" autocomplete="off" aria-label="ค้นหาหัวข้อ${SPEC_LABEL}">`)+grp('fin',GRP_LABEL.fin,fin);
  document.querySelectorAll('#subjects .ghead').forEach(h=>h.onclick=()=>{const g=h.dataset.g,was=!!SIDE_OPEN[g];/* เปิดได้ทีละหมวด: เปิดหมวดนี้แล้วย่อหมวดอื่น */document.querySelectorAll('#subjects .ghead').forEach(x=>SIDE_OPEN[x.dataset.g]=false);SIDE_OPEN[g]=!was;P.sideOpen=SIDE_OPEN;save();renderSide();if(g==='spec'&&SIDE_OPEN.spec){const q=document.getElementById('ddq');if(q)q.focus()}});
  const dq=document.getElementById('ddq');
  if(dq){dq.oninput=()=>{const q=dq.value.trim().toLowerCase();let n=0;dq.parentElement.querySelectorAll('.subj[data-f]').forEach(b=>{const ok=!q||b.dataset.f.includes(q);b.hidden=!ok;if(ok)n++});dq.parentElement.querySelector('.ddnone').hidden=n>0};
    dq.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const f=[...dq.parentElement.querySelectorAll('.subj[data-f]')].find(b=>!b.hidden);if(f)f.click()}}}
  document.querySelectorAll('#subjects .subj[data-s]').forEach(b=>b.onclick=e=>{
    const cx=e&&e.target.closest&&e.target.closest('[data-sx]');
    if(cx){e.stopPropagation();SIDE_OPEN.sub=SIDE_OPEN.sub===cx.dataset.sx?null:cx.dataset.sx;P.sideOpen=SIDE_OPEN;save();renderSide();return}
    P.subject=b.dataset.s;{const rt=subjRoot(subjById(P.subject));if(rt&&subjKids(rt).length)SIDE_OPEN.sub=rt.id;else if(!(subjById(P.subject)||{}).parent)SIDE_OPEN.sub=null;P.sideOpen=SIDE_OPEN}if(spec.some(s=>s.id===P.subject)||fin.some(s=>s.id===P.subject))P.lastSpec=P.subject;
    save();if(VIEW!=='practice')setView('practice');renderSide();start(true)});
  document.querySelectorAll('#subjects [data-sx]').forEach(c=>c.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();c.click()}});
  document.getElementById('count').value=String(P.count);
  document.getElementById('mode-now').setAttribute('aria-pressed',P.mode==='now');
  document.getElementById('mode-end').setAttribute('aria-pressed',P.mode==='end');
  if(VIEW!=='practice'){for(const id of ['subparts','subjacts']){const b=document.getElementById(id);if(b)b.remove()}return}
  const s=subj(),root=subjRoot(s);document.getElementById('title').textContent=isJobG(s.group)?`${GRP_LABEL[s.group]} · ${s.name}`:root&&root!==s?`${subjDisp(root)} · ${subjDisp(s)}`:subjDisp(s);
  /* ป้าย AI และปุ่มแก้ชื่อ/ลบวิชา อยู่ข้างชื่อวิชาด้านขวา (ไม่อยู่ในเมนูซ้าย) · คลิกใช้ตัวจับเหตุการณ์กลาง data-srenameside / data-sdelside ใน cloud.js */
  {const adm=typeof isReviewerMe==='function'&&isReviewerMe(),can=!isAllSub(s.id)&&!s.mixOf&&(s.doc?(adm||!(DOCS.find(x=>x.id===s.doc)||{}).central):adm);
    let a=document.getElementById('subjacts');
    if(!can&&!s.ai){if(a)a.remove()}else{
      if(!a){a=document.createElement('span');a.id='subjacts';a.className='subjacts';document.getElementById('title').after(a)}
      a.innerHTML=`${aiTag(s)}${can?`<button type="button" class="ghost sm" data-srenameside="${esc(s.id)}" title="แก้ไขชื่อวิชา" aria-label="แก้ไขชื่อวิชา ${esc(s.name)}">✏️ แก้ชื่อ</button><button type="button" class="ghost sm danger" data-sdelside="${esc(s.id)}" title="ลบวิชานี้และข้อมูลทั้งหมด" aria-label="ลบวิชา ${esc(s.name)}">🗑 ลบวิชา</button>`:''}`}}
  /* วิชาย่อยเลือกจากเมนูซ้าย (ไม่มีแถบปุ่มซ้ำใต้ชื่อวิชา) */
  {const bar=document.getElementById('subparts');if(bar)bar.remove()}
  document.getElementById('desc').textContent=`${s.ai&&!/AI/.test(subjDesc(s))?'ใช้ AI สร้างโจทย์ · ':''}${subjDesc(s)} · ระดับรวม ${myLevel()}`;
}
function render(){
  if(VIEW!=='practice')return;
  renderSide();
  const el=document.getElementById('sheet');if(!R)return;
  if(R.items&&R.items[R.i]&&R.picks&&R.picks[R.i]==null&&typeof freshQ==='function'){const nq=freshQ(R.items[R.i]);if(nq!==R.items[R.i])R.items[R.i]=nq}
  if(R.status==='pscload'){el.innerHTML=`<div class="state"><div class="spin" aria-hidden="true"></div><p><b>กำลังโหลดข้อมูลผลิตภัณฑ์</b></p></div>`;return}
  if(R.status==='loading'){el.innerHTML=`<div class="state"><div class="spin" aria-hidden="true"></div><p><b>กำลังให้ AI สร้างโจทย์ใหม่ ระดับ ${R.level}</b></p><p class="src" id="genp">ใช้เวลาประมาณครึ่งนาทีถึงหนึ่งนาที</p><button class="ghost" id="cancelgen">ยกเลิก</button></div>`;document.getElementById('cancelgen').onclick=()=>{genCtl&&genCtl.abort();R.status='error';R.err='ยกเลิกแล้ว กดสร้างชุดใหม่เมื่อพร้อม';render()};return}
  if(R.status==='idle'){el.innerHTML=`<div class="state"><p><b>พร้อมสร้างโจทย์ชุดใหม่ ระดับ ${R.level}</b></p><p class="src">AI จะสร้างโจทย์ ${P.count} ข้อตามระดับของคุณ ใช้ ${AINAME[activeAI()]||'AI'} จากบัญชีของคุณ</p><button class="primary" id="go">สร้างโจทย์</button></div>`;document.getElementById('go').onclick=()=>start(true);return}
  if(R.status==='needai'){el.innerHTML=`<div class="state"><p><b>${aiReady?'วิชานี้ต้องใช้ AI สร้างโจทย์':'กำลังเชื่อมต่อ AI...'}</b></p><p class="src">${aiReady?(inViewer?'หน้านี้ยังใช้ Claude ไม่ได้ ลองกดอีกครั้งแล้วกดอนุญาต ส่วนอีก '+SUBJ.filter(s=>!s.ai).length+' วิชาระบบสร้างโจทย์เองได้':'ใส่ API key ของ Gemini หรือ OpenAI ในเมนู ตั้งค่า AI ด้านซ้ายก่อน ส่วนอีก '+SUBJ.filter(s=>!s.ai).length+' วิชาระบบสร้างโจทย์เองได้โดยไม่ต้องใช้ AI'):''}</p>${aiReady?(!inViewer&&!activeAI()?`<button class="primary" id="retry">🔑 เพิ่ม API Key</button>${ME?'':'<p class="src">ต้องเข้าสู่ระบบก่อน เพราะ key ผูกกับบัญชีของคุณ</p>'}`:'<button class="primary" id="retry">ลองอีกครั้ง</button>'):''}</div>`;const r=document.getElementById('retry');if(r)r.onclick=()=>{if(!inViewer&&!activeAI()){needKeyFlow();return}start(true)};return}
  /* วิชาผลิตภัณฑ์ ธ.ก.ส.: เข้าสู่ระบบ Product Catalog (เก็บ token ของผู้ใช้) แล้วเริ่มชุดทันที */
  /* ยังไม่ได้เข้าสู่ระบบเว็บนี้: ทางง่ายสุดคือเข้าสู่ระบบด้วย Google แล้วอ่านคลังกลางที่แอดมินอัปเดตไว้ ไม่ต้องใช้ token ของตัวเอง */
  if(R.status==='error'&&(R.code==='psc_login'||R.code==='psc_token')){const me=typeof ME!=='undefined'&&ME;
    el.innerHTML=me?`<div class="state"><p><b>${esc(R.err)}</b></p><button class="primary" id="psclogin">🔑 เข้าสู่ระบบ Product Catalog</button></div>`
      :`<div class="state"><p><b>วิชาผลิตภัณฑ์ ธ.ก.ส. ต้องเข้าสู่ระบบเว็บสอบก่อน</b></p><p class="src">กดปุ่มเดียว เลือกบัญชี Google ก็ทำข้อสอบได้เลย ไม่ต้องใช้ลิงก์ Product Catalog</p><button class="primary" id="pscg">เข้าสู่ระบบด้วย Google</button><p class="src" style="margin-top:10px">ไม่มีบัญชี Google: <a href="#" id="psclogin">เข้าสู่ระบบ Product Catalog แทน</a></p></div>`;
    const g=document.getElementById('pscg');if(g)g.onclick=async()=>{const f=await fb().catch(()=>null);if(!f)return;try{await f.au.signInWithPopup(f.auth,new f.au.GoogleAuthProvider());toast('เข้าสู่ระบบแล้ว')}catch(e){const c=String(e&&e.code||'');toast(c.includes('popup-blocked')?'เบราว์เซอร์บล็อกหน้าต่างล็อกอิน กดอนุญาตป๊อปอัปแล้วลองใหม่':'เข้าสู่ระบบไม่สำเร็จ','bad')}};
    document.getElementById('psclogin').onclick=async e=>{e.preventDefault();await pscAskLink();if(pscTok())start(true)};return}
  if(R.status==='error'){el.innerHTML=`<div class="state"><p><b>${esc(R.err||'เกิดข้อผิดพลาด')}</b></p><button class="primary" id="retry">สร้างชุดใหม่</button></div>`;document.getElementById('retry').onclick=()=>start(true);return}
  if(R.status==='done'){renderDone(el);return}
  const n=R.items.length,q=R.items[R.i],pick=R.picks[R.i],locked=R.mode==='now'&&pick!=null,shown=R.more?Math.max(R.target||n,n):n,wait=R.more&&R.i+1>=n;
  const done=R.picks.filter((p,j)=>p!=null&&p===R.items[j].answer).length;
  saveRun();
  el.innerHTML=fx(`<div class="meta"><span id="pmeta">ข้อ ${R.i+1} จาก ${shown}</span><span>${R.mode==='now'?`ถูก ${done}`:`ตอบแล้ว ${R.picks.filter(p=>p!=null).length}`}</span></div>
   <div class="bar"><i style="width:${R.i/shown*100}%"></i></div>
   ${questionHTML(q)}
   ${choicesHTML(q,pick,locked)}
   ${locked?explainHTML(q,pick)+askHTML('cur',q,pick):''}
   <div class="navrow"><span class="navl">${R.i>0?'<button class="ghost" id="prev">← ข้อก่อนหน้า</button>':''}<span class="src">${R.mode==='end'?'เฉลยทั้งหมดจะแสดงตอนท้าย':''}</span></span><button class="primary" id="next" ${pick==null||wait?'disabled':''}>${wait?'กำลังสร้างข้อถัดไป...':R.i+1<n?'ข้อต่อไป':'ส่งคำตอบ'}</button></div>`);
  el.querySelectorAll('.ch').forEach(b=>b.onclick=()=>{R.picks[R.i]=+b.dataset.j;render();if(R.picks.filter(x=>x!=null).length>=Math.ceil(R.items.length/2))prefetchNext();const nb=document.getElementById('next');if(nb&&R.mode==='now')nb.focus({preventScroll:true})});
  if(locked)wireAsk('cur',q,pick);
  /* ย้อนกลับไปดูข้อที่แล้ว: ข้อที่ตอบแล้วในโหมดเฉลยทันทีล็อกคำตอบไว้ เห็นเฉลยเหมือนเดิม */
  const pv=document.getElementById('prev');if(pv)pv.onclick=()=>{R.i--;render();el.scrollIntoView({block:'start',behavior:'smooth'})};
  document.getElementById('next').onclick=()=>{if(R.more&&R.i+1>=R.items.length)return;if(R.i+1<R.items.length){R.i++;render();el.scrollIntoView({block:'start',behavior:'smooth'})}else finish()};
}
function finish(){
  const n=R.items.length,score=R.items.filter((q,j)=>R.picks[j]===q.answer).length,pct=n?score/n:0;
  const before=myLevel(),passed=pct>=PASS_PCT;
  const wrong=R.items.filter((q,j)=>R.picks[j]!==q.answer).map(q=>qLabel(q).replace(/\s+/g,' ').slice(0,90));
  P.weak[R.subject]=[...(P.weak[R.subject]||[]),...wrong].slice(-5);if(!wrong.length)P.weak[R.subject]=[];
  /* โบนัสทำเต็มติดกัน (นับแยกวิชา): เต็ม 100% ครั้งแรก = +2 ครั้งถัดไป = โบนัสรอบที่แล้ว + 0.7 เท่า (×1.7) เช่น 20 → 34
     ไม่เต็มเมื่อไรเริ่มนับใหม่ (ชุดต้องมีอย่างน้อย 5 ข้อ)
     ความร้อน (P.heat) ใช้เพิ่มความยากของตัวสร้างโจทย์ (addseq.js): เต็ม +1 · ผ่านไม่เต็ม คงเดิม · ไม่ผ่าน −2 */
  const perfect=n>=5&&score===n,sid=R.subject;P.streakBy=P.streakBy||{};P.bonusBy=P.bonusBy||{};P.heat=P.heat||{};
  const st=perfect?(P.streakBy[sid]||0)+1:0,bonus=perfect?(st===1?2:(P.bonusBy[sid]||2)*1.7):0;
  P.streakBy[sid]=st;P.bonusBy[sid]=bonus;P.streak=st;
  P.heat[sid]=Math.max(0,(P.heat[sid]||0)+(perfect?1:passed?0:-2));
  const pts=perfect?Math.round(bonus):passed?1:0;
  if(pts)awardPass(pts);
  save();clearRun();Object.assign(R,{status:'done',score,pct,passed,before,after:myLevel(),pts,streak:P.streak});recordCards(R.items,R.picks);logQs(R.items,R.picks);
  const sn=(subjById(R.subject)||subj()).name,t0=R.t0||Date.now();
  addHist({at:t0,kind:'practice',title:`ฝึก · ${sn}`,n,score,pct,used:(Date.now()-t0)/1000,groups:[{name:sn,ok:score,n}],viol:0,auto:''});
  render();
}
function verdict(p){
  if(p===1)return{s:'🏆',c:'good',t:'เต็ม! สุดยอดมาก',m:'ทำถูกครบทุกข้อ ความแม่นระดับนี้พร้อมลงสนามจริงแล้ว รอบหน้าระบบจะเพิ่มความยาก เตรียมตัวให้ดี'};
  if(p>=.8)return{s:'🎉',c:'good',t:'เก่งมาก ผ่านเกณฑ์',m:'ถูกเกิน 80% แล้ว รักษามาตรฐานนี้ไว้ รอบหน้าจะยากขึ้นอีกขั้น'};
  if(p>=.6)return{s:'💪',c:'mid',t:'ใช้ได้ แต่ยังไม่พอ',m:'อีกนิดเดียวก็ถึง 80% อ่านเฉลยข้อที่พลาดให้เข้าใจ แล้วลุยรอบใหม่'};
  if(p>=.4)return{s:'😤',c:'mid',t:'ยังพลาดเยอะไปนะ',m:'ถ้าในห้องสอบจริงได้แบบนี้ถือว่าเสี่ยงมาก อย่ารีบเดา ทวนเฉลยข้อที่ผิดทุกข้อก่อนทำรอบต่อไป'};
  return{s:'😱',c:'bad',t:'แบบนี้ไม่ผ่านแน่ ต้องทบทวนด่วน',m:'คะแนนต่ำกว่าครึ่งมาก ตั้งใจกว่านี้อีก รอบหน้าระบบจะลดความยากลงให้ปูพื้นฐานใหม่ อ่านเฉลยทีละข้ออย่างช้าๆ'};
}
function renderDone(el){
  const n=R.items.length,v=verdict(R.pct);
  const li=levelInfo(P.pass),pts=R.pts||1,bonus=R.streak?`🔥 เต็มติดกัน ${R.streak} ครั้ง +${nf(pts)} คะแนน (เต็มอีกรอบได้ +${nf(Math.round((P.bonusBy&&P.bonusBy[R.subject]||2)*1.7))} แต่โจทย์จะยากขึ้น)`:'',lvTxt=R.passed?(R.after>R.before?`${bonus||`ผ่าน! +${pts} คะแนน`} 🎉 ขึ้นเป็นระดับ ${R.after}`:`${bonus||`ผ่าน! +${pts} คะแนน`} (รวม ${P.pass}) · อีก ${li.left} คะแนนขึ้นระดับ ${li.lv+1}`):`ยังไม่ผ่าน (ต้องได้ ${Math.round(PASS_PCT*100)}% ขึ้นไป จึงได้ 1 คะแนน) · ระดับ ${li.lv} · อีก ${li.left} คะแนนขึ้นระดับ ${li.lv+1}`;
  el.innerHTML=fx(`<div class="result">
    <div class="sticker ${v.c}" role="img" aria-label="${esc(v.t)}">${v.s}</div>
    <p class="big">${R.score} / ${n}</p>
    <p class="msgt">${esc(v.t)}</p>
    <p style="margin:0;max-width:46ch">${esc(v.m)}</p>
    <span class="lvchg">${esc(lvTxt)}</span>
    <button class="primary" id="again">ทำชุดใหม่</button>
    <div class="review">
     <p class="lbl">ทบทวนรายข้อ (กดเพื่อดูเฉลยและถามต่อ)</p>
     ${R.items.map((q,j)=>{const p=R.picks[j],ok=p===q.answer;return `<details data-j="${j}"><summary><span>ข้อ ${j+1}: ${esc(qLabel(q))}</span><span class="${ok?'o':'x'}">${ok?'ถูก':'ผิด'}</span></summary><div class="body">${questionHTML(q)}${choicesHTML(q,p,true)}${explainHTML(q,p)}${askHTML('r'+j,q,p)}</div></details>`}).join('')}
    </div></div>`);
  document.getElementById('again').onclick=()=>start(true);
  el.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open){const j=+d.dataset.j;wireAsk('r'+j,R.items[j],R.picks[j])}}));
  const first=R.items.findIndex((q,j)=>R.picks[j]!==q.answer);
  if(first>=0&&R.mode==='end')el.querySelector(`details[data-j="${first}"]`).open=true;
}

/* ---------- chunked AI generation (max 20 per request so 50–100 ข้อ ไม่ขาดกลางทาง) ---------- */
async function genAIChunks(promptFn,n,{signal,onProg}={}){
  /* Typhoon/Groq/OpenRouter ส่งคำตอบได้ไม่เกิน 8192 โทเคน (ai.js) ≈ 9 ข้อ: ขอชุดละ 6 ข้อ ไม่ต้องรอให้ถูกตัดก่อน */
  const rt=(signal&&signal.route)||aiRoute();
  const out=[],seen=new Set();let fails=0,cap=rt&&OAI_PROVS[rt.p]?6:20;
  while(out.length<n&&fails<3){
    const k=Math.min(cap,n-out.length),base=out.length;let items;
    try{const pr=await promptFn(k,base);items=cleanAI(typeof pr!=='string'?await aiVisionJSON(pr.text,pr.images,{signal}):await aiJSON(pr,{signal,onText:({text})=>{const m=(text.match(/"stem"/g)||[]).length;if(onProg)onProg(base+Math.min(m,k))}}))}
    /* คำตอบยาวเกินที่ AI ส่งได้: รอบถัดไปขอครึ่งเดียว (เดิมขอเท่าเดิมซ้ำ 3 รอบ เสียเวลาเปล่า) */
    catch(e){if(e&&(e.code==='invalid_json'||e.code==='truncated')){if(e.code==='truncated'&&k>1){cap=Math.ceil(k/2);continue}fails++;continue}throw e}
    let add=0;for(const q of shuffle(items))if(out.length<n&&!seen.has(q.stem)){seen.add(q.stem);out.push(q);add++}
    if(!add)fails++;if(onProg)onProg(out.length);
  }
  return out;
}

/* ---------- shared helpers: time, grade, toast, modal ---------- */
const pad=n=>String(n).padStart(2,'0');
const fmtDate=t=>{const d=new Date(t);return `${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()+543} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
const fmtClock=s=>{s=Math.max(0,Math.ceil(s));return `${pad(Math.floor(s/3600))}:${pad(Math.floor(s%3600/60))}:${pad(s%60)}`};
const fmtDur=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h} ชม. ${m} นาที`:m?`${m} นาที${x?` ${x} วินาที`:''}`:`${x} วินาที`};
const grade=p=>p>=.8?'A':p>=.7?'B':p>=.6?'C':p>=.5?'D':'F';
const pctS=p=>Math.round(p*100)+'%';
const tone=p=>p>=.7?'ok':p>=.5?'mid':'bad';
function groupStats(items,picks,key){const m=new Map();items.forEach((q,j)=>{const k=key(q)||'อื่นๆ',g=m.get(k)||{name:k,ok:0,n:0};g.n++;if(picks[j]===q.answer)g.ok++;m.set(k,g)});return[...m.values()]}
function mergeGroups(list){const m=new Map();for(const g of list){const x=m.get(g.name)||{name:g.name,ok:0,n:0};x.ok+=g.ok;x.n+=g.n;m.set(g.name,x)}return[...m.values()]}
function strongWeak(groups){const g=groups.filter(x=>x.n).map(x=>({...x,p:x.ok/x.n}));
  return{strong:g.filter(x=>x.p>=.7).sort((a,b)=>b.p-a.p||b.n-a.n).slice(0,2),weak:g.filter(x=>x.p<.6).sort((a,b)=>a.p-b.p||b.n-a.n).slice(0,2)}}
const barRow=g=>{const p=g.n?g.ok/g.n:0;return `<div class="brow"><span title="${esc(g.name)}">${esc(g.name)}</span><div class="bar"><i class="${tone(p)}" style="width:${p*100}%"></i></div><span class="v">${pctS(p)} (${g.ok}/${g.n})</span></div>`};
const swHTML=sw=>`<div class="sw"><div class="s"><p class="lbl">จุดแข็ง</p><p>${sw.strong.map(x=>esc(x.name)).join(', ')||'-'}</p></div><div class="w"><p class="lbl">จุดอ่อน</p><p>${sw.weak.map(x=>esc(x.name)).join(', ')||'-'}</p></div></div>`;

function toast(t,cls){const el=document.getElementById('toast');el.textContent=t;el.className='toast show '+(cls||'');clearTimeout(toast.t);toast.t=setTimeout(()=>{el.className='toast'},6000)}
let dlgDone=null;
function closeModal(v){const d=document.getElementById('dlg');if(d.open)d.close();if(dlgDone){const f=dlgDone;dlgDone=null;f(v)}}
function modal(html,buttons){
  closeModal(-1);
  return new Promise(res=>{
    const d=document.getElementById('dlg');dlgDone=res;
    d.innerHTML=`<div class="dlgb">${html}<div class="dlgbtns">${buttons.map((b,i)=>`<button class="${b.cls||'ghost'}" data-i="${i}">${esc(b.t)}</button>`).join('')}</div></div>`;
    d.querySelectorAll('.dlgbtns button').forEach(b=>b.onclick=()=>closeModal(+b.dataset.i));
    d.oncancel=e=>{e.preventDefault();closeModal(0)};
    d.showModal();const p=d.querySelector('.primary');if(p)p.focus();
  });
}

/* ---------- exam history (this browser only, until Firebase) ---------- */
const HKEY='exam-history-v1';
let HIST=[];try{HIST=JSON.parse(localStorage.getItem(HKEY)||'[]');if(!Array.isArray(HIST))HIST=[]}catch(e){HIST=[]}
const saveHist=()=>{try{localStorage.setItem(HKEY,JSON.stringify(HIST.slice(-300)))}catch(e){}};
function addHist(e){HIST.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),...e});saveHist()}

/* ---------- views ---------- */
var VIEW='practice',M=null,G=null,HF='all',VIEW_FROM='home';
function setView(v){
  if(v==='study'){openAI(true);return}   /* สอบถาม AI เป็นหน้าต่างลอย ไม่ใช่หน้า */
  if(M&&M.status==='run'&&v!=='mock')return;
  if(v==='kb'&&VIEW!=='kb'&&typeof KB_TAB!=='undefined')KB_TAB='main';
  if(v!=='dev')VIEW_FROM=v;   /* จำหน้าล่าสุดไว้แนบไปกับข้อความถึงผู้พัฒนา */
  VIEW=v;
  document.querySelectorAll('#views button,#views2 button,#views3 button').forEach(b=>b.setAttribute('aria-current',b.dataset.v===v));
  document.getElementById('pside').classList.toggle('off',v!=='practice');
  document.getElementById('pctl').hidden=v!=='practice';
  if(v!=='mock'){document.getElementById('tbar').hidden=true;document.querySelector('.app').classList.remove('exam')}
  if(v==='practice')render();else if(v==='mock')renderMock();else if(v==='kb')renderKB();else if(v==='review')renderReview();else if(v==='study')renderStudy();else if(v==='dev')renderDev();else if(v==='video')renderVideo();else if(v==='docs')renderDocs();else if(v==='rank')renderRank();else if(v==='home')renderHome();else if(v==='welcome')renderWelcome();else if(v==='aiset')renderAISetView();else if(v==='qgen')renderQGen();else renderHist();
}
const head=(t,d)=>{for(const id of ['subparts','subjacts']){const sp=document.getElementById(id);if(sp)sp.remove()}document.getElementById('title').textContent=t;document.getElementById('desc').textContent=d||''};
/* หน้า ตั้งค่า AI: ย้ายจากแถบเมนูซ้ายมาเป็นหน้าปกติ เพราะตัวเลือกเยอะ */
/* ไปหน้าใส่ key: เลื่อนไปที่การ์ด Gemini กะพริบกรอบ แล้ววางเคอร์เซอร์ที่ช่อง key */
function openKeyPage(){setView('aiset');setTimeout(()=>{const k=document.querySelector('[data-keys="gemini"] input'),c=k&&k.closest('.pcard');
  if(c){c.scrollIntoView({block:'center',behavior:'smooth'});c.classList.add('pflash');setTimeout(()=>c.classList.remove('pflash'),2600)}if(k)k.focus({preventScroll:true})},80)}
/* ปุ่ม เพิ่ม API Key: ยังไม่ได้เข้าสู่ระบบ → เข้าสู่ระบบก่อน (key ผูกกับบัญชี) แล้ว afterLoginGo พาไปต่อ · จำไว้ใน sessionStorage เพราะเปลี่ยนบัญชีแล้วหน้าเว็บโหลดใหม่ */
const AFTER_LOGIN='exam-after-login';
/* หน้าที่เปิดอยู่ก่อนไปใส่ key: ใส่ key สำเร็จแล้วพากลับมาที่เดิม */
let KEY_RETURN=null;
function keyReturnGo(){const b=KEY_RETURN;KEY_RETURN=null;if(!b||VIEW!=='aiset'||!activeAI())return;
  setTimeout(()=>{if(VIEW!=='aiset')return;toast(`กลับไปหน้าเดิม · ใช้ ${AINAME[activeAI()]} สร้างโจทย์`);if(b.s)P.subject=b.s;setView(b.v||'practice');if(b.v==='practice'&&typeof R!=='undefined'&&R&&(R.status==='needai'||R.status==='idle'))start(true)},1500)}
async function needKeyFlow(){
  const back={v:VIEW,s:P.subject};
  if(ME){KEY_RETURN=back;openKeyPage();return}
  try{sessionStorage.setItem(AFTER_LOGIN,JSON.stringify({to:'aiset',at:Date.now(),back}))}catch(e){}
  const ok=await loginDialog();
  if(!ok&&!ME)try{sessionStorage.removeItem(AFTER_LOGIN)}catch(e){}
}
/* เรียกหลังเข้าสู่ระบบและดึงตั้งค่า AI ของบัญชีแล้ว: บัญชีมี key อยู่แล้ว → กลับไปสร้างโจทย์วิชาเดิม · ยังไม่มี → เปิดหน้าใส่ key Gemini */
function afterLoginGo(){
  let x=null;try{x=JSON.parse(sessionStorage.getItem(AFTER_LOGIN)||'null');sessionStorage.removeItem(AFTER_LOGIN)}catch(e){}
  if(!x||!ME||Date.now()-x.at>15*60000)return;
  if(activeAI()){toast(`บัญชีนี้มี key ${AINAME[activeAI()]} อยู่แล้ว กำลังสร้างโจทย์ให้`);if(x.back&&x.back.s)P.subject=x.back.s;setView('practice');if(typeof R!=='undefined'&&R&&(R.status==='needai'||R.status==='idle'))start(true)}
  else{KEY_RETURN=x.back||{v:'practice'};toast('เข้าสู่ระบบแล้ว วาง key ของ Gemini ระบบจะทดสอบและบันทึกให้เอง');openKeyPage()}
}
function renderAISetView(){
  if(VIEW!=='aiset')return;
  head('ตั้งค่า AI','เลือกผู้ให้บริการ AI ใส่ key และตั้ง AI สำหรับประมวลผลไฟล์ · ค่าที่ตั้งผูกกับบัญชีของคุณ');
  document.getElementById('sheet').innerHTML='<div class="aiset aipage"><div class="bd" id="aibody"></div></div>';
  renderAISet();
}

/* ---------- mock exam ---------- */
const MKEY='exam-mock-v1',MSKEY='exam-mock-set';
const CATS=GRP_LABEL;
const MOCK_N=[20,40,60,80,100],MOCK_MIN=[15,30,45,60,90,120];
/* เวลาสอบแบบอ่านง่าย: 90 → 1 ชั่วโมง 30 นาที · 60 → 1 ชั่วโมง · 45 → 45 นาที */
const fmtMins=m=>{m=Math.round(+m||0);const h=Math.floor(m/60),r=m%60;return h?`${h} ชั่วโมง${r?` ${r} นาที`:''}`:`${r} นาที`};
/* สัดส่วนข้อสอบจริงอยู่ที่ MOCK_GEN (ใต้ mockMins) */
let SPEC_TOPICS=[],FIN_TOPICS=[];
function refreshSpecTopics(){SPEC_TOPICS=SPEC.filter(x=>(x[4]||'spec')==='spec').map(x=>x[1]);FIN_TOPICS=SPEC.filter(x=>x[4]==='fin').map(x=>x[1])}
refreshSpecTopics();
/* หัวข้อของกลุ่มความรู้เฉพาะตำแหน่ง */
const jobTopics=g=>g==='fin'?FIN_TOPICS:SPEC_TOPICS;
let MS={cat:'gen',n:80,min:90,custom:60,limit:3,action:'warn',pick:{gen:[],spec:[]}};
try{const s=JSON.parse(localStorage.getItem(MSKEY)||'null');if(s)MS={...MS,...s}}catch(e){}
/* ค่าเริ่มต้นใหม่ของสอบจริงหมวดทั่วไป 80 ข้อ 1 ชม. 30 นาที: ปรับให้ทุกเครื่องหนึ่งครั้ง (ภายหลังเปลี่ยนเองได้) */
if(MS.v!==3){MS.v=3;if(MS.cat==='gen'||!MS.cat){MS.n=80;MS.min=90}try{localStorage.setItem(MSKEY,JSON.stringify(MS))}catch(e){}}
const saveMS=()=>{try{localStorage.setItem(MSKEY,JSON.stringify(MS))}catch(e){}};
try{M=JSON.parse(localStorage.getItem(MKEY)||'null');if(!M||!['run','done'].includes(M.status)||!Array.isArray(M.items))M=null;else M.filling=false}catch(e){M=null}
const saveM=()=>{try{if(M)localStorage.setItem(MKEY,JSON.stringify(M));else localStorage.removeItem(MKEY)}catch(e){}};
/* ---------- รายวิชาในหมวดที่ใช้ออกข้อสอบ (ไม่เลือก = ทุกวิชาในหมวด) ---------- */
if(!MS.pick||typeof MS.pick!=='object')MS.pick={gen:[],spec:[],fin:[]};
const mockSubjs=cat=>SUBJ.filter(x=>x.group===cat&&!isAllSub(x.id));
/* วิชานี้ออกข้อสอบได้ไหมตอนนี้ (มีคลังข้อสอบ / มีตัวสร้างโจทย์ในเครื่อง / มี AI) */
function mockOK(s,useAI){return bankFor(s).length>0||(s.figOnly&&!LOCAL[s.id]?useAI&&canVision()&&figCards().some(c=>inSubj(c,s.name)):useAI||!s.ai)}
const mockPicked=cat=>{const ids=new Set(mockSubjs(cat).map(x=>x.id));return (MS.pick[cat]||[]).filter(id=>ids.has(id))};
function pickPlan(n,ids){
  /* ทุกวิชาที่เลือกอยู่ในสัดส่วนข้อสอบจริง → ใช้สัดส่วนนั้น · มีวิชาอื่นปน → แบ่งเท่ากัน */
  const w=new Map(MOCK_GEN.map(([id,x])=>[id[0]==='@'?(SUBJ.find(s=>s.group==='gen'&&!s.child&&String(s.name).startsWith(id.slice(1)))||{}).id:id,x])),real=ids.every(id=>w.has(id));
  const raw=ids.map(id=>({id,x:real?w.get(id):1}));const tot=raw.reduce((a,r)=>a+r.x,0);
  raw.forEach(r=>{r.x=n*r.x/tot;r.k=Math.floor(r.x)});
  let left=n-raw.reduce((a,r)=>a+r.k,0);
  [...raw].sort((a,b)=>(b.x-b.k)-(a.x-a.k)).forEach(r=>{if(left>0){r.k++;left--}});
  return raw.filter(r=>r.k>0);
}
const mockMins=()=>MS.min==='custom'?Math.max(1,Math.min(300,Math.round(+MS.custom||60))):+MS.min;

/* สัดส่วนข้อสอบจริงหมวดความรู้ความสามารถทั่วไป (80 ข้อ) · '@ชื่อ' = วิชาที่แอดมินเพิ่มซึ่งชื่อขึ้นต้นด้วยคำนั้น
   ตั้งจำนวนข้ออื่นจะเทียบสัดส่วนจาก 80 · วิชาที่ออกไม่ได้ตอนนี้ (เช่น ไม่มี AI และไม่มีคลัง) แบ่งจำนวนให้วิชาอื่น */
const MOCK_GEN=[['series',5],['math',5],['data',5],['ineq',10],['@อุปมา',5],['logic',5],['spatial',5],
  ['thai_order',5],['thai_read',10],['eng_conv',5],['eng_gram',5],['eng_vocab',5],['eng_read',10]];
function genPlan(n,useAI){
  const rid=id=>id[0]==='@'?(SUBJ.find(s=>s.group==='gen'&&!s.child&&String(s.name).startsWith(id.slice(1)))||{}).id:id;
  const ok=id=>{const s=id&&SUBJ.find(x=>x.id===id);return !!s&&mockOK(s,useAI)};
  const mix=MOCK_GEN.map(([id,w])=>[rid(id),w]).filter(([id])=>ok(id)),tot=mix.reduce((a,[,w])=>a+w,0);
  const raw=mix.map(([id,w])=>({id,x:n*w/tot}));raw.forEach(r=>r.k=Math.floor(r.x));
  let left=n-raw.reduce((a,r)=>a+r.k,0);
  [...raw].sort((a,b)=>(b.x-b.k)-(a.x-a.k)).forEach(r=>{if(left>0){r.k++;left--}});
  return raw.filter(r=>r.k>0);
}
function specPrompt(list,opt={}){
  const kb=kbContext([...new Set(list)]),weak=opt.weak||[],fin=(SPEC.find(z=>z[1]===list[0])||[])[4]==='fin';
  return `สร้างข้อสอบใหม่ ${list.length} ข้อ หมวด "ความรู้เฉพาะตำแหน่ง" สำหรับสอบเข้าทำงานธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.) ${fin?'ตำแหน่งงานการเงินและบัญชี':'ตำแหน่งพนักงานพัฒนาธุรกิจและงานสินเชื่อ'}
${opt.level?`ระดับความยาก ${opt.level}: ${levelTxt(opt.level)}`:'ระดับข้อสอบจริง'}
เลขสุ่ม ${Math.random().toString(36).slice(2,8)} ใช้แค่ทำให้โจทย์ชุดนี้ต่างจากชุดก่อน ห้ามใส่เลขนี้หรือคำว่ารหัสชุดลงในโจทย์ ตัวเลือก หรือคำอธิบาย
หัวข้อของแต่ละข้อ ต้องตรงตามลำดับนี้:
${list.map((t,i)=>`ข้อ ${i+1}: ${t}`).join('\n')}
ความหมายของหัวข้อ: ${[...new Set(list)].map(t=>{const x=SPEC.find(z=>z[1]===t);return x?`${t} = ${x[2]}`:t}).join('; ')}
${weak.length?`ผู้ทำเคยตอบผิดในโจทย์แนวนี้ ให้มีโจทย์แนวคล้ายกันปนอยู่ 2–3 ข้อ:\n- ${weak.join('\n- ')}\n`:''}${kb.text?`
เอกสารอ้างอิงจากคลังความรู้ (แต่ละช่วงมีป้ายชื่อเอกสารและหน้าในวงเล็บเหลี่ยม):
${kb.text}
`:''}
กติกา:
${VIZ_RULE}
${kb.text?'- ใช้ข้อมูลจากเอกสารอ้างอิงข้างบนเป็นหลัก ข้อที่ออกจากเอกสารให้ใส่ ref เป็นป้ายในวงเล็บเหลี่ยมของช่วงที่ใช้ เช่น "PDPA.pdf หน้า 22" ถ้าเอกสารไม่ครอบคลุมหัวข้อนั้นจึงใช้หลักการทั่วไปและให้ ref เป็น ""\n':''}- ใช้เฉพาะความรู้ที่เป็นหลักการมาตรฐานและเป็นที่ยอมรับทั่วไป ห้ามแต่งตัวเลข ชื่อโครงการ อัตราดอกเบี้ย วันที่ หรือข้อเท็จจริงเฉพาะที่ไม่แน่ใจ ถ้าไม่แน่ใจให้ถามหลักการแทน
- ทุกข้อมีตัวเลือก 4 ตัว ถูกเพียงตัวเดียว คละตำแหน่งคำตอบที่ถูก
${CHOICE_RULE} ห้ามมีข้อที่กำกวม
- เฉลยแต่ละข้อมี 2–4 ขั้น สั้น ภาษาง่าย แต่ละขั้นบอกที่มา (from) เช่น ชื่อกฎหมายและมาตรา หรือชื่อหลักการ
${CALC_RULE}
${NAME_RULE}
- ใช้ภาษาไทย ศัพท์เฉพาะภาษาอังกฤษเขียนได้ ห้ามใช้ markdown ไม่ต้องใส่ ก ข ค ง หน้าตัวเลือก
ตอบเป็น JSON เท่านั้น รูปแบบ:
{"questions":[{"topic":"ชื่อหัวข้อตามที่กำหนด","stem":"โจทย์","choices":["ตัวเลือก1","ตัวเลือก2","ตัวเลือก3","ตัวเลือก4"],"answer":0,"viz":null,"ref":"","steps":[{"text":"ขั้นอธิบาย","from":"ที่มา"}]}]}`;
}
/* ---------- ตรวจชุดข้อสอบก่อนเริ่ม ----------
   ทุกข้อต้องสมบูรณ์ (มีโจทย์ มีตัวเลือกไม่ซ้ำกัน เฉลยชี้ตัวเลือกที่มีจริง) และไม่ซ้ำกันในชุด
   จำนวนต้องครบตามที่ตั้ง: วิชาที่ได้ไม่ครบ ขอเพิ่มอีก 2 รอบ → ยังขาด เติมจากวิชาที่ระบบสร้างเองได้ไม่จำกัด
   → ยังขาด ใช้ข้อในคลังที่เคยตอบถูกแล้ว → ยังขาดจริงๆ แจ้งว่าวิชาไหนขาดเท่าไรเพราะอะไร */
function qValid(q){
  if(!q||!Number.isInteger(q.answer)||q.answer<0||!(qText(q).trim()||q.svg)||placeholderQ(q))return false;
  if(typeof wrongLang==='function'&&wrongLang(q))return false;   /* AI ตอบเป็นภาษาอังกฤษในวิชาภาษาไทย */
  const ch=q.choices;if(!Array.isArray(ch))return !!q.kind&&q.kind!=='mc';
  if(ch.length<2||q.answer>=ch.length||ch.some(c=>String(c==null?'':c).trim()===''&&!q.chSvg))return false;
  return !!q.chSvg||(typeof spotDiff==='function'&&spotDiff(q))||new Set(ch.map(c=>String(c).trim().toLowerCase())).size===ch.length;
}
const canMore=id=>{const s=SUBJ.find(x=>x.id===id);return !!s&&!s.ai&&!!LOCAL[id]};
async function fillSet(plan,level,n,ctl,prog,tag,anyMath,seed,onAdd){
  const got=new Map(plan.map(p=>[p.id,((seed&&seed[p.id])||[]).slice()])),seen=new Set([...got.values()].flat().map(qKey)),rep={bad:0,dup:0,extra:{},old:0,short:[]};
  const total=()=>[...got.values()].reduce((a,l)=>a+l.length,0);
  const add=(p,qs,cap)=>{const l=got.get(p.id);for(const q of qs){if(l.length>=cap||total()>=n)break;
    if(!qValid(q)){rep.bad++;continue}const k=qKey(q);if(seen.has(k)){rep.dup++;continue}seen.add(k);l.push(q);if(onAdd)onAdd(q)}};
  const ask=async(p,k)=>{const s=SUBJ.find(x=>x.id===p.id),b=total();
    try{return (await makeItems(s,level,k,{signal:ctl.signal,onProg:d=>prog(b+d)})).map(q=>tag(q,s))}
    catch(e){if(e&&e.code==='cancelled')throw e;p.err=p.err||e;return[]}};
  const live=()=>!G||G.ctl===ctl;
  /* รอบแรก + ขอเพิ่มอีก 2 รอบเฉพาะวิชาที่ยังได้ไม่ครบ */
  for(let r=0;r<3&&total()<n;r++){
    for(const p of plan){const l=got.get(p.id),need=p.k-l.length;if(need<=0||p.dry)continue;
      /* รอบขอเพิ่ม: ขอเผื่อ เพราะบางข้อซ้ำกับที่มีแล้วจะถูกตัด (เดิมขอพอดี 100 ได้ 98) */
      const b=l.length;add(p,await ask(p,r?need+Math.max(3,Math.ceil(need*.3)):need),p.k);if(r&&l.length===b)p.dry=true;prog(total());
      await new Promise(x=>setTimeout(x,0));if(!live())return null}
    /* ข้อซ้ำที่แจ้งผู้ใช้นับแค่รอบแรก รอบขอเพิ่มจากคลังเล็กได้ข้อเดิมกลับมาเป็นปกติ */
    if(!r)rep.dup0=rep.dup;
  }
  rep.dup=rep.dup0||0;
  /* ยังขาด: เติมจากวิชาที่ระบบสร้างเองได้ไม่จำกัด (ในชุดนี้) ถ้าไม่มีเลยและเป็นชุดทั่วไปที่ไม่ได้เลือกวิชา ใช้คณิตศาสตร์
     เลือกวิชาไว้เอง ไม่เติมวิชาที่ไม่ได้เลือก */
  let fill=plan.filter(p=>canMore(p.id));
  if(!fill.length&&anyMath&&canMore('math')){const m={id:'math',k:0};plan.push(m);got.set('math',[]);fill=[m]}
  for(let r=0;r<4&&total()<n&&fill.length;r++)for(const p of fill){const need=n-total();if(need<=0)break;
    const b=got.get(p.id).length;add(p,await ask(p,Math.ceil(need/fill.length)+2),Infinity);rep.extra[p.id]=(rep.extra[p.id]||0)+got.get(p.id).length-b;
    if(!live())return null}
  /* ยังขาด: ข้อในคลังที่เคยตอบถูกแล้ว ดีกว่าได้ชุดไม่ครบ */
  if(total()<n){QLOG_OFF=true;try{for(const p of plan){const l=got.get(p.id),need=p.k-l.length;if(need<=0||total()>=n)continue;
      const b=total();add(p,await ask(p,need+3),p.k);rep.old+=total()-b;if(!live())return null}}finally{QLOG_OFF=false}}
  for(const p of plan){const l=got.get(p.id).length;if(l<p.k&&!(rep.extra[p.id]))rep.short.push({name:(SUBJ.find(x=>x.id===p.id)||{}).name||p.id,got:l,want:p.k,err:p.err})}
  if(!total()&&plan[0]&&plan[0].err)throw plan[0].err;
  return{items:plan.flatMap(p=>got.get(p.id)),rep};
}
async function buildMock(){
  const cat=MS.cat,n=MS.n,useAI=!!activeAI(),ctl=new AbortController(),job={ctl,live:[],begun:false,M:null,n};
  if(MOCK_JOB)MOCK_JOB.ctl.abort();MOCK_JOB=job;
  G={status:'gen',cat,n,ctl,job};renderMock();
  const prog=()=>{const k=job.live.length,el=document.getElementById('mgenp');if(el)el.textContent=`ได้แล้ว ${Math.min(k,n)} จาก ${n} ข้อ`;
    const b=document.getElementById('mearly');if(b&&k&&k<n){b.hidden=false;b.textContent=`เริ่มสอบเลย (มีแล้ว ${k} ข้อ ที่เหลือ AI สร้างเพิ่มระหว่างสอบ)`}};
  /* ข้อที่ได้เพิ่ม: ก่อนเริ่มสอบเก็บไว้ในชุด · เริ่มสอบไปแล้วต่อท้ายข้อสอบที่กำลังทำ */
  const onAdd=q=>{job.live.push(q);
    if(job.begun){const m=job.M;if(m&&m===M&&m.status==='run'){m.items.push(q);m.picks.push(null);saveM();mockGrow()}}else prog()};
  try{
    const picked=mockPicked(cat).filter(id=>mockOK(SUBJ.find(x=>x.id===id),useAI));
    /* เลือกรายวิชาไว้: ออกข้อสอบเฉพาะวิชาที่เลือก แบ่งจำนวนข้อตามสัดส่วน · ไม่เลือก: สัดส่วนข้อสอบจริง */
    const plan=picked.length?pickPlan(n,picked):cat==='gen'?genPlan(n,useAI):[{id:ALL_OF[cat]||'specall',k:n}];
    const tag=isJobG(cat)&&!picked.length?q=>({...q,sub:cat,subName:jobTopics(cat).includes(q.topic)?q.topic:'อื่นๆ'}):(q,s)=>({...q,sub:q.sub||s.id,subName:s.name});
    const level=cat==='gen'?3:0;
    /* ค้นในคลังก่อน (ข้อสอบจริงจากเอกสาร + คลังโจทย์กลาง) ไม่รอ AI · ได้แล้วกดเริ่มสอบได้ทันที ที่เหลือ AI สร้างต่อเบื้องหลัง */
    const seed={};
    for(const p of plan){const s=SUBJ.find(x=>x.id===p.id);if(!s||!p.k)continue;
      try{seed[p.id]=(await makeItems(s,level,p.k,{fast:true,libOnly:true,signal:ctl.signal})).map(q=>tag(q,s)).filter(qValid).slice(0,p.k)}
      catch(e){if(e&&e.code==='cancelled')throw e;seed[p.id]=[]}
      if(!G||G.ctl!==ctl)return}
    {const sk=new Set();for(const p of plan)seed[p.id]=(seed[p.id]||[]).filter(q=>{const k=qKey(q);if(sk.has(k))return false;sk.add(k);return true});}
    job.live=plan.flatMap(p=>seed[p.id]||[]);prog();
    const r=await fillSet(plan,level,n,ctl,()=>{},tag,cat==='gen'&&!picked.length,seed,onAdd);
    if(job.begun){const m=job.M;if(MOCK_JOB===job)MOCK_JOB=null;if(m&&m===M&&m.status==='run'){m.filling=false;saveM();mockGrow(true);if(m.items.length<n)toast(`สร้างข้อสอบเพิ่มได้ ${m.items.length} จาก ${n} ข้อ`,'warn');else toast(`ข้อสอบครบ ${n} ข้อแล้ว`)}return}
    if(MOCK_JOB===job)MOCK_JOB=null;
    if(!r||!G||G.ctl!==ctl)return;
    if(!r.items.length)throw{code:'empty'};
    /* ชุดทั่วไปเรียงตามวิชาเหมือนข้อสอบจริง ชุดที่เลือกวิชาเองคละกัน */
    G={status:'ready',cat,n,items:picked.length?shuffle(r.items):r.items,rep:r.rep,subs:picked.map(id=>SUBJ.find(x=>x.id===id).name)};
  }catch(e){
    if(job.begun){if(MOCK_JOB===job)MOCK_JOB=null;const m=job.M;if(m&&m===M&&m.status==='run'&&!(e&&e.code==='cancelled')){m.filling=false;saveM();mockGrow(true);toast(`สร้างข้อที่เหลือไม่สำเร็จ ข้อสอบชุดนี้มี ${m.items.length} ข้อ`,'bad')}return}
    if(!G||G.ctl!==ctl)return;
    if(e&&e.code==='cancelled'){G=null}else G={status:'error',err:e&&e.code==='empty'?'ได้ข้อสอบที่ใช้ไม่ได้ ลองสร้างใหม่อีกครั้ง':errCopy(e&&e.code,'สร้างข้อสอบ')};
  }
  if(VIEW==='mock')renderMock();
}
let graceUntil=0,tickT=null,MOCK_JOB=null,GROW_T=null;
/* เริ่มสอบก่อนข้อสอบครบ: ใช้ข้อที่มีแล้ว (จากคลัง + ที่ AI สร้างเสร็จ) ข้อที่เหลือต่อท้ายเข้ามาระหว่างสอบ */
function beginEarly(){
  const job=G&&G.job;if(!job||!job.live.length)return;
  G.items=job.live.slice();beginMock();
  M.filling=true;M.target=job.n;job.M=M;job.begun=true;saveM();renderMock();
}
/* ข้อสอบเพิ่มเข้ามาระหว่างสอบ: อัปเดตแถบบนและรายการข้อ (หน่วงไว้ ไม่วาดหน้าใหม่ถี่เกิน) */
function mockGrow(now){
  if(GROW_T&&!now)return;clearTimeout(GROW_T);
  GROW_T=setTimeout(()=>{GROW_T=null;if(VIEW!=='mock'||!M||M.status!=='run')return;renderBar();const el=document.getElementById('sheet');if(el)renderRun(el)},now?0:1500);
}
function beginMock(){
  const mins=mockMins(),now=Date.now();
  M={status:'run',cat:G.cat,catName:CATS[G.cat]+((G.subs||[]).length?` · ${G.subs.length>2?`${G.subs.slice(0,2).join(', ')} และอีก ${G.subs.length-2} วิชา`:G.subs.join(', ')}`:''),items:G.items,picks:Array(G.items.length).fill(null),i:0,startAt:now,endAt:now+mins*60000,mins,viol:[],warned:[],limit:MS.limit,action:MS.action,away:false};
  G=null;graceUntil=now+1500;saveM();startTick();renderMock();
}
function startTick(){clearInterval(tickT);tickT=setInterval(tick,250);tick()}
function tick(){
  if(!M||M.status!=='run'){clearInterval(tickT);return}
  const rem=(M.endAt-Date.now())/1000;
  const el=document.getElementById('tclock');
  if(el){el.textContent='⏱ '+fmtClock(rem);el.className='clock'+(rem<=60?' bad':rem<=600?' warn':'')}
  for(const thr of [600,300,60])if(rem<=thr&&rem>0&&!M.warned.includes(thr)){
    M.warned.push(thr);saveM();
    if(M.mins*60>thr)toast(`⏱ เหลือเวลาอีก ${thr/60} นาที`,thr===60?'bad':'warn');
  }
  if(rem<=0)submitMock('time');
}
function submitMock(reason){
  if(!M||M.status!=='run')return;
  clearInterval(tickT);closeModal(-1);
  if(MOCK_JOB&&MOCK_JOB.begun){MOCK_JOB.ctl.abort();MOCK_JOB=null}M.filling=false;
  const end=Math.min(Date.now(),M.endAt),n=M.items.length,score=M.items.filter((q,j)=>M.picks[j]===q.answer).length;
  const groups=groupStats(M.items,M.picks,q=>q.subName);
  Object.assign(M,{status:'done',endedAt:end,used:(end-M.startAt)/1000,score,pct:n?score/n:0,auto:reason||'',groups,away:false});
  recordCards(M.items,M.picks);logQs(M.items,M.picks);if(M.pct>=PASS_PCT)awardPass();
  addHist({at:M.startAt,kind:'mock',title:`สอบจริง · ${M.catName}`,n,score,pct:M.pct,used:M.used,limit:M.mins*60,groups,viol:M.viol.length,auto:M.auto});
  saveM();
  if(VIEW!=='mock')setView('mock');else renderMock();
  window.scrollTo({top:0});
  if(reason==='time')toast('หมดเวลา ระบบส่งข้อสอบให้อัตโนมัติแล้ว','bad');
  if(reason==='cheat')toast(`ออกนอกหน้าสอบครบ ${M.limit} ครั้ง ระบบส่งข้อสอบอัตโนมัติ`,'bad');
}
async function askSubmit(){
  const un=M.picks.filter(p=>p==null).length;
  const r=await modal(`<p class="mt">ส่งข้อสอบเลยไหม</p><p>${un?`ยังไม่ได้ตอบ ${un} ข้อ ข้อที่ไม่ได้ตอบนับเป็นผิด`:'ตอบครบทุกข้อแล้ว'}</p><p class="src">ส่งแล้วแก้คำตอบไม่ได้อีก</p>`,[{t:'กลับไปทำต่อ'},{t:'ส่งข้อสอบ',cls:'primary'}]);
  if(r===1)submitMock('');
}

/* ---------- anti-cheat: tab switch, minimise, other window/app, reload ---------- */
let unloading=false; // reload/close is counted once on resume, not again here
function away(reason){
  if(!M||M.status!=='run'||M.away||unloading||Date.now()<graceUntil)return;
  M.away=true;M.viol.push({at:Date.now(),reason});saveM();renderBar();
  if(M.viol.length>=M.limit&&M.action==='submit')submitMock('cheat');
}
function back(){
  if(!M||M.status!=='run'||!M.away||document.hidden||!document.hasFocus())return;
  M.away=false;saveM();renderBar();warnViol();
}
function warnViol(){
  const k=M.viol.length,last=M.viol[k-1];
  const tail=k>=M.limit?'เกินจำนวนที่กำหนดแล้ว ระบบบันทึกไว้ในผลสอบ':M.action==='submit'?`ถ้าครบ ${M.limit} ครั้ง ระบบจะส่งข้อสอบทันที`:'ทุกครั้งจะถูกบันทึกไว้ในผลสอบ';
  modal(`<p class="mt">⚠️ ตรวจพบการออกจากหน้าสอบ</p><p>${esc(last.reason)}</p><p><b>ครั้งที่ ${k} จาก ${M.limit}</b></p><p class="src">${tail}</p>`,[{t:'กลับไปทำข้อสอบ',cls:'primary'}]);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)away('เปลี่ยนแท็บหรือย่อหน้าต่าง');else setTimeout(back,50)});
window.addEventListener('blur',()=>setTimeout(()=>{if(!document.hasFocus())away(document.hidden?'เปลี่ยนแท็บหรือย่อหน้าต่าง':'สลับไปหน้าต่างหรือโปรแกรมอื่น')},150));
window.addEventListener('focus',()=>setTimeout(back,50));
window.addEventListener('beforeunload',e=>{if(M&&M.status==='run'){unloading=true;setTimeout(()=>{unloading=false},1500);e.preventDefault();e.returnValue=''}});

/* ---------- mock render ---------- */
function renderMock(){
  if(VIEW!=='mock')return;
  const el=document.getElementById('sheet'),app=document.querySelector('.app'),tb=document.getElementById('tbar');
  const running=M&&M.status==='run';
  app.classList.toggle('exam',!!running);tb.hidden=!running;
  if(running){head(`สอบจริง · ${M.catName}`,`${M.items.length} ข้อ · ${fmtMins(M.mins)}`);renderBar();renderRun(el);return}
  if(M&&M.status==='done'){head(`ผลสอบ · ${M.catName}`,'');renderMockDone(el);return}
  head('สอบจริง (Mock Exam)','จับเวลาเหมือนห้องสอบ หมดเวลาส่งอัตโนมัติ และตรวจจับการออกนอกหน้าสอบ');
  if(G&&G.status==='gen'){
    el.innerHTML=`<div class="state"><div class="spin" aria-hidden="true"></div><p><b>กำลังเตรียมข้อสอบ ${G.n} ข้อ</b></p><p class="src" id="mgenp">กำลังค้นข้อสอบในคลังก่อน ที่ขาด AI จะสร้างเพิ่ม</p><div class="btnrow"><button class="primary" id="mearly" hidden></button><button class="ghost" id="mcancel">ยกเลิก</button></div></div>`;
    document.getElementById('mearly').onclick=beginEarly;
    if(G.job&&G.job.live.length){const b=document.getElementById('mearly'),k=G.job.live.length;if(k<G.n){b.hidden=false;b.textContent=`เริ่มสอบเลย (มีแล้ว ${k} ข้อ ที่เหลือ AI สร้างเพิ่มระหว่างสอบ)`}}
    document.getElementById('mcancel').onclick=()=>{const c=G&&G.ctl;G=null;if(c)c.abort();renderMock()};return;
  }
  if(G&&G.status==='error'){
    el.innerHTML=`<div class="state"><p><b>${esc(G.err)}</b></p><div class="btnrow"><button class="primary" id="mretry">ลองอีกครั้ง</button><button class="ghost" id="mback">กลับไปตั้งค่า</button></div></div>`;
    document.getElementById('mretry').onclick=buildMock;document.getElementById('mback').onclick=()=>{G=null;renderMock()};return;
  }
  if(G&&G.status==='ready'){
    const n=G.items.length,act=MS.action==='submit'?'ระบบจะส่งข้อสอบอัตโนมัติ':'ระบบจะแจ้งเตือนและบันทึกไว้ในผลสอบ';
    el.innerHTML=`<div class="state"><p class="mt">ข้อสอบพร้อมแล้ว ${n} ข้อ · ${fmtMins(mockMins())}</p>${mockRepHTML(G,n)}
      <ul class="rules"><li>เวลานับถอยหลังทันทีที่กดเริ่มสอบ และไม่หยุดแม้ปิดหน้าไป</li><li>ระบบเตือนเมื่อเหลือ 10, 5 และ 1 นาที</li><li>หมดเวลา ระบบส่งข้อสอบให้อัตโนมัติ และแก้คำตอบไม่ได้อีก</li><li>ห้ามเปลี่ยนแท็บ ย่อหน้าต่าง สลับไปโปรแกรมอื่น หรือรีโหลดหน้า ถ้าครบ ${MS.limit} ครั้ง ${act}</li><li>ระหว่างสอบเลื่อนไปข้อไหนก็ได้ และเปลี่ยนคำตอบได้จนกว่าจะส่ง</li></ul>
      <div class="btnrow"><button class="primary" id="mbegin">เริ่มสอบ</button><button class="ghost" id="mback">ยกเลิก</button></div></div>`;
    document.getElementById('mbegin').onclick=beginMock;document.getElementById('mback').onclick=()=>{G=null;renderMock()};return;
  }
  renderSetup(el);
}
/* ผลตรวจชุดข้อสอบ: ครบไหม เติมจากไหน และถ้าไม่ครบ วิชาไหนขาดเท่าไรเพราะอะไร */
function mockRepHTML(G,n){
  const r=G.rep||{short:[],extra:{}},nm=id=>(SUBJ.find(x=>x.id===id)||{}).name||id;
  const ex=Object.entries(r.extra||{}).filter(([,k])=>k>0).map(([id,k])=>`${nm(id)} ${k} ข้อ`);
  const why=s=>s.err?errCopy(s.err.code,'สร้างข้อสอบ'):activeAI()?'สร้างเพิ่มแล้วได้ข้อซ้ำหรือข้อที่ใช้ไม่ได้':'คลังข้อสอบมีไม่พอ ใส่ AI key เพื่อสร้างเพิ่ม';
  const sh=r.short.map(s=>`<li>${esc(s.name)} ได้ ${s.got} จาก ${s.want} ข้อ · ${esc(why(s))}</li>`).join('');
  const fix=[r.dup?`ตัดข้อซ้ำออกแล้ว ${r.dup} ข้อ`:'',r.bad?`ตัดข้อที่ไม่สมบูรณ์ออกแล้ว ${r.bad} ข้อ`:'',ex.length?`เติมจาก ${ex.join(', ')}`:'',r.old?`ใช้ข้อที่เคยตอบถูกแล้ว ${r.old} ข้อ`:''].filter(Boolean).join(' · ');
  if(n<G.n)return `<p class="catnote warn">ตรวจแล้วได้ ${n} จาก ${G.n} ข้อ ขาด ${G.n-n} ข้อ สอบเท่าที่มีได้ หรือกลับไปสร้างใหม่</p>${sh?`<ul class="rules">${sh}</ul>`:''}${fix?`<p class="src">${fix}</p>`:''}`;
  return `<p class="catnote">✓ ตรวจชุดข้อสอบแล้ว ครบ ${n} ข้อ ไม่มีข้อซ้ำ${fix?` · ${fix}`:''}</p>${sh&&ex.length?`<p class="src">วิชาที่ได้ไม่ครบ: ${r.short.map(s=>`${esc(s.name)} ${s.got}/${s.want}`).join(', ')}</p>`:''}`;
}
function mockPickHTML(ai){
  const list=mockSubjs(MS.cat),picked=new Set(mockPicked(MS.cat));
  return `<div class="field"><span class="fl">รายวิชาที่ใช้ออกข้อสอบ</span>
    <p class="src" style="margin:0">${picked.size?`เลือกไว้ ${picked.size} วิชา · ออกข้อสอบเฉพาะวิชาที่เลือก`:'ยังไม่ได้เลือก · ออกข้อสอบจากทุกวิชาในหมวดนี้'}</p>
    <div class="mpick">${list.map(s=>{const ok=mockOK(s,ai);return `<button type="button" class="mchip" data-mpick="${esc(s.id)}" aria-pressed="${picked.has(s.id)}"${ok?'':' disabled title="ต้องตั้งค่า AI หรือยังไม่มีข้อมูลวิชานี้"'}>${picked.has(s.id)?'✓ ':''}${esc(s.name)}</button>`}).join('')}</div>
    <div class="btnrow" style="justify-content:flex-start;margin:0"><button type="button" class="ghost" id="mpall">เลือกทั้งหมด</button>${picked.size?'<button type="button" class="ghost" id="mpclear">ล้างที่เลือก (ใช้ทุกวิชา)</button>':''}</div></div>`;
}
function renderSetup(el){
  const ai=!!activeAI(),opt=(v,t,cur)=>`<option value="${v}"${String(v)===String(cur)?' selected':''}>${t}</option>`;
  const note=MS.cat==='gen'
    ?(ai?'<p class="catnote">แบบข้อสอบจริง 80 ข้อ: คณิตศาสตร์/การคิดวิเคราะห์ 40 (อนุกรม 5 · คณิตทั่วไป 5 · ตาราง 5 · เงื่อนไขสัญลักษณ์ 10 · อุปมาอุปไมย 5 · เงื่อนไขภาษา 5 · มิติสัมพันธ์ 5) · ภาษาไทย 15 (เรียงประโยค 5 · บทความ/สรุปใจความ 10) · ภาษาอังกฤษ 25 (Conversation 5 · Grammar 5 · Vocabulary 5 · Reading 10) · ตั้งจำนวนข้ออื่นจะเทียบสัดส่วนเดียวกัน</p>'
        :'<p class="catnote">แบบข้อสอบจริง 80 ข้อ: คณิตศาสตร์/การคิดวิเคราะห์ 40 · ภาษาไทย 15 · ภาษาอังกฤษ 25</p><p class="catnote warn">ยังไม่ได้ตั้งค่า AI: ภาษาไทยส่วนเรียงประโยคต้องใช้ AI จึงข้ามไป และแบ่งจำนวนข้อให้วิชาอื่นแทน ตั้งค่า AI ในแถบซ้ายเพื่อให้ครบตามแบบข้อสอบจริง</p>')
    :`<p class="catnote">${jobTopics(MS.cat).join(' · ')}</p><p class="catnote warn">${!ai?'หมวดนี้ต้องใช้ AI สร้างข้อสอบ ตั้งค่า AI ในแถบซ้ายก่อน':activeCards().some(c=>jobTopics(MS.cat).includes(c.topic))?`ออกข้อสอบจากบัตรความรู้ ${activeCards().filter(c=>jobTopics(MS.cat).includes(c.topic)).length} ใบที่ AI ย่อยจากเอกสารในคลัง เน้นเรื่องที่ยังไม่เคยถามและที่เคยตอบผิด หัวข้อที่ยังไม่มีบัตร AI ใช้หลักการทั่วไป`:DOCS.length?`AI ใช้เอกสาร ${DOCS.length} ไฟล์ในคลังความรู้ประกอบ ข้อที่มาจากเอกสารจะมีอ้างอิงหน้า หัวข้อที่เอกสารไม่ครอบคลุม AI ใช้ความรู้ทั่วไป`:'ยังไม่มีเอกสารในคลังความรู้ AI สร้างจากความรู้ทั่วไป ตัวเลขหรือระเบียบเฉพาะของ ธ.ก.ส. อาจไม่ตรงกับปัจจุบัน อัปโหลดเอกสารได้ที่เมนูคลังความรู้'}</p>`;
  el.innerHTML=`<div class="form">
    <div class="field"><span class="fl" id="mcat-l">วิชา</span><div class="seg segbig" role="group" aria-labelledby="mcat-l"><button data-cat="gen" aria-pressed="${MS.cat==='gen'}">${CATS.gen}</button><button data-cat="spec" aria-pressed="${MS.cat==='spec'}">${CATS.spec}</button><button data-cat="fin" aria-pressed="${MS.cat==='fin'}">${CATS.fin}</button></div></div>
    ${mockPickHTML(ai)}
    ${note}
    <div class="grid2">
      <div class="field"><label for="mn">จำนวนข้อ</label><select id="mn">${MOCK_N.map(v=>opt(v,v+' ข้อ',MS.n)).join('')}</select></div>
      <div class="field"><label for="mmin">เวลาสอบ</label><select id="mmin">${MOCK_MIN.map(v=>opt(v,fmtMins(v),MS.min)).join('')}${opt('custom','กำหนดเอง',MS.min)}</select></div>
      <div class="field" id="mcustw" ${MS.min==='custom'?'':'hidden'}><label for="mcust">กำหนดเวลาเอง (นาที)</label><input class="tx" id="mcust" type="number" min="1" max="300" inputmode="numeric" value="${esc(MS.custom)}"></div>
    </div>
    <fieldset class="cheat"><legend>ระบบกันโกง (ผู้คุมสอบกำหนด)</legend>
      <p class="src">ตรวจจับการเปลี่ยนแท็บ ย่อหน้าต่าง สลับไปหน้าต่างหรือโปรแกรมอื่น และการรีโหลดหน้า</p>
      <div class="grid2">
        <div class="field"><label for="mlim">เมื่อออกนอกหน้าสอบครบ</label><select id="mlim">${[1,2,3,4,5].map(v=>opt(v,v+' ครั้ง',MS.limit)).join('')}</select></div>
        <div class="field"><label for="mact">ให้ระบบ</label><select id="mact">${opt('warn','แจ้งเตือนและบันทึก',MS.action)}${opt('submit','ส่งข้อสอบอัตโนมัติ',MS.action)}</select></div>
      </div>
    </fieldset>
    <button class="primary" id="mgen" ${isJobG(MS.cat)&&!ai&&!bankFor(SUBJ.find(x=>x.id===ALL_OF[MS.cat])).length?'disabled':''}>สร้างข้อสอบ</button>
  </div>`;
  const $=id=>document.getElementById(id);
  /* เลือกหมวดความรู้ความสามารถทั่วไป: ตั้งเป็นแบบข้อสอบจริง 80 ข้อ 90 นาทีทุกครั้ง (เปลี่ยนเองได้หลังเลือก) */
  el.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{if(MS.cat===b.dataset.cat)return;MS.cat=b.dataset.cat;if(MS.cat==='gen'){MS.n=80;MS.min=90}saveMS();renderMock()});
  el.querySelectorAll('[data-mpick]').forEach(b=>b.onclick=()=>{const id=b.dataset.mpick,l=new Set(MS.pick[MS.cat]||[]);if(l.has(id))l.delete(id);else l.add(id);MS.pick[MS.cat]=[...l];saveMS();renderMock()});
  const mc=$('mpclear');if(mc)mc.onclick=()=>{MS.pick[MS.cat]=[];saveMS();renderMock()};
  const ma=$('mpall');if(ma)ma.onclick=()=>{MS.pick[MS.cat]=mockSubjs(MS.cat).filter(s=>mockOK(s,!!activeAI())).map(s=>s.id);saveMS();renderMock()};
  $('mn').onchange=e=>{MS.n=+e.target.value;saveMS()};
  $('mmin').onchange=e=>{const v=e.target.value;MS.min=v==='custom'?'custom':+v;saveMS();$('mcustw').hidden=MS.min!=='custom';if(MS.min==='custom')$('mcust').focus()};
  $('mcust').onchange=e=>{MS.custom=Math.max(1,Math.min(300,Math.round(+e.target.value||60)));e.target.value=MS.custom;saveMS()};
  $('mlim').onchange=e=>{MS.limit=+e.target.value;saveMS()};
  $('mact').onchange=e=>{MS.action=e.target.value;saveMS()};
  $('mgen').onclick=buildMock;
}
function renderBar(){
  const tb=document.getElementById('tbar');if(!M||M.status!=='run'||tb.hidden)return;
  const n=M.items.length,answered=M.picks.filter(p=>p!=null).length,v=M.viol.length;
  tb.innerHTML=`<span class="clock" id="tclock" role="timer" aria-label="เวลาที่เหลือ"></span><span class="tmeta">ตอบแล้ว ${answered}/${n}${M.filling?` · AI กำลังเพิ่มข้อ (${n}/${M.target})`:''}</span><span class="tmeta${v?' bad':''}">ออกนอกหน้า ${v}/${M.limit}</span><button class="primary" id="msubmit">ส่งข้อสอบ</button>`;
  document.getElementById('msubmit').onclick=askSubmit;tick();
}
function renderRun(el){
  if(M.picks[M.i]==null&&typeof freshQ==='function'){const nq=freshQ(M.items[M.i]);if(nq!==M.items[M.i]){M.items[M.i]=nq;saveM()}}
  const n=M.items.length,i=M.i,q=M.items[i],pick=M.picks[i];
  el.innerHTML=fx(`<div class="meta"><span>ข้อ ${i+1} จาก ${n}</span><span>${esc(q.subName||'')}</span></div>
    ${questionHTML(q)}
    ${choicesHTML(q,pick,false)}
    <div class="navrow"><button class="ghost" id="mprev" ${i?'':'disabled'}>← ข้อก่อนหน้า</button>${i+1>=n&&M.filling?'<button class="ghost" id="mnext" disabled>AI กำลังสร้างข้อถัดไป…</button>':`<button class="${pick!=null?'primary':'ghost'}" id="mnext">${i+1<n?'ข้อต่อไป →':'ส่งข้อสอบ'}</button>`}</div>
    <div><p class="lbl" style="margin-bottom:6px">ไปยังข้อ (สีทึบ = ตอบแล้ว)</p><div class="pal">${M.items.map((_,j)=>`<button class="pn${M.picks[j]!=null?' done':''}${j===i?' cur':''}" data-j="${j}" aria-label="ข้อ ${j+1}${M.picks[j]!=null?' ตอบแล้ว':''}"${j===i?' aria-current="true"':''}>${j+1}</button>`).join('')}</div></div>`);
  const go=j=>{M.i=j;saveM();renderRun(el);el.scrollIntoView({block:'start',behavior:'smooth'})};
  el.querySelectorAll('.ch').forEach(b=>b.onclick=()=>{if(M.status!=='run')return;M.picks[M.i]=+b.dataset.j;saveM();renderBar();renderRun(el)});
  el.querySelectorAll('.pn').forEach(b=>b.onclick=()=>go(+b.dataset.j));
  document.getElementById('mprev').onclick=()=>go(i-1);
  document.getElementById('mnext').onclick=()=>{if(i+1<n)go(i+1);else askSubmit()};
}
function renderMockDone(el){
  const n=M.items.length,g=grade(M.pct),sw=strongWeak(M.groups);
  const why=M.auto==='time'?'หมดเวลา ระบบส่งข้อสอบอัตโนมัติ':M.auto==='cheat'?`ออกนอกหน้าสอบครบ ${M.limit} ครั้ง ระบบส่งข้อสอบอัตโนมัติ`:'';
  el.innerHTML=fx(`<div class="result">
    <p class="lbl">${esc(M.catName)} · ${fmtDate(M.startAt)}</p>
    <div class="scorebox"><div><p class="big">${M.score}/${n}</p><p class="src">คะแนนรวม</p></div><div><p class="big">${pctS(M.pct)}</p><p class="src">ร้อยละ</p></div><div><p class="big g-${g}">${g}</p><p class="src">เกรด</p></div></div>
    <p class="src" style="margin:0">ใช้เวลา ${fmtDur(M.used)} จาก ${fmtMins(M.mins)}${M.viol.length?` · ออกนอกหน้าสอบ ${M.viol.length} ครั้ง`:''}</p>
    ${why?`<p class="autonote">${esc(why)}</p>`:''}
    <div class="anal"><p class="lbl">วิเคราะห์ราย${isJobG(M.cat)?'หัวข้อ':'วิชา'}</p>${M.groups.map(barRow).join('')}</div>
    ${swHTML(sw)}
    ${M.viol.length?`<details class="vlog"><summary>บันทึกการออกนอกหน้าสอบ (${M.viol.length} ครั้ง)</summary><ol>${M.viol.map(v=>`<li>นาทีที่ ${fmtClock((v.at-M.startAt)/1000)} · ${esc(v.reason)}</li>`).join('')}</ol></details>`:''}
    <div class="btnrow mnewrow"><button class="primary big" id="mnew">🔄 สอบชุดใหม่</button><button class="ghost" id="mhist">ดูประวัติสอบ</button></div>
    <details class="revwrap"><summary><svg class="dd" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 5l6 6 6-6M6 12l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg> ดูเฉลยรายข้อ ${n} ข้อ (ถูก ${M.score} · ผิด/ไม่ได้ตอบ ${n-M.score})</summary>
    <div class="review"><div class="revhead"><p class="lbl">กดแต่ละข้อเพื่อดูเฉลยและถาม AI</p><label><input type="checkbox" id="onlywrong"> เฉพาะข้อที่ผิด</label></div>
    ${M.items.map((q,j)=>{const p=M.picks[j],ok=p===q.answer;return `<details data-j="${j}" data-ok="${ok?1:0}"><summary><span>ข้อ ${j+1}: ${esc(qLabel(q))}</span><span class="${ok?'o':'x'}">${p==null?'ไม่ได้ตอบ':ok?'ถูก':'ผิด'}</span></summary><div class="body"></div></details>`}).join('')}
    </div></details></div>`);
  document.getElementById('mnew').onclick=()=>{M=null;saveM();renderMock()};
  document.getElementById('mhist').onclick=()=>setView('hist');
  document.getElementById('onlywrong').onchange=e=>el.querySelectorAll('.review details').forEach(d=>d.hidden=e.target.checked&&d.dataset.ok==='1');
  el.querySelectorAll('.review details').forEach(d=>d.addEventListener('toggle',()=>{
    if(!d.open)return;const j=+d.dataset.j,q=M.items[j],p=M.picks[j],b=d.querySelector('.body');
    if(!b.dataset.f){b.dataset.f='1';b.innerHTML=fx(`${questionHTML(q)}${choicesHTML(q,p,true)}${explainHTML(q,p)}${askHTML('m'+j,q,p)}`)}
    wireAsk('m'+j,q,p);
  }));
}

/* ---------- history view ---------- */
function renderHist(){
  if(VIEW!=='hist')return;
  head('ประวัติสอบ','เก็บไว้ในเบราว์เซอร์เครื่องนี้ (ยังไม่ซิงก์ข้ามเครื่อง)');
  const el=document.getElementById('sheet');
  if(!HIST.length){el.innerHTML=`<div class="state"><p><b>ยังไม่มีประวัติสอบ</b></p><p class="src">ทำข้อสอบในโหมดฝึกหรือสอบจริงจนจบ ผลจะมาอยู่ที่นี่</p><button class="primary" id="hgo">ไปสอบจริง</button></div>`;document.getElementById('hgo').onclick=()=>setView('mock');return}
  const list=HIST.filter(h=>HF==='all'||h.kind===HF).slice().reverse();
  const avg=list.length?list.reduce((a,h)=>a+h.pct,0)/list.length:0,last=list[0];
  const sw=strongWeak(mergeGroups(list.flatMap(h=>h.groups||[])));
  const tab=(v,t)=>`<button data-hf="${v}" aria-pressed="${HF===v}">${t}</button>`;
  el.innerHTML=`<div class="seg" role="group" aria-label="กรองประวัติ" style="grid-template-columns:repeat(3,1fr)">${tab('all','ทั้งหมด')}${tab('mock','สอบจริง')}${tab('practice','ฝึก')}</div>
    <div class="tiles"><div class="tile">จำนวนครั้งที่สอบ<b>${list.length}</b></div><div class="tile">คะแนนเฉลี่ย<b>${list.length?pctS(avg):'-'}</b></div><div class="tile">ครั้งล่าสุด<b>${last?pctS(last.pct):'-'}</b></div></div>
    ${swHTML(sw)}
    <div class="hlist">${list.length?list.map(h=>`<div class="hrow"><div class="t"><b>${esc(h.title)}</b><span class="src">${fmtDate(h.at)} · ${h.n} ข้อ · ใช้เวลา ${fmtDur(h.used)}${h.limit?` จาก ${Math.round(h.limit/60)} นาที`:''}</span><span>${h.kind==='mock'?'<span class="badge m">สอบจริง</span>':''}${h.auto==='time'?'<span class="badge">หมดเวลา</span>':''}${h.auto==='cheat'?'<span class="badge">ส่งเพราะออกนอกหน้า</span>':''}${h.viol?`<span class="badge">ออกนอกหน้า ${h.viol} ครั้ง</span>`:''}</span></div><div class="hp g-${grade(h.pct)}">${pctS(h.pct)}<small>${h.score}/${h.n}</small></div></div>`).join(''):'<p class="src">ไม่มีรายการในหมวดนี้</p>'}</div>
    <div class="navrow"><span class="src">เก็บล่าสุดไม่เกิน 300 ครั้ง</span><button class="ghost" id="hclear">ล้างประวัติ</button></div>`;
  el.querySelectorAll('[data-hf]').forEach(b=>b.onclick=()=>{HF=b.dataset.hf;renderHist()});
  document.getElementById('hclear').onclick=async()=>{if(await modal('<p class="mt">ล้างประวัติสอบทั้งหมด?</p><p class="src">ลบแล้วกู้คืนไม่ได้</p>',[{t:'ยกเลิก'},{t:'ล้างประวัติ',cls:'primary'}])===1){HIST=[];saveHist();renderHist()}};
}
