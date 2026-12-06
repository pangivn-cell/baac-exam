/* bankadmin.js — หลังบ้าน "คลังแยกวิชา" (ผู้ตรวจ/แอดมิน)
   ข้อสอบทุกข้ออยู่ในโฟลเดอร์วิชาเดียว ชัดเจน ไม่ปนกัน:
   - โฟลเดอร์ละวิชา: ดูทุกข้อ ค้นหา เลือกหลายข้อแล้วย้ายไปวิชาอื่น / ซ่อน / แก้ทีละข้อ
   - โฟลเดอร์ "ต้องตรวจ": ข้อที่ระบบย้ายวิชาให้อัตโนมัติ (ยืนยัน/คงที่เดิม) และข้อที่ระบบซ่อนเพราะตอบไม่ได้
   ย้าย/ซ่อนแล้วบันทึกที่บัตร (subjFixed = คนตัดสินแล้ว ระบบไม่ย้ายเองอีก) และที่คลังกลาง ทุกเครื่องเห็นเหมือนกัน */
const BA={folder:'',q:'',sel:new Set(),limit:60};

/* วิชาที่เป็นโฟลเดอร์ได้: วิชาจริง (ไม่ใช่วิชากลุ่ม ไม่ใช่เมนูย่อยที่กรองจากวิชาแม่) */
const baFolders=()=>SUBJ.filter(s=>!isAllSub(s.id)&&!s.mixOf&&!s.child);
const baName=s=>(typeof subjDisp==='function'?subjDisp(s):s.disp)||s.name;
const baCards=()=>CARDS.filter(c=>c.type==='q'&&c.q&&Array.isArray(c.q.choices));

/* เหตุที่ข้อนี้ไม่ออกข้อสอบ (ระบบซ่อนเอง) · '' = ใช้ได้ */
function baWhy(c){
  if(c.broken)return c.broken===true?'ซ่อนไว้':String(c.broken);
  if(!(c.q.answer>=0&&c.q.answer<c.q.choices.length))return 'ไม่มีเฉลย';
  if(typeof spotBad==='function'&&spotBad(c.q))return 'ข้อจับผิดที่ตัวเลือกเหมือนกันหลายข้อ ตอบไม่ได้';
  if(typeof badAnaQ==='function'&&badAnaQ(c.q))return 'อุปมาอุปไมยที่ตัวเลือกไม่ตรงกับช่องที่ถาม';
  if(typeof dupChoices==='function'&&dupChoices(c))return 'ตัวเลือกซ้ำกัน';
  if(typeof emptyQ==='function'&&emptyQ(c.q,c.figs))return 'โจทย์ว่าง ไม่มีเนื้อโจทย์';
  if(typeof ansInStem==='function'&&ansInStem(c.q))return 'คำตอบอยู่ในโจทย์ (โจทย์ไม่มีคำถาม)';
  if(typeof noPassage==='function'&&noPassage(c.q)&&!(c.figs||[]).length)return 'อ้างถึงรูป/บทความแต่ไม่มีแนบมา (แนบรูปแล้วจะกลับมาใช้ได้)';
  if(typeof specRoute==='function'&&specRoute(c)==='∅')return 'เงื่อนไขสัญลักษณ์ที่ไม่มีเงื่อนไขให้';
  return '';
}

