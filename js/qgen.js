/* qgen.js — เมนู "สร้างโจทย์": ดูจำนวนโจทย์ของแต่ละวิชา และเติมให้ครบขั้นต่ำ (ค่าเริ่มต้น 50 ข้อ) อัตโนมัติ
   จำนวนของวิชา = ข้อสอบจริงจากไฟล์ + โจทย์ในคลังโจทย์กลาง (qpool)
   เครื่องประมวลผลหลัก (AI ในเครื่องเปิดอยู่) เติมเองเมื่อว่าง: ทีละวิชา ทีละ 10 ข้อ ใช้ AI ในเครื่องก่อน (ฟรี)
   AI ในเครื่องสร้างไม่ได้ (วิชาที่ต้องดูรูป / สร้างไม่สำเร็จ / ตรวจเฉลยตัวเองไม่ผ่าน) → สลับไปใช้ AI คลาวด์ตัวหลัก
   โจทย์ที่ AI ในเครื่องสร้าง ให้ AI ในเครื่องแก้ซ้ำโดยไม่เห็นเฉลย เก็บเฉพาะข้อที่คำตอบตรงกัน
   วิชาที่ระบบสร้างโจทย์ด้วยโปรแกรม (ไม่ใช้ AI) สร้างได้ไม่จำกัดอยู่แล้ว · วิชาจากไฟล์ส่วนตัวไม่แบ่งเข้าคลังกลาง จึงไม่เติม */
