/* qcheck.js — ให้ AI ตรวจข้อสอบจากไฟล์ทีละข้อก่อนเอาไปออกข้อสอบ (ครั้งเดียวต่อข้อ)
   ตรวจ: โจทย์ครบพอจะตอบไหม · มีคำตอบถูกข้อเดียวไหม · เฉลยที่เก็บไว้ตรงกับคำตอบที่ถูกไหม
   ผลเก็บที่ config/qcheck = {m:{qKey: 1 (ผ่าน) | "รหัส|เหตุผล|เลขตัวเลือกที่ AI ว่าถูก" (ไม่ผ่าน) | 2 (ผู้ตรวจให้ผ่าน)}}
   ใช้ qcKey (คิดจากโจทย์+ตัวเลือก+เฉลย) ข้อที่ถูกแก้ทีหลังได้รหัสใหม่ จึงถูกตรวจใหม่เอง
   คนตรวจ = เครื่องของผู้ตรวจ/แอดมินที่ตั้ง AI ไว้ (ทำเบื้องหลัง นาทีละชุด) · ทุกคนอ่านผลแล้วซ่อนข้อที่ไม่ผ่าน
   ข้อที่ยังไม่ได้ตรวจยังออกข้อสอบได้ตามปกติ */
const QC_KEY='exam-qcheck',QC_PAUSE='exam-qcheck-pause',QC_BATCH=10;
let QC={};try{QC=JSON.parse(localStorage.getItem(QC_KEY)||'{}')||{}}catch(e){QC={}}
let qcBusy=false,qcWaitUntil=0,qcLoaded=0;
const QC_WHY={incomplete:'โจทย์ไม่ครบ ตอบไม่ได้',multi:'ตอบได้มากกว่าหนึ่งข้อ',none:'ไม่มีตัวเลือกที่ถูก',wrongkey:'เฉลยไม่ตรงกับคำตอบที่ถูก'};
/* รหัสข้อ: โจทย์+ตัวเลือก+เฉลย (โจทย์เหมือนกันแต่ตัวเลือกต่างกันเป็นคนละข้อ · แก้ข้อไหนก็ได้รหัสใหม่ ตรวจใหม่เอง) */
const qcKey=c=>{const q=c&&c.q;if(!q)return'';const t=String(q.stem||'')+'|'+(q.choices||[]).join('|')+'|'+q.answer;return 'q'+djb(t)+t.length};
/* ข้อนี้ AI ตรวจแล้วไม่ผ่าน (และผู้ตรวจยังไม่ได้ให้ผ่าน) */
const qcBad=c=>{const v=QC[qcKey(c)];return typeof v==='string'};
const qcSaveLocal=()=>{try{localStorage.setItem(QC_KEY,JSON.stringify(QC))}catch(e){}};
async function qcLoad(){
  if(typeof ME==='undefined'||!ME)return;
  try{const f=await fb(),s=await f.fs.getDoc(fsDoc('config','qcheck'));QC=s.exists()&&s.data().m||{};qcLoaded=Date.now();qcSaveLocal()}
  catch(e){console.warn('qcheck load',e&&e.code||e)}
}
/* ข้อที่ต้องตรวจ: ข้อจากไฟล์ที่มีเฉลยแล้ว ไม่มีรูป (AI อ่านแค่ข้อความ) และยังไม่มีผล */
function qcTodo(){
  if(typeof bankItems!=='function')return[];
  const seen=new Set();
  return bankItems().filter(c=>{if(c.docId==='builtin'||(c.figs||[]).length||/\[รูป /.test(c.q.stem+' '+c.q.choices.join(' ')))return false;
    const k=qcKey(c);if(!k||k in QC||seen.has(k))return false;seen.add(k);return true});
}
function qcStats(){
  const keys=new Set((typeof bankItems==='function'?bankItems():[]).filter(c=>c.docId!=='builtin').map(qcKey));
  for(const c of CARDS)if(c.type==='q'&&c.q&&qcBad(c))keys.add(qcKey(c));
  let ok=0,bad=0;for(const k of keys){const v=QC[k];if(v===1||v===2)ok++;else if(typeof v==='string')bad++}
  return{total:keys.size,ok,bad,left:qcTodo().length};
}
async function qcSave(upd){
  Object.assign(QC,upd);qcSaveLocal();
  const f=await fb();await f.fs.setDoc(fsDoc('config','qcheck'),{m:upd,at:f.fs.serverTimestamp()},{merge:true});
}
function qcPrompt(g){
  return `ตรวจคุณภาพข้อสอบปรนัยต่อไปนี้ทีละข้อ (ข้อสอบเข้าทำงานธนาคาร ภาษาไทยและอังกฤษ) คิดอย่างรอบคอบ
แต่ละข้อให้ตัดสินว่า:
- incomplete = โจทย์ขาดข้อมูลที่ต้องใช้ตอบ (เช่น อ้างถึงบทความ ตาราง รูป หรือบทสนทนาที่ไม่มีให้ หรือมีแค่บรรทัดเดียวของบทสนทนาเติมคำที่ตัวเลือกไหนก็เติมได้)
- multi = มีตัวเลือกที่ถูกได้มากกว่าหนึ่งข้ออย่างชัดเจน
- none = ไม่มีตัวเลือกใดถูก
- wrongkey = โจทย์ดี มีคำตอบถูกข้อเดียว แต่ไม่ใช่ข้อที่ "เฉลย" บอก
- ok = โจทย์ครบ มีคำตอบถูกข้อเดียว และตรงกับเฉลย
ตัดสินว่าไม่ผ่านเฉพาะเมื่อมั่นใจจริง ถ้าแค่ยากหรือคำตอบต้องคิดหลายขั้นแต่ตอบได้ ให้เป็น ok
ข้อควรระวัง (ไม่ใช่ multi):
- ถ้ามีตัวเลือก "ถูกทุกข้อ" / "ถูกทั้ง ข้อ ก และ ข" / "ทั้งหมดที่กล่าวมา" และตัวเลือกย่อยถูกหมด คำตอบที่ถูกข้อเดียวคือตัวเลือกรวมนั้น
- โจทย์ "ข้อใดแตกต่าง/ไม่เข้าพวก/ไม่ใช่" ที่ตัวเลือกส่วนใหญ่เหมือนหรือเป็นพวกเดียวกัน เป็นการออกแบบโดยตั้งใจ คำตอบคือตัวที่ต่าง
- ข้อคำนวณ ให้คำนวณใหม่อย่างละเอียดทีละขั้นก่อนตัดสิน wrongkey ถ้าผลตรงกับเฉลยให้เป็น ok
correct = เลขตัวเลือกที่ถูก (เริ่มจาก 0) ถ้าไม่มีหรือมีหลายข้อให้เป็น -1 · why = เหตุผลสั้นๆ ภาษาไทย 1 ประโยค

${g.map((c,i)=>`ข้อ ${i}: ${c.q.stem}\n${c.q.choices.map((t,j)=>`  ${j}) ${t}`).join('\n')}\n  เฉลย: ${c.q.answer}`).join('\n\n')}

ตอบเป็น JSON เท่านั้น: {"results":[{"i":0,"verdict":"ok","correct":0,"why":"เหตุผล"}]}`;
}
/* ตรวจหนึ่งชุด (10 ข้อ) · โควตาเต็ม/ผิดพลาด: พักตามเวลาแล้วลองใหม่เอง */
async function qcTick(){
  if(qcBusy||Date.now()<qcWaitUntil||typeof isReviewerMe!=='function'||!isReviewerMe()||!activeAI())return;
  try{if(localStorage.getItem(QC_PAUSE))return}catch(e){}
  if(Date.now()-qcLoaded>30*60000)await qcLoad();
  const todo=qcTodo().slice(0,QC_BATCH);if(!todo.length)return;
  qcBusy=true;
  try{
    const r=await aiJSON(qcPrompt(todo),{task:'proc'});const upd={};
    for(const x of (r&&Array.isArray(r.results)?r.results:[])){
      const c=todo[+x.i];if(!c)continue;const v=String(x.verdict||'').trim(),k=qcKey(c);
      if(v==='ok')upd[k]=1;
      else if(QC_WHY[v]){const cor=Number.isInteger(+x.correct)?+x.correct:-1;
        /* "เฉลยผิด" แต่ AI ชี้ข้อเดิม = ขัดกันเอง ถือว่าผ่าน */
        upd[k]=v==='wrongkey'&&cor===c.q.answer?1:`${v}|${String(x.why||'').replace(/\|/g,'/').slice(0,200)}|${cor}`}
    }
    if(Object.keys(upd).length)await qcSave(upd);
    if(VIEW==='review'&&RV.tab==='qc')renderReview();
  }catch(e){
    const c=String(e&&(e.code||e.message)||'');
    qcWaitUntil=Date.now()+(/quota|credit|429|rate/i.test(c)?60*60000:10*60000);
    console.warn('qcheck',c);
  }finally{qcBusy=false}
}
onAppReady(()=>{setTimeout(qcLoad,4000);setInterval(qcTick,60000);setTimeout(qcTick,20000)});

/* แท็บ "ตรวจข้อสอบ AI" ในหน้าตรวจอนุมัติ */
async function renderQcAdmin(body){
  await qcLoad();
  const st=qcStats(),paused=(()=>{try{return !!localStorage.getItem(QC_PAUSE)}catch(e){return false}})();
  const byKey=new Map();for(const c of (typeof bankItems==='function'?bankItems():[]))byKey.set(qcKey(c),c);
  /* ข้อที่ไม่ผ่านถูกกันออกจาก bankItems แล้ว: หาจากบัตรทั้งหมดแทน */
  for(const c of CARDS)if(c.type==='q'&&c.q&&!byKey.has(qcKey(c)))byKey.set(qcKey(c),c);
  const bad=Object.entries(QC).filter(([k,v])=>typeof v==='string'&&byKey.has(k)).map(([k,v])=>{const [code,why,cor]=v.split('|');return{k,code,why,cor:+cor,c:byKey.get(k)}});
  const docName=id=>{const d=DOCS.find(x=>x.id===id);return d?d.name:''};
  body.innerHTML=`<div class="kdoc"><p class="kn">AI ตรวจข้อสอบก่อนใช้งาน</p>
    <p class="src">ข้อจากไฟล์ทั้งหมด ${nf(st.total)} ข้อ · ผ่าน ${nf(st.ok)} · <b>ไม่ผ่าน ${nf(st.bad)}</b> (ซ่อนจากชุดข้อสอบแล้ว) · รอตรวจ ${nf(st.left)} ข้อ</p>
    <p class="src">${activeAI()?(paused?'หยุดตรวจไว้':'เครื่องนี้ตรวจเบื้องหลังทีละ '+QC_BATCH+' ข้อทุกนาทีขณะเปิดเว็บ'+(qcWaitUntil>Date.now()?` · พักเพราะโควตา AI ถึง ${new Date(qcWaitUntil).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'})}`:'')):'ตั้งค่า AI ในเมนูด้านซ้ายก่อนจึงจะตรวจได้'} · ข้อที่มีรูปยังไม่ตรวจ (ใช้ได้ตามปกติ)</p>
    <div class="btnrow" style="justify-content:flex-start"><button class="ghost" id="qcpause">${paused?'▶ ตรวจต่อ':'⏸ หยุดตรวจ'}</button><button class="ghost" id="qcnow" ${paused||!activeAI()?'disabled':''}>ตรวจชุดถัดไปเลย</button></div></div>
    ${bad.length?bad.map(b=>`<div class="kdoc" data-qck="${esc(b.k)}"><p class="kn">${esc(QC_WHY[b.code]||b.code)}</p><p class="src">${esc(b.why)}${docName(b.c.docId)?` · ${esc(docName(b.c.docId))}${b.c.no?' ข้อ '+esc(b.c.no):''}`:''}</p>
      <p style="white-space:pre-wrap">${esc(b.c.q.stem)}</p><ol class="rules" style="list-style:thai">${b.c.q.choices.map((t,j)=>`<li>${esc(t)}${j===b.c.q.answer?' <b>(เฉลยเดิม)</b>':''}${j===b.cor&&j!==b.c.q.answer?' <b>(AI ว่าข้อนี้ถูก)</b>':''}</li>`).join('')}</ol>
      <div class="btnrow" style="justify-content:flex-start"><button class="ghost" data-qcok>ข้อนี้ใช้ได้ (ให้ผ่าน)</button></div></div>`).join(''):'<p class="src" style="text-align:center">ยังไม่มีข้อที่ไม่ผ่าน</p>'}`;
  body.querySelector('#qcpause').onclick=()=>{try{paused?localStorage.removeItem(QC_PAUSE):localStorage.setItem(QC_PAUSE,'1')}catch(e){}renderReview()};
  body.querySelector('#qcnow').onclick=async e=>{e.target.disabled=true;e.target.textContent='กำลังตรวจ…';qcWaitUntil=0;await qcTick();renderReview()};
  body.querySelectorAll('[data-qcok]').forEach(b=>b.onclick=async()=>{const k=b.closest('[data-qck]').dataset.qck;b.disabled=true;
    try{await qcSave({[k]:2});toast('ให้ผ่านแล้ว ข้อนี้กลับมาออกข้อสอบได้');renderReview()}catch(e){b.disabled=false;toast('บันทึกไม่สำเร็จ','bad')}});
}