/* บันทึกการเปลี่ยนแปลงของบัตร: ในเครื่อง + คลังกลาง (ชุดละครั้ง) + ไฟล์ของผู้ใช้ */
async function baPersist(list,patchOf){
  const packs=new Map(),own=new Set();
  for(const c of list){const p=patchOf(c);Object.assign(c,p);c.editedAt=Date.now();
    if(String(c.docId).startsWith('c_'))(packs.get(c.docId.slice(2))||packs.set(c.docId.slice(2),new Map()).get(c.docId.slice(2))).set(c.id,p);else own.add(c.docId)}
  await saveCards(list);
  let fail=0;
  if(packs.size){const f=await fb();
    for(const [pid,m] of packs){try{const s=await f.fs.getDoc(fsDoc('kb',pid));if(!s.exists())continue;
      const cards=(s.data().cards||[]).map(x=>m.has(x.id)?{...x,...m.get(x.id)}:x);
      await f.fs.updateDoc(fsDoc('kb',pid),{cards,updatedAt:f.fs.serverTimestamp()})}catch(e){fail++;console.warn('bank admin',pid,e&&e.code||e)}}}
  for(const id of own){const d=DOCS.find(x=>x.id===id);if(d&&typeof syncPushCards==='function')syncPushCards(d,true).catch(()=>{})}
  return fail;
}
async function baMove(list,name){
  const fail=await baPersist(list,()=>({topic:name,subjFixed:true}));
  toast(fail?`ย้ายแล้วในเครื่องนี้ · ส่งขึ้นคลังกลางไม่สำเร็จ ${fail} ชุด`:`ย้าย ${list.length} ข้อไป "${name}" แล้ว`,fail?'bad':'');
}
async function baHide(list,on){
  const fail=await baPersist(list,()=>({broken:on?'ซ่อนโดย'+(ME&&ME.role==='admin'?'แอดมิน':'ผู้ตรวจ'):false}));
  toast(fail?'บันทึกในเครื่องแล้ว · ส่งขึ้นคลังกลางไม่สำเร็จ':on?`ซ่อน ${list.length} ข้อแล้ว`:`เลิกซ่อน ${list.length} ข้อแล้ว`,fail?'bad':'');
}

function baRow(c,extra){
  const q=c.q,doc=DOCS.find(d=>d.id===c.docId),why=baWhy(c);
  const ch=q.choices.map((x,j)=>`<li${j===q.answer?' class="ok"':''}>${esc(String(x)).slice(0,140)}${j===q.answer?' ✓':''}</li>`).join('');
  return `<div class="kdoc barow" data-bc="${esc(c.id)}"><label class="bachk"><input type="checkbox" data-bsel="${esc(c.id)}"${BA.sel.has(c.id)?' checked':''} aria-label="เลือกข้อนี้"></label>
    <div class="bat"><p style="white-space:pre-wrap;margin:0"><b>${esc(fixThai(q.stem)).slice(0,600)}</b></p><ol class="kq">${ch}</ol>
    <p class="src">${esc(doc?dlName(doc.name):'-')}${why?` · <span class="kerr">${esc(why)}</span>`:''}${c.subjFixed?' · ✔ จัดวิชาแล้ว':''}</p>${extra||''}
    <div class="btnrow" style="justify-content:flex-start"><button class="ghost" data-bed="${esc(c.id)}">✏️ แก้</button>${c.broken?`<button class="ghost" data-bunhide="${esc(c.id)}">👁 เลิกซ่อน</button>`:`<button class="ghost" data-bhide="${esc(c.id)}">🙈 ซ่อน</button>`}</div></div></div>`;
}