const QGEN_KEY='exam-qgen';
const QGEN={auto:true,min:50,local:{},log:[],busy:'',counts:null,countAt:0,tickAt:0};
try{Object.assign(QGEN,JSON.parse(localStorage.getItem(QGEN_KEY)||'{}'));QGEN.busy='';QGEN.counts=null;QGEN.countAt=0}catch(e){}
const saveQGen=()=>{try{const {auto,min,local,log}=QGEN;localStorage.setItem(QGEN_KEY,JSON.stringify({auto,min,local,log:log.slice(0,30)}))}catch(e){}};
const QGEN_BATCH=10,QGEN_LEVELS=[3,2,4,1,5];
/* วิชาที่ต้องเติม: ใช้ AI สร้างโจทย์ และแบ่งเข้าคลังกลางได้ */
/* วิชาผลิตภัณฑ์ ธ.ก.ส. (s.psc): ไม่มี AI ก็สร้างจากเนื้อหาเว็บได้ แต่มี AI แล้วให้ AI คิดทั้งหมด จึงเติมเข้าคลังกลางด้วย (เดิมขึ้น ไม่ใช้เครดิต และไม่เคยถูกเติม) */
const qgenAI=s=>!!(s&&(s.ai||s.psc));
const qgenSubj=s=>qgenAI(s)&&!s.doc&&!isAllSub(s.id);
async function qgenCounts(force){
  /* อ่านคลังกลางทั้งชุด (หลายร้อยรายการ) → เก็บไว้ 1 ชั่วโมง (เดิม 10 นาที กินโควตาอ่านฟรีรายวัน) */
  if(!force&&QGEN.counts&&Date.now()-QGEN.countAt<60*60e3)return QGEN.counts;
  const pool={};
  try{const all=typeof poolAll==='function'?await poolAll():null;
    if(all)for(const x of all)pool[x.sub]=(pool[x.sub]||0)+((x.items||[]).length);
    else{const f=await fb(),snap=await f.fs.getDocs(f.fs.collection(f.db,'qpool'));
      for(const d of snap.docs){const x=d.data();pool[x.sub]=(pool[x.sub]||0)+((x.items||[]).length)}}}catch(e){console.warn('qgen count',e&&e.code||e)}
  const out={};
  for(const s of SUBJ){if(isAllSub(s.id))continue;const real=bankFor(s,true).length;out[s.id]={real,pool:pool[s.id]||0,total:real+(pool[s.id]||0)}}
  QGEN.counts=out;QGEN.countAt=Date.now();return out;
}
/* ใช้ AI ตัวไหนกับวิชานี้: AI ในเครื่องก่อน ยกเว้นวิชาที่ต้องดูรูป หรือ AI ในเครื่องสร้างไม่สำเร็จ 2 รอบติด (จำไว้ 1 วัน) */
function qgenRoute(s,manual){
  const lf=QGEN.local[s.id],localBad=s.figOnly||(lf&&lf.fail>=2&&Date.now()-lf.at<864e5);
  if(localUp()&&!localBad)return{p:'local',model:LLMHOST.model};
  const p=activeAI();if(p&&p!=='claude')return{p,model:''};
  return manual&&localUp()?{p:'local',model:LLMHOST.model}:null;
}
/* AI ในเครื่องแก้โจทย์ที่ตัวเองสร้างซ้ำ (สลับตำแหน่งตัวเลือก ไม่บอกเฉลย) เก็บเฉพาะข้อที่ได้คำตอบเดิม */
async function qgenSelfCheck(items,signal){
  if(!items.length)return items;
  const mix=items.map(q=>{const o=shuffle(q.choices.map((t,j)=>j));return{q,o}});
  const text=`แก้ข้อสอบปรนัยต่อไปนี้ทีละข้ออย่างรอบคอบ คิดทีละขั้นก่อนตอบ
${mix.map(({q,o},i)=>`ข้อ ${i}: ${q.stem}\n${o.map((j,k)=>`  ${k}) ${q.choices[j]}`).join('\n')}`).join('\n\n')}
ตอบเป็น JSON เท่านั้น: {"answers":[{"i":0,"answer":0}]} answer คือเลขตัวเลือกที่ถูก (เริ่มจาก 0) ถ้าไม่มีตัวเลือกที่ถูกหรือโจทย์ไม่ครบ ให้ answer เป็น -1`;
  const sig=Object.assign(new AbortController().signal,{route:{p:'local',model:LLMHOST.model}});
  const r=await aiJSON(text,{signal:signal||sig});
  const got=new Map((r&&Array.isArray(r.answers)?r.answers:[]).map(a=>[+a.i,+a.answer]));
  return mix.filter(({q,o},i)=>{const a=got.get(i);return Number.isInteger(a)&&a>=0&&o[a]===q.answer}).map(x=>x.q);
}
/* สร้างโจทย์ใหม่ k ข้อให้วิชา s แล้วส่งเข้าคลังโจทย์กลาง · คืน {n, by} */
async function qgenRun(s,k,manual){
  if(!ME)throw{code:'login'};
  const route=qgenRoute(s,manual);if(!route)throw{code:'no_ai'};
  const level=QGEN_LEVELS[Math.floor(Math.random()*QGEN_LEVELS.length)];
  const ctl=new AbortController();ctl.signal.route=route;
  QGEN.busy=s.id;QGEN.ctl=ctl;QGEN.cur={sub:s.name,level,by:route.p,at:Date.now(),k};if(VIEW==='qgen')renderQGen();
  const run=async rt=>{ctl.signal.route=rt;
    const prev=GEN_AVOID;GEN_AVOID=[...avoidFor(s),...qgenAvoid(s)].slice(0,40);
    try{return s.psc?await pscGenAI(s,level,k,{signal:ctl.signal}):await makeNew0(s,level,k,{signal:ctl.signal},atLevel(bankFor(s,true),level))}finally{GEN_AVOID=prev}};
  let items=[],by=route.p;
  try{
    try{items=await run(route)}catch(e){if(route.p!=='local'||(e&&e.code==='cancelled'))throw e;items=[]}
    if(route.p==='local'&&items.length){const before=items.length;items=await qgenSelfCheck(items);QGEN.lastDrop=before-items.length}
    if(route.p==='local'){
      const lf=QGEN.local[s.id]||{fail:0,at:0};
      if(items.length){lf.fail=0}else{lf.fail++;lf.at=Date.now()}QGEN.local[s.id]=lf;
      /* AI ในเครื่องสร้างไม่ได้ → ใช้ AI คลาวด์แทนในรอบเดียวกัน */
      const p=activeAI();
      if(!items.length&&p&&p!=='claude'){by=p;items=await run({p,model:''})}
    }
    items=items.filter(q=>q&&q.gen==='ai');
    /* ข้อที่เดาจากความยาวได้: ปรับตัวเลือกก่อนเก็บ ปรับไม่ผ่านก็ไม่เก็บ */
    const fixed=[];for(const q of items){if(!lenTell(q)){fixed.push(q);continue}
      try{const nq=await balanceChoices(q,Object.assign(new AbortController().signal,{route:by==='local'?route:{p:by,model:''}}));if(nq)fixed.push(nq)}catch(e){}}
    items=fixed;
    if(items.length)await poolPut(s,level,items.map(q=>({...q,qgen:by})));
    QGEN.log.unshift({at:Date.now(),sub:s.name,n:items.length,by,level});QGEN.log=QGEN.log.slice(0,30);
    if(QGEN.counts&&QGEN.counts[s.id]){QGEN.counts[s.id].pool+=items.length;QGEN.counts[s.id].total+=items.length}
    saveQGen();return{n:items.length,by};
  }finally{QGEN.busy='';QGEN.ctl=null;QGEN.cur=null;if(VIEW==='qgen')renderQGen()}
}
/* ---------- เริ่ม/หยุด: สร้างตามแผน (ไล่เติมทุกวิชาที่ยังไม่ถึงขั้นต่ำ ทีละวิชา ทีละ 10 ข้อ) ----------
   ใช้ AI ในเครื่องก่อน ไม่มีก็ใช้ AI คลาวด์ · วิชาที่สร้างไม่สำเร็จข้ามไปในรอบนี้ · ครบทุกวิชาหรือเครดิตหมด = หยุดเอง */
