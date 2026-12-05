/* ---------- ความละเอียดแม่นยำ (สร้างโจทย์เอง เฉลยแน่นอน ไม่ใช้ AI) ----------
   3 แบบตามข้อสอบจริง: ข้อใดแตกต่างกับสิ่งที่กำหนดให้ (สตริง) · ข้อใดแตกต่างจากข้ออื่น · ข้อใดเหมือนกับสิ่งที่กำหนดให้
   จุดต่างทำแบบที่คนพลาดบ่อย: เลขสลับ ตัวคล้ายกัน (l/I/1, O/0, ด/ค, บ/ป) วรรณยุกต์/สระหาย */
const AC_SENT=[
  'ประชุมคณะกรรมการสินเชื่อวันที่ 14 มีนาคม 2568 เวลา 09.30 น.','ลูกค้าชำระหนี้ตรงตามกำหนดติดต่อกันเป็นเวลา 3 ปี',
  'เพื่อพัฒนาคุณภาพชีวิตของเกษตรกรและครอบครัว','โครงการพักชำระหนี้ต้นเงินให้แก่เกษตรกรรายย่อย','การยื่นเอกสารประกอบการขอสินเชื่อเพื่อการลงทุน',
  'ซึ่งจะส่งผลต่อเนื่องไปสู่การพัฒนาบุคลากรด้านเทคนิค','อัตราดอกเบี้ยเงินฝากออมทรัพย์ร้อยละ 0.50 ต่อปี','ส่งสำเนาบัตรประจำตัวประชาชนพร้อมรับรองสำเนาถูกต้อง',
  'ผู้ค้ำประกันต้องมีภูมิลำเนาอยู่ในเขตอำเภอเดียวกัน','สาขาจะเปิดให้บริการตั้งแต่เวลา 08.30 น. ถึง 15.30 น.','กองทุนหมุนเวียนเพื่อการพัฒนาชนบทและสหกรณ์การเกษตร',
  'การประเมินราคาหลักประกันที่ดินจำนวน 12 ไร่ 2 งาน','แผนพัฒนาเศรษฐกิจและสังคมแห่งชาติ ฉบับที่ 13','ผลการดำเนินงานไตรมาสที่ 3 เพิ่มขึ้นร้อยละ 4.25',
  'เกษตรกรผู้ปลูกข้าวหอมมะลิในภาคตะวันออกเฉียงเหนือ','ขอความร่วมมือทุกหน่วยงานรายงานผลภายในวันที่ 25 ของเดือน','การบริหารความเสี่ยงด้านเครดิตและสภาพคล่อง',
  'ใบเสร็จรับเงินเลขที่ 0457/2568 ลงวันที่ 2 ตุลาคม 2568','การให้บริการทางการเงินอย่างเป็นธรรมแก่ลูกค้าทุกกลุ่ม','ทะเบียนรถยนต์ กข 4729 กรุงเทพมหานคร',
  'โอนเงินเข้าบัญชีเลขที่ 020-1-58374-6 จำนวน 15,750 บาท','นโยบายส่งเสริมการท่องเที่ยวเชิงเกษตรในชุมชน','ศูนย์เรียนรู้เศรษฐกิจพอเพียงประจำตำบล',
  'transportation is a derived demand','National Referral Mechanism','Bank for Agriculture and Agricultural Cooperatives','Customer Due Diligence (CDD)',
  'Know Your Customer policy 2025','Sustainable Development Goals','net interest margin 3.25%',
];
const AC_THSIM=[['ด','ค'],['บ','ป'],['ข','ช'],['ถ','ภ'],['พ','ฟ'],['ผ','ฝ'],['ร','ว'],['ซ','ช'],['ท','ห'],['ม','น'],['ฎ','ฏ'],['ศ','ส'],['ล','ส']];
const AC_ENSIM=[['l','I'],['I','1'],['O','0'],['o','0'],['i','l'],['m','n'],['u','v'],['e','c'],['a','o'],['S','5'],['B','8'],['g','q'],['h','b']];
const AC_MARK=/[่้๊๋]/,AC_VOW=[['ื','ึ'],['ี','ิ'],['ำ','า'],['ู','ุ'],['เ','แ'],['ั','']];
/* ทำให้ต่าง 1 จุด: คืน [ข้อความใหม่, คำอธิบาย] หรือ null */
function acMutate(s,t){
  const pos=[...Array(s.length).keys()];
  const tries=[
    ()=>{const ix=pos.filter(i=>/\d/.test(s[i]));if(!ix.length)return null;const i=rnd(ix),d=String((+s[i]+ri(1,9))%10);return [s.slice(0,i)+d+s.slice(i+1),`เลข ${s[i]} เปลี่ยนเป็น ${d}`]},
    ()=>{const ix=pos.filter(i=>i<s.length-1&&s[i]!==s[i+1]&&/[0-9A-Za-z]/.test(s[i])&&/[0-9A-Za-z]/.test(s[i+1]));if(!ix.length)return null;const i=rnd(ix);return [s.slice(0,i)+s[i+1]+s[i]+s.slice(i+2),`"${s[i]}${s[i+1]}" สลับเป็น "${s[i+1]}${s[i]}"`]},
    ()=>{const ix=pos.filter(i=>AC_MARK.test(s[i]));if(!ix.length)return null;const i=rnd(ix);return [s.slice(0,i)+s.slice(i+1),`วรรณยุกต์ "${s[i]}" หายไป`]},
    ()=>{const c=shuffle(AC_VOW.slice()).find(([a])=>s.includes(a));if(!c)return null;const ix=pos.filter(i=>s[i]===c[0]),i=rnd(ix);return [s.slice(0,i)+c[1]+s.slice(i+1),c[1]?`สระ "${c[0]}" เป็น "${c[1]}"`:`ไม้หันอากาศหายไป`]},
    ()=>{const c=shuffle(AC_THSIM.flatMap(p=>[p,[p[1],p[0]]])).find(([a])=>s.includes(a));if(!c)return null;const ix=pos.filter(i=>s[i]===c[0]),i=rnd(ix);return [s.slice(0,i)+c[1]+s.slice(i+1),`"${c[0]}" เป็น "${c[1]}"`]},
    ()=>{const c=shuffle(AC_ENSIM.flatMap(p=>[p,[p[1],p[0]]])).find(([a])=>s.includes(a));if(!c)return null;const ix=pos.filter(i=>s[i]===c[0]),i=rnd(ix);return [s.slice(0,i)+c[1]+s.slice(i+1),`"${c[0]}" เป็น "${c[1]}"`]},
    ()=>{const ix=pos.filter(i=>/[0-9A-Za-z+\-*/.]/.test(s[i])&&i>0);if(!ix.length||t<3)return null;const i=rnd(ix);return [s.slice(0,i)+s.slice(i+1),`"${s[i]}" หายไป 1 ตัว`]},
    ()=>{const ix=pos.filter(i=>/[0-9A-Za-z]/.test(s[i]));if(!ix.length||t<3)return null;const i=rnd(ix);return [s.slice(0,i)+s[i]+s.slice(i),`"${s[i]}" เกินมา 1 ตัว`]},
  ];
  for(let g=0;g<30;g++){const r=rnd(tries)();if(r&&r[0]!==s)return r}
  return null;
}
function acRandStr(t){
  const n=t<=1?ri(8,10):t<=2?ri(11,14):t<=3?ri(14,18):t<=4?ri(18,23):ri(22,28);
  const kind=rnd(t<=1?['num','num','low']:['num','low','mix','sym','code']);
  const pick=set=>Array.from({length:n},()=>set[ri(0,set.length-1)]).join('');
  if(kind==='num')return pick('0123456789');
  if(kind==='low')return pick('abcdefghijklmnopqrstuvwxyz');
  if(kind==='mix')return pick('abcdefghijkmnopqrstuvwxyzABDEFGHJKLMNPQRT0123456789');
  if(kind==='sym')return pick('0123456789+-*/.=');
  return `${rnd(['TH','BAAC','PO','INV','REF'])}-${pick('0123456789').slice(0,4)}/${pick('ABCDEFGHJKLMNPQRSTUVWXYZ0123456789').slice(0,Math.max(4,n-8))}`;
}
/* บอกตำแหน่งที่ต่าง (ใช้ในเฉลย) */
function acWhere(a,b){let i=0;while(i<a.length&&a[i]===b[i])i++;const L=Math.max(0,i-6);return `…${b.slice(L,i+6)}…`}
function genAcc1(t){
  const kind=rnd(t<=1?['diffGiven','odd']:['diffGiven','odd','same','same']);
  const S=kind==='diffGiven'?acRandStr(t):rnd(AC_SENT);
  if(kind==='same'){   /* 3 ข้อผิดคนละจุด 1 ข้อถูก */
    const bad=[];for(let g=0;g<40&&bad.length<3;g++){const m=acMutate(S,t);if(m&&!bad.some(x=>x[0]===m[0]))bad.push(m)}if(bad.length<3)return null;
    const q=mkMCtext(`ข้อใดเหมือนกับสิ่งที่กำหนดให้\n➜ ${S}`,S,bad.map(x=>x[0]),[]);
    q.steps=[['เทียบทีละตัวอักษรจากซ้ายไปขวา ทุกข้อกับข้อความที่กำหนด','วิธีทำ'],
      ...q.choices.map((c,i)=>c===S?[`ข้อ ${TH[i]} ตรงทุกตัว`,'คำตอบ']:[`ข้อ ${TH[i]} ต่างที่ ${acWhere(S,c)}: ${bad.find(x=>x[0]===c)[1]}`,'จุดที่ผิด'])];
    return q;
  }
  const m=acMutate(S,t);if(!m)return null;
  /* 3 ข้อเหมือนกัน 1 ข้อต่าง · ใส่ช่องว่างท้ายไม่ได้ (ระบบตัดทิ้ง) จึงใช้ตำแหน่งเป็นตัวกำหนดเฉลย */
  const ans=ri(0,3),choices=[0,1,2,3].map(i=>i===ans?m[0]:S);
  const stem=kind==='diffGiven'?`ข้อใดแตกต่างกับสิ่งที่กำหนดให้\n➜ ${S}`:`ข้อใดแตกต่างจากข้ออื่น`;
  return {kind:'mc',stem,choices,answer:ans,keepOrder:true,steps:[['เทียบทีละตัวอักษรจากซ้ายไปขวา','วิธีทำ'],[`ข้อ ${TH[ans]} ต่างที่ ${acWhere(S,m[0])}: ${m[1]}`,'จุดที่ต่าง'],['ข้ออื่นตรงกันทุกตัว','ตรวจซ้ำ']]};
}
function genAcc(level,n){return many(()=>genAcc1(level),n)}
/* วิชา "ความละเอียดแม่นยำ" มาจากไฟล์ (id doc_…): ผูกตัวสร้างตามชื่อ (kb.js syncDocSubjects / core.js rebuildSubjects เรียก) และไม่ให้ AI สร้าง
   (AI เคยออกนอกแบบเป็นโจทย์คำนวณ แถมเฉลยผิด) */
function attachAccGen(){for(const s of SUBJ)if(/^ความละเอียด/.test(String(s.name).trim())){LOCAL[s.id]=genAcc;s.ai=false;s.calcGen=true;if(!s.desc)s.desc='หาข้อที่แตกต่าง/เหมือนกับข้อความที่กำหนด เทียบตัวเลข ตัวอักษร และประโยค · ระบบสร้างโจทย์เอง เฉลยแน่นอน'}}
if(typeof SUBJ!=='undefined'&&SUBJ.length)attachAccGen();
