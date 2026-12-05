/* docs.js — หน้า "เอกสารประกอบการเรียน": ผู้ตรวจ/แอดมินเลือกว่าเอกสารในคลังกลางเล่มไหนแชร์ให้โหลดได้
   รายการที่เลือกเก็บที่ Firestore config/dlshare {ids:[รหัสชุดหลัก]} · ผู้ที่ล็อกอินเห็นรายการและโหลดไฟล์ต้นฉบับ (จาก Google Drive) ได้ */
const DL={ids:null,at:0,q:'',edit:false,busy:new Set(),err:''};
const dlBase=d=>String(d.cloudId||d.id).replace(/_\d+$/,'');
const dlName=n=>String(n||'เอกสาร').replace(/ \(ส่วนที่ \d+\)$/,'').replace(/^[0-9a-f]{20,}_(?=\d)/i,'').replace(/^\d{12,}_(?=\d)/,'');
/* ชุดในคลังกลาง รวมไฟล์ที่ถูกแบ่งเป็นหลายส่วนให้เหลือเล่มเดียว */
function dlPacks(){
  const m=new Map();
  for(const d of DOCS.filter(x=>x.central)){const k=dlBase(d);const p=m.get(k);
    if(!p)m.set(k,{k,d,name:dlName(d.name),subs:new Set(d.subs||[]),group:d.group||'spec'});else(d.subs||[]).forEach(s=>p.subs.add(s))}
  return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name,'th'));
}
async function dlLoad(force){
  if(!ME)return;
  if(!force&&DL.ids&&Date.now()-DL.at<5*60000)return;
  try{const f=await fb(),s=await f.fs.getDoc(fsDoc('config','dlshare'));DL.ids=new Set(s.exists()?(s.data().ids||[]):[]);DL.at=Date.now();DL.err=''}
  catch(e){DL.err='โหลดรายการเอกสารไม่สำเร็จ: '+String(e&&e.code||e&&e.message||e);if(!DL.ids)DL.ids=new Set()}
}
async function dlSave(){
  const f=await fb();await f.fs.setDoc(fsDoc('config','dlshare'),{ids:[...DL.ids],updatedAt:f.fs.serverTimestamp(),by:ME.name||''});DL.at=Date.now();
}
const dlExt=n=>(String(n).match(/\.([a-z0-9]{2,5})$/i)||[])[1]||'';
const dlMime=n=>({pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'})[dlExt(n).toLowerCase()]||'application/octet-stream';
async function dlFile(k,btn){
  const p=dlPacks().find(x=>x.k===k);if(!p||DL.busy.has(k))return;
  if(!SRC.ready)await loadSrcIndex();
  const s=srcFor(p.d);
  if(!s){toast('ยังไม่พบไฟล์ต้นฉบับของเอกสารนี้ใน Google Drive','bad');return}
  DL.busy.add(k);const t=btn&&btn.textContent;if(btn){btn.disabled=true;btn.textContent='กำลังโหลด...'}
  try{
    const buf=await srcBytes(s);
    let name=dlName(s.name||p.name);if(!dlExt(name))name+='.'+(dlExt(p.d.name)||'pdf');
    const url=URL.createObjectURL(new Blob([buf],{type:dlMime(name)})),a=document.createElement('a');
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    toast('โหลดไฟล์แล้ว · ดูได้ในโฟลเดอร์ดาวน์โหลด');
  }catch(e){
    modal(`<p class="mt">โหลดไฟล์ในเว็บไม่สำเร็จ</p><p class="src">${esc(srcErrText(e))}</p><p><a href="${driveView(s.id)}" target="_blank" rel="noopener">เปิดไฟล์ใน Google Drive แล้วกดดาวน์โหลดจากที่นั่น</a></p>`,[{t:'ปิด'}]);
  }finally{DL.busy.delete(k);if(btn){btn.disabled=false;btn.textContent=t}}
}
function dlRow(p,edit){
  const has=!!srcFor(p.d),on=DL.ids.has(p.k),subs=[...p.subs].slice(0,3).join(' · ');
  const meta=`${esc((typeof CATS!=='undefined'&&CATS[p.group])||'')}${subs?` · ${esc(subs)}`:''}${p.d.owner?` · ส่งโดย ${esc(p.d.owner)}`:''}`;
  if(edit)return `<label class="hrow dlrow"><input type="checkbox" data-dlk="${esc(p.k)}"${on?' checked':''}${has?'':' disabled'}><div class="t"><b>${esc(p.name)}</b><span class="src">${meta}${has?'':' · <span class="kerr">ยังไม่มีไฟล์ต้นฉบับใน Drive</span>'}</span></div></label>`;
  return `<div class="hrow dlrow"><div class="t"><b>📄 ${esc(p.name)}</b><span class="src">${meta}</span></div><button class="primary" data-dl="${esc(p.k)}">⬇ โหลดไฟล์</button></div>`;
}
async function renderDocs(){
  if(VIEW!=='docs')return;
  head('เอกสารประกอบการเรียน','เอกสารที่ผู้ดูแลเปิดให้ทุกคนโหลดไปอ่านทบทวนต่อได้');
  const el=document.getElementById('sheet');
  if(!ME){el.innerHTML=`<div class="cloudbox"><p>เข้าสู่ระบบก่อน จึงจะโหลดเอกสารได้</p><div class="btnrow" style="justify-content:flex-start"><button class="primary" id="dllogin">เข้าสู่ระบบ</button></div></div>`;
    document.getElementById('dllogin').onclick=async()=>{if(await loginDialog())renderDocs()};return}
  if(!DL.ids||!SRC.ready){el.innerHTML='<p class="src"><span class="spin sm" aria-hidden="true"></span> กำลังโหลดรายการเอกสาร...</p>';
    await Promise.all([dlLoad(),SRC.ready?null:loadSrcIndex()]);if(VIEW!=='docs')return}
  const rv=typeof isReviewerMe==='function'&&isReviewerMe(),edit=rv&&DL.edit;
  const all=dlPacks(),list=edit?all:all.filter(p=>DL.ids.has(p.k));
  const draw=()=>{const q=DL.q.trim().toLowerCase();
    const show=q?list.filter(p=>(p.name+' '+[...p.subs].join(' ')).toLowerCase().includes(q)):list;
    return show.length?show.map(p=>dlRow(p,edit)).join(''):`<p class="src" style="text-align:center">${list.length?'ไม่พบเอกสารที่ค้นหา':edit?'ยังไม่มีเอกสารในคลังกลาง':'ยังไม่มีเอกสารที่เปิดให้โหลด'}</p>`};
  el.innerHTML=`${DL.err?`<p class="kerr">${esc(DL.err)}</p>`:''}
    ${rv?`<div class="cloudbox"><p><b>สำหรับผู้ดูแล</b> · เปิดให้โหลด ${DL.ids.size} จาก ${all.length} เอกสาร</p><p class="src">${edit?'ติ๊กเอกสารที่อนุญาตให้ทุกคนโหลด แล้วกดบันทึก · เอกสารที่ยังไม่มีไฟล์ต้นฉบับใน Google Drive เลือกไม่ได้':'เลือกได้ว่าเอกสารในคลังกลางเล่มไหนให้ทุกคนโหลดได้'}</p>
      <div class="btnrow" style="justify-content:flex-start">${edit?'<button class="primary" id="dlsave">บันทึก</button><button class="ghost" id="dlall">เลือกทั้งหมดที่มีไฟล์</button><button class="ghost" id="dlnone">ไม่เลือกเลย</button><button class="ghost" id="dlcancel">ยกเลิก</button>':'<button class="ghost" id="dledit">⚙️ เลือกเอกสารที่แชร์</button>'}</div></div>`:''}
    <div class="vbar"><input class="tx" id="dlq" type="search" placeholder="ค้นหาเอกสาร" value="${esc(DL.q)}" aria-label="ค้นหาเอกสาร"><span class="src">${list.length} เอกสาร</span></div>
    <div id="dllist">${draw()}</div>`;
  const $=id=>document.getElementById(id);
  const wire=()=>el.querySelectorAll('[data-dl]').forEach(b=>b.onclick=()=>dlFile(b.dataset.dl,b));
  $('dlq').oninput=e=>{DL.q=e.target.value;$('dllist').innerHTML=draw();wire()};wire();
  if($('dledit'))$('dledit').onclick=()=>{DL.edit=true;DL.pick=new Set(DL.ids);renderDocs()};
  if(edit){
    const sync=()=>el.querySelectorAll('[data-dlk]').forEach(c=>c.checked=DL.pick.has(c.dataset.dlk));
    el.addEventListener('change',e=>{const c=e.target.closest&&e.target.closest('[data-dlk]');if(!c)return;if(c.checked)DL.pick.add(c.dataset.dlk);else DL.pick.delete(c.dataset.dlk)});
    $('dlall').onclick=()=>{all.filter(p=>srcFor(p.d)).forEach(p=>DL.pick.add(p.k));sync()};
    $('dlnone').onclick=()=>{DL.pick.clear();sync()};
    $('dlcancel').onclick=()=>{DL.edit=false;renderDocs()};
    $('dlsave').onclick=async()=>{const b=$('dlsave');b.disabled=true;const old=DL.ids;DL.ids=new Set(DL.pick);
      try{await dlSave();DL.edit=false;toast(`บันทึกแล้ว · เปิดให้โหลด ${DL.ids.size} เอกสาร`)}catch(e){DL.ids=old;toast('บันทึกไม่สำเร็จ: '+String(e&&e.code||e),'bad')}
      renderDocs()};
    sync();
  }
}