async function qgenLoop(){
  if(QGEN.run)return;
  QGEN.run=true;const st=QGEN.runStat={at:Date.now(),n:0,batches:0,fail:0,skip:new Set(),msg:''};if(VIEW==='qgen')renderQGen();
  try{
    while(QGEN.run){
      if(QGEN.busy){await new Promise(r=>setTimeout(r,1500));continue}
      const cnt=await qgenCounts();
      const need=SUBJ.filter(s=>qgenSubj(s)&&!st.skip.has(s.id)&&cnt[s.id]&&cnt[s.id].total<QGEN.min&&qgenRoute(s,true)).sort((a,b)=>cnt[a.id].total-cnt[b.id].total);
      if(!need.length){st.msg=st.skip.size?`เสร็จแล้ว (ข้าม ${st.skip.size} วิชาที่สร้างไม่สำเร็จ)`:'✓ ครบทุกวิชาแล้ว';break}
      const s=need[0];
      try{await poolDocs(s);const r=await qgenRun(s,Math.min(QGEN_BATCH,QGEN.min-cnt[s.id].total),true);st.batches++;st.n+=r.n;if(!r.n){st.fail++;st.skip.add(s.id)}}
      catch(e){const c=e&&e.code;if(c==='cancelled'||!QGEN.run)break;
        st.fail++;st.skip.add(s.id);QGEN.log.unshift({at:Date.now(),sub:s.name,n:0,by:'',err:String(c||e&&e.message||e)});saveQGen();
        if(c==='no_credit'||c==='quota'||c==='no_ai'||c==='login'){st.msg='หยุดเอง: '+errCopy(c,'สร้างโจทย์');break}}
    }
  }finally{
    QGEN.run=false;if(st.msg||st.n)toast(`สร้างตามแผน: ${st.msg||'หยุดแล้ว'} · ได้ ${st.n} ข้อ`);
    st.msg=st.msg||'หยุดแล้ว';if(VIEW==='qgen')renderQGen();
  }
}
function qgenStop(){QGEN.run=false;if(QGEN.ctl)QGEN.ctl.abort();if(VIEW==='qgen')renderQGen()}
const qgenAgo=t=>{const s=Math.max(0,Math.round((Date.now()-t)/1000));return s<60?`${s} วิ`:`${Math.floor(s/60)} นาที ${s%60} วิ`};
/* สถานะสด (อัปเดตทุกวินาทีขณะทำงาน) */
function qgenStatHTML(){
  const st=QGEN.runStat,c=QGEN.cur;
  if(!QGEN.run&&!QGEN.busy)return st?`<p class="src">รอบล่าสุด: ${esc(st.msg||'')} · ได้ ${st.n} ข้อ จาก ${st.batches} ชุด${st.fail?` · ไม่สำเร็จ ${st.fail} ชุด`:''}</p>`:'';
  const now=c?`<b>⏳ กำลังสร้าง “${esc(c.sub)}” ${c.k} ข้อ</b> ระดับ ${c.level} ด้วย ${esc(AINAME[c.by]||c.by)} · ใช้เวลาแล้ว ${qgenAgo(c.at)}`:QGEN.busy==='balance'?'<b>⏳ กำลังปรับตัวเลือกที่เดาง่าย</b>':'<b>⏳ กำลังเตรียมวิชาถัดไป…</b>';
  return `<div class="qgstat"><span class="qgdot"></span><div>${now}${QGEN.run&&st?`<br><span class="src">สร้างตามแผน เริ่มเมื่อ ${qgenAgo(st.at)}ที่แล้ว · ได้แล้ว ${st.n} ข้อ (${st.batches} ชุด)${st.fail?` · ไม่สำเร็จ ${st.fail}`:''}</span>`:''}</div></div>`;
}
setInterval(()=>{if(typeof VIEW!=='undefined'&&VIEW==='qgen'&&(QGEN.run||QGEN.busy)){const e=document.getElementById('qg-stat');if(e)e.innerHTML=qgenStatHTML()}},1000);
/* โจทย์ที่มีอยู่แล้วในคลังกลาง (บางส่วน) ส่งให้ AI เลี่ยงสร้างซ้ำ */
function qgenAvoid(s){
  const c=POOL.cache.get(s.id);if(!c)return[];
  const out=[];for(const d of c.docs)for(const raw of d.items||[]){try{out.push(String(JSON.parse(raw).stem).slice(0,120))}catch(e){}}
  return shuffle(out).slice(0,15);
}
/* เติมอัตโนมัติ: เฉพาะเครื่องที่เปิด AI ในเครื่องไว้ เมื่อไม่มีไฟล์รอประมวลผลและไม่ได้สอบอยู่ */
async function qgenTick(){
  if(!QGEN.auto||QGEN.busy||QGEN.run||!ME||!localUp())return;
  if((typeof PROC_ID!=='undefined'&&PROC_ID)||(typeof PROCQ!=='undefined'&&PROCQ.length)||(typeof AUDIT_BUSY!=='undefined'&&AUDIT_BUSY))return;
  if(typeof M!=='undefined'&&M&&M.status==='run')return;
  const cnt=await qgenCounts();
  const need=SUBJ.filter(s=>qgenSubj(s)&&cnt[s.id]&&cnt[s.id].total<QGEN.min&&qgenRoute(s))
    .sort((a,b)=>cnt[a.id].total-cnt[b.id].total);
  if(!need.length){
    QGEN.busy='balance';
    try{const r=await balanceSome(3,{p:'local',model:LLMHOST.model});if(r.ok){QGEN.balDone=(QGEN.balDone||0)+r.ok;if(VIEW==='qgen')renderQGen()}}
    finally{QGEN.busy='';}
    return}
  const s=need[0];
  try{await poolDocs(s);const r=await qgenRun(s,Math.min(QGEN_BATCH,QGEN.min-cnt[s.id].total));
    if(r.n)toast(`เติมโจทย์ “${s.name}” ${r.n} ข้อ (${AINAME[r.by]||r.by}) · มี ${cnt[s.id].total} จาก ${QGEN.min} ข้อ`)}
  catch(e){console.warn('qgen',e&&e.code||e);QGEN.log.unshift({at:Date.now(),sub:s.name,n:0,by:'',err:String(e&&e.code||e&&e.message||e)});saveQGen()}
}
setInterval(()=>{qgenTick().catch(()=>{})},90e3);