async function renderBankAdmin(body){
  const all=baCards();
  if(!BA.folder){
    /* ---------- หน้ารวมโฟลเดอร์ ---------- */
    const auto=all.filter(c=>!c.subjFixed&&typeof specRoute==='function'&&specRoute(c)&&specRoute(c)!=='∅').length;
    const hid=all.filter(c=>baWhy(c)).length;
    const box=s=>{const n=bankFor(s,true).length;return `<button class="bafold" data-bf="${esc(s.id)}"><span class="bai">📁</span><b>${esc(baName(s))}</b><span class="src">${n} ข้อ</span></button>`};
    const grp=g=>baFolders().filter(s=>(s.group||s.cat)===g);
    body.innerHTML=`<p class="src">ข้อสอบจากไฟล์ทุกข้ออยู่ในโฟลเดอร์วิชาเดียว · เปิดโฟลเดอร์เพื่อดู ย้าย ซ่อน หรือแก้ (ข้อที่ AI สร้างแก้ได้จากปุ่ม ✏️ ตอนทำโจทย์)</p>
      <div class="bagrid"><button class="bafold bawarn" data-bf="!"><span class="bai">⚠️</span><b>ต้องตรวจ</b><span class="src">ระบบย้ายวิชาให้ ${auto} · ซ่อนเพราะตอบไม่ได้ ${hid}</span></button></div>
      <p class="lbl">${esc((typeof CATS!=='undefined'&&CATS.gen)||'ความรู้ความสามารถทั่วไป')}</p><div class="bagrid">${grp('gen').map(box).join('')}</div>
      <p class="lbl">${esc((typeof CATS!=='undefined'&&CATS.spec)||'ความรู้เฉพาะตำแหน่ง')}</p><div class="bagrid">${grp('spec').map(box).join('')}</div>
      <p class="lbl">${esc(GRP_LABEL.fin)}</p><div class="bagrid">${grp('fin').map(box).join('')}</div>`;
    body.querySelectorAll('[data-bf]').forEach(b=>b.onclick=()=>{BA.folder=b.dataset.bf;BA.q='';BA.sel.clear();BA.limit=60;renderBankAdmin(body)});
    return;
  }
  /* ---------- ในโฟลเดอร์ ---------- */
  const warn=BA.folder==='!',s=warn?null:subjById(BA.folder);
  let list;
  if(warn)list=all.filter(c=>baWhy(c)||(!c.subjFixed&&typeof specRoute==='function'&&specRoute(c)&&specRoute(c)!=='∅'));
  else{const ok=new Set(bankFor(s,true).map(c=>c.id));
    /* ข้อที่ซ่อนอยู่ของวิชานี้ด้วย (เลิกซ่อนได้) */
    list=all.filter(c=>ok.has(c.id)||(baWhy(c)&&inSubj(c,s.name)))}
  const qq=BA.q.trim().toLowerCase();
  const shown=qq?list.filter(c=>(c.q.stem+' '+c.q.choices.join(' ')).toLowerCase().includes(qq)):list;
  const targets=baFolders().filter((x,i,a)=>a.findIndex(y=>y.name===x.name)===i);
  const autoNote=c=>{const r=!c.subjFixed&&typeof specRoute==='function'&&specRoute(c);if(!r||r==='∅')return '';
    return `<p class="src">เดิมอยู่วิชา "${esc(c.topic)}" · ระบบย้ายไป <b>"${esc(r)}"</b> ให้อัตโนมัติ <button class="ghost sm" data-bok="${esc(c.id)}">✔ ยืนยัน</button> <button class="ghost sm" data-bkeep="${esc(c.id)}">↩ คงไว้ที่ "${esc(c.topic)}"</button></p>`};
  body.innerHTML=`<div class="btnrow" style="justify-content:flex-start"><button class="ghost" id="baback">← ทุกโฟลเดอร์</button><b style="align-self:center">${warn?'⚠️ ต้องตรวจ':'📁 '+esc(baName(s))}</b></div>
    <div class="vbar"><input class="tx" id="baq" type="search" placeholder="ค้นหาโจทย์หรือตัวเลือก" value="${esc(BA.q)}" aria-label="ค้นหาข้อสอบ"><span class="src">${shown.length} ข้อ</span></div>
    <div class="btnrow bact" style="justify-content:flex-start"><label class="src"><input type="checkbox" id="baall"> เลือกทั้งหมดที่แสดง</label>
      <span class="src" id="bacnt">เลือก ${BA.sel.size} ข้อ</span>
      <select id="bato" aria-label="ย้ายไปวิชา"><option value="">ย้ายไปวิชา…</option>${targets.map(x=>`<option value="${esc(x.name)}">${esc(baName(x))}</option>`).join('')}</select>
      <button class="primary" id="bamove">ย้ายข้อที่เลือก</button><button class="ghost" id="bahide">🙈 ซ่อนข้อที่เลือก</button></div>
    <div id="balist">${shown.slice(0,BA.limit).map(c=>baRow(c,autoNote(c))).join('')||'<p class="src" style="text-align:center">ไม่มีข้อในโฟลเดอร์นี้</p>'}</div>
    ${shown.length>BA.limit?`<div class="btnrow"><button class="ghost" id="bamore">แสดงเพิ่ม (เหลือ ${shown.length-BA.limit} ข้อ)</button></div>`:''}`;
  const $=id=>document.getElementById(id),re=()=>renderBankAdmin(body);
  const byId=id=>CARDS.find(c=>c.id===id);
  const cnt=()=>{$('bacnt').textContent=`เลือก ${BA.sel.size} ข้อ`};
  $('baback').onclick=()=>{BA.folder='';BA.sel.clear();re()};
  $('baq').oninput=e=>{BA.q=e.target.value;clearTimeout(BA.t);BA.t=setTimeout(()=>{re();const i=$('baq');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},350)};
  if($('bamore'))$('bamore').onclick=()=>{BA.limit+=60;re()};
  $('baall').onchange=e=>{for(const c of shown.slice(0,BA.limit))e.target.checked?BA.sel.add(c.id):BA.sel.delete(c.id);body.querySelectorAll('[data-bsel]').forEach(x=>x.checked=BA.sel.has(x.dataset.bsel));cnt()};
  body.querySelectorAll('[data-bsel]').forEach(x=>x.onchange=()=>{x.checked?BA.sel.add(x.dataset.bsel):BA.sel.delete(x.dataset.bsel);cnt()});
  const picked=()=>[...BA.sel].map(byId).filter(Boolean);
  $('bamove').onclick=async()=>{const to=$('bato').value,l=picked();if(!to||!l.length){toast(!l.length?'ยังไม่ได้เลือกข้อ':'เลือกวิชาปลายทางก่อน','bad');return}
    if(!await modal(`<p class="mt">ย้าย ${l.length} ข้อไปวิชา "${esc(to)}"?</p><p class="src">ทุกเครื่องจะเห็นข้อเหล่านี้ในวิชาใหม่ และระบบจะไม่ย้ายเองอีก</p>`,[{t:'ยกเลิก'},{t:'ย้าย',cls:'primary'}]))return;
    $('bamove').disabled=true;await baMove(l,to);BA.sel.clear();re()};
  $('bahide').onclick=async()=>{const l=picked();if(!l.length){toast('ยังไม่ได้เลือกข้อ','bad');return}
    if(!await modal(`<p class="mt">ซ่อน ${l.length} ข้อ?</p><p class="src">ข้อที่ซ่อนจะไม่ออกข้อสอบ แต่ยังอยู่ในคลัง เลิกซ่อนได้ภายหลัง</p>`,[{t:'ยกเลิก'},{t:'ซ่อน',cls:'primary'}]))return;
    await baHide(l,true);BA.sel.clear();re()};
  body.querySelectorAll('[data-bhide]').forEach(b=>b.onclick=async()=>{const c=byId(b.dataset.bhide);if(c){await baHide([c],true);re()}});
  body.querySelectorAll('[data-bunhide]').forEach(b=>b.onclick=async()=>{const c=byId(b.dataset.bunhide);if(c){await baHide([c],false);re()}});
  body.querySelectorAll('[data-bok]').forEach(b=>b.onclick=async()=>{const c=byId(b.dataset.bok);if(c){await baMove([c],specRoute(c));re()}});
  body.querySelectorAll('[data-bkeep]').forEach(b=>b.onclick=async()=>{const c=byId(b.dataset.bkeep);if(c){await baMove([c],c.topic);re()}});
  body.querySelectorAll('[data-bed]').forEach(b=>b.onclick=async()=>{const c=byId(b.dataset.bed);if(!c)return;
    if(typeof editCardDialog==='function'&&await editCardDialog(c)){
      if(String(c.docId).startsWith('c_')){try{await editCloudCard(c.docId.slice(2),c.id,{q:c.q,fact:c.fact,topic:c.topic,ansSrc:c.ansSrc,title:c.title,subjFixed:true})}catch(e){toast('แก้ในเครื่องแล้ว · ส่งขึ้นคลังกลางไม่สำเร็จ','bad')}}
      c.subjFixed=true;await saveCards([c]);toast('บันทึกแล้ว');re()}});
}
