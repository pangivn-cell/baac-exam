/* vlesson.js — ถอดบทเรียนจากคลิป YouTube ด้วย Gemini แล้วเข้าคลังความรู้เป็นเอกสารชนิด video
   - Gemini ดูคลิปจากลิงก์ YouTube โดยตรง (ฟังเสียง + อ่านภาพบนจอ เช่น สไลด์ กระดาน) ทีละช่วง 10 นาที
   - กันถอดสั้นเกิน: บังคับเก็บตัวอย่างโจทย์ทุกขั้น + วัดความยาวต่อนาที ถ้าบางผิดปกติ ถอดช่วงนั้นใหม่ทีละครึ่ง (ช่วงสั้น AI ย่อน้อยลง)
   - ถอดเสร็จ → สร้างเอกสาร (หน้า = ช่วงเวลา ขึ้นต้นด้วย [⏱ m:ss]) → ระบบย่อยเดิมทำบัตรความรู้ → ส่งเข้าคลังกลางตามปกติ
   - งานค้าง (ปิดหน้ากลางคัน) เก็บใน localStorage ทำต่อจากช่วงเดิมได้ */
const VL_SEG=600,VL_MAX=4*3600,VL_MIN_CPM=380,VL_JOBS_KEY='exam-vl-jobs';
const VL={jobs:{},run:false,ctl:null};
try{VL.jobs=JSON.parse(localStorage.getItem(VL_JOBS_KEY)||'{}')||{}}catch(e){VL.jobs={}}
const vlSaveJobs=()=>{try{localStorage.setItem(VL_JOBS_KEY,JSON.stringify(VL.jobs))}catch(e){}};
const fmtT=s=>{s=Math.max(0,Math.round(+s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(x).padStart(2,'0')};
const parseT=t=>{if(typeof t==='number'&&isFinite(t))return t;const p=String(t||'').trim().replace(/[^\d:]/g,'').split(':').filter(x=>x!=='').map(Number);if(!p.length||p.some(isNaN))return null;return p.reduce((a,x)=>a*60+x,0)};
/* เวลาในคลิปของบัตร: จากป้าย [⏱ m:ss] ในข้อความหน้าที่บัตรมา */
const VT_RE=/\[⏱\s*(\d{1,2}(?::\d{2}){1,2})\]/;
function vtOf(c,d){
  const pg=d&&(d.pages||[]).find(p=>p.n===+c.page);
  const m=((pg&&pg.text)||c.src||'').match(VT_RE);return m?parseT(m[1]):null;
}
const vidOfDoc=d=>d&&d.video&&d.video.vid?d.video.vid:'';
const ytAt=(vid,t)=>`https://www.youtube.com/watch?v=${vid}${t?`&t=${Math.max(0,Math.floor(t))}s`:''}`;
/* เอกสารบทเรียนของคลิปนี้ (ของตัวเอง หรือในคลังกลาง) */
const vlDocOf=vid=>DOCS.find(d=>vidOfDoc(d)===vid&&!d.deleted);
const hasGemini=()=>typeof keysOf==='function'&&keysOf('gemini').length>0;

function vlPrompt(v,start,end,strict){
  return `คุณคือผู้จดบทเรียนอย่างละเอียดสำหรับคนเตรียมสอบเข้าทำงาน ธ.ก.ส. ดูคลิป "${v.title}" ช่วงเวลา ${fmtT(start)} ถึง ${fmtT(end)} (ตามเวลาของคลิปเต็ม) แล้วถอดเป็นบทเรียน
เป้าหมาย: คนที่ไม่ได้ดูคลิป อ่านบทเรียนนี้แล้วต้องทำโจทย์ได้เหมือนดูคลิปเอง จึง**ห้ามย่อ ห้ามสรุปจนสั้น**
กติกา:
- เก็บทุกเรื่องที่ผู้สอนอธิบาย ตามลำดับเวลา ทั้งที่พูดและที่เขียนบนจอ/สไลด์/กระดาน (อ่านจากภาพด้วย)
- แบ่งเป็น sections ตามหัวข้อหรือทุก 1–3 นาที t = เวลาเริ่มของส่วนนั้นในคลิปเต็ม รูปแบบ ม:วว หรือ ช:มม:วว
- text = คำอธิบายเต็มๆ แบบที่ผู้สอนอธิบาย รวมเหตุผลว่า "ทำไม" ทุกครั้งที่ผู้สอนให้ไว้ ไม่ใช่หัวข้อหรือวลีสั้นๆ
- examples = ตัวอย่างโจทย์ทุกข้อที่ผู้สอนทำ: problem เขียนโจทย์ครบทุกตัวเลข, steps = **ทุกขั้นที่ผู้สอนทำ ทีละขั้น** รวมขั้นคิดเลขย่อย (เช่น แตกตัวคูณ ยกตัวไปอีกข้าง ตัดทอน) ห้ามรวมหลายขั้นเป็นขั้นเดียว ห้ามข้ามขั้นที่ดูง่าย ถ้าผู้สอนพูดข้ามแต่เขียนบนจอ ให้เก็บจากจอ, answer = คำตอบ
- tips = เทคนิค วิธีลัด สูตร วิธีจำ วิธีตัดตัวเลือก และข้อควรระวัง/กับดักที่ผู้สอนบอก เขียนให้ครบว่าใช้อย่างไร ใช้ได้เมื่อไร
- ตัวเลข สูตร และเครื่องหมายต้องตรงตามคลิป ห้ามเติมความรู้ที่ไม่มีในคลิป
- ข้ามได้เฉพาะ: ทักทาย ขอให้กดติดตาม โฆษณา เพลง ช่วงเงียบ
- เขียนเลขด้วย × ÷ + − = เศษส่วนเขียน {ตัวเศษ}/{ตัวส่วน} ไม่ใช้ LaTeX ไม่ใช้ markdown ภาษาไทย (ศัพท์อังกฤษคงไว้ได้)
- last_t = เวลาสุดท้ายที่มีเนื้อหาในช่วงนี้ · video_ended = true ถ้าคลิปจบก่อนหรือที่ ${fmtT(end)} · has_speech = มีผู้สอนพูดอธิบายหรือไม่${strict?`
- รอบก่อนถอดสั้นเกินไปจนขาดขั้นตอนสำคัญ รอบนี้ต้องละเอียดกว่าเดิมมาก เขียนทุกประโยคที่เป็นเนื้อหา และทุกขั้นของทุกตัวอย่าง`:''}
ตอบเป็น JSON เท่านั้น: {"sections":[{"t":"0:00","title":"","text":"","examples":[{"problem":"","steps":[""],"answer":""}],"tips":[""]}],"last_t":"","video_ended":false,"has_speech":true}`;
}
/* เรียก Gemini พร้อมคลิป YouTube (ช่วง start–end) · คลิปยาวใช้เวลาเป็นนาที จึงรอได้นาน 9 นาที · key/โมเดลถูกพักก็ลองตัวถัดไป */
async function vlGem(prompt,vid,start,end,signal){
  const ks=keysOf('gemini');if(!ks.length)throw{code:'no_gemini'};
  const models=modelsOf('gemini',AIP.gemini.model);let err=null;
  const body=JSON.stringify({contents:[{role:'user',parts:[{file_data:{file_uri:`https://www.youtube.com/watch?v=${vid}`},video_metadata:{start_offset:`${start}s`,end_offset:`${end}s`}},{text:prompt}]}],
    generationConfig:{responseMimeType:'application/json',maxOutputTokens:65536,mediaResolution:'MEDIA_RESOLUTION_LOW'}});
  for(const model of models)for(const k of ks){
    if(signal&&signal.aborted)throw{code:'cancelled'};
    try{
      const t=AbortSignal.timeout(540000),sig=signal&&AbortSignal.any?AbortSignal.any([signal,t]):t;
      let res;try{res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',signal:sig,headers:{'Content-Type':'application/json','x-goog-api-key':k},body})}
      catch(e){if(signal&&signal.aborted)throw{code:'cancelled'};throw{code:t.aborted?'overloaded':'network',message:String(e)}}
      if(!res.ok){let msg='';try{msg=await res.clone().text()}catch(x){}
        if(res.status===400&&/offset|duration|exceed|beyond/i.test(msg))return{sections:[],video_ended:true,past:true};   /* ช่วงเลยท้ายคลิป */
        if(res.status===400&&/video|youtube|private|unavailable|not supported/i.test(msg))throw{code:'yt_bad',message:msg.slice(0,300)};
        await httpFail(res)}
      const d=await res.json(),c=d.candidates&&d.candidates[0];
      if(c&&c.finishReason==='MAX_TOKENS')throw{code:'truncated'};
      const text=((c&&c.content&&c.content.parts)||[]).map(x=>x.text||'').join('');
      if(!text.trim())throw{code:'empty_completion'};
      return looseJSON(text);
    }catch(e){err=e;
      if(!e||['truncated','cancelled','yt_bad'].includes(e.code))throw e;
      if(e.code==='bad_model')break;
      if(!['quota','rate_limited','bad_key','overloaded','network','empty_completion'].includes(e.code))throw e;
    }
  }
  throw err||{code:'overloaded'};
}
/* ผลหนึ่งช่วง → ส่วนเนื้อหา (เวลาเป็นวินาทีของคลิปเต็ม) */
function vlSections(r,start,end){
  const raw=(r&&Array.isArray(r.sections)?r.sections:[]).filter(s=>s&&typeof s==='object');
  let ts=raw.map(s=>parseT(s.t));
  /* บางครั้ง Gemini นับเวลาจากต้นช่วง ไม่ใช่ต้นคลิป: เวลาทุกส่วนน้อยกว่าจุดเริ่ม → บวกจุดเริ่มให้ */
  if(start>0&&ts.length&&ts.every(t=>t==null||t<start-5))ts=ts.map(t=>t==null?null:t+start);
  const arr=a=>(Array.isArray(a)?a:[]).map(x=>String(x&&typeof x==='object'?x.text||'':x||'').trim()).filter(Boolean);
  return raw.map((s,i)=>({t:Math.min(end,Math.max(start,ts[i]==null?start:ts[i])),title:String(s.title||'').trim(),text:String(s.text||'').trim(),
    ex:(Array.isArray(s.examples)?s.examples:[]).filter(x=>x&&typeof x==='object').map(x=>({p:String(x.problem||'').trim(),steps:arr(x.steps),a:String(x.answer||'').trim()})).filter(x=>x.p||x.steps.length),
    tips:arr(s.tips)})).filter(s=>s.text||s.ex.length||s.tips.length);
}
const vlLen=ss=>ss.reduce((a,s)=>a+s.text.length+s.tips.join('').length+s.ex.reduce((b,x)=>b+x.p.length+x.steps.join('').length+x.a.length,0),0);
/* ถอดหนึ่งช่วง: ตอบยาวจนขาด → แบ่งครึ่ง · บางผิดปกติ (ตัวอักษรต่อนาทีต่ำ) → ถอดใหม่แบบเข้มทีละครึ่ง เก็บผลที่ละเอียดกว่า */
async function vlSegment(v,start,end,signal,say,depth=0){
  let r;
  try{r=await vlGem(vlPrompt(v,start,end,depth>0),v.vid,start,end,signal)}
  catch(e){if(e&&e.code==='truncated'&&end-start>120){const mid=Math.round((start+end)/2);
    const a=await vlSegment(v,start,mid,signal,say,depth+1);if(a.ended)return a;const b=await vlSegment(v,mid,end,signal,say,depth+1);return{ss:[...a.ss,...b.ss],ended:b.ended,thin:a.thin||b.thin,last:b.last}}throw e}
  const ss=vlSections(r,start,end),ended=!!(r&&(r.video_ended===true||r.past))||(!ss.length&&start>0);
  const last=Math.min(end,Math.max(start,parseT(r&&r.last_t)||(ss.length?ss[ss.length-1].t+60:start)));
  const mins=Math.max(1,(last-start)/60),cpm=vlLen(ss)/mins,speech=!(r&&r.has_speech===false);
  if(speech&&ss.length&&cpm<VL_MIN_CPM&&depth===0&&last-start>=180){
    say&&say(`ช่วง ${fmtT(start)}–${fmtT(end)} ถอดได้สั้นเกินไป กำลังถอดใหม่ให้ละเอียดขึ้น`);
    const mid=Math.round((start+last)/2);
    try{const a=await vlSegment(v,start,mid,signal,say,1),b=await vlSegment(v,mid,Math.max(last,mid+60),signal,say,1);
      const again=[...a.ss,...b.ss];if(vlLen(again)>vlLen(ss))return{ss:again,ended,thin:vlLen(again)/mins<VL_MIN_CPM,last}}
    catch(e){if(e&&e.code==='cancelled')throw e}
    return{ss,ended,thin:true,last};
  }
  return{ss,ended,thin:speech&&ss.length>0&&cpm<VL_MIN_CPM,last};
}
function vlPageText(s){
  let t=`[⏱ ${fmtT(s.t)}] ${s.title}\n${s.text}`;
  for(const [i,x] of s.ex.entries())t+=`\nตัวอย่าง${s.ex.length>1?` ${i+1}`:''}: ${x.p}${x.steps.map((st,j)=>`\n  ขั้นที่ ${j+1}: ${st}`).join('')}${x.a?`\n  คำตอบ: ${x.a}`:''}`;
  if(s.tips.length)t+=`\nเทคนิค/ข้อควรระวังจากผู้สอน:${s.tips.map(x=>`\n- ${x}`).join('')}`;
  return t.trim();
}
function vlGroupOf(subj){return typeof GEN_TOPICS!=='undefined'&&GEN_TOPICS.includes(subj)?'gen':typeof FIN_TOPICS!=='undefined'&&FIN_TOPICS.includes(subj)?'fin':'spec'}
/* สร้างเอกสารจากบทเรียนที่ถอดแล้ว แล้วเข้าคิวย่อยเป็นบัตรความรู้ */
async function vlMakeDoc(job){
  const pages=job.ss.map((s,i)=>({n:i+1,text:vlPageText(s),t:s.t}));
  const group=vlGroupOf(job.subject),topic=topicsOf(group).includes(job.subject)?job.subject:'';
  const doc={id:newId(),name:`🎬 ${job.title}`.slice(0,150),sha:'',txtSha:await textShaOf(pages),kindAuto:false,topic,newSubj:false,topicDesc:'',type:'video',size:0,at:Date.now(),unit:'ช่วง',
    pages,chars:pages.reduce((a,p)=>a+p.text.length,0),bad:[],group,show:true,kind:'kb',noShare:false,figPages:[],stage:'digest',ocrDone:[],digDone:0,summ:[],err:'',cardsResetAt:Date.now(),delCards:[],
    ownerUid:ME?ME.uid:'',video:{src:'yt',vid:job.vid,title:job.title},warn:job.thin?`บางช่วงของคลิปถอดได้น้อย (${job.thin.map(fmtT).join(', ')}) อาจเป็นช่วงที่ผู้สอนพูดน้อย ตรวจดูได้ในหน้าเอกสาร`:''};
  await saveDoc(doc);DOCS.push(doc);syncDocSubjects();
  if(typeof syncPushPages==='function'){try{await syncPushPages(doc)}catch(e){}}
  if(typeof syncPushMeta==='function')syncPushMeta(doc);
  if(activeAI())queueDoc(doc.id);
  if(job.vdoc)try{await patchVideo(job.vdoc,{lessonAt:Date.now(),lessonBy:ME?ME.name:''})}catch(e){}
  return doc;
}
async function vlRunJob(job){
  const say=msg=>{job.msg=msg;vlSaveJobs();vlPaint()};
  job.ss=job.ss||[];job.next=job.next||0;job.err='';
  while(job.next<VL_MAX){
    const s=job.next,e=s+VL_SEG;say(`กำลังถอดช่วง ${fmtT(s)}–${fmtT(e)} (Gemini ดูคลิปช่วงละ 10 นาที ใช้เวลาประมาณ 1–3 นาที)`);
    const r=await vlSegment(job,s,e,VL.ctl&&VL.ctl.signal,say);
    job.ss.push(...r.ss);if(r.thin)(job.thin=job.thin||[]).push(s);
    job.next=e;vlSaveJobs();
    if(r.ended)break;
  }
  if(!job.ss.length)throw{code:'vl_empty'};
  say('ถอดครบแล้ว กำลังสร้างเอกสารในคลังความรู้');
  const doc=await vlMakeDoc(job);delete VL.jobs[job.vid];vlSaveJobs();
  toast(`ถอดบทเรียน "${job.title}" แล้ว ${job.ss.length} ช่วง · AI กำลังย่อยเป็นบัตรความรู้ต่อ (ดูได้ที่ คลังความรู้)`);
  return doc;
}
const VL_ERR={no_gemini:'ต้องมี key ของ Gemini (ตั้งที่ ⚙️ ตั้งค่า AI) เพราะมีแค่ Gemini ที่ดูคลิป YouTube ได้',yt_bad:'Gemini เปิดคลิปนี้ไม่ได้ (คลิปต้องเป็นสาธารณะหรือไม่เป็นสาธารณะ/unlisted ไม่ใช่ส่วนตัว)',vl_empty:'ไม่พบเนื้อหาบทเรียนในคลิปนี้'};
async function vlQueueRun(){
  if(VL.run)return;VL.run=true;VL.ctl=new AbortController();
  try{
    for(;;){
      const job=Object.values(VL.jobs).find(j=>!j.err&&!j.hold);if(!job)break;
      try{await vlRunJob(job)}
      catch(e){if(e&&e.code==='cancelled'){Object.values(VL.jobs).forEach(j=>j.hold=true);break}
        job.err=VL_ERR[e&&e.code]||errCopy(e&&e.code,'ถอดบทเรียน');job.msg='';vlSaveJobs();
        if(e&&(e.code==='quota'||e.code==='rate_limited'))toast('โควตา Gemini วันนี้หมด ถอดต่อพรุ่งนี้ได้ (ทำต่อจากช่วงเดิม)','bad');}
    }
  }finally{VL.run=false;VL.ctl=null;vlPaint()}
}
function vlAdd(v){
  if(!v||v.src!=='yt')return;
  if(!ME){toast('เข้าสู่ระบบก่อน','bad');return}
  if(!hasGemini()){toast(VL_ERR.no_gemini,'bad');return}
  if(vlDocOf(v.vid)){toast('คลิปนี้ถอดบทเรียนไว้แล้ว');return}
  const old=VL.jobs[v.vid];
  VL.jobs[v.vid]=old?{...old,err:'',hold:false}:{vid:v.vid,vdoc:v.id,title:v.title,subject:v.subject||'',next:0,ss:[],at:Date.now()};
  vlSaveJobs();vlPaint();vlQueueRun();
}
function vlStop(){if(VL.ctl)VL.ctl.abort()}
/* ปุ่ม/สถานะในหน้าวิดีโอ */
function vlBtnHTML(v){
  if(!v||v.src!=='yt')return '';
  const d=vlDocOf(v.vid),j=VL.jobs[v.vid];
  if(d){const n=CARDS.filter(c=>c.docId===d.id).length;return `<span class="src vlst">📘 มีบทเรียนจากคลิปนี้แล้ว${d.stage==='ready'||d.central?` · ${n} บัตรความรู้`:' · AI กำลังย่อยเป็นบัตรความรู้'}</span>`}
  if(j&&!j.err&&!j.hold)return `<span class="src vlst" data-vlst="${esc(v.vid)}"><span class="spin sm" aria-hidden="true"></span> ${esc(j.msg||'รอคิวถอดบทเรียน')} <button class="linkbtn" type="button" data-vlstop>หยุด</button></span>`;
  if(!ME)return '';
  const lbl=j&&(j.err||j.hold)?`▶ ถอดบทเรียนต่อ (ทำแล้วถึง ${fmtT(j.next)})`:'📝 ถอดบทเรียนจากคลิปนี้';
  return `<button class="ghost" type="button" data-vl="${esc(v.id)}" title="ให้ Gemini ดูคลิปแล้วจดบทเรียนอย่างละเอียด ทำเป็นบัตรความรู้และข้อสอบ">${lbl}</button>${j&&j.err?`<span class="kerr" style="display:block">${esc(j.err)}</span>`:''}`;
}
function vlCourseHTML(course){
  if(!ME||!course)return '';
  const todo=course.clips.filter(v=>v.src==='yt'&&!vlDocOf(v.vid)&&!(VL.jobs[v.vid]&&!VL.jobs[v.vid].err&&!VL.jobs[v.vid].hold));
  return todo.length?`<div class="vmanage"><button class="ghost" type="button" data-vlall="${esc(course.name)}">📝 ถอดบทเรียนทุกคลิปที่ยังไม่ได้ทำ (${todo.length})</button></div>`:'';
}
function vlPaint(){
  if(typeof VIEW==='undefined'||VIEW!=='video')return;
  /* อัปเดตเฉพาะข้อความสถานะ ไม่วาดหน้าใหม่ (คลิปที่เล่นอยู่จะไม่สะดุด) */
  const els=document.querySelectorAll('[data-vlst]');let need=!els.length&&VL.run;
  els.forEach(el=>{const j=VL.jobs[el.dataset.vlst];if(!j||j.err||j.hold||!VL.run)need=true;else{const t=el.childNodes[1];if(t)t.textContent=' '+(j.msg||'รอคิวถอดบทเรียน')+' '}});
  if(need||!VL.run)renderVideo();
}
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('[data-vl],[data-vlall],[data-vlstop]');if(!t)return;e.preventDefault();
  if(t.dataset.vl!=null){vlAdd((VIDEO.list||[]).find(v=>v.id===t.dataset.vl));return}
  if(t.hasAttribute('data-vlstop')){vlStop();return}
  const course=vidCourses().find(c=>c.name===t.dataset.vlall);if(!course)return;
  if(!hasGemini()){toast(VL_ERR.no_gemini,'bad');return}
  for(const v of course.clips)if(v.src==='yt'&&!vlDocOf(v.vid)){const old=VL.jobs[v.vid];VL.jobs[v.vid]=old?{...old,err:'',hold:false}:{vid:v.vid,vdoc:v.id,title:v.title,subject:v.subject||'',next:0,ss:[],at:Date.now()}}
  vlSaveJobs();vlPaint();vlQueueRun();
});
/* เปิดหน้าใหม่แล้วมีงานค้าง: ทำต่อเอง (เฉพาะงานที่ไม่ได้หยุดไว้/ไม่มีข้อผิดพลาด) */
onAppReady(()=>setTimeout(()=>{if(ME&&hasGemini()&&Object.values(VL.jobs).some(j=>!j.err&&!j.hold))vlQueueRun()},8000));

/* ---------- เทคนิคจากคลิปสำหรับเฉลยข้อคำนวณ ----------
   หาบัตรความรู้จากบทเรียนวิดีโอที่ใกล้กับโจทย์ที่สุด (เทียบตัวอักษรคู่ติดกัน ไม่ต้องใช้ AI) เอาไปให้ AI ใช้ตอนเขียนเฉลย */
const bigrams=s=>{s=String(s||'').toLowerCase().replace(/[\s\d.,:;()"'“”\-–+×÷=%/]+/g,'');const m=new Set();for(let i=0;i<s.length-1;i++)m.add(s.slice(i,i+2));return m};
function vlTechFor(q,n=2){
  const vids=DOCS.filter(d=>vidOfDoc(d));if(!vids.length)return[];
  const ids=new Set(vids.map(d=>d.id)),qb=bigrams(q.stem);if(qb.size<4)return[];
  const sc=[];
  for(const c of CARDS){if(!ids.has(c.docId)||c.type==='q')continue;
    const cb=bigrams(c.title+' '+c.fact);let hit=0;for(const b of qb)if(cb.has(b))hit++;
    const s=hit/Math.sqrt(qb.size*Math.max(cb.size,1))+(/สูตร|วิธีคิด|เทคนิค/.test(c.kind+c.title)?.05:0);
    if(s>.18)sc.push({c,s})}
  return sc.sort((a,b)=>b.s-a.s).slice(0,n).map(({c})=>{const d=DOCS.find(x=>x.id===c.docId);return{id:c.id,title:c.title,fact:c.fact,vid:vidOfDoc(d),t:vtOf(c,d),name:(d.video&&d.video.title)||String(d.name).replace(/^🎬\s*/,'')}});
}