function qgenDocData(s){
  const ds=typeof subjDocs==='function'?subjDocs(s):[DOCS.find(x=>x.id===s.doc)].filter(Boolean),ids=new Set(ds.map(x=>x.id));
  const q=CARDS.filter(c=>c.type==='q'&&(ids.has(c.docId)||inSubj(c,s.name))).length;
  const cards=activeCards().filter(c=>ids.has(c.docId)||inSubj(c,s.name)).length;
  const text=ds.some(x=>(x.pages||[]).some(p=>p.text&&p.text.replace(/\s/g,'').length>=200)||+x.pagesParts>0);
  return{q,cards,text,ok:q+cards>=3||text};
}
function renderQGen(){
  if(VIEW!=='qgen')return;
  head('สร้างโจทย์','ทุกวิชาต้องมีโจทย์อย่างน้อยตามขั้นต่ำ วิชาที่ยังไม่ครบ ระบบสร้างเพิ่มเองเมื่อว่าง ด้วย AI ในเครื่องก่อน สร้างไม่ได้จึงใช้ AI คลาวด์');
  const el=document.getElementById('sheet'),cnt=QGEN.counts;
  if(!ME){el.innerHTML='<div class="state"><p><b>เข้าสู่ระบบก่อน</b></p><p class="src">โจทย์ที่สร้างจะเก็บในคลังโจทย์กลางให้ทุกคนใช้</p></div>';return}
  if(!cnt){el.innerHTML='<div class="state"><span class="spin"></span><p>กำลังนับจำนวนโจทย์ของแต่ละวิชา...</p></div>';qgenCounts().then(()=>renderQGen());return}
  const host=localUp(),cloud=activeAI();
  const row=s=>{if(s.doc)return docRow(s);const c=cnt[s.id]||{real:0,pool:0,total:0},ok=c.total>=QGEN.min,pct=Math.min(100,c.total/QGEN.min*100);
    const rt=qgenSubj(s)?qgenRoute(s,true):null,lf=QGEN.local[s.id];
    const note=!qgenAI(s)?'โปรแกรมในเว็บสร้างโจทย์และคำนวณเฉลยเองทันที ไม่ใช้ AI ไม่เสียเครดิต':s.doc?'วิชาจากไฟล์: ใช้ข้อสอบในไฟล์ และสร้างใหม่ตอนทำข้อสอบ (ไม่เก็บเข้าคลังกลาง)'
      :QGEN.busy===s.id?'⏳ กำลังสร้าง...':ok?'✓ ครบแล้ว':`ขาด ${QGEN.min-c.total} ข้อ`+(rt?` · จะใช้ ${AINAME[rt.p]||rt.p}`:' · ยังไม่มี AI ให้ใช้')+(s.figOnly?' (ต้องดูรูป ใช้ AI คลาวด์)':lf&&lf.fail>=2?' (AI ในเครื่องสร้างไม่ได้ สลับใช้ AI คลาวด์)':'');
    return `<div class="qgrow${ok?' ok':''}"><div class="qgn"><b>${esc(s.name)}</b><span class="src">${note}</span></div>
      <div class="qgc">${!qgenAI(s)?`${c.real?`<span title="ข้อสอบจริงจากไฟล์">📄 ${c.real}</span>`:''}<b>⚙️ ไม่ใช้เครดิต</b>`:`<span title="ข้อสอบจริงจากไฟล์">📄 ${c.real}</span>${s.doc?'':`<span title="โจทย์ที่ AI สร้างในคลังกลาง">✨ ${c.pool}</span>`}<b>${s.doc?c.real:c.total}${s.doc?' ข้อ':'/'+QGEN.min}</b>`}</div>
      <div class="qgbar"><i style="width:${qgenAI(s)&&!s.doc?pct:100}%" class="${ok||!qgenAI(s)||s.doc?'ok':''}"></i></div>
      ${qgenSubj(s)?`<button class="ghost" data-qg="${esc(s.id)}" ${QGEN.busy||QGEN.run||!rt?'disabled':''}>สร้างเพิ่ม ${QGEN_BATCH} ข้อ</button>`:'<span></span>'}</div>`};
  /* วิชาจากไฟล์: ข้อมูลที่ใช้สร้างโจทย์ = ข้อสอบในไฟล์ + บัตรความรู้ + เนื้อหาหน้าเอกสาร · ไม่มีเลย = ขึ้นปุ่มลบ */
  const docRow=s=>{const d=qgenDocData(s),none=!d.ok;
    const note=none?'⚠️ ไม่มีข้อมูลให้สร้างโจทย์ (ไม่มีข้อสอบ บัตรความรู้ หรือเนื้อหาจากไฟล์)':'วิชาจากไฟล์: ใช้ข้อสอบในไฟล์ และสร้างใหม่จากเนื้อหาตอนทำข้อสอบ (ไม่เก็บเข้าคลังกลาง)';
    return `<div class="qgrow${none?' none':''}"><div class="qgn"><b>${esc(s.name)}</b><span class="src">${note}</span></div>
      <div class="qgc"><span title="ข้อสอบจากไฟล์">📄 ${d.q}</span><span title="บัตรความรู้">📚 ${d.cards}</span>${d.text?'<span title="มีเนื้อหาหน้าเอกสาร">📃 เนื้อหา</span>':''}</div>
      <div class="qgbar"><i style="width:${none?0:100}%" class="ok"></i></div>
      ${none?`<button class="ghost danger" data-qgdel="${esc(s.id)}">🗑 ลบวิชา</button>`:'<span></span>'}</div>`};
  const grp=(t,l)=>l.length?`<section class="hsec"><div class="hsech"><h2>${t}</h2></div>${l.map(row).join('')}</section>`:'';
  const gen=SUBJ.filter(s=>s.group==='gen'&&!s.child),spec=SUBJ.filter(s=>s.group==='spec'&&!isAllSub(s.id)),fin=SUBJ.filter(s=>s.group==='fin'&&!isAllSub(s.id));
  const due=SUBJ.filter(s=>qgenSubj(s)&&cnt[s.id]&&cnt[s.id].total<QGEN.min).length;
  const tells=tellQueue().length,balRt=localUp()?{p:'local',model:LLMHOST.model}:(cloud&&cloud!=='claude'?{p:cloud,model:''}:null);
  el.innerHTML=`<div class="qgtop">
      <label class="rad"><input type="checkbox" id="qg-auto" ${QGEN.auto?'checked':''}><span><b>เติมโจทย์อัตโนมัติเมื่อว่าง</b><span class="src">${host?'เครื่องนี้มี AI ในเครื่อง เติมให้ได้':'ทำงานเฉพาะเครื่องที่เปิด AI ในเครื่องไว้ (ตั้งที่ ตั้งค่า AI → AI ในเครื่องนี้)'}</span></span></label>
      <div class="hopt"><label for="qg-min">ขั้นต่ำต่อวิชา</label><input class="tx" type="number" id="qg-min" min="10" max="500" step="10" value="${QGEN.min}" style="width:90px"><span class="src">ข้อ</span>
        <button class="ghost" id="qg-re">นับใหม่</button>${typeof isReviewerMe==='function'&&isReviewerMe()?'<button class="ghost" id="qg-merge">🔗 รวมรายวิชา</button>':''}</div>
      <p class="src">AI ในเครื่อง: ${host?`<b class="okt">พร้อม</b> (${esc(LLMHOST.model)})`:`ไม่พร้อม${LLMHOST.on&&LOCALAI.why?` (${esc(LOCALAI.why)})`:''}`} · AI คลาวด์: ${cloud?esc(AINAME[cloud]||cloud):'ยังไม่ตั้ง'} · วิชาที่ยังไม่ครบ ${due} วิชา
        ${host?'':`<button class="ghost" id="qg-local">${LLMHOST.on?'🔄 ตรวจ AI ในเครื่องอีกครั้ง':'⚡ เปิดใช้ AI ในเครื่อง (Ollama)'}</button> <button class="ghost" id="qg-aiset">ตั้งค่า AI</button>`}</p>
      <div class="qgrun">${QGEN.run?'<button class="ghost danger" id="qg-stop">■ หยุด</button>':`<button class="primary" id="qg-start" ${due&&(host||(cloud&&cloud!=='claude'))?'':'disabled'}>▶ เริ่มสร้างตามแผน</button>`}
        <span class="src">${QGEN.run?'กำลังไล่เติมทุกวิชาที่ยังไม่ครบ กดหยุดได้ตลอด (ชุดที่กำลังสร้างจะถูกยกเลิก)':due?`เติม ${due} วิชาที่ยังไม่ครบให้ถึง ${QGEN.min} ข้อ ทีละวิชา ทีละ ${QGEN_BATCH} ข้อ · ${host?'ใช้ AI ในเครื่อง':'ใช้ AI คลาวด์ (เสียเครดิต)'} · ต้องเปิดหน้าเว็บไว้`:'ทุกวิชาครบขั้นต่ำแล้ว'}</span></div>
      <div id="qg-stat">${qgenStatHTML()}</div>
    </div>
    <section class="hsec"><div class="hsech"><h2>⚖️ ตัวเลือกที่เดาจากความยาวได้</h2></div>
      <p class="src">ข้อที่คำตอบที่ถูกยาวกว่าตัวเลือกอื่นชัดเจน ระบบให้ AI ย่อข้อถูกและเขียนตัวลวงให้ยาวใกล้กัน แล้วให้ AI แก้โจทย์ใหม่โดยไม่เห็นเฉลย ต้องได้ข้อเดิมจึงใช้ฉบับใหม่ (ทุกคนเห็น) ระหว่างรอปรับ ข้อเหล่านี้ถูกหยิบมาน้อยลง เครื่องที่เปิด AI ในเครื่องปรับให้เองเมื่อว่าง</p>
      <div class="hopt"><b>${tells?`รอปรับ ${tells} ข้อ`:'✓ ไม่มีข้อที่เดาจากความยาวได้'}</b>${QGEN.balDone?`<span class="src">ปรับแล้วรอบนี้ ${QGEN.balDone} ข้อ</span>`:''}
        ${tells?`<button class="ghost" id="qg-bal" ${QGEN.busy||!balRt?'disabled':''}>${QGEN.busy==='balance'?'⏳ กำลังปรับ...':`ปรับเลย 5 ข้อ${balRt?` (${esc(AINAME[balRt.p]||balRt.p)})`:''}`}</button>`:''}</div></section>
    ${grp('ความรู้ความสามารถทั่วไป',gen)}${grp(typeof SPEC_LABEL!=='undefined'?SPEC_LABEL:'ความรู้เฉพาะตำแหน่ง',spec)}${grp(GRP_LABEL.fin,fin)}
    ${QGEN.log.length?`<section class="hsec"><div class="hsech"><h2>🕘 ประวัติการสร้าง</h2></div><div class="hrec">${QGEN.log.slice(0,12).map(l=>`<div class="hrecr"><div><b>${esc(l.sub)}</b><span class="src">${fmtDate(l.at)}${l.level?` · ระดับ ${l.level}`:''}</span></div><span class="src">${l.err?'ไม่สำเร็จ: '+esc(l.err):esc(AINAME[l.by]||l.by||'')}</span><b class="${l.n?'okt':'badt'}">${l.n?'+'+l.n:'0'}</b></div>`).join('')}</div></section>`:''}`;
  const $=id=>document.getElementById(id);
  $('qg-auto').onchange=e=>{QGEN.auto=e.target.checked;saveQGen();if(QGEN.auto)qgenTick()};
  $('qg-min').onchange=e=>{QGEN.min=Math.max(10,Math.min(500,Math.round(+e.target.value/10)*10||50));saveQGen();renderQGen()};
  if($('qg-merge'))$('qg-merge').onclick=()=>mergeSubjectsDialog();
  if($('qg-start'))$('qg-start').onclick=()=>{qgenLoop()};
  /* เปิด AI ในเครื่องจากหน้านี้เลย (เหมือนติ๊ก "ใช้เครื่องนี้ประมวลผลไฟล์ด้วย AI ในเครื่อง" ในตั้งค่า AI) แล้วตรวจการเชื่อมต่อ */
  if($('qg-local'))$('qg-local').onclick=async()=>{const b=$('qg-local');b.disabled=true;b.textContent='กำลังตรวจ…';
    LLMHOST.on=true;saveHost();await pingLocal();if(typeof hostTick==='function')hostTick().catch(()=>{});
    toast(localUp()?`AI ในเครื่องพร้อมแล้ว (${LLMHOST.model}) ใช้สร้างโจทย์ฟรี`:(LOCALAI.why||'เชื่อมต่อ AI ในเครื่องไม่ได้'),localUp()?'':'bad');renderQGen();if(localUp())qgenTick()};
  if($('qg-aiset'))$('qg-aiset').onclick=()=>setView('aiset');
  if($('qg-stop'))$('qg-stop').onclick=()=>qgenStop();
  if($('qg-bal'))$('qg-bal').onclick=async()=>{QGEN.busy='balance';renderQGen();let r={ok:0,tried:0};
    try{r=await balanceSome(5,balRt)}catch(e){toast('ปรับไม่สำเร็จ: '+errCopy(e&&e.code,'ปรับตัวเลือก'),'bad')}finally{QGEN.busy=''}
    QGEN.balDone=(QGEN.balDone||0)+r.ok;toast(`ปรับตัวเลือกแล้ว ${r.ok} จาก ${r.tried} ข้อ${r.tried>r.ok?' (ข้อที่ไม่ผ่านการตรวจซ้ำ จะลองใหม่ใน 7 วัน)':''}`);renderQGen()};
  $('qg-re').onclick=async()=>{QGEN.counts=null;POOL.cache.clear();renderQGen()};
  el.querySelectorAll('[data-qgdel]').forEach(b=>b.onclick=async()=>{await deleteSubject(b.dataset.qgdel);QGEN.counts=null;setTimeout(renderQGen,300)});
  el.querySelectorAll('[data-qg]').forEach(b=>b.onclick=async()=>{const s=SUBJ.find(x=>x.id===b.dataset.qg);if(!s)return;
    try{await poolDocs(s);const r=await qgenRun(s,QGEN_BATCH,true);if(r.n)toast(`สร้าง “${s.name}” เพิ่ม ${r.n} ข้อแล้ว (${AINAME[r.by]||r.by})`);else toast('สร้างไม่สำเร็จ ลองอีกครั้ง','bad')}
    catch(e){toast('สร้างไม่สำเร็จ: '+(e&&e.code==='login'?'เข้าสู่ระบบก่อน':errCopy(e&&e.code,'สร้างโจทย์')),'bad')}});
}
