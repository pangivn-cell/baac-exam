/* questions.js — บัตรความรู้ รูปประกอบ คลังข้อสอบ บันทึกโจทย์ (กันซ้ำ) และการสร้างชุดโจทย์ */
/* ---------- knowledge base: documents → AI reads (OCR for broken PDF pages) → knowledge cards → embeddings ----------
   Everything lives in IndexedDB on this device: docs (text per page), files (original PDF bytes), cards (digested knowledge). */
var DOCS=[],CARDS=[],DOC_OFF=0,UPQ=[],KB_ERR=false,PROCQ=[],PROC_ID=null;
const KB_OPEN=new Set(),FIGS=new Map();
/* PFIG = รูปของคลังส่วนตัวที่อยู่บน Firestore (ยังไม่โหลดไบต์) — ใช้ร่วมกับ FIGS ของเครื่องนี้และ CFIG ของคลังกลาง */
const PFIG=new Map();
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function kbOpen(){return new Promise((ok,no)=>{const r=indexedDB.open('exam-kb',3);
  r.onupgradeneeded=()=>{const db=r.result;for(const s of ['docs','files','cards','images'])if(!db.objectStoreNames.contains(s))db.createObjectStore(s,{keyPath:'id'})};
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
async function kbTx(store,mode,fn){
  const db=await kbOpen();
  return new Promise((ok,no)=>{const tx=db.transaction(store,mode),q=fn(tx.objectStore(store));let res;
    if(q&&typeof q==='object'&&'onsuccess' in q)q.onsuccess=()=>{res=q.result};
    tx.oncomplete=()=>{db.close();ok(res)};tx.onerror=tx.onabort=()=>{db.close();no(tx.error)}});
}
const kbAll=s=>kbTx(s,'readonly',st=>st.getAll());
const kbGet=(s,id)=>kbTx(s,'readonly',st=>st.get(id));
const kbPutMany=(s,arr)=>kbTx(s,'readwrite',st=>{for(const x of arr)st.put(x)});
const kbDelMany=(s,ids)=>kbTx(s,'readwrite',st=>{for(const id of ids)st.delete(id)});
/* บันทึกไม่ได้ (พื้นที่เบราว์เซอร์เต็ม) = ปิดหน้าแล้วความคืบหน้าหาย ต้องบอกผู้ใช้ ไม่เงียบ · ถ้าล็อกอินอยู่ ความคืบหน้ายังอยู่บนคลาวด์ (syncClaim ดึงกลับมา) */
let SAVE_WARNED=0;
/* stAt = เวลาที่ "เครื่องนี้" เปลี่ยนสถานะงานของไฟล์ (ขั้น/รอบที่สั่ง) ใช้ตัดสินตอนซิงก์ว่าสถานะไหนใหม่กว่า
   ครั้งแรกที่เห็นไฟล์ (ยังไม่มี _st) แค่จำไว้ ไม่นับเป็นการเปลี่ยน — ไม่งั้นทุกไฟล์เก่าจะกลายเป็น "เครื่องนี้ใหม่สุด" แล้วทับคลาวด์ */
const stKey=d=>(d.stage||'')+'|'+(+d.reqAt||0);
async function saveDoc(d){if(d.deleted)return;
  {const k=stKey(d);if(d._st===undefined)d._st=k;else if(d._st!==k){d._st=k;d.stAt=Date.now()}}
  const {prog,...rest}=d;try{await kbPutMany('docs',[rest]);d.mem=false}catch(e){d.mem=true;
  if(Date.now()-SAVE_WARNED>600000){SAVE_WARNED=Date.now();if(typeof toast==='function')toast('บันทึกความคืบหน้าในเบราว์เซอร์ไม่ได้ (พื้นที่เต็ม) · ลบไฟล์ต้นฉบับที่ไม่ใช้ในคลังความรู้เพื่อคืนพื้นที่ หรือเข้าสู่ระบบเพื่อเก็บความคืบหน้าบนคลาวด์','bad')}}}
async function saveCards(arr){if(arr.length)try{await kbPutMany('cards',arr)}catch(e){}}

/* ---------- figures: images kept from documents (never dropped — some questions can't be answered without them) ---------- */
async function saveFigs(arr){for(const f of arr)FIGS.set(f.id,f);if(arr.length)try{await kbPutMany('images',arr.map(({url,...r})=>r))}catch(e){}}
async function dropFigs(ids){for(const id of ids){const f=FIGS.get(id);if(f&&f.url)URL.revokeObjectURL(f.url);FIGS.delete(id);PFIG.delete(id)}if(ids.length)try{await kbDelMany('images',ids)}catch(e){}}
const docFigs=id=>[...FIGS.values()].filter(f=>f.docId===id).sort((a,b)=>a.page-b.page||a.at-b.at);
function figURL(id){const f=FIGS.get(id);if(!f)return '';if(!f.url)f.url=URL.createObjectURL(f.blob);return f.url}
function figHTML(id,cls){const f=FIGS.get(id);
  if(!f&&PFIG.has(id)){fetchPersonalFig(id);return `<figure class="${cls||'qfig'}"><img data-pfig="${id}" alt="กำลังโหลดรูปประกอบ" onclick="this.closest('figure').classList.toggle('big')"></figure>`}
  if(!f&&CFIG.has(id)){fetchCloudFig(id);return `<figure class="${cls||'qfig'}"><img data-cfig="${id}" alt="กำลังโหลดรูปประกอบ" onclick="this.closest('figure').classList.toggle('big')"></figure>`}
  if(!f&&/^F/.test(id)&&typeof fetchCloudFig==='function'&&!(typeof DEADFIG!=='undefined'&&DEADFIG.has(id))){fetchCloudFig(id);return `<figure class="${cls||'qfig'}"><img data-cfig="${id}" alt="กำลังโหลดรูปประกอบ" onclick="this.closest('figure').classList.toggle('big')"></figure>`}
  if(!f)return `<p class="src">(ไม่พบรูปประกอบ ${esc(id)})</p>`;
  return `<figure class="${cls||'qfig'}"><img src="${figURL(id)}" alt="${esc(f.desc||'รูปประกอบโจทย์')}" loading="lazy" onclick="this.closest('figure').classList.toggle('big')"></figure>`}
const canvasBlob=(cv,type,q)=>new Promise(ok=>cv.toBlob(ok,type,q));
/* crop part of a rendered page: box is [ymin,xmin,ymax,xmax] on a 0–1000 scale */
async function cropFig(cv,box){
  let [y0,x0,y1,x1]=box.map(v=>Math.max(0,Math.min(1000,+v)));if(!(y1>y0&&x1>x0))[y0,x0,y1,x1]=[0,0,1000,1000];
  const pad=15;y0=Math.max(0,y0-pad);x0=Math.max(0,x0-pad);y1=Math.min(1000,y1+pad);x1=Math.min(1000,x1+pad);
  const sx=Math.round(x0/1000*cv.width),sy=Math.round(y0/1000*cv.height),w=Math.max(8,Math.round((x1-x0)/1000*cv.width)),h=Math.max(8,Math.round((y1-y0)/1000*cv.height));
  const o=document.createElement('canvas');o.width=w;o.height=h;o.getContext('2d').drawImage(cv,sx,sy,w,h,0,0,w,h);
  let b=await canvasBlob(o,'image/png');if(b.size>700*1024)b=await canvasBlob(o,'image/jpeg',.88);
  return{blob:b,mime:b.type,w,h};
}
/* re-encode any stored image as PNG/JPEG (max 1600px) so every AI provider accepts it */
async function figForAI(id){
  if(!FIGS.has(id)){
    if(typeof PFIG!=='undefined'&&PFIG.has(id)){try{await fetchPersonalFig(id)}catch(e){}}
    else if(CFIG.has(id))await fetchCloudFig(id);
  }
  const f=FIGS.get(id);if(!f)return null;
  let bmp;try{bmp=await createImageBitmap(f.blob)}catch(e){return null}
  const sc=Math.min(1,1600/Math.max(bmp.width,bmp.height)),cv=document.createElement('canvas');cv.width=Math.round(bmp.width*sc);cv.height=Math.round(bmp.height*sc);
  const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(bmp,0,0,cv.width,cv.height);
  let d=cv.toDataURL('image/png');if(d.length>1.6e6)d=cv.toDataURL('image/jpeg',.85);
  return{mime:d.slice(5,d.indexOf(';')),data:d.split(',')[1]};
}
const SHOWABLE=/^image\/(png|jpe?g|gif|webp|bmp|svg\+xml)$/;

/* ---------- cards: helpers ---------- */
function activeCards(){
  const by=new Map(CARDS.map(c=>[c.id,c])),off=new Set(),docs=new Map(DOCS.map(d=>[d.id,d]));
  for(const c of CARDS)if(c.conf&&by.has(c.conf.other))off.add(c.conf.use==='old'?c.id:c.conf.other);
  return CARDS.filter(c=>!off.has(c.id)&&c.type!=='q'&&!HIDE.has(c.docId)&&docMine(docs.get(c.docId)));
}
const docOf=c=>DOCS.find(d=>d.id===c.docId);
function cardCite(c){const d=docOf(c);return d?`${d.name} ${d.unit} ${c.page}`:''}
function upBy(c){const d=c&&docOf(c);if(!d)return'';return d.central?(d.owner||'ไม่ระบุ'):'คุณ (ไฟล์ในเครื่องนี้)'}
function cardSrc(c){const d=docOf(c),pg=d&&d.pages.find(p=>p.n===+c.page);
  const figs=(c.figs||[]).map(id=>FIGS.get(id)||PFIG.get(id)).filter(Boolean);
  return `บัตรความรู้: ${c.title}\n${c.fact}${figs.length?`\nรูปประกอบ: ${figs.map(f=>f.desc||'รูปโจทย์').join(' / ')}${c.ansSrc==='AI'?'\n(เฉลยของรูปนี้ AI ดูจากรูปเอง เอกสารไม่มีเฉลย)':''}`:''}${pg&&pg.text?`\n\nเนื้อหาต้นฉบับ (${cardCite(c)}):\n${pg.text.slice(0,2500)}`:c.src?`\n\nเนื้อหาต้นฉบับ (${cardCite(c)}):\n${c.src}`:''}`}
/* "ข้ามคำถามแนวนี้": จำบัตร/ข้อที่ผู้ใช้ไม่อยากเจอ (ทั้งหน้าเอกสารนั้นลดลงด้วย) เก็บในเครื่องนี้ */
const SKIPT_KEY='exam-skipt';let SKIPT={};try{SKIPT=JSON.parse(localStorage.getItem(SKIPT_KEY)||'{}')||{}}catch(e){SKIPT={}}
const saveSkipT=()=>{try{localStorage.setItem(SKIPT_KEY,JSON.stringify(SKIPT))}catch(e){}};
/* ข้อที่เดาจากความยาวได้: ข้อถูกยาวกว่าตัวลวงที่ยาวสุดเกิน 30% (และเกิน 8 ตัวอักษร) */
const chLen=t=>String(t||'').replace(/\s+/g,'').length;
function lenTell(q){
  if(!q||!Array.isArray(q.choices)||q.choices.length<3||!(q.answer>=0&&q.answer<q.choices.length))return false;
  const L=q.choices.map(chLen),a=L[q.answer],mx=Math.max(...L.filter((_,j)=>j!==q.answer));
  return a>mx*1.3&&a-mx>=8;
}
/* ข้อที่ยังเดาง่ายและยังไม่ได้ปรับตัวเลือก (qfix.js) ถูกหยิบน้อยลง จนกว่าจะปรับเสร็จ */
const tellOpen=q=>lenTell(q)&&!(typeof QFIX!=='undefined'&&QFIX.has(qKey(q)));
const pageKey=c=>c&&c.page!=null?'p:'+c.docId+':'+c.page:'';
const skipped=c=>!!(c&&SKIPT['c:'+c.id]);
/* คะแนนเลือกบัตร: ข้อที่เคยผิด/ยังไม่เคยเจอ/สำคัญมาก่อน แต่ข้อที่เพิ่งเจอได้คะแนนลด และสุ่มมากขึ้นให้แนวคำถามเปลี่ยนทุกรอบ */
function cardScore(c){const s=c.st||{},now=Date.now(),seen=s.ls?now-s.ls:Infinity;
  return Math.min(s.w||0,3)*2-(s.r||0)*1.2+(s.n?0:2.5)+(c.imp||2)*.6+(s.lw&&now-s.lw<3*864e5?1.5:0)
    -(seen<864e5?3:seen<3*864e5?1.5:0)-(skipped(c)?60:0)-(c.q&&tellOpen(c.q)?4:0)-(c.q&&String(c.q.stem||'').length>300?3:c.q&&String(c.q.stem||'').length>200?1.5:0)-(SKIPT[pageKey(c)]?3:0)+Math.random()*4}
/* เลือกบัตรถัดไป: กระจายไปหลายหน้า/หลายไฟล์ · หน้าเดียวกับบัตรที่เลือกไปแล้วในรอบนี้ได้คะแนนลด หน้าใกล้กันลดน้อยกว่า */
function pickCard(pool,used){
  const fresh=pool.filter(c=>!used.has(c.id)),arr=fresh.length?fresh:pool;if(!arr.length)return null;
  const pages=new Map();if(used.size)for(const c of pool)if(used.has(c.id)&&c.page!=null){const k=c.docId;(pages.get(k)||pages.set(k,[]).get(k)).push(+c.page)}
  const spread=c=>{const ps=pages.get(c.docId);if(!ps||c.page==null)return 0;let p=0;for(const n of ps){const d=Math.abs(n-c.page);p+=d===0?4:d<=2?1.5:d<=5?.5:0}return p};
  let best=null,bs=-1e9;for(const c of arr){const sc=cardScore(c)-spread(c);if(sc>bs){bs=sc;best=c}}return best;
}
function recordCards(items,picks){
  const ch=[];
  items.forEach((q,j)=>{if(!q.card)return;const c=CARDS.find(x=>x.id===q.card);if(!c)return;const s=c.st||(c.st={});
    s.n=(s.n||0)+1;s.ls=Date.now();if(picks[j]===q.answer)s.r=(s.r||0)+1;else{s.w=(s.w||0)+1;s.lw=Date.now()}ch.push(c)});
  saveCards(ch);
}
/* รูปที่ไม่ช่วยตอบโจทย์ เช่น ลายเซ็น โลโก้ ตราประทับ รูปถ่ายบุคคล QR ห้ามเอาไปทำโจทย์ */
const JUNK_FIG=/ลายเซ็น|ลายมือชื่อ|เซ็นชื่อ|signature|โลโก้|logo|ตราสัญลักษณ์|ตราประทับ|ตราธนาคาร|ตรา ธ\.?ก\.?ส|stamp|seal|รูปถ่ายบุคคล|ภาพถ่ายบุคคล|ภาพบุคคล|รูปบุคคล|รูปผู้บริหาร|ภาพผู้บริหาร|portrait|ลายน้ำ|watermark|qr ?code|คิวอาร์|บาร์โค้ด|barcode|ภาพตกแต่ง|รูปตกแต่ง|decorat/i;
/* รูปที่มีสาระ (แผนผัง ตาราง กราฟ สูตร โจทย์) ไม่นับเป็นรูปขยะ แม้คำอธิบายจะพูดถึงตราประทับ */
const INFO_FIG=/แผนผัง|แผนภาพ|แผนภูมิ|ตาราง|กราฟ(?!ิก)|กราฟแท่ง|สูตร|สมการ|อินโฟกราฟิก|ขั้นตอน|ผังแสดง|โจทย์|ตัวเลือก|มิติ|พับ|แผนที่|เส้นเวลา|ตัวอย่าง/;
/* รูปตกแต่งในเอกสารความรู้ (ไอคอน การ์ตูน ภาพประกอบทั่วไป) ไม่มีข้อมูลให้ถาม */
const DECOR_FIG=/^(ภาพ|รูป)?\s*(ไอคอน|การ์ตูน|ภาพประกอบ|ประกอบ|เครื่องหมาย|ลูกศร|วงเล็บ|ตัวอักษร|ภาพกราฟิกเงา|กราฟิกเงา|ภาพถ่ายกิจกรรม|ภาพถ่ายงาน)|^รูป[^\s]{1,30}$|^รูป\S+(และ\S+)?$/;
const hasFig=id=>FIGS.has(id)||PFIG.has(id);
const figDesc=id=>{const f=FIGS.get(id)||PFIG.get(id);return f?String(f.desc||'').trim():''};
const junkFig=id=>{const d=figDesc(id);return!!d&&JUNK_FIG.test(d)&&!INFO_FIG.test(d)};
const decorFig=id=>{const d=figDesc(id);return!!d&&(/^(ภาพ|รูป)\s*ประกอบ/.test(d)||DECOR_FIG.test(d)&&!INFO_FIG.test(d))};
/* okFig = ใช้ทำโจทย์จากบัตรความรู้ได้ · okQFig = รูปของข้อสอบที่ดึงมาจากไฟล์ข้อสอบ (รูปง่ายๆ ก็อาจเป็นโจทย์ได้) */
/* รูปที่มีแต่ข้อความ (กรอบ/กล่อง/แถบข้อความ ปุ่ม ภาพหน้าจอโจทย์) อ่านเป็นข้อความได้อยู่แล้ว ไม่ต้องแสดงเป็นรูป */
const TEXT_FIG=/^(ภาพ|รูป)?\s*(กรอบ|กล่อง|แถบ|ป้าย|ปุ่ม|หัวข้อ|ข้อความ)|^(โจทย์|คำถาม)\s*ข้อ|^แบบทดสอบ|^ข้อสอบ|^ตัวเลือก/;
const textFig=id=>{const d=figDesc(id);return TEXT_FIG.test(d)&&!STRUCT_FIG.test(d)};
/* บัตรความรู้ใช้รูปได้เฉพาะรูปที่มีโครงสร้างที่ต้องดูจึงตอบได้ (แผนผัง ตาราง กราฟ สูตร รูปมิติสัมพันธ์) */
const STRUCT_FIG=/แผนผัง|แผนภาพ|แผนภูมิ|ตาราง|กราฟ(?!ิก)|กราฟแท่ง|อินโฟกราฟิก|ผังแสดง|ผังขั้นตอน|เส้นเวลา|แผนที่|มิติ|พับ|รูปคลี่|ลูกบาศก์|ลูกเต๋า|รูปทรง|รูปเรขาคณิต|ทิศ/;
const FORMULA_FIG=/สูตร|สมการ|formula|equation|นิยาม|ความหมายของ/i;
const okFig=id=>hasFig(id)&&!junkFig(id)&&!decorFig(id)&&!textFig(id)&&!FORMULA_FIG.test(figDesc(id))&&STRUCT_FIG.test(figDesc(id));
/* รูปเฉลยคำตอบ: คำตอบที่ถูกอยู่ในรูป แต่ตัวลวงแทบไม่อยู่ (ถ้าเป็นตาราง/กราฟที่ทุกตัวเลือกอยู่ในรูป ต้องอ่านข้อมูลก่อน ไม่นับว่าเฉลย) */
function figLeaks(q,id){
  const d=nz(figDesc(id)),ch=(q.choices||[]).map(nz);if(!d||q.answer==null||!ch[q.answer]||ch[q.answer].length<2)return false;
  const ans=d.includes(ch[q.answer]),dis=ch.filter((c,j)=>j!==q.answer&&c.length>=2&&d.includes(c)).length;
  return ans&&dis<2;
}
const okQFig=id=>hasFig(id)&&!junkFig(id);
/* แสดงรูปเฉพาะเมื่อโจทย์อ้างถึงรูปจริง หรือตัวเลือกเป็นรูป
   รูปที่เป็นภาพหน้าจอของโจทย์+ตัวเลือก (ถอดเป็นข้อความแล้ว) ไม่แสดง เพราะมักมีเฉลยติดมาในรูป */
const FIG_REF=/(จาก|ตาม|ดัง|ใน|พิจารณา|ดู)\s*(รูป|ภาพ)(?!แบบ)|(?<![ก-๙])(รูป|ภาพ)(ที่|ต่อไปนี้|ข้าง|ด้าน|ประกอบ|นี้|ใด|\s*\d)|ตาราง|แผนภูมิ|แผนผัง|แผนภาพ|ผังงาน|กราฟ(?!ิก)|แผนที่|ไดอะแกรม|figure|diagram|chart|table|graph|picture/i;
function figNeeded(q){
  const st=String(q.stem||'').trim(),ch=(q.choices||[]).map(x=>String(x||'').trim());
  if(FIG_REF.test(st))return true;
  if(st.length<15)return true;
  return ch.length>0&&ch.every(x=>x.length<=3||/^(รูป|ภาพ)\s*\S{0,3}$/.test(x));
}
function withCard(q,doc){
  const c=q.card&&CARDS.find(x=>x.id===q.card);
  if(c){q.cite=cardCite(c);q.by=upBy(c);q.srcText=cardSrc(c);if(!q.topic)q.topic=c.topic;
    const sub=SUBJ.find(x=>x.id===q.sub||x.name===c.topic)||{};
    /* บัตรความรู้ (สไลด์/เอกสาร) ไม่แสดงรูปในโจทย์ ยกเว้นวิชาที่ต้องดูรูป เพราะรูปมักมีคำตอบอยู่แล้ว */
    const figs=(c.figs||[]).filter(c.type==='q'?okQFig:sub.figOnly?(id=>hasFig(id)&&!junkFig(id)&&!textFig(id)):()=>false);
    if(figs.length){q.fig=figs.includes(q.fig)?q.fig:figs[0];q.ansAI=c.ansSrc==='AI'}else q.fig='';}
  else{q.card='';q.fig='';withCite(q,doc)}
  if(q.fig&&(!figNeeded(q)||(c&&c.type!=='q'&&figLeaks(q,q.fig)))){q.fig='';q.ansAI=false}
  if(!q.fig&&q.stem&&!q.svg&&!q.viz)q.stem=String(q.stem).replace(/^\s*(จาก|ตาม|ดู|ดัง)\s*(รูป|ภาพ|ตาราง|แผนภูมิ|แผนภาพ|แผนผัง|กราฟ|อินโฟกราฟิก)(ที่กำหนด(ให้)?|ข้างต้น|ด้านบน|ข้างบน|ต่อไปนี้|นี้|ประกอบ)?\s*[,:]?\s*/,'');
  return q;
}
const figCards=()=>activeCards().filter(c=>(c.figs||[]).some(id=>hasFig(id)&&!junkFig(id)&&!textFig(id)));
/* ไฟล์ที่ “เชื่อมต่อกับรายวิชา” ไว้: บัตรของไฟล์นั้นใช้ได้กับทุกวิชาที่ผูกไว้ โดยไม่ต้องย้ายบัตร */
const docSubsOf=id=>{const d=DOCS.find(x=>x.id===id),s=(d&&Array.isArray(d.subs))?d.subs:[],m=typeof DOC_MERGE!=='undefined'&&DOC_MERGE[id];return m&&!s.includes(m)?[...s,m]:s};
/* ---------- ข้อเกี่ยวกับ ธ.ก.ส./สินเชื่อ/ระบบธนาคาร ที่ถูกจัดไว้ในวิชาความรู้ความสามารถทั่วไป (ไฟล์ติดป้ายวิชาผิด) ----------
   ข้อแบบนี้ควรอยู่ในความรู้เฉพาะตำแหน่ง: ย้ายตอนแสดงผลตามเนื้อหาของข้อ (ไม่แก้ข้อมูลต้นทาง)
   โจทย์คำนวณที่แค่ใช้ ธ.ก.ส. เป็นฉากในเรื่อง (ฝากเงินแบ่งเงิน) ยังเป็นคณิตศาสตร์ · บทความยาวในวิชาภาษาไทยไม่ย้าย */
const SPEC_BAAC=/ธ\.?\s?ก\.?\s?ส|BAAC|ธนาคารเพื่อการเกษตร|ข้อบังคับ(ธนาคาร|ฉบับที่)|ขึ้นทะเบียน(เป็น)?ลูกค้า|Smart Farmer|Bank Agent|ยุทธศาสตร์(ของ)?ธนาคาร|พพธ|ธนาคารอิสลาม|โรงรับจำนำ/i,
  SPEC_CREDIT=/สินเชื่อ|เครดิตบูโร|NPL|หนี้ค้างชำระ|หลักประกัน|ชั้นลูกค้า|จัดชั้น(ลูกค้า|หนี้)|ผู้กู้|สัญญากู้|ขอกู้|ให้กู้|เงินกู้|กระแสเงินสด|ลูกค้า\s*S[123]|(?<![A-Za-z0-9])[57]\s?C(?![A-Za-z0-9])|e-KYC/,
  SPEC_RATE=/M[LOR]R|อัตราดอกเบี้ย(อ้างอิง|เงินกู้|เงินฝาก|ลอยตัว|คงที่|ในระบบ)|Lending Rate|นโยบายการ(เงิน|คลัง)|เงินฝาก(ประจำ|ออมทรัพย์|กระแส)|สลากออมทรัพย์|ประเภทเงินฝาก/i;
const SPEC_ACCT=/งบดุล|งบการเงิน|บัญชีหมวด|สมุดรายวัน|สมุดเงินสด|ผังบัญชี|เดบิต|เครดิต(?!บูโร)|รายการค้า|สินทรัพย์หมุนเวียน/;
const SPEC_MEMO=new WeakMap();
/* โจทย์ว่าง: เหลือแค่ชื่อวิชา/ป้าย ("เงื่อนไขภาษา :") หรือเลขข้อกับเฉลย ("12.ค") ไม่มีเนื้อโจทย์ ไม่มีรูป ตอบไม่ได้
   ("ข้อใดถูกต้อง" ที่ตัวเลือกเป็นข้อความเต็ม ยังตอบได้ ไม่นับ) */
/* คำตอบอยู่ในโจทย์: โจทย์เป็นประโยคบอกเล่า (ตอนย่อยไฟล์ คำถามหายเหลือแต่ข้อความเฉลย) ไม่มีคำถามเลย
   แต่มีข้อความของคำตอบอยู่ในโจทย์ และไม่มีตัวเลือกอื่นอยู่ในโจทย์ → ไม่ได้วัดอะไร ไม่เอามาออก */
const ASK_WORD=/\?|？|ใด|อะไร|เท่าไร|เท่าใด|กี่|ไหน|ใคร|อย่างไร|หรือไม่|ทำไม|จง|โปรด|เลือก|เติม(?:คำ|ข้อความ|ช่อง)|หา(?:ค่า|ว่า)|คือ\s*$|_{2,}|…|\.{3}|\(\s*\)|[:：]\s*$|which|what|how|who|when|where|why|choose|select|complete/i;
function ansInStem(q){
  if(!q||!Array.isArray(q.choices)||!(q.answer>=0)||q.choices.length<3)return false;
  const st=fixThai(String(q.stem||'')).replace(/\s+/g,' ');
  if(st.length<15||ASK_WORD.test(st))return false;
  const norm=x=>fixThai(String(x)).replace(/^[ก-ง]\s*[.)]\s*/,'').replace(/\s+/g,' ').trim();
  const ch=q.choices.map(norm),a=ch[q.answer];
  if(!a||a.length<2||(!/\d/.test(a)&&a.length<4))return false;
  return st.includes(a)&&ch.every((c,i)=>i===q.answer||!c||!st.includes(c));
}
function emptyQ(q,figs){
  if(!q||typeof q.stem!=='string'||q.stem.length>80)return false;
  if(/\[รูป /.test(q.stem)||q.viz||q.svg||q.fig||(figs&&figs.length))return false;
  let t=q.stem;for(const n of SUBJ.map(x=>x.name).concat(SUBJ.map(x=>x.disp||'')).filter(Boolean).sort((a,b)=>b.length-a.length))t=t.split(n).join('');
  t=t.replace(/ข้อที่\s*\d*|^\s*ข้อ\s*\d*/g,'').replace(/^\s*\d+\s*[.)]\s*[ก-ง]?\s*$/,'').replace(/[\s:：.\-–_()…]/g,'');
  if(t.length>=4)return false;
  const ch=(q.choices||[]).map(x=>String(x).trim());
  return !t||ch.every(x=>x.length<=3);
}
/* อุปมาอุปไมยที่ตัวเลือกไม่ตรงกับช่องที่ถาม (AI เขียนตัวเลือกเป็นประโยคบรรยายยาวๆ แทนคำตอบสั้นๆ) = ตอบไม่ได้ ไม่เอามาออก
   ถามช่องเดียว (ก : ข :: ค : ?) → ตัวเลือกต้องเป็นคำ/วลีสั้น ไม่มี ":" · ถามคู่ (? : ?) → ตัวเลือกต้องเป็นคู่ "ก : ข" */
function badAnaQ(q){
  if(!q||!Array.isArray(q.choices)||q.choices.length<3)return false;
  const st=String(q.stem||'').split('\n')[0].trim(),ch=q.choices.map(x=>String(x).replace(CH_LBL,'').trim());
  if(!/\S\s*:\s*\S/.test(st)||st.length>120||/=|อัตราส่วน|เท่ากับ/.test(st))return false;
  const nq=(st.match(/\?/g)||[]).length,pair=nq>=2,one=nq===1&&/:\s*\?\s*$|^\s*\?\s*:/.test(st);   /* มี ? 2 ช่อง = ตอบเป็นคู่ */
  if(!pair&&!one)return false;
  const colon=ch.filter(x=>/\S\s*:\s*\S/.test(x)).length;
  if(pair)return ch.filter(x=>/\S\s*[:,]\s*\S/.test(x)).length<ch.length-1||ch.some(x=>x.length>60);
  return colon>=2||ch.filter(x=>x.length>30||x.split(/\s+/).length>4).length>=2;
}
const anaQ=(st,ch)=>{st=String(st);return /\S\s*:\s*\S/.test(st)&&/\?/.test(st)&&st.length<160&&(ch.filter(x=>/\S\s*:\s*\S/.test(x)).length>=2||/:\s*\?|\?\s*:/.test(st))};
function specRoute(c){
  if(!c||c.type!=='q'||!c.q||c.subjFixed)return null;   /* ผู้ตรวจจัดวิชาเองแล้ว (หลังบ้าน) ระบบไม่ย้ายอีก */
  const sig=c.topic+'|'+String(c.q.stem||'').length+'|'+SUBJ.length,m=SPEC_MEMO.get(c);if(m&&m.sig===sig)return m.to;
  let to=null;const st=String(c.q.stem||''),ch=(c.q.choices||[]).map(String),t=fixThai(st+' '+ch.join(' ')).replace(/\[รูป [^\]]*\]/g,' ');
  const gen=SUBJ.find(x=>x.name===c.topic),isGen=c.topic==='อื่นๆ'||(gen&&(gen.group||gen.cat)==='gen');
  /* อุปมาอุปไมย (ก : ข --- ? : ?) ที่ติดป้ายวิชาอื่น (เงื่อนไขสัญลักษณ์ ภาษาไทย คณิต ตาราง) → ย้ายไปวิชาอุปมาอุปไมย */
  const anaS=isGen&&SUBJ.find(x=>/อุปมา/.test(x.name)&&(x.group||x.cat)==='gen');
  if(anaS&&c.topic!==anaS.name&&!ENG_SUBJ.test(c.topic)&&!/=|อัตราส่วน|เท่ากับ|ร้อยละ|%/.test(st)&&anaQ(st,ch)){SPEC_MEMO.set(c,{sig,to:anaS.name});return anaS.name}
  /* โจทย์โอเปอเรชั่น (กำหนดให้ 5 * 4 = 21, 4 * 2 = 8 แล้ว 3 * 6 = ?) ที่ติดป้ายตรรกศาสตร์ → วิชาโอเปอเรชั่น */
  if(isGen&&/^ตรรก/.test(c.topic)&&/\d+\s*[*#@$⊕⊗◎●■▲]\s*\d+\s*=\s*\d+/.test(st)){const op=SUBJ.find(x=>x.id==='oper');if(op){SPEC_MEMO.set(c,{sig,to:op.name});return op.name}}
  /* แบบความละเอียดแม่นยำ (เทียบข้อความ หาข้อที่เหมือน/ต่าง) ที่ติดป้ายภาษาไทย → วิชาความละเอียดแม่นยำ */
  if(c.topic==='ภาษาไทย'&&thaiPart(c.q)===3){const ac=SUBJ.find(x=>/^ความละเอียด/.test(String(x.name).trim()));if(ac){SPEC_MEMO.set(c,{sig,to:ac.name});return ac.name}}
  /* เงื่อนไขสัญลักษณ์ที่ไม่มีเงื่อนไขให้เลย (ดึงไฟล์มาไม่ครบ) ตอบไม่ได้ ซ่อนไว้ */
  if(/เงื่อนไขสัญลักษณ์/.test(c.topic)&&!/[A-Za-zก-ฮ0-9)]\s*(?:[<>=≤≥≠≮≯≰≱]|<=|>=)\s*[A-Za-zก-ฮ0-9(]/.test(st)){SPEC_MEMO.set(c,{sig,to:'∅'});return '∅'}
  const sF=fixThai(st),bq0=SPEC_BAAC.test(t);
  /* ภาษาไทยแบบเติมคำในช่องว่าง: เนื้อหาเรื่องการเงินเป็นแค่บริบทของประโยค ไม่ย้าย (ยกเว้นถามเรื่อง ธ.ก.ส. ตรงๆ) */
  const blank=c.topic==='ภาษาไทย'&&/…|\.{4,}|_{3,}/.test(st)&&!bq0;
  if(isGen&&!blank&&(st.length<=350||bq0)){
    const num=ch.length>=3&&ch.every(x=>/\d/.test(x)&&x.length<40),bq=bq0,cr=SPEC_CREDIT.test(t),rt=SPEC_RATE.test(t),ac=SPEC_ACCT.test(t);
    /* ตัวเลือกเป็นตัวเลข: ย้ายเมื่อถามข้อมูล ธ.ก.ส. (อัตรา MRR/MLR, เกณฑ์ลูกค้า) · โจทย์คำนวณที่แค่เอ่ยชื่อ ธ.ก.ส. ยังเป็นคณิตศาสตร์ */
    const nums=(sF.match(/\d[\d,.]*/g)||[]).length;
    const move=num?(bq&&(cr||/\bM[LOR]R\b/.test(t)||nums<2)):(bq||cr||rt||ac);
    if(move){const crS=SPEC_CREDIT.test(sF),rtS=SPEC_RATE.test(sF);
      to=bq?(crS?'สินเชื่อ':rtS?'การเงินธนาคาร':'ความรู้ ธ.ก.ส.'):ac?'บัญชีและการเงินเบื้องต้น':cr?'สินเชื่อ':'การเงินธนาคาร'}
  }
  SPEC_MEMO.set(c,{sig,to});return to;
}
const cardTopic=c=>specRoute(c)||c.topic;
const inSubj=(c,name)=>{if(c&&c.subjFixed)return c.topic===name;const r=specRoute(c);if(r)return r===name;return c.topic===name||docSubsOf(c.docId).includes(name)};
/* ---------- question bank: questions taken as-is from files uploaded as "ข้อสอบ/ตัวอย่างโจทย์" ---------- */
const BUILTIN_RAW=[...(typeof BUILTIN_BANK!=='undefined'?BUILTIN_BANK:[]),...(typeof ADDSEQ_BANK!=='undefined'?ADDSEQ_BANK:[]),...(typeof AGE_BANK!=='undefined'?AGE_BANK:[]),...(typeof ANIMAL_BANK!=='undefined'?ANIMAL_BANK:[])];
const BUILTIN_CARDS=BUILTIN_RAW.map((q,i)=>({id:'b'+i,docId:'builtin',type:'q',topic:q.topic,ansSrc:'',figs:[],q:{stem:q.stem,choices:q.choices.slice(),answer:q.answer,steps:q.steps||[]},level:q.level||0,calc:!!q.level}));   /* calc = คลังที่สร้างและตรวจเฉลยด้วยโค้ด (บวกเลข นับอายุ นับขาสัตว์) */
/* ข้อสอบที่ผู้ใช้กดลบ: ซ่อนในเครื่องนี้ทันที (รอผู้ตรวจอนุมัติลบจริง ถ้าผู้ตรวจยกเลิก ข้อนั้นกลับมา) */
const QHIDE_KEY='exam-qhide';let QHIDE={};try{QHIDE=JSON.parse(localStorage.getItem(QHIDE_KEY)||'{}')||{}}catch(e){QHIDE={}}
const saveQHide=()=>{try{localStorage.setItem(QHIDE_KEY,JSON.stringify(QHIDE))}catch(e){}};
/* โจทย์/ตัวเลือกที่เป็นรูป เก็บเป็นป้าย [รูป Fxxx] · ป้ายที่ไม่มีรูปจริงในเครื่องหรือคลังกลาง = ข้อมูลหาย ไม่เอามาออกข้อสอบ */
const FIG_TOK=/\[รูป (F[a-z0-9]+)\]/gi;
/* รูปที่คลังกลางไม่มีจริง (โหลดแล้วไม่พบ): จำไว้ในเครื่อง ข้อที่ใช้รูปนี้ไม่ออกข้อสอบอีก ไม่ค้าง "กำลังโหลดรูป" */
let DEADFIG=new Set();try{DEADFIG=new Set(JSON.parse(localStorage.getItem('exam-deadfig')||'[]'))}catch(e){}
/* รูปที่ไม่มีในคลังกลาง (สแกน kbfigs 2026-12-06: หาย 50 จาก 278) → ทุกเครื่องซ่อนข้อที่ใช้รูปเหล่านี้ทันที ไม่ต้องลองโหลดก่อน */
for(const id of ["1","10","11","12","2","3","4","5","9","Fmvszhcsegms1y","Fmvszhcsl5uxb7","Fmvszhcss1c8y6","Fmvszhct5azfja","Fmvszhcx9bve01","Fmvszhcxb7xvt5","Fmvszhcxem43pv","Fmvszhcxg8749b","Fmvwc9mu5i2ktp","Fmvwc9mufh8b05","Fmvwcbexfeq3li","Fmvwcbexsceat9","Fmvwcbkfuogpbg","Fmvwcbkg4il4tk","Fmvwcbkg7c55uk","Fmvwcbkgefa0zs","Fmvwcbkgjwdc4v","Fmvwcbkgmfo45j","Fmvwcbrlzvabqt","Fmvwcbrmec63ev","Fmwa3xs6qa6itv","Fmwa3xs7gh7ppi","Fmwa3xs87hvtr4","Fmwa3xs8yoo3gm","Fmwa3xs9p2gtcv","Fmx0ki0z1o7zv0","Fmx0ki1rpt1cp3","Fmx0ki2kl7q9o2","Fmx0ki2upy3md5","Fmx0ki2wnhci0o","Fmx0ki3pd0zf8o","Fmx0ki4i28gemc","Fmx0ki5arqqyal","Fmx0kirx0bq77u","Fmx0kisp2bpjko","Fmx0kith8brzid","Fmx0kiu9g2ugft","Fmx0kiv1otbunp","Fmx0kivu7nwfiv","Fmx0kiwmql69h7","Fmx0kixf9tcxak"])DEADFIG.add(id);
const markDeadFig=id=>{if(DEADFIG.has(id))return;DEADFIG.add(id);try{localStorage.setItem('exam-deadfig',JSON.stringify([...DEADFIG].slice(-2000)))}catch(e){}};
const figOK=id=>!DEADFIG.has(id)&&(FIGS.has(id)||PFIG.has(id)||(typeof CFIG!=='undefined'&&CFIG.has(id)));
const figMissing=c=>{const q=c.q||c;return [...String((q.stem||'')+' '+(q.choices||[]).join(' ')).matchAll(FIG_TOK)].some(m=>!figOK(m[1]))};
/* ข้อความที่มีป้ายรูป → แสดงรูปจริงตรงตำแหน่งป้าย */
const figText=(t,cls)=>esc(String(t||'')).replace(FIG_TOK,(m,id)=>figHTML(id,cls||'qfig infig'));
/* มิติสัมพันธ์: เลิกใช้ข้อที่ตัดรูปจากเอกสาร (รูปไม่ชัด/ตัดไม่พอดี) ใช้คลังที่ระบบวาดเอง 100 ข้อแทน (figseq.js spaBank) · การ์ดยังอยู่ในคลังกลาง แค่ไม่นำมาออก */
/* bankItems กรองบัตรทั้งคลัง (~60ms) และถูกเรียกซ้ำทีละวิชา (หน้าสอบจริงเรียก ~30 ครั้งต่อการกดหมวด): จำผลไว้ชั่วครู่
   ล้างเองเมื่อจำนวนบัตร/เอกสาร/ข้อที่ซ่อนเปลี่ยน หรือเกิน 1.5 วินาที (แก้เนื้อข้อที่จำนวนไม่เปลี่ยนก็เห็นผลแทบทันที) */
let BANK_MEMO=null;
const bankItems=()=>{const k=[CARDS.length,DOCS.length,Object.keys(QHIDE).length,HIDE.size,DEADFIG.size,BUILTIN_CARDS.length].join(','),now=Date.now();
  if(BANK_MEMO&&BANK_MEMO.k===k&&now-BANK_MEMO.t<1500)return BANK_MEMO.v;
  const v=bankItems0();BANK_MEMO={k,t:now,v};return v};
/* ข้อในคลังที่ยังไม่เคยตอบถูก: จำไว้คู่กับ bankItems (ล้างเมื่อคลังเปลี่ยนหรือบันทึกการตอบเปลี่ยน) */
let BANK_LIVE=null;
const bankLive=()=>{const all=bankItems(),k=Object.keys(QLOG).length+'|'+(typeof QLOG_VER!=='undefined'?QLOG_VER:0);
  if(BANK_LIVE&&BANK_LIVE.src===all&&BANK_LIVE.k===k&&Date.now()-BANK_LIVE.t<1500)return BANK_LIVE.v;
  const v=all.filter(c=>!qMastered(c.q));BANK_LIVE={src:all,k,t:Date.now(),v};return v};
const bankItems0=()=>{const docs=new Map(DOCS.map(d=>[d.id,d]));const base=CARDS.filter(c=>c.type==='q'&&!c.broken&&!placeholderQ(c.q)&&!lostChoices(c)&&!(noPassage(c.q)&&!(c.figs||[]).length)&&!QHIDE[c.id]&&!(typeof qcBad==='function'&&qcBad(c))&&!figMissing(c)&&!(c.figs||[]).some(id=>DEADFIG.has(id))&&!fakeFigQ(c.q)&&!HIDE.has(c.docId)&&docMine(docs.get(c.docId))&&c.q&&c.q.answer>=0&&c.q.answer<(c.q.choices||[]).length&&!(c.byLocal&&c.ansSrc!=='doc'));   /* เฉลยที่ AI ในเครื่องเดา รอ AI คลาวด์ตรวจก่อนจึงใช้ */return [...base,...BUILTIN_CARDS.filter(c=>!HIDE.has(c.docId)&&docMine(docs.get(c.docId)))].filter(c=>cardTopic(c)!=='มิติสัมพันธ์'&&!dupChoices(c)&&!spotBad(c.q)&&!badAnaQ(c.q)&&!ansInStem(c.q)&&!emptyQ(c.q,c.figs))};
/* ตัวเลือกเหลือแค่ตัวอักษร (ก ข ค ง) แต่ไม่มีรูปและโจทย์ไม่ได้บอกค่าของแต่ละตัวเลือก = ค่าตัวเลือกหายตอนย่อยไฟล์ ตอบไม่ได้ */
const lostChoices=c=>{const q=c&&c.q;if(!q||!Array.isArray(q.choices)||q.choices.length<3)return false;
  if(!q.choices.every(x=>/^\s*[ก-ฮ]\s*\.?\s*$/.test(String(x))))return false;   /* ตัวเลขหลักเดียว (2 4 6 8) เป็นคำตอบจริงได้ ไม่นับ */
  if((c.figs||[]).length||qPic(q)||/\[รูป/.test(q.stem||''))return false;
  return (String(q.stem||'').match(/(^|[\s(])[กขคงจ]\s*[.)]/g)||[]).length<2};
/* โจทย์ภาษาอังกฤษในวิชาที่สอบเป็นภาษาไทย: AI ในเครื่อง (Ollama) มักตอบเป็นอังกฤษแม้สั่งให้ใช้ไทย · วิชาภาษาอังกฤษไม่นับ
   นับอักษรไทยเทียบอักษรอังกฤษในโจทย์+ตัวเลือก (ศัพท์อังกฤษในวงเล็บ เช่น Character, NPL ไม่ทำให้ตกเกณฑ์) */
const ENG_SUBJ=/อังกฤษ|english/i;
const engText=s=>{s=String(s||'').replace(/\[รูป [^\]]*\]/g,'');const t=(s.match(/[฀-๿]/g)||[]).length,e=(s.match(/[A-Za-z]/g)||[]).length;return e>=40&&t<e*0.3};
const wrongLang=(q,subj)=>{if(!q)return false;const names=[subj,q.subName,q.topic].filter(Boolean).join(' ');if(ENG_SUBJ.test(names))return false;
  return engText(String(q.stem||'')+' '+(Array.isArray(q.choices)?q.choices.join(' '):''))};
/* c.broken = ข้อที่ข้อมูลในโจทย์หาย (เช่น โจทย์สดมภ์ที่อ่านตารางพลาด) ตอบไม่ได้ ซ่อนไว้จนกว่าจะซ่อมเสร็จ (ซิงก์ไปทุกเครื่องพร้อมบัตร) */
/* ข้อจากไฟล์ที่ตัวเลือกซ้ำกันเอง (อ่านไฟล์พลาด) ตอบไม่ได้ว่าข้อไหนถูก ไม่เอามาออกข้อสอบ */
/* โจทย์จับผิด "ข้อใดแตกต่างจากข้ออื่น": ตัวเลือกเหมือนกันทุกข้อยกเว้นข้อเดียว เป็นเรื่องปกติ ไม่นับเป็นตัวเลือกซ้ำ */
const spotDiff=q=>{const ch=((q&&q.choices)||[]).map(x=>String(x).trim());if(ch.length<3||!/แตกต่าง|ต่างจาก|ไม่เหมือน/.test(String(q.stem||'')))return false;
  const u=ch.filter(x=>ch.filter(y=>y===x).length===1);return u.length===1&&ch.indexOf(u[0])===q.answer};
/* โจทย์จากไฟล์ที่ตัวเลือกถูกพิมพ์ซ้ำไว้ในโจทย์ด้วย (ก. ... ข. ... / 1. ... 2. ...) และตัวเลือกมีตัวอักษรนำหน้า:
   ตัดรายการตัวเลือกออกจากโจทย์ และตัด "ก." หน้าตัวเลือก ก่อนแสดงทุกครั้ง (ไม่แก้ข้อมูลต้นทาง) · จำรหัสข้อเดิมไว้ (_k) ประวัติการทำ/การแก้เฉลยจึงไม่หลุด */
const CH_LBL=/^\s*(?:[(]?\s*([กขคงจ]|[1-5]|[a-eA-E])\s*[.)])(?!\d)\s*/;   /* (?!\d) กันตัวเลขทศนิยม เช่น 1.5 ไม่ใช่ป้ายข้อ */
const chNorm=t=>String(t||'').replace(CH_LBL,'').replace(/\s+/g,'').toLowerCase();
/* ---------- ซ่อมตัวหนังสือที่เพี้ยนตอนดึงจาก PDF ----------
   1) ฟอนต์สัญลักษณ์ (Symbol/Wingdings) ทิ้งอักขระส่วนตัว U+F0xx ไว้ แสดงเป็นสี่เหลี่ยม □ · U+F020 คือช่องว่าง
   2) สระอำ หลุดเหลือ "า" (กำหนด → กาหนด, ทำให้ → ทาให้) · แก้เฉพาะคำที่ไม่มีทางเป็นคำจริงได้
   ใช้ตอนแสดงผล (ไม่แก้ข้อมูลต้นทาง) และกับไฟล์ที่อัปโหลดใหม่ */
const AM_OK=['กำหนด','จำนวน','สำคัญ','ดำเนิน','สำนัก','ตำแหน่ง','ตำบล','กำไร','ทำให้','ทำงาน','ทำการ','ทำไม','ทำความ','ทำลาย','กระทำ','คำถาม','คำตอบ','คำสั่ง','คำว่า','คำพูด','คำศัพท์',
  'คำนวณ','คำขวัญ','สำหรับ','สำเร็จ','สำรวจ','ชำระ','จำเป็น','จำหน่าย','จำกัด','นำเข้า','นำเสนอ','นำไปสู่','ผู้นำ','แกนนำ','แนะนำ','อำนาจ','อำเภอ','อำนวย','ลำดับ','กำลัง',
  'กำเนิด','กำกับ','กำแพง','น้ำหนัก','น้ำมัน','น้ำท่วม','ต่ำสุด','ต่ำกว่า','บำรุง','บำเหน็จ','บำบัด','ชำนาญ','ตำรวจ','สำเนา','ลำบาก','ทำนอง','ประจำปี','ประจำวัน','ประจำเดือน','ดำรง','ลำพัง',
  /* เพิ่ม 2026-12-06 จากการไล่คลังจริง (ไม่ใส่คำที่รูปผิดไปซ้ำคำจริง เช่น ตารา/ตาราง ซ้า/ซ้าย ย้า/ย้าย ระบา/ระบาด ผู้ค้า) */
  'สำนึก','สำรอง','ประจำ','คำขอ','ทำหน้าที่','จำนอง','คำนึง','นำเงิน','ดำริ','นำมาใช้','คำกล่าว','น้ำตา','กำพร้า','จำนำ','ลำธาร','กำจัด','นำส่ง','ลำต้น','ธำรง','กำนัน','จำแนก','ตำหนิ','ทำบุญ','คำอธิบาย','กำมะถัน','จำต้อง','ค้ำประกัน','สำนวน','จำลอง','จำเลย','จำคุก','ตำนาน','ลำเลียง','คำแนะนำ','คำร้อง','คำพิพากษา','สำราญ','ชำรุด','ทำเนียบ'];
const AM_MAP=Object.fromEntries(AM_OK.map(w=>[w.replace(/ำ/g,'า'),w])),AM_RE=new RegExp(Object.keys(AM_MAP).sort((x,y)=>y.length-x.length).join('|'),'g');
/* นิคหิตของ "ำ" กลายเป็นช่องว่างตอนแปลง PDF: "ก าหนด" "น ้า" · ไม่มีคำไทยขึ้นต้นด้วย า
   ไม่มีวรรณยุกต์ → ำ เสมอ · มีวรรณยุกต์กำกวม (ถ ้า = ถ้า, น ้า = น้ำ) → ดูคำรอบข้าง ไม่แน่ใจให้เป็น า แค่ลบช่องว่าง */
function spAm(m,c,tone,off,str){
  if(!tone)return c+'ำ';
  const before=str.slice(Math.max(0,off-8),off),after=str.slice(off+m.length,off+m.length+8),am=c+tone+'ำ',aa=c+tone+'า';
  const k=c+tone;let useAm=false;
  if(k==='น้'||k==='ต่')useAm=true;
  else if(k==='ซ้'||k==='ย้')useAm=!/^ย/.test(after);
  else if(k==='ค้')useAm=/^(ประกัน|จุน|ชู)/.test(after);
  else if(k==='ล้')useAm=/เหลื่อม$|หลื่อม$/.test(before)||/^(หน้า|ค่า|เลิศ|ยุค|สมัย)/.test(after);
  else if(k==='ม่')useAm=/ส$/.test(before)&&/^เสมอ/.test(after);
  else if(k==='ด่')useAm=/ดื่ม$/.test(before);
  else if(k==='ร่')useAm=/^(รวย|เรียน|ไห้|ลา)/.test(after);
  else if(k==='ช้')useAm=/^ใจ/.test(after)||/ชอก$/.test(before);
  else if(k==='ห้')useAm=/^หั่น/.test(after);
  else if(k==='ค่')useAm=/^คืน/.test(after)||/(ตอน|หัว|ยาม)$/.test(before);
  return useAm?am:aa;
}
const fixThai=t=>{if(t==null)return t;let s=String(t);
  s=s.replace(//g,' ').replace(/[-�​-‏﻿]/g,'').replace(/(?<=[ก-๙])□|□(?=[ก-๙])/g,'').replace(/\r/g,'')
    .replace(/ํ([่-๋]?)า/g,'$1ำ').replace(/([่-๋])ํา/g,'$1ำ').replace(/([ก-ฮ])[ \t]+([่-๋]?)า/g,spAm);
  return s.replace(AM_RE,w=>AM_MAP[w]||w).replace(/[ \t]{2,}/g,' ')};
const garbled=t=>/[-�]|ํา/.test(String(t||''))||(AM_RE.lastIndex=0,AM_RE.test(String(t||'')));
function fixQText(q){if(!q)return q;q.stem=fixThai(q.stem);if(ANA_FAKEFIG.test(q.stem||''))q.stem=q.stem.replace(/\s*\[รูป \d{1,3}\]\s*/g,' :: ');if(Array.isArray(q.choices))q.choices=q.choices.map(x=>typeof x==='string'?fixThai(x):x);
  if(Array.isArray(q.steps))q.steps=q.steps.map(x=>Array.isArray(x)?[fixThai(x[0]),x[1]]:typeof x==='string'?fixThai(x):x);if(q.explain)q.explain=fixThai(q.explain);
  /* ข้อความที่กำหนดให้ ขึ้นบรรทัดใหม่ให้อ่านง่าย (เดิมติดกับคำถามเพราะมีสี่เหลี่ยมคั่นอยู่) */
  if(typeof q.stem==='string')q.stem=q.stem.replace(SPOT_GIVEN,'$1\n➜ ').replace(GRP_REF,'').replace(/^[ \t]*\n/,'');return q}
/* "จงตอบคำถามข้อ 17 – 20" / "ใช้ตอบคำถามข้อ 43–44" มาจากข้อสอบชุดที่ใช้รูปเดียวกันหลายข้อ เลขข้อไม่ตรงกับในแอป → ตัดทิ้ง */
const GRP_REF=/[ \t,]*(?:จง|ใช้)?ตอบ(?:ค\s?[าำ]?ถาม)?(?:ใน)?ข้อ(?:ที่)?\s*\d+(?:\s*(?:[-–—]|ถึง|และ)\s*\d+)?/g;
/* อ้างถึงรูป ("จากรูป", "แผนที่ต่อไปนี้") แต่ไม่มีรูปแนบ = ตอบไม่ได้ */
const PIC_REF=/จาก(?:รูป|ภาพ|แผนภาพ|แผนที่|กราฟ|แผนภูมิ|แผนผัง)(?!แบบ|ประโยค)|(?:รูป|ภาพ|แผนที่|กราฟ|แผนภูมิ|แผนผัง)(?:ต่อไปนี้|ข้างล่าง|ด้านล่าง|ข้างต้น|ที่กำหนด)/;

/* ป้ายรูปปลอม "[รูป 10]" (เลขล้วน ไม่ใช่รหัสรูปจริง) เกิดตอนย่อยไฟล์: ในอุปมาอุปไมยคือเครื่องหมาย "::" · ที่อื่นคือรูปที่ไม่ได้เก็บมา ตอบไม่ได้ */
const ANA_FAKEFIG=/:[^\n\[]*\[รูป \d{1,3}\][^\n]*:/;
const fakeFigQ=q=>{const st=String(q&&q.stem||''),ch=(q&&q.choices||[]).join(' ');return /\[รูป \d{1,3}\]/.test(ch)||(/\[รูป \d{1,3}\]/.test(st)&&!ANA_FAKEFIG.test(st))};
const SPOT_GIVEN=/(ข้อใด(?:เหมือน|แตกต่าง|ต่าง)(?:กับ|จาก)(?:สิ่ง|ข้อความ)ที่กำหนด(?:[ 	]*ให้)?)(?![ \t]*ให้)[ \t]*(?:->|➜|→|:)?[ \t]*(?=\S)/;
/* โจทย์ "ข้อใดเหมือน/แตกต่างกับสิ่งที่กำหนดให้" และ "ข้อใดแตกต่างจากข้ออื่น": ตรวจหลังซ่อมตัวหนังสือแล้วว่าตอบได้จริง
   เหมือน → ตัวเลือกที่ตรงกับข้อความที่กำหนดต้องมีข้อเดียวและเป็นเฉลย · แตกต่าง → ต้องมีข้อเดียวที่ต่างและเป็นเฉลย
   ตรวจไม่ผ่าน (ตัวหนังสือเพี้ยนจนความต่างหาย หรือมีหลายข้อที่ต่าง) = ผู้สอบตอบไม่ได้ ไม่เอามาออกข้อสอบ */
const SPOT_Q=/ข้อใด(เหมือน|แตกต่าง|ต่าง)(กับ|จาก)(สิ่ง|ข้อความ)ที่กำหนด(ให้)?|ข้อใดแตกต่างจากข้ออื่น|ข้อใด(ไม่)?เหมือนข้ออื่น/;
function spotBad(q0){
  if(!q0||!Array.isArray(q0.choices)||q0.choices.length<3)return false;
  const st=fixThai(q0.stem||''),m=st.match(SPOT_Q);if(!m)return false;
  const ch=q0.choices.map(x=>String(x));if(ch.some(x=>/\[รูป /.test(x)))return false;   /* ตัวเลือกเป็นรูป ตรวจด้วยตัวหนังสือไม่ได้ */
  const nz=x=>fixThai(String(x)).replace(CH_LBL,'').replace(/\s+/g,' ').trim(),c=ch.map(nz),a=q0.answer;
  const same=/เหมือน/.test(m[0])&&!/ไม่เหมือน/.test(m[0]);
  let given=st.slice(m.index+m[0].length).replace(/^\s*(?:->|➜|→|:)?\s*/,'').split('\n')[0].trim();
  if(given.length<4)given='';
  if(same){
    if(!given)return false;
    const hit=c.map((x,i)=>x===given?i:-1).filter(i=>i>=0);
    if(hit.length)return !(hit.length===1&&hit[0]===a);
    const pre=c.map((x,i)=>x.startsWith(given)?i:-1).filter(i=>i>=0);   /* ข้อความที่กำหนดถูกตัดท้าย */
    return !pre.includes(a);
  }
  /* แตกต่าง: เทียบกับข้อความที่กำหนด ถ้ามี ไม่งั้นเทียบกับข้อส่วนใหญ่ */
  const ref=given&&c.filter(x=>x===given).length>=2?given:(()=>{const n={};c.forEach(x=>n[x]=(n[x]||0)+1);const [k,v]=Object.entries(n).sort((p,q)=>q[1]-p[1])[0];return v>=2?k:null})();
  if(!ref)return false;
  const odd=c.map((x,i)=>x!==ref?i:-1).filter(i=>i>=0);
  return !(odd.length===1&&odd[0]===a);
}
/* ชื่อสมมุติแบบ "นาย ก" "สาขา ข" "ร้าน A" ในโจทย์ที่ AI สร้าง ทำให้สับสนกับตัวเลือก ก ข ค ง
   เปลี่ยนเป็นชื่อสมมุติที่เป็นคำจริง (ตัวเดียวกันได้ชื่อเดียวกันทั้งข้อ: โจทย์ ตัวเลือก เฉลย) · ไม่แตะข้อสอบจริงจากคลัง */
const LN_PEOPLE_M=['สมชาย','วิชัย','ธนากร','ประเสริฐ','สมศักดิ์','อนันต์','ชัยวัฒน์'],LN_PEOPLE_F=['มาลี','สุดา','อรุณี','วันเพ็ญ','ศิริพร','จันทร์เพ็ญ','พรทิพย์'],
  LN_PLACE=['หนองบัว','ทุ่งทอง','บ้านนา','โพธิ์ทอง','ดอนแก้ว','ห้วยทราย','นาดี'],LN_BIZ=['สมใจ','รุ่งเรือง','มีสุข','ทองดี','แสงทอง','เจริญผล','ศรีสุข'];
const LN_RE=/(นางสาว|นาย|นาง|เด็กชาย|เด็กหญิง|สาขา|หมู่บ้าน|โรงเรียน|ตำบล|ร้าน|บริษัท|โรงงาน|ฟาร์ม|สหกรณ์|ทีม|แผนก|กลุ่ม)\s?([ก-ฮ]|[A-F])(?![ก-๙A-Za-z0-9])/g;
function renameLetters(q){
  if(!q||q.orig)return q;
  const all=[q.stem,...(q.choices||[]),...(q.steps||[]).flat(),q.explain].filter(x=>typeof x==='string').join('\n');
  LN_RE.lastIndex=0;if(!LN_RE.test(all))return q;
  if(!q._k)q._k=qKey(q);if(!q.origKey)q.origKey=q._k;   /* ชื่อสุ่มใหม่ทุกครั้ง: จำรหัสข้อเดิมไว้ ประวัติการทำไม่หลุด */
  const map=new Map(),used=new Set();
  const pick=(pre)=>{const L=/^(นาย|เด็กชาย)$/.test(pre)?LN_PEOPLE_M:/^(นาง|นางสาว|เด็กหญิง)$/.test(pre)?LN_PEOPLE_F:/^(สาขา|หมู่บ้าน|โรงเรียน|ตำบล)$/.test(pre)?LN_PLACE:LN_BIZ;
    const n=shuffle(L.slice()).find(x=>!used.has(x))||L[0];used.add(n);return n};
  const sub=t=>typeof t==='string'?t.replace(LN_RE,(m,pre,l)=>{const k=pre+'|'+l;if(!map.has(k))map.set(k,pick(pre));return pre+map.get(k)}):t;
  q.stem=sub(q.stem);if(Array.isArray(q.choices))q.choices=q.choices.map(sub);
  if(Array.isArray(q.steps))q.steps=q.steps.map(x=>Array.isArray(x)?x.map(sub):sub(x));if(q.explain)q.explain=sub(q.explain);
  return q;
}
const CH_REF=/(ตอบ|ข้อ|ตัวเลือก|ทั้ง)\s*[ก-จ](?![ก-๙])/;
/* ตัวเลือกแบบ "ตอบ ก. ถ้าข้อสรุปทั้งสองถูก" (ข้อสอบเงื่อนไขสัญลักษณ์/ภาษา): ตัด "ตอบ ก." ออก และล็อกลำดับตัวเลือกไว้ ไม่ให้สลับ */
const ANS_LBL=/^\s*ตอบ\s*([ก-จ])\s*[.)]?\s*/;
function tidyQ(q){
  if(!q||!Array.isArray(q.choices)||q.choices.length<2||!q.stem)return q;
  {const lb=q.choices.map(x=>(String(x).match(ANS_LBL)||[])[1]);
    if(lb.every((l,i)=>l===TH[i])){if(!q._k)q._k=qKey(q);if(!q.origKey)q.origKey=q._k;q.choices=q.choices.map(x=>String(x).replace(ANS_LBL,'').replace(/^ถ้า\s*/,''));q.keepOrder=true}}   /* "ตอบ ก. ถ้า..." เท่านั้นที่ตัด "ถ้า" ตัวเลือกที่ขึ้นต้นด้วย "ถ้า" แบบอื่นคงเดิม */
  const ch=q.choices.map(String),lab=ch.map(x=>(x.match(CH_LBL)||[])[1]),seqs=[['ก','ข','ค','ง','จ'],['1','2','3','4','5'],['a','b','c','d','e'],['A','B','C','D','E']];
  const labeled=seqs.some(sq=>lab.every((l,i)=>l===sq[i]));
  const base=labeled?ch.map(x=>x.replace(CH_LBL,'').trim()):ch,want=new Set(base.map(chNorm));
  const lines=String(q.stem).split('\n');let hit=0;
  const isCh=t=>t&&[...want].some(w=>w===t||(t.length>=4&&w.startsWith(t)));
  const keep=lines.filter(ln=>{const m=ln.match(CH_LBL);if(!m)return true;
    /* หลายตัวเลือกในบรรทัดเดียว (ก. สน ข. ด้าย ค. แทง) แยกทีละส่วนแล้วเทียบ */
    const parts=ln.split(/\s+(?=[ก-จ]\s*[.)]\s)/);
    if(parts.length>=2){const ok=parts.every(p=>isCh(chNorm(p)));if(ok)hit+=parts.length;return !ok}
    const ok=isCh(chNorm(ln));if(ok)hit++;return !ok});
  const cut=hit>=2&&keep.join('').trim().length>=4;
  if(!labeled&&!cut)return q;
  if(!q._k)q._k=qKey(q);if(!q.origKey)q.origKey=q._k;
  if(labeled)q.choices=base;
  if(cut)q.stem=keep.join('\n').replace(/\n{3,}/g,'\n\n').trim();
  return q;
}
/* ข้ออ่านจับใจความที่บทความหาย: โจทย์อ้างถึงบทความ/ประกาศ/จดหมาย แต่ในโจทย์ไม่มีตัวบทความ ไม่มีรูป ไม่มีตาราง (ดึงไฟล์มาแค่ข้อแรกของชุดที่มีบทความ)
   ตอบไม่ได้ ไม่เอามาออกข้อสอบ · ข้อที่มีบทความจริงจะยาวเกิน 220 ตัวอักษรเสมอ */
const PSG_REF=/according to the (passage|announcement|text|notice|letter|e-?mail|advertisement|article|story|extract|memo|message|report)|(in|of) (this|the) (passage|text|announcement|letter|e-?mail|article|advertisement)|the (passage|writer|author|announcement|letter|advertisement) (says|states|mentions|suggests|implies|is about)|(this|the) (passage|letter|announcement|article) (is|was|mainly)|best title|main idea of|(first|second|third|fourth|fifth|last) paragraph|in (line|paragraph) \d|จากบทความ|ตามบทความ|จากข้อความข้างต้น|บทความนี้|จากเรื่องที่อ่าน/i;
/* เติมคำในบทสนทนา/บทความที่มีช่องเลขข้อ (____5____ หรือ (5) ____) แต่โจทย์มีแค่บรรทัดเดียว ไม่มีบทสนทนารอบข้าง = ตัวเลือกไหนก็เติมได้ ตอบไม่ได้
   มีบรรทัดผู้พูด 2 บรรทัดขึ้นไป หรือมีช่องเลขอื่นในโจทย์ด้วย = มีบทสนทนาครบ ใช้ได้ */
const NUM_GAP=/_{2,}\s*\(?\s*\d{1,2}\s*\)?\s*_{2,}|\(\s*\d{1,2}\s*\)\s*_{3,}|_{3,}\s*\(\s*\d{1,2}\s*\)|\.{4,}\s*\(?\s*\d{1,2}\s*\)?\s*\.{4,}/g;
const orphanGap=q=>{if(!q)return false;const s=String(q.stem||'');if((s.match(NUM_GAP)||[]).length!==1)return false;
  const spk=(s.match(/(^|\n)\s*[A-Z][A-Za-z.]{0,15}\s*:/g)||[]).length,sent=s.replace(NUM_GAP,' ').split(/[.?!]\s+|\n/).filter(x=>x.trim().length>12).length;
  return spk<2&&sent<3&&s.length<260};
const noPassage=q=>{if(!q)return false;const s=String(q.stem||'');if(orphanGap(q))return true;if(PIC_REF.test(s)&&!/\[รูป /.test(s)&&!q.viz&&!q.fig&&!q.svg&&!q.table&&!q.figs)return true;return PSG_REF.test(s)&&s.length<220&&!/\[รูป /.test(s)&&!q.viz&&!q.fig&&!q.svg};
/* เทียบโดยตัดป้าย ก./ข. ออกก่อน: ตัวเลือกที่ต่างกันแค่ป้าย (ข้อความเหมือนกันทุกตัว) คือข้อที่อ่านไฟล์พลาด */
const dupChoices=c=>{const q=c.q||{},ch=(q.choices||[]).map(x=>String(x).replace(CH_LBL,'').trim().toLowerCase());return !spotDiff({...q,choices:ch})&&new Set(ch).size<ch.length};
/* วิชาภาษาอังกฤษและเมนูแยกส่วน (บทสนทนา/ไวยากรณ์/ศัพท์/อ่าน) · เมนูแยกส่วนใช้คลังของวิชาภาษาอังกฤษ เฉพาะข้อของส่วนนั้น */
const isEngS=s=>!!s&&(s.id==='eng'||s.child==='eng');
/* ภาษาไทยแยกตามแบบข้อสอบ: 0 เรียงประโยค · 1 บทความ/สรุปใจความ · 2 คำที่มักเขียนผิด */
function thaiPart(q){
  const st=String(q&&q.stem||''),ch=(q&&Array.isArray(q.choices)?q.choices:[]).map(x=>String(x).trim().replace(/^[ก-ง]\s*[.)]\s*/,''));
  /* ไม่ใช่ภาษาไทย 3 แบบนี้: อุปมาอุปไมย (ก : ข) · หาตัวที่แตกต่าง (ตัวเลข/อังกฤษ) */
  if(ch.filter(x=>/\S\s*:\s*\S/.test(x)).length>=3&&/:/.test(st))return -1;
  if(ch.length&&ch.every(x=>!/[ก-๙]/.test(x)))return -1;
  if(/(แตกต่าง|เหมือน)(กับ|จาก)(สิ่ง|ข้อความ)ที่กำหนด|ข้อใดแตกต่าง/.test(st))return 3;   /* ความละเอียดแม่นยำ */
  if(/\S\s*:\s*\S/.test(st)&&/\?|…|\.{3}|_{2,}/.test(st)&&st.length<160)return -1;   /* อุปมาอุปไมยแบบ ก : ข --- ค : ? */
  if(ch.some(x=>/สรุป(แน่นอน|ได้แน่นอน)?ไม่ได้|ไม่สามารถสรุป/.test(x)))return -1;   /* เงื่อนไขภาษา */
  if(/เรียง(ลำดับ)?(ประโยค|ข้อความ)|ลำดับ(ของ)?(ข้อความ|ประโยค)|เรียงให้ได้/.test(st)||ch.filter(x=>/^[ก-ฮ]\s*[-–,]\s*[ก-ฮ]\s*[-–,]\s*[ก-ฮ]/.test(x)).length>=3)return 0;
  if(/เขียนผิด|เขียนถูก|สะกด|ถูกต้องทุกคำ|ผิดทุกคำ|คำใดเขียน|การเขียนคำ|ใช้ตัวการันต์/.test(st))return 2;
  /* ตัวเลือกเกือบเหมือนกันทุกตัว ต่างกันแค่ตัวสะกด/วรรณยุกต์ = หาคำที่เขียนผิด */
  const near=(a,b)=>{if(Math.abs(a.length-b.length)>2||a.length>120)return false;let p=[...Array(b.length+1).keys()];for(let x=1;x<=a.length;x++){const c=[x];for(let y=1;y<=b.length;y++)c[y]=Math.min(p[y]+1,c[y-1]+1,p[y-1]+(a[x-1]===b[y-1]?0:1));p=c}return p[b.length]<=3};
  /* ตัวเลือกเกือบเหมือนกันทุกตัว (ประโยคยาว ต่างกันแค่ตัวอักษร/วรรณยุกต์) โดยโจทย์ไม่ได้ถามเรื่องสะกดคำ = แบบความละเอียดแม่นยำ */
  if(ch.length>=3&&ch[0].length>=15&&!/เท่าใด|เท่าไร|อะไร|ใคร|อย่างไร|เมื่อใด/.test(st)&&ch.slice(1).filter(x=>near(ch[0],x)).length>=2)return 3;
  return 1;
}
function bankFor(s,all){if(s.mixOf)return s.mixOf.flatMap(id=>{const k=subjById(id);return k?bankFor(k,all):[]});
  if(s.child==='thai'){const t=SUBJ.find(x=>x.id==='thai');return t?bankFor(t,all).filter(c=>thaiPart(c.q)===s.thaiPart):[]}
  if(s.child==='eng'){const e=SUBJ.find(x=>x.id==='eng')||{id:'eng',name:'ภาษาอังกฤษ'};return bankFor(e,all).filter(c=>engPart(c.q)===s.engPart)}const b=all||QLOG_OFF?bankItems():bankLive();if(s.doc){const ids=subjDocIds(s),g=(s.group||s.cat)==='gen';return b.filter(c=>(ids.has(c.docId)&&!(c.subjFixed&&c.topic!==s.name)&&!(g&&specRoute(c)))||inSubj(c,s.name))}return isAllSub(s.id)?b.filter(c=>jobTopics(s.group).some(n=>inSubj(c,n))):b.filter(c=>inSubj(c,s.name))}
/* คลังที่แบ่งระดับไว้ (นับอายุ นับขาสัตว์ บวกเลข): หยิบเฉพาะข้อระดับเดียวกับที่ตัวสร้างโจทย์ใช้ ข้อที่ไม่มีระดับใช้ได้ทุกระดับ */
const atLevel=(pool,level)=>{if(!level)return pool;const t=new Set(tierMix(level,99).map(x=>x.t));return pool.filter(c=>!c.level||t.has(c.level))};
/* ---------- ภาษาอังกฤษ 4 ส่วน (แบบข้อสอบ ธ.ก.ส./ก.พ.): Conversation · Structure/Grammar · Vocabulary · Reading ----------
   ทุกชุดต้องมีครบทั้ง 4 ส่วน: ข้อจากคลังหยิบวนตามส่วน ตัวสร้างโจทย์วนตามส่วน และติดป้ายส่วนให้ทุกข้อ */
const ENG_PARTS=[['Conversation','บทสนทนา'],['Structure / Grammar','โครงสร้างและไวยากรณ์'],['Vocabulary','คำศัพท์'],['Reading Comprehension','การอ่านจับใจความ']];
const ENG_FN=/^(a|an|the|in|on|at|of|for|to|by|with|from|into|about|under|over|during|since|until|is|are|am|was|were|be|been|being|has|have|had|do|does|did|will|would|shall|can|could|should|must|may|might|who|whom|whose|which|that|what|when|where|why|how|and|but|or|nor|so|yet|because|although|though|if|unless|whether|while|than|then|as|much|many|few|little|some|any|no|none|either|neither|both|each|every|this|these|those|it|its|he|him|his|she|her|they|them|their|we|us|our|me|my|mine|yours|himself|herself|themselves|myself|yourself|itself)$/i;
function engPart(q){
  const st=String(q&&q.stem||''),ch=(q&&Array.isArray(q.choices)?q.choices:[]).map(x=>String(x).trim());
  if(st.length>260||/passage|according to|the following (text|extract|notice|letter|email|advertisement|article)|main idea|best title|the writer|the author|reading the following/i.test(st))return 3;
  if((/(^|\n)\s*[A-Z][A-Za-z.]{0,14}\s*:/.test(st)&&/\n/.test(st))||/\byou (say|ask|reply|answer|should say)\b|would you say|what would you say/i.test(st))return 0;
  if(/closest in meaning|same meaning|synonym|antonym|opposite|nearest in meaning|best meaning|meaning of|\b[A-Z]{4,}\b/.test(st))return 2;
  if(ch.some(x=>ENG_FN.test(x)||/^(have|has|had|will|would|is|are|was|were|be|been|being|to)\s/i.test(x)))return 1;
  if(ch.every(x=>!/\s/.test(x))){const p4=ch.map(x=>x.toLowerCase().slice(0,4));return new Set(p4).size<=2?1:2}
  /* รูปต่างๆ ของคำเดียวกัน (large / larger / more larger / largest) = ไวยากรณ์ */
  if(new Set(ch.map(x=>x.toLowerCase().replace(/^(more|most)\s+/,'').slice(0,4))).size<=2)return 1;
  /* วลีสั้นที่ไม่มีกริยาช่วยนำ (fill out, look after) = ศัพท์/phrasal verb */
  if(ch.every(x=>x.split(/\s+/).length<=3))return 2;
  return 1;
}
function engTag(q){if(!q)return q;let i=q.engPart!=null&&ENG_PARTS[q.engPart]?q.engPart:ENG_PARTS.findIndex(([e])=>String(q.topic||'').toLowerCase().startsWith(e.toLowerCase().slice(0,6)));if(i<0)i=engPart(q);q.topic=ENG_PARTS[i][0];q.engPart=i;return q}
/* หยิบจากคลังวนทีละส่วน ให้ชุดเล็กๆ ก็ครบ 4 ส่วน */
function engPick(pool,k){const g=[[],[],[],[]];for(const c of pool)g[engPart(c.q)].push(c);
  const got=g.map(x=>pickBank(x,k)),out=[];for(let r=0;out.length<k&&r<k;r++)for(const i of shuffle([0,1,2,3])){if(out.length<k&&got[i][r])out.push(got[i][r])}return out}
const pickBank=(pool,k)=>{const used=new Set(),out=[];while(out.length<k){const c=pickCard(pool,used);if(!c||used.has(c.id))break;used.add(c.id);out.push(c)}return out};
/* ตัวเลือกเหลือแค่ ก ข ค ง แต่การ์ดมีรูปหลายรูป (รูปโจทย์ + รูปตัวเลือกทีละรูป): เดิมแสดงแค่รูปแรก ตัวเลือกจึงเป็นตัวอักษรเปล่า ตอบไม่ได้
   รูปเรียงตามลำดับที่ตัดจากไฟล์: มีรูปเท่าจำนวนตัวเลือก + 1 → รูปแรกเป็นโจทย์ ที่เหลือเป็นตัวเลือก · เท่าจำนวนตัวเลือกพอดี → เป็นตัวเลือกทั้งหมด */
const LETTER_CH=x=>/^\s*\(?[ก-จ]\)?\s*\.?\s*$/.test(String(x));
function letterFigChoices(c){const q=c.q,ch=q.choices||[],figs=(c.figs||[]).filter(id=>!junkFig(id)&&!String(q.stem||'').includes(`[รูป ${id}]`));
  if(ch.length<3||!ch.every(LETTER_CH))return null;
  const n=ch.length,stemFig=String(q.stem||'').match(/\[รูป (F[a-z0-9]+)\]/i);
  if(figs.length===n+1&&!stemFig)return{stemFig:figs[0],choices:figs.slice(1).map(id=>`[รูป ${id}]`)};
  if(figs.length===n)return{stemFig:'',choices:figs.map(id=>`[รูป ${id}]`)};
  return null}
/* อนุกรมในคลังที่เฉลยจากเอกสารผิด (ตรวจแล้ว 2026-12-06: เฉลยเดิมไม่เข้ารูปแบบใดเลย ตัวเลือกที่ถูกเข้ารูปแบบพอดี)
   [บัตร]: [คำตอบที่ถูก, วิธีคิดใหม่] · แก้ตอนแสดงผล ไม่แตะคลังกลาง */
const SER_ANS_FIX={
  mvwcb0ww6meaj:['245',['แต่ละตัว = ตัวก่อนหน้า × 3 แล้ว − 4: 3×3−4 = 5, 5×3−4 = 11, 11×3−4 = 29, 29×3−4 = 83','หาความสัมพันธ์ของตัวที่ติดกัน'],['ตัวถัดไป = 83 × 3 − 4 = 249 − 4 = 245','ใช้กฎเดิม']],
  mvwcb0ww8prxa:['125',['แต่ละตัว = สามตัวก่อนหน้าบวกกัน: 1+2+3 = 6, 2+3+6 = 11, 3+6+11 = 20, 6+11+20 = 37, 11+20+37 = 68','หาความสัมพันธ์'],['ตัวถัดไป = 20 + 37 + 68 = 125','ใช้กฎเดิม']],
  mvwcb0wwvi6bs:['76',['แต่ละตัว = สองตัวก่อนหน้าบวกกัน: 3+4 = 7, 4+7 = 11, 7+11 = 18, 11+18 = 29, 18+29 = 47','หาความสัมพันธ์'],['ตัวถัดไป = 29 + 47 = 76','ใช้กฎเดิม']],
  mvwci9uz0sphi:['87',['ผลต่าง: +5, +7, +9, +11, +13 (เพิ่มทีละ 2)','ลบตัวที่ติดกัน'],['ผลต่างถัดไป +15 → 72 + 15 = 87','ใช้กฎเดิม']],
  mvwci9uzfbmdv:['162',['ผลต่างชั้นที่ 1: +15, +17, +21, +29','ลบตัวที่ติดกัน'],['ผลต่างชั้นที่ 2: +2, +4, +8 (คูณ 2 ทุกครั้ง) → ถัดไป +16','ลบผลต่างอีกชั้น'],['ผลต่างชั้นที่ 1 ถัดไป = 29 + 16 = 45 → 117 + 45 = 162','ไล่ย้อนขึ้น']],
  mvwci9uzljkbx:['90',['ผลต่างชั้นที่ 1: +10, +18, +26','ลบตัวที่ติดกัน'],['ผลต่างชั้นที่ 2: +8 คงที่ → ผลต่างถัดไป 26 + 8 = 34','ลบผลต่างอีกชั้น'],['ตัวถัดไป = 56 + 34 = 90','ไล่ย้อนขึ้น']],
  mw94s8voh6kbl:['657',['ผลต่าง: +2, +10, +40, +120, +240','ลบตัวที่ติดกัน'],['ผลต่างคูณ ×5, ×4, ×3, ×2 → ครั้งถัดไป ×1 = 240','ตัวคูณลดลงทีละ 1'],['ตัวถัดไป = 417 + 240 = 657','ไล่ย้อนขึ้น']],
  mw94s8vop9529:['488',['ผลต่างชั้นที่ 1: +100, +95, +88, +79, +68','ลบตัวที่ติดกัน'],['ผลต่างชั้นที่ 2: −5, −7, −9, −11 → ถัดไป −13','ลบผลต่างอีกชั้น'],['ผลต่างถัดไป = 68 − 13 = 55 → 433 + 55 = 488','ไล่ย้อนขึ้น']],
};
function serAnsFix(c,q){const f=SER_ANS_FIX[c.id];if(!f)return;const i=q.choices.findIndex(x=>String(x).replace(/^[ก-ง]\s*[.)]\s*/,'').trim()===f[0]);if(i<0)return;
  const old=c.q.choices[c.q.answer];q.answer=i;q.steps=[...f.slice(1).map(x=>x.slice()),[`เฉลยในเอกสารต้นฉบับเป็น ${old} ซึ่งไม่เข้ากับรูปแบบของอนุกรม จึงแก้เป็น ${f[0]}`,'หมายเหตุ']]}
function bankQ(c,s){
  const lf=letterFigChoices(c);
  const q=withCard({kind:'mc',stem:c.q.stem,choices:lf?lf.choices:c.q.choices.slice(),...(lf?{keepOrder:true}:{}),answer:c.q.answer,steps:(c.q.steps||[]).map(t=>[t,'']),card:c.id,
    fig:lf?lf.stemFig:(c.figs||[]).filter(id=>!junkFig(id))[0]||'',viz:c.q.viz||null,orig:true,calc:!!c.calc,topic:c.topic,sub:s.id,subName:s.name},null);
  if(lf)q.fig=lf.stemFig;   /* รูปตัวเลือกแสดงในปุ่มแล้ว ไม่ซ้ำเหนือโจทย์ */
  q._k=qKey(q);q.origKey=q._k;fixQText(q);q.ansAI=c.ansSrc==='AI';   /* จำรหัสข้อก่อนซ่อมตัวหนังสือ ประวัติการทำเดิมจึงไม่หลุด */
  if(c.fixedAt)q.fixedAt=c.fixedAt;if(isEngS(s))engTag(q);serAnsFix(c,q);return q;
}
/* without AI: questions straight from the bank (+ the local generator for subjects that have one) */
/* วิชากลุ่ม (คณิตศาสตร์ / การคิดวิเคราะห์ ฯลฯ): สุ่มวิชาย่อยทีละก้อน แล้วใช้ตัวสร้างของวิชานั้น
   วิชาแบบชุดหรือแบบรูปเดียว (ตาราง นับของ) ได้ 3 ข้อติดกันจากชุดเดียว · วิชาที่ต้องใช้ AI ใช้เฉพาะข้อจากคลัง */
function mixOffline(s,level,n){
  const kids=s.mixOf.map(subjById).filter(k=>k&&(!k.ai||bankFor(k).length)),out=[];
  for(let g=0;out.length<n&&kids.length&&g<n*4;g++){
    /* วิชาที่ออกทีละ 3 ข้อ ถูกเลือกน้อยลง 3 เท่า ทุกวิชาย่อยจึงได้จำนวนข้อใกล้เคียงกัน */
    const blk=k=>k.sets||k.scene?3:1,w=kids.map(k=>1/blk(k)),tw=w.reduce((a,b)=>a+b,0);let r=Math.random()*tw,ki=0;while(ki<kids.length-1&&(r-=w[ki])>0)ki++;
    const k=kids[ki],want=Math.min(blk(k),n-out.length);
    let got=[];
    try{got=k.ai?pickBank(atLevel(bankFor(k),level),want).map(c=>bankQ(c,k)):offlineItems(k,level,want)}catch(e){got=[]}
    out.push(...got.slice(0,want).map(q=>({...q,sub:q.sub||k.id,subName:q.subName||k.name})));
  }
  return out.slice(0,n);
}
function offlineItems(s,level,n){
  if(s.mixOf)return mixOffline(s,level,n);
  /* วิชาแบบชุด (1 ตาราง หลายข้อ): เรียงตามชุด ไม่สลับ ไม่ผสมข้อจากคลัง */
  if(s.sets)return (typeof fixAll==='function'?fixAll:x=>x)(localItems(s,level,n));
  const pool=atLevel(bankFor(s),level),k=s.ai?Math.min(n,pool.length):Math.min(pool.length,Math.round(n*(s.bankShare!=null?s.bankShare:.4)));   /* bankShare = สัดส่วนข้อจากคลังต่อชุด (ที่เหลือจากตัวสร้าง) */
  const q=(isEngS(s)?engPick:pickBank)(pool,k).map(c=>bankQ(c,s));
  return (typeof fixAll==='function'?fixAll:x=>x)(shuffle([...q,...(s.ai?[]:localItems(s,level,n-q.length))]));
}
/* a few real questions of the same kind, so newly generated ones copy their style and difficulty */
function styleEx(pool,k=3){
  const ex=shuffle(pool.slice()).slice(0,k);if(!ex.length)return '';
  return `ตัวอย่างข้อสอบจริงแนวนี้ (ใช้เป็นแบบอย่างรูปแบบ ความยาก และสำนวน ห้ามลอกซ้ำ ให้สร้างข้อใหม่ที่วัดเรื่องเดียวกันแต่ไม่ซ้ำ):
${ex.map((c,i)=>`ตัวอย่าง ${i+1}: ${c.q.stem}${(c.figs||[]).length?' (มีรูปประกอบ)':''}\nตัวเลือก: ${c.q.choices.map((t,j)=>`${TH[j]}. ${t}`).join(' | ')}\nตอบ: ${TH[c.q.answer]}`).join('\n')}
`;
}
function addEx(pr,pool){const ex=styleEx(pool)+(GEN_AVOID.length?`\nโจทย์ที่ผู้ทำเคยทำไปแล้ว ห้ามสร้างซ้ำหรือถามประเด็นเดิมด้วยสำนวนใกล้เคียง:\n- ${GEN_AVOID.join('\n- ')}\n`:'');if(!ex)return pr;const ins=t=>t.includes('กติกา:')?t.replace('กติกา:',ex+'\nกติกา:'):t+'\n\n'+ex;return typeof pr==='string'?ins(pr):{...pr,text:ins(pr.text)}}
/* prompt factory: one card per question slot, weakest/unseen cards first, no repeats within a round */
function cardPF(pool,topicsFn,level,weak,maxUse=Infinity){
  const used=new Map();
  return(k,base)=>{const vis=canVision(),act=pool().filter(c=>vis||!(c.figs&&c.figs.length)),slots=topicsFn(k,base).map(t=>{
      const cand=(t?act.filter(x=>inSubj(x,t)):act).filter(x=>(used.get(x.id)||0)<maxUse),c=pickCard(cand,new Set(used.keys()));
      if(c)used.set(c.id,(used.get(c.id)||0)+1);return{topic:t||(c&&c.topic)||'',card:c}});
    return cardPrompt(slots,level,weak)};
}
/* how many questions of a subject should come from knowledge cards (each card at most twice per round) */
function cardMixCount(s,n){
  const k=activeCards().filter(c=>inSubj(c,s.name)).length;if(!k)return 0;
  return s.ai?Math.min(n,k*2):Math.min(Math.max(1,Math.round(n*.4)),k*2);
}
const rotTopics=(T=SPEC_TOPICS)=>{const order=shuffle(T.slice());return(k,b)=>Array.from({length:k},(_,i)=>order[(b+i)%order.length])};
/* ---------- บันทึกโจทย์ที่เคยทำ (เก็บในเครื่องนี้) ----------
   ตอบถูกแล้ว = ไม่แสดงข้อนั้นอีก · ตอบผิด = เก็บทั้งข้อไว้ แล้วนำกลับมาให้ตอบใหม่จนกว่าจะตอบถูก */
const QLOG_KEY='exam-qlog';let QLOG={};
try{QLOG=JSON.parse(localStorage.getItem(QLOG_KEY)||'{}')||{}}catch(e){QLOG={}}
/* ข้อความที่ใช้ระบุโจทย์: โจทย์บางแบบ (เช่น เงื่อนไขสัญลักษณ์) ไม่มี stem ใช้ข้อความที่แสดงบนจอแทน */
const qText=q=>q?String(q.stem||qLabel(q)||''):'';
const djb=t=>{let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return (h>>>0).toString(36)};
/* โจทย์ที่มีรูป (มิติสัมพันธ์ นับของ ข้อสอบจากไฟล์ที่มีรูป) ข้อความโจทย์มักเหมือนกันทุกข้อ เช่น "ถ้าหมุนรูปโจทย์ 90° จะได้รูปใด"
   ต้องนับรูปเข้าไปด้วย ไม่งั้นข้อที่รูปต่างกันถูกตัดเป็นข้อซ้ำ และตอบถูกข้อเดียวข้อแบบเดียวกันหายหมด */
const qPic=q=>q?String(q.svg||'')+(Array.isArray(q.chSvg)?q.chSvg.join(''):'')+(q.fig||''):'';
function qKey0(q){
  const t=qText(q).toLowerCase().replace(/[\s"'“”‘’.,:;!?()\[\]\-_/]+/g,'').slice(0,240);
  return 'k'+djb(t)+t.length;
}
function qKey(q){if(q&&q._k)return q._k;const p=qPic(q);return p?qKey0(q)+'p'+djb(p+'|'+(q.choices||[]).join('|')):qKey0(q)}
const qMastered=q=>{if(QLOG_OFF)return false;const e=QLOG[qKey(q)];return!!e&&e.s==='r'};
/* ลายนิ้วมือบัตรความรู้: ใช้กันบัตรซ้ำเมื่อย่อยไฟล์ซ้ำ/ไฟล์ที่เนื้อหาซ้ำกัน */
const cardKey=c=>{const n=s=>String(s||'').toLowerCase().replace(/[\s\-_.,:;!?()\[\]{}"'“”]+/g,'');return n(c.topic)+'|'+n(c.title)+'|'+n(c.fact).slice(0,400)};
function saveQLog(){
  let ks=Object.keys(QLOG);
  if(ks.length>6000){ks.sort((a,b)=>QLOG[a].t-QLOG[b].t);for(const k of ks.slice(0,ks.length-6000))delete QLOG[k]}
  const w=Object.keys(QLOG).filter(k=>QLOG[k].s==='w').sort((a,b)=>QLOG[a].t-QLOG[b].t);
  for(const k of w.slice(0,Math.max(0,w.length-400)))delete QLOG[k].q;
  try{localStorage.setItem(QLOG_KEY,JSON.stringify(QLOG))}catch(e){}
}
function logQs(items,picks){
  const ch=[];
  items.forEach((q,j)=>{const pk=picks[j];if(pk==null||pk<0||!q||!qText(q))return;const k=qKey(q),now=Date.now();ch.push(k);
    /* ข้อมีรูปที่ค้างจากคีย์แบบเก่า (นับแค่ข้อความ) ล้างทิ้ง จะได้ไม่วนกลับมาให้ตอบซ้ำ */
    const k0=qKey0(q);if(k0!==k&&QLOG[k0]&&QLOG[k0].s==='w'){delete QLOG[k0];ch.push(k0)}
    if(pk===q.answer)QLOG[k]={s:'r',t:now,sub:q.sub||'',st:qText(q).slice(0,140)};
    else{const {retry,...keep}=q;QLOG[k]={s:'w',t:now,sub:q.sub||'',st:qText(q).slice(0,140),n:((QLOG[k]&&QLOG[k].n)||0)+1,q:keep}}});
  saveQLog();pushQLog(ch);if(typeof poolMarkUsed==='function')poolMarkUsed(items);
}
/* ---------- ซิงก์บันทึกโจทย์กับบัญชี (users/{uid}/qlog/r และ /w) ทุกเครื่องที่ล็อกอินบัญชีเดียวกันเห็นชุดเดียวกัน ----------
   r = ข้อที่ตอบถูกแล้ว (เก็บแค่รหัส เวลา วิชา) · w = ข้อที่ยังตอบผิด (เก็บทั้งข้อ เพื่อนำกลับมาให้ตอบใหม่) */
const qRemoteR=e=>`${e.t}|${e.sub||''}`;
/* ตัวโจทย์เก็บเป็นข้อความ JSON เพราะ Firestore เก็บอาร์เรย์ซ้อนอาร์เรย์ (steps, viz) ไม่ได้ */
function qRemoteW(e){const {srcText,...q}=e.q||{};return{t:e.t,sub:e.sub||'',st:e.st||'',n:e.n||1,q:e.q?JSON.stringify(q):''}}
async function pushQLog(keys){
  if(!ME||!keys.length)return;
  try{const f=await fb(),r={},w={};
    for(const k of keys){const e=QLOG[k];if(!e){w[k]=f.fs.deleteField();continue}if(e.s==='r'){r[k]=qRemoteR(e);w[k]=f.fs.deleteField()}else w[k]=qRemoteW(e)}
    if(Object.keys(r).length)await f.fs.setDoc(fsDoc('users',ME.uid,'qlog','r'),{m:r},{merge:true});
    await f.fs.setDoc(fsDoc('users',ME.uid,'qlog','w'),{m:w},{merge:true});
  }catch(e){console.warn('qlog sync',e&&e.code||e)}
}
/* ตอนล็อกอิน: รวมของในบัญชีกับของในเครื่อง ข้อเดียวกันใช้ผลที่ตอบล่าสุด แล้วส่งชุดที่รวมแล้วกลับขึ้นไป */
async function pullQLog(){
  if(!ME)return;
  try{const f=await fb(),uid=ME.uid,[rs,ws]=await Promise.all([f.fs.getDoc(fsDoc('users',uid,'qlog','r')),f.fs.getDoc(fsDoc('users',uid,'qlog','w'))]);
    const rm=rs.exists()?rs.data().m||{}:{},wm=ws.exists()?ws.data().m||{}:{};
    for(const [k,v] of Object.entries(rm)){const [t,sub]=String(v).split('|'),l=QLOG[k];if(!l||l.t<+t)QLOG[k]={s:'r',t:+t,sub:sub||'',st:l&&l.st||''}}
    for(const [k,e] of Object.entries(wm)){const l=QLOG[k];if(e&&(!l||l.t<e.t)){let q=null;try{q=e.q?(typeof e.q==='string'?JSON.parse(e.q):e.q):null}catch(x){}QLOG[k]={s:'w',t:e.t,sub:e.sub||'',st:e.st||'',n:e.n||1,...(q?{q}:{})}}}
    saveQLog();
    const r={},w={};for(const [k,e] of Object.entries(QLOG)){if(e.s==='r')r[k]=qRemoteR(e);else w[k]=qRemoteW(e)}
    await f.fs.setDoc(fsDoc('users',uid,'qlog','r'),{m:r});await f.fs.setDoc(fsDoc('users',uid,'qlog','w'),{m:w});
  }catch(e){console.warn('qlog sync',e&&e.code||e)}
}
/* ข้อที่เคยตอบผิดของวิชานี้ เก่าสุดก่อน */
function retryItems(s,k){
  if(k<=0)return[];
  return Object.values(QLOG).filter(e=>e.s==='w'&&e.q&&(e.sub===s.id||(isAllSub(s.id)&&jobTopics(s.group).includes(e.q.topic||e.q.subName))))
    .filter(e=>!(e.q.sub==='psc'&&typeof pscRetryOK==='function'&&!pscRetryOK(e.q)))
    .sort((a,b)=>a.t-b.t)
    /* ข้อที่เคยตอบผิดเก็บไว้เป็นฉบับเก่า: ใช้การ์ดฉบับล่าสุดถ้าถูกแก้แล้ว (รูป/เฉลยใหม่) และข้ามข้อที่ใช้ไม่ได้แล้ว (ถูกลบ/รูปหาย/ตัวเลือกหาย) */
    .map(e=>{const q={...JSON.parse(JSON.stringify(e.q)),retry:true,sub:e.q.sub||s.id,subName:e.q.subName||s.name};const n=typeof freshQ==='function'?freshQ(q,s):q;if(n!==q)n.retry=true;return n})
    .filter(q=>{const c=q.card&&CARDS.find(x=>x.id===q.card);
      return !(c&&c.broken)&&!placeholderQ(q)&&!(orphanGap(q)&&!q.fig)&&!figMissing(q)&&!(q.fig&&!figOK(q.fig))&&!lostChoices({q})})
    .slice(0,k);
}
/* ตัดข้อที่ตอบถูกแล้ว และข้อซ้ำกันในชุดเดียวกัน */
function dedupeQs(list,seen){
  const out=[];for(const q of list){if(!q)continue;const k=qKey(q);if(seen.has(k)||qMastered(q))continue;seen.add(k);out.push(q)}return out;
}
/* โจทย์ที่ทำไปแล้วล่าสุดของวิชานี้ ส่งให้ AI เพื่อไม่ให้สร้างซ้ำ */
let GEN_AVOID=[],QLOG_OFF=false;
const avoidFor=s=>Object.values(QLOG).filter(e=>e.sub===s.id&&e.st).sort((a,b)=>b.t-a.t).slice(0,25).map(e=>e.st);

/* one place that turns a subject into questions: local generator, AI from cards, AI general, or a mix */
/* ทุกชุดผ่านตัวแก้เฉลย (qfix.js): ข้อที่เคยถูกแย้งและแก้แล้ว ได้ฉบับแก้ทุกครั้ง */
async function makeItems(s,level,n,o={}){return mixAll((typeof fixAll==='function'?fixAll:x=>x)(await makeItems1(s,level,n,o)).filter(q=>!badAnaQ(q)&&!emptyQ(q)&&!ansInStem(q)))}
/* ---------- สลับตำแหน่งตัวเลือก: ทุกครั้งที่โจทย์ถูกหยิบมาแสดง ตำแหน่งคำตอบที่ถูกจะไม่ซ้ำกับครั้งก่อน ----------
   จำตำแหน่งคำตอบครั้งล่าสุดของแต่ละข้อไว้ในเครื่อง (สูงสุด 4000 ข้อ)
   ไม่สลับข้อที่ลำดับตัวเลือกมีความหมาย: "ถูกทุกข้อ / ไม่มีข้อใดถูก / ทั้ง ก และ ข / ข้อ 1 และ 2"
   ตัวเลือกที่เป็นป้าย ก ข ค ง ของรูป หรือเฉลยที่อ้างตัวอักษรตัวเลือก (เช่น "ตอบ ค.") */
const MIX_KEY='exam-ans-pos';let MIXPOS={};try{MIXPOS=JSON.parse(localStorage.getItem(MIX_KEY)||'{}')}catch(e){}
const ORDER_WORDS=/ทุกข้อ|ไม่มีข้อ|ไม่มีคำตอบ|ถูกทั้ง|ผิดทั้ง|ทั้งหมด|ทั้งสอง|ทั้งคู่|ทั้ง\s*[กขคง1-4](?![ก-๙])|ข้อ\s*[กขคง1-4](?![ก-๙])|^\s*[กขคง1-4]\s*[.)]?\s*(และ|หรือ|,)|all of|none of|both|neither/i;
function canMix(q){
  if(!q||q.keepOrder||q.chSvg||(q.kind&&q.kind!=='mc')||!Array.isArray(q.choices)||q.choices.length<2||!(q.answer>=0&&q.answer<q.choices.length))return false;
  if(q.choices.some(c=>ORDER_WORDS.test(String(c))||/^\s*[กขคง1-4]\s*\.?\s*$/.test(String(c))))return false;
  /* ตัวเลือกที่อ้างถึงตัวเลือกอื่นด้วยตัวอักษร (ข้อ ก. และ ข. · ตอบ ก. · ทั้งข้อ ก) สลับแล้วความหมายเพี้ยน */
  if(q.choices.some(c=>CH_REF.test(String(c))))return false;
  const st=(q.steps||[]).map(x=>Array.isArray(x)?x[0]:x).join(' ');
  return !/(ตอบ|ข้อ|ตัวเลือก)\s*[กขคง](?![ก-๙])|(^|[\s(])[กขคง]\s*\.\s/.test(st);
}
function mixQ(q){
  if(!canMix(q))return q;
  const k=q.origKey||qKey(q),last=MIXPOS[k],n=q.choices.length;
  let order;for(let t=0;t<12;t++){order=shuffle([...Array(n).keys()]);if(order.indexOf(q.answer)!==last||n<2)break}
  const ans=order.indexOf(q.answer);
  MIXPOS[k]=ans;
  return{...q,choices:order.map(i=>q.choices[i]),answer:ans};
}
/* AI บางครั้งคัดลอก "รหัสชุด xxxx" จากพรอมป์ลงในโจทย์ (มีค้างในคลังกลางด้วย) ตัดออกก่อนแสดงทุกครั้ง */
const SETCODE=/\s*[(（]?\s*(?:รหัสชุด|เลขสุ่ม)\s*[:：]?\s*[a-z0-9]{3,10}\s*[)）]?/gi;
const noSetCode=t=>typeof t==='string'?t.replace(SETCODE,'').replace(/\s{2,}/g,' ').trim():t;
function cleanSetCode(q){if(!q||typeof q.stem!=='string'||!SETCODE.test(q.stem+(q.choices||[]).join(' ')))return q;SETCODE.lastIndex=0;
  return{...q,stem:noSetCode(q.stem),choices:Array.isArray(q.choices)?q.choices.map(noSetCode):q.choices}}
/* ข้อสอบจากไฟล์บางข้อ ตัวเลือกติดมาท้ายโจทย์ ("ก. ... ข. ...") พอสลับตัวเลือกแล้วลำดับในโจทย์ไม่ตรงกับปุ่ม
   ตัดบรรทัดท้ายโจทย์ที่เป็นตัวเลือกออก (ต้องตรงกับตัวเลือกจริงอย่างน้อย 2 บรรทัด จึงไม่ตัดเนื้อโจทย์) */
const CH_LINE=/^\s*\(?(?:[ก-จ]|[1-5]|[a-eA-E])\s*[.)]\s*(.+)$/;
const nzc=t=>String(t||'').replace(/[\s"'“”‘’.,()]/g,'').toLowerCase();
function stripStemChoices(q){
  if(!q||typeof q.stem!=='string'||!Array.isArray(q.choices)||!q.stem.includes('\n'))return q;
  const lines=q.stem.split('\n');let i=lines.length;
  while(i>1&&(!lines[i-1].trim()||CH_LINE.test(lines[i-1])))i--;
  const tail=lines.slice(i).filter(l=>l.trim()),set=new Set(q.choices.map(nzc));
  if(tail.filter(l=>set.has(nzc(l.match(CH_LINE)[1]))).length<2)return q;
  const stem=lines.slice(0,i).join('\n').trim();if(!stem)return q;
  return{...q,origKey:q.origKey||qKey(q),stem};
}
/* ชื่อย่อในโจทย์ (นาย ก, นาง ข, ด.ช. ค) → ชื่อคนจริง อ่านง่ายกว่า · ตัวอักษรเดียวกันในข้อเดียวกัน = คนเดียวกัน ได้ชื่อเดียวกันทั้งโจทย์ ตัวเลือก และเฉลย
   เปลี่ยนเฉพาะตอนแสดง (ข้อมูลในคลังคงเดิม) และจำรหัสข้อเดิมไว้ (_k) ให้ระบบจำข้อที่ทำแล้ว/ตอบถูกแล้วได้เหมือนเดิม */
const NM_MALE=['สมชาย','วิชัย','ธนากร','ประเสริฐ','อนุชา','กิตติ','สุรชัย','พงศกร','ณัฐวุฒิ','ชัยวัฒน์'],NM_FEMALE=['มาลี','สุดา','วิภาวรรณ','นภา','กัลยา','ปิยะดา','รัตนา','จันทร์เพ็ญ','อรอุมา','ศิริพร'];
const NM_PRE=/(นางสาว|นาย|นาง|น\.ส\.|เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.)\s+([ก-ฮ])\.?(?![ก-๙])/g;
function humanizeQ(q){
  if(!q||typeof q.stem!=='string')return q;
  const txt=[q.stem,...(q.choices||[]).map(String),...(q.steps||[]).map(x=>Array.isArray(x)?x[0]:x)].join('\n'),map={};let m,mi=0,fi=0;
  NM_PRE.lastIndex=0;
  while((m=NM_PRE.exec(txt))){const L=m[2];if(map[L])continue;const male=/^(นาย|เด็กชาย|ด\.ช\.)$/.test(m[1]);map[L]={pre:m[1],name:male?NM_MALE[mi++%NM_MALE.length]:NM_FEMALE[fi++%NM_FEMALE.length]}}
  if(!Object.keys(map).length)return q;
  /* ตัวอักษรเดี่ยวที่หมายถึงคนเดิม (เช่น "ก อายุมากกว่า ข") เปลี่ยนด้วย ยกเว้นที่หมายถึงตัวเลือก (ข้อ ก / ตอบ ข / ตัวเลือก ค) */
  const conv=t=>String(t).replace(NM_PRE,(_,pre,L)=>map[L].pre+map[L].name).replace(/(^|[\s(,"“'])([ก-ฮ])(?=$|[\s),:"”'])/g,(all,b,L,off,str)=>{
    if(!map[L])return all;const before=str.slice(Math.max(0,off-12),off+b.length);return /(ข้อ|ตอบ|ตัวเลือก|เฉลย)\s*$/.test(before)?all:b+map[L].name});
  const k=qKey(q),out={...q,_k:k,stem:conv(q.stem)};
  if(Array.isArray(q.choices))out.choices=q.choices.map(c=>/^\s*[ก-ฮ]\s*$/.test(String(c))?c:conv(c));
  if(Array.isArray(q.steps))out.steps=q.steps.map(x=>Array.isArray(x)?[conv(x[0]),x[1]]:conv(x));
  return out;
}
const dropPicLabel=q=>q&&Array.isArray(q.choices)&&q.choices.some(c=>/^\s*\(?[ก-จ]\)?\s*\.?\s*\[รูป/.test(String(c)))?{...q,choices:q.choices.map(c=>String(c).replace(/^\s*\(?[ก-จ]\)?\s*\.?\s*(?=\[รูป)/,''))}:q;
/* ข้อในชุดที่สร้างไว้ก่อน (หรือชุดที่ทำค้าง) แต่การ์ดในคลังถูกแก้แล้ว (รูป/เฉลยใหม่): ใช้ฉบับล่าสุดตอนแสดง ถ้ายังไม่ได้ตอบ */
function freshQ(q,s){
  if(!q||!q.card)return q;const c=CARDS.find(x=>x.id===q.card&&x.type==='q');
  if(!c||!c.fixedAt||!c.q||(q.fixedAt&&+q.fixedAt>=+c.fixedAt))return q;   /* การ์ดถูกแก้ใหม่กว่าฉบับที่อยู่ในชุด → ใช้ฉบับใหม่ */
  const n=mixAll([bankQ(c,s||{id:q.sub,name:q.subName})])[0];n.fixedAt=c.fixedAt;return n;
}
/* ---------- ตัวเลือกตัวเลข: เดาจากตำแหน่งไม่ได้ ----------
   ตัวสร้างโจทย์มักวางตัวลวงรอบคำตอบ (คำตอบ±1 ±2) คำตอบจึงอยู่กลางเสมอ ไม่เคยน้อยสุด/มากสุด เดาตัดได้ 2 ข้อ
   สุ่มลำดับของคำตอบ (น้อยสุด ... มากสุด) ให้เท่ากันทุกตำแหน่ง: ย้ายตัวลวงที่อยู่ไกลสุดฝั่งหนึ่งไปไว้อีกฝั่ง ระยะห่างเท่าเดิม
   ไม่ยุ่งกับข้อสอบจริงจากคลัง ข้อที่แก้เฉลยแล้ว และตัวลวงที่เฉลยพูดถึง (ตัวลวงจากวิธีคิดผิดที่อธิบายไว้) */
const NUM_CH=/^(\D*?)(-?\d[\d,]*(?:\.\d+)?|-?\.\d+)(\D*)$/;
function balanceNum(q){
  if(!q||(q.orig&&!q.calc)||q.fixed||q.keepOrder||q.chSvg||q.numBal||!Array.isArray(q.choices)||q.choices.length<3||!(q.answer>=0&&q.answer<q.choices.length))return q;
  const ps=q.choices.map(c=>String(c).trim().match(NUM_CH));if(ps.some(m=>!m))return q;
  const pre=ps[0][1],suf=ps[0][3];if(ps.some(m=>m[1]!==pre||m[3]!==suf)||/[A-Za-z]{2,}/.test(pre+suf))return q;
  const vals=ps.map(m=>+m[2].replace(/,/g,''));if(vals.some(v=>!isFinite(v))||new Set(vals).size<vals.length)return q;
  const n=vals.length,ans=vals[q.answer],sorted=[...vals].sort((a,b)=>a-b),r=sorted.indexOf(ans),t=Math.floor(Math.random()*n);
  if(t===r)return {...q,numBal:true};
  const dec=Math.max(...ps.map(m=>(m[2].split('.')[1]||'').length)),comma=ps.some(m=>m[2].includes(',')),neg=vals.some(v=>v<0);
  const gaps=sorted.slice(1).map((v,i)=>v-sorted[i]).sort((a,b)=>a-b);let d=gaps[gaps.length>>1];
  d=dec?+d.toFixed(dec):Math.max(1,Math.round(d));if(!(d>0))return q;
  /* ตัวลวงที่เฉลยอธิบาย (ขั้นที่พูดถึงตัวลวง/วิธีผิด) ห้ามย้าย ตัวเลขในขั้นคำนวณปกติไม่นับ */
  const stepTxt=(q.steps||[]).map(x=>Array.isArray(x)?x.join(' '):String(x)).filter(t=>/ลวง|ผิด|หลอก|พลาด|ลืม|อย่า/.test(t)).join(' ');
  const stepNums=new Set(stepTxt.replace(/(\d),(?=\d{3})/g,'$1').match(/\d+(?:\.\d+)?/g)||[]);
  const free=v=>v!==ans&&!stepNums.has(String(v))&&!stepNums.has(v.toFixed(dec));
  /* t<r: เอาตัวลวงฝั่งน้อยออก (ไกลสุดก่อน) เติมฝั่งมาก · t>r: กลับกัน */
  const up=t<r,k=Math.abs(r-t),side=up?sorted.slice(0,r):sorted.slice(r+1).reverse(),drop=side.filter(free).slice(0,k);
  if(!drop.length)return {...q,numBal:true};
  const add=[];let edge=up?sorted[n-1]:sorted[0];
  /* ต่อลงฝั่งน้อยแล้วติดลบ/ศูนย์: ย่อระยะให้พอดีช่องระหว่างศูนย์กับค่าน้อยสุด */
  if(!up&&!neg&&sorted[0]-d*drop.length<=0){const f=10**dec;d=Math.floor(sorted[0]/(drop.length+1)*f)/f;if(!(d>0))return {...q,numBal:true}}
  for(let i=0;i<drop.length;i++){edge=+(up?edge+d:edge-d).toFixed(dec);if(!neg&&edge<=0)return {...q,numBal:true};add.push(edge)}
  const fmt=v=>{let s=v.toFixed(dec);if(comma){const [a,b]=s.split('.');s=a.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(b?'.'+b:'')}return pre+s+suf};
  const choices=q.choices.slice();drop.forEach((v,i)=>{choices[vals.indexOf(v)]=fmt(add[i])});
  return {...q,choices,numBal:true};
}
function mixAll(a){
  if(!Array.isArray(a))return a;const out=a.map(q=>humanizeQ(mixQ(stripStemChoices(cleanSetCode(dropPicLabel(balanceNum(tidyQ(q))))))));   /* tidyQ: ตัดตัวเลือกที่พิมพ์ซ้ำในโจทย์ (อยู่ตรงไหนของโจทย์ก็ได้) + ป้าย ก. หน้าตัวเลือก */
  const ks=Object.keys(MIXPOS);if(ks.length>4000)for(const k of ks.slice(0,ks.length-4000))delete MIXPOS[k];
  try{localStorage.setItem(MIX_KEY,JSON.stringify(MIXPOS))}catch(e){}
  return out;
}
async function makeItems1(s,level,n,o={}){
  if(s.scene||s.sets)return localItems(s,level,n);
  const seen=new Set(),retry=dedupeQs(retryItems(s,Math.ceil(n*.4)),seen);
  if(retry.length>=n)return shuffle(retry.slice(0,n));
  GEN_AVOID=avoidFor(s);
  let items=dedupeQs(await makeItems0(s,level,n-retry.length,o),seen);
  /* ข้อที่ถูกตัดออกเพราะซ้ำ: สร้างเพิ่มอีกรอบ (ไม่เกิน 2 รอบ) */
  for(let r=0;r<2&&!o.fast&&items.length<n-retry.length;r++){   /* fast: ได้จากคลังเท่าไรเริ่มเลย ที่ขาดให้เบื้องหลังเติม */
    let more=[];try{more=await makeItems0(s,level,n-retry.length-items.length,o)}catch(e){if(e&&e.code==='cancelled')throw e;break}
    const add=dedupeQs(more,seen);if(!add.length)break;items.push(...add);
  }
  /* ถ้าข้อในคลังทำถูกหมดแล้วและสร้างใหม่ไม่ได้ ให้ใช้ข้อเก่าที่ทำนานที่สุดแทน ดีกว่าได้ชุดว่าง */
  if(!items.length&&!retry.length){let old=[];QLOG_OFF=true;try{old=await makeItems0(s,level,n,o)}finally{QLOG_OFF=false}if(old.length){toast('ข้อสอบวิชานี้ในคลังตอบถูกครบแล้ว ใส่ AI key เพื่อสร้างโจทย์ใหม่');return old}}
  return shuffle([...retry,...items.slice(0,n-retry.length)]);
}
/* วิชาที่มีคลังสร้างด้วยโค้ด (ข้อจากไฟล์ผู้ใช้ปนได้) และมีตัวสร้างโจทย์ (นับขาสัตว์ นับอายุ บวกเลข): ไม่ต้องใช้ AI · ทาง AI หยิบจากคลังล้วน ได้แพทเทิร์นเดิมทุกข้อ */
const calcSubj=s=>!!s&&!s.ai&&!!LOCAL[s.id]&&(s.calcGen||(()=>{const b=bankFor(s,true);return b.some(c=>c.calc)})());
async function makeItems0(s,level,n,o={}){
  /* real questions from the bank first (up to half; all of them for picture subjects), the rest newly generated in the same style */
  if(s.psc)return pscItems(s,level,n,o);
  const pool=atLevel(bankFor(s),level);
  if(!activeAI()||calcSubj(s))return offlineItems(s,level,n);
  const orig=(isEngS(s)?engPick:pickBank)(pool,Math.min(pool.length,Math.ceil(n*(s.figOnly&&!LOCAL[s.id]?1:.5)))).map(c=>bankQ(c,s));
  if(orig.length>=n)return shuffle(orig);
  /* fast = เริ่มชุด (practice.js start / สอบจริงช่วงแรก): ค้นในคลังก่อน (ข้อสอบจริงจากเอกสาร + คลังโจทย์กลาง) ได้เท่าไรเริ่มทำได้เลย
     ที่เหลือ loadMore / fillSet ให้ AI สร้างต่อเบื้องหลัง · คลังไม่มีเลย: ให้ AI สร้างแค่ 2 ข้อแรก (จากบัตรความรู้ในคลังก่อน ถ้ามี) */
  if(o.fast){
    const lib=(isEngS(s)?engPick:pickBank)(pool,Math.min(pool.length,n)).map(c=>bankQ(c,s)),seen=new Set(lib.map(qKey));
    if(lib.length<n&&typeof poolTake==='function'){try{for(const q of await poolTake(s,level,n-lib.length))if(!seen.has(qKey(q))){seen.add(qKey(q));lib.push(q)}}catch(e){}}
    if(lib.length||o.libOnly)return shuffle(lib.slice(0,n));
    n=Math.min(n,2);
  }
  let gen=[];
  try{gen=await makeNew(s,level,n-orig.length,{...o,onProg:d=>o.onProg&&o.onProg(orig.length+d)},pool)}
  catch(e){if(!orig.length||(e&&e.code==='cancelled'))throw e}
  return shuffle([...orig,...gen]);
}
/* โจทย์ที่ต้องให้ AI สร้าง: หยิบจากคลังโจทย์กลางก่อน ให้ AI สร้างเฉพาะส่วนที่ขาด แล้วส่งโจทย์ใหม่เข้าคลังให้คนอื่นใช้ */
async function makeNew(s,level,n,o,pool){
  let fromPool=[];try{fromPool=typeof poolTake==='function'?await poolTake(s,level,n):[]}catch(e){}
  if(fromPool.length>=n||(o.fast&&fromPool.length))return fromPool.slice(0,n);
  /* AI ล้ม (โควตาหมด ตอบไม่ครบ) แต่มีโจทย์จากคลังแล้ว: ใช้เท่าที่มี เดิมโยน error ทิ้งโจทย์คลังไปทั้งก้อน */
  let gen=[];try{gen=await makeNew0(s,level,n-fromPool.length,o,pool)}catch(e){if(!fromPool.length||(e&&e.code==='cancelled'))throw e}
  if(typeof poolPut==='function')poolPut(s,level,gen);
  return shuffle([...fromPool,...gen]);
}
async function makeNew0(s,level,n,o,pool){
  const weak=o.weak||[],doc=s.doc?DOCS.find(d=>d.id===s.doc):null;let act=activeCards();DOC_OFF=Math.floor(Math.random()*1000);
  /* เอกสารที่เพิ่งดึงมาจากอีกเครื่อง: โหลดบัตรความรู้/ข้อความหน้าให้ครบก่อนสร้างโจทย์ */
  if(doc&&typeof syncHydrate==='function'){try{await syncHydrate(doc,{cards:true})}catch(e){}act=activeCards()}
  const tag=q=>{const t=withCard({...q,sub:s.id,subName:s.name,gen:'ai'},doc);return isEngS(s)?engTag(t):t},run=(pf,k,off=0)=>genAIChunks(async(k2,b)=>addEx(await pf(k2,b),pool),k,{signal:o.signal,onProg:d=>o.onProg&&o.onProg(off+d)});
  if(s.figOnly&&!LOCAL[s.id]&&!figCards().some(c=>inSubj(c,s.name))){if(pool.length)return[];throw{code:'need_figs'}}
  if(s.doc&&doc&&doc.kind==='exam'&&!act.some(c=>subjDocIds(s).has(c.docId)||inSubj(c,s.name)))return (await run(k=>genPrompt({name:doc.name,desc:'ข้อสอบแนวเดียวกับตัวอย่าง'},level,k),n)).map(tag);
  if(s.doc){
    if(!doc)throw{code:'no_doc'};
    const ids=subjDocIds(s),mine=c=>ids.has(c.docId)||inSubj(c,s.name),has=act.some(mine);
    if(!has&&(!doc.pages||!doc.pages.length)&&doc.pagesParts>0&&typeof ensureDocPages==='function'){try{await ensureDocPages(doc)}catch(e){}}
    if(!has&&!docWindows(doc).length)throw{code:'doc_empty'};
    return (await run(has?cardPF(()=>activeCards().filter(mine),k=>Array(k).fill(null),level,weak):(k,b)=>docPrompt(doc,level,k,b,weak),n)).map(tag);
  }
  if(isAllSub(s.id)){const T=jobTopics(s.group),tf=rotTopics(T);
    return (await run(act.some(c=>T.includes(c.topic))?cardPF(activeCards,tf,level,weak,2):(k,b)=>specPrompt(tf(k,b),{level,weak}),n)).map(tag)}
  if(isJobG(s.group))
    return (await run(act.some(c=>inSubj(c,s.name))?cardPF(activeCards,k=>Array(k).fill(s.name),level,weak,2):k=>specPrompt(Array(k).fill(s.name),{level,weak}),n)).map(tag);
  /* subjects that need pictures (มิติสัมพันธ์): AI can't draw new figures reliably, so figure cards from uploaded documents (each used once)
     plus the local generator that draws its own figures with known answers */
  if(s.figOnly){
    const pool=()=>figCards().filter(c=>inSubj(c,s.name)),k=pool().length,local=LOCAL[s.id];
    if(!local){if(!k)throw{code:'need_figs'};if(!canVision())throw{code:'no_vision'}}
    let fromFig=[];
    if(k&&canVision()){try{fromFig=(await run(cardPF(pool,x=>Array(x).fill(s.name),level,weak,1),Math.min(local?Math.ceil(n/2):n,k))).map(tag).filter(q=>q.fig)}catch(e){if(!local||(e&&e.code==='cancelled'))throw e}}
    return shuffle([...fromFig,...(local?localItems(s,level,n-fromFig.length):[])]);
  }
  /* general subjects: part from cards (documents uploaded to the general group), the rest as before */
  const m=activeAI()?cardMixCount(s,n):0;let fromCards=[];
  if(m){try{fromCards=(await run(cardPF(activeCards,k=>Array(k).fill(s.name),level,weak,2),m)).map(tag).filter(q=>q.card)}catch(e){if(!s.ai||(e&&e.code==='cancelled'))throw e}}
  const rest=n-fromCards.length;
  const base=!s.ai?localItems(s,level,rest):rest?(await run(k=>genPrompt(s,level,k),rest,fromCards.length)).map(tag):[];
  return shuffle([...base,...fromCards]);
}
async function cardPrompt(slots,level,weak){
  const cs=[...new Map(slots.filter(s=>s.card).map(s=>[s.card.id,s.card])).values()];
  const picSub=slots.some(x=>(SUBJ.find(y=>y.name===x.topic)||{}).figOnly);
  const figIds=canVision()&&picSub?[...new Set(cs.flatMap(c=>(c.figs||[]).filter(okFig)))].slice(0,10):[];
  const images=[],sent=[];for(const id of figIds){const im=await figForAI(id);if(im){images.push(im);sent.push(id)}}
  const text=cardPromptText(slots,level,weak,cs,sent);
  return images.length?{text,images}:text;
}
function cardPromptText(slots,level,weak,cs,sent){
  /* แสดงรูปให้ผู้สอบเห็นเฉพาะวิชาที่ต้องดูรูป (มิติสัมพันธ์) วิชาอื่นรูปจากสไลด์มักเฉลยเนื้อหาที่ถามอยู่แล้ว */
  const picSub=slots.some(x=>(SUBJ.find(y=>y.name===x.topic)||{}).figOnly);
  const figLine=c=>{const f=(c.figs||[]).filter(id=>sent.includes(id));return f.length?`\nรูปของบัตรนี้: ${f.map(id=>`${id} (ภาพที่แนบลำดับ ${sent.indexOf(id)+1})`).join(', ')}${c.ansSrc==='AI'?' · เอกสารไม่มีเฉลย ต้องดูรูปและคิดคำตอบเองอย่างรอบคอบ':''}`:''};
  return `สร้างข้อสอบปรนัยใหม่ ${slots.length} ข้อ สำหรับเตรียมสอบเข้าทำงานธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.)
${level?`ระดับความยาก ${level}: ${levelTxt(level)}`:'ระดับข้อสอบจริง'}
เลขสุ่ม ${Math.random().toString(36).slice(2,8)} ใช้แค่ทำให้โจทย์ชุดนี้ต่างจากชุดก่อน ห้ามใส่เลขนี้หรือคำว่ารหัสชุดลงในโจทย์ ตัวเลือก หรือคำอธิบาย
สร้างตามรายการนี้ตามลำดับ:
${slots.map((s,i)=>`ข้อ ${i+1}: หัวข้อ ${s.topic||'-'} · ${s.card?`ใช้บัตร ${s.card.id}`:'ไม่มีบัตร ใช้หลักการมาตรฐานที่เป็นที่ยอมรับทั่วไป ห้ามแต่งตัวเลขหรือข้อเท็จจริงเฉพาะที่ไม่แน่ใจ'}`).join('\n')}

บัตรความรู้ (ระบบย่อยไว้จากเอกสารที่ผู้ใช้อัปโหลด):
${cs.map(c=>`[${c.id}] ${c.topic} · ${c.kind} · ${c.title}\n${c.fact}${figLine(c)}`).join('\n\n')||'-'}
${sent.length?`\nมีภาพแนบ ${sent.length} ภาพ เรียงตามลำดับรหัส: ${sent.join(', ')}\n`:''}
${weak&&weak.length?`\nผู้ทำเคยตอบผิดในโจทย์แนวนี้ ถ้าเกี่ยวข้องให้ถามซ้ำในมุมใหม่:\n- ${weak.join('\n- ')}\n`:''}
กติกา:
${VIZ_RULE}
- ข้อที่ใช้บัตร คำตอบที่ถูกต้องต้องยืนยันได้จากบัตรนั้น ห้ามใช้ข้อเท็จจริงนอกบัตรมาเป็นคำตอบ ใส่ card เป็นรหัสบัตร ข้อที่ไม่มีบัตรใส่ card เป็น ""
- ห้ามลอกประโยคในบัตรมาเป็นโจทย์ ให้ถามว่าเข้าใจจริงไหม ${!level||level>=3?'อย่างน้อยครึ่งหนึ่งเป็นโจทย์สถานการณ์ เช่น กรณีลูกค้าหรือพนักงาน ที่ต้องนำหลักในบัตรไปใช้ตัดสิน':'ถามความหมาย การจำแนก หรือให้เลือกหลักที่ตรงกับกรณีง่ายๆ'}
- ตัวลวงมาจากความเข้าใจผิดที่พบบ่อย หรือจากบัตรอื่นที่คล้ายกัน และต้องผิดชัดเจนเมื่ออ่านบัตร
- ถ้าบัตรเดียวกันถูกใช้หลายข้อ ต้องถามคนละมุม
- ถ้าบัตรเป็นสูตร วิธีคิด หรือเทคนิคทำโจทย์ (เช่น คณิตศาสตร์ อนุกรม เงื่อนไข) ให้สร้างโจทย์ใหม่ที่ต้องใช้วิธีนั้น ใช้ตัวเลขหรือเนื้อหาใหม่ได้ และคำนวณตรวจคำตอบซ้ำก่อนส่ง${sent.length?`
${picSub?`- ห้ามสร้างข้อที่อ่านคำตอบได้จากรูปโดยตรง (เช่น รูปสูตรแล้วถามว่าสูตรใช้ตัวแปรใด) รูปต้องเป็นข้อมูลที่ผู้สอบต้องคิดต่อจึงได้คำตอบ ถ้าบัตรเป็นสูตร ให้ถามโดยไม่แสดงรูป หรือให้ตัวเลขแล้วให้คำนวณ
- เขียน "จากรูป" หรืออ้างถึงรูปได้เฉพาะเมื่อต้องดูรูปจึงตอบได้ (แผนผัง ตาราง กราฟ รูปทรง) ถ้ารูปมีแต่ข้อความ ให้เขียนเนื้อหาที่ต้องใช้ไว้ในโจทย์เป็นข้อความ แล้วให้ fig เป็น ""
- ข้อที่ใช้บัตรที่มีรูป ผู้สอบจะเห็นรูปนั้นในโจทย์ ใส่ fig เป็นรหัสรูปที่ต้องแสดง โจทย์ต้องอ้างถึงรูป (เช่น "จากรูป...") และต้องตอบได้จากรูปจริงที่แนบ ห้ามบรรยายคำตอบไว้ในโจทย์ ห้ามถามสิ่งที่ไม่ปรากฏในรูป`:`- รูปที่แนบมาใช้เพื่อให้คุณเข้าใจเนื้อหาเท่านั้น ผู้สอบจะไม่เห็นรูป ห้ามเขียน "จากรูป" "ตามตาราง" "จากแผนภาพ" หรืออ้างถึงรูป โจทย์ต้องครบในตัวเป็นข้อความ ถ้าต้องใช้ตัวเลขหรือข้อมูลจากรูป ให้เขียนลงในโจทย์ (หรือใส่เป็น viz) และให้ fig เป็น ""`}
- ถ้าตัวเลือกเป็นรูปที่อยู่ในภาพ ให้ choices เป็นป้ายตามที่ปรากฏในภาพ เช่น "ก" "ข" "ค" "ง" หรือ "1" "2" "3" "4" และ answer ต้องตรงกับเฉลยในบัตร ถ้าบัตรไม่มีเฉลยให้วิเคราะห์จากรูปทีละขั้นก่อนตอบ`:''}
- ทุกข้อมีตัวเลือก 4 ตัว ถูกเพียงตัวเดียว คละตำแหน่งคำตอบที่ถูก
${CHOICE_RULE} ห้ามมีข้อที่กำกวม
${slots.some(x=>/อุปมา/.test(x.topic||''))?'- อุปมาอุปไมย: ทุกข้อต้องเป็นรูปแบบเทียบคู่คำเท่านั้น ห้ามถามตีความคำคม/คำกล่าวของบุคคล (แบบนั้นเป็นวิชาภาษาไทย) โจทย์รูปแบบ "ก : ข :: ค : ?" ตัวเลือกต้องเป็นคำหรือวลีสั้นๆ (ไม่เกิน 3 คำ) ชนิดเดียวกับ ข เช่น หินอ่อน : หิน :: กุหลาบ : ? ตัวเลือก ดอกไม้ / ผลไม้ / ต้นไม้ / หญ้า · ถ้าถามเป็นคู่ "? : ?" ตัวเลือกต้องเป็นคู่ "คำ : คำ" · ห้ามเขียนตัวเลือกเป็นประโยคบรรยาย ใช้แต่คำที่คนทั่วไปรู้จักจริง ห้ามแต่งคำขึ้นเอง\n':''}- เฉลยแต่ละข้อมี 2–4 ขั้น สั้น ภาษาง่าย แต่ละขั้นบอกที่มา (from) เช่น ชื่อกฎหมาย หลักการ หรือ "บัตรความรู้"
${CALC_RULE}
${NAME_RULE}
- ใช้ภาษาไทย ศัพท์เฉพาะภาษาอังกฤษเขียนได้ ยกเว้นหัวข้อภาษาอังกฤษ ให้โจทย์และตัวเลือกเป็นภาษาอังกฤษแต่เฉลยเป็นไทย ห้ามใช้ markdown ไม่ต้องใส่ ก ข ค ง หน้าตัวเลือก
ตอบเป็น JSON เท่านั้น รูปแบบ:
{"questions":[{"card":"รหัสบัตรหรือว่าง",${sent.length?'"fig":"รหัสรูปหรือว่าง",':''}"topic":"หัวข้อ","stem":"โจทย์","choices":["ตัวเลือก1","ตัวเลือก2","ตัวเลือก3","ตัวเลือก4"],"answer":0,"viz":null,"steps":[{"text":"ขั้นอธิบาย","from":"ที่มา"}]}]}`;
}
