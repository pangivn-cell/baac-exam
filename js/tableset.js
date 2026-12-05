/* tableset.js — วิชาการวิเคราะห์ข้อมูล: 1 ตาราง ต่อ 5 คำถาม แบบข้อสอบจริง
   ตารางมีปีที่ 1 ปีที่ 2 อัตราการเปลี่ยนแปลง (%) และแถวรวม บางช่องเป็น "?" ให้คำนวณ
   ระบบสร้างตัวเลขเองและคิดเฉลยจากตัวเลขที่แสดงในตาราง จึงเฉลยถูกแน่นอน ไม่ใช้ AI
   ทุกข้อมีเฉลยละเอียดแบบ v4 (โจทย์ถามอะไร → แนวคิด → ทีละขั้นพร้อมเหตุผล → วิธีลัด → กับดัก → ตรวจคำตอบ) */
const TS_THEMES=[
  {title:'มูลค่าการส่งออกสินค้า',unit:'ล้านบาท',who:'ประเทศ',pre:'ประเทศ',what:'มูลค่าการส่งออก',c1:'ปีที่ 1',c2:'ปีที่ 2',names:['ญี่ปุ่น','เกาหลี','อเมริกา','ไทย','ไต้หวัน','จีน','เวียดนาม','อินเดีย','มาเลเซีย','สิงคโปร์']},
  {title:'ยอดเงินฝากรายสาขา',unit:'ล้านบาท',who:'สาขา',pre:'',what:'ยอดเงินฝาก',c1:'ปี 2567',c2:'ปี 2568',names:['สาขา ก','สาขา ข','สาขา ค','สาขา ง','สาขา จ','สาขา ฉ']},
  {title:'ผลผลิตทางการเกษตร',unit:'พันตัน',who:'สินค้า',pre:'',what:'ผลผลิต',c1:'ปี 2566',c2:'ปี 2567',names:['ข้าว','ยางพารา','มันสำปะหลัง','อ้อย','ข้าวโพด','ปาล์มน้ำมัน','ลำไย']},
  {title:'ยอดขายเครื่องใช้ไฟฟ้า',unit:'ล้านบาท',who:'สินค้า',pre:'',what:'ยอดขาย',c1:'ไตรมาส 1',c2:'ไตรมาส 2',names:['โทรทัศน์','ตู้เย็น','เครื่องปรับอากาศ','พัดลม','เครื่องซักผ้า','ไมโครเวฟ']},
  {title:'จำนวนนักท่องเที่ยว',unit:'พันคน',who:'จังหวัด',pre:'จังหวัด',what:'จำนวนนักท่องเที่ยว',c1:'ปีที่ 1',c2:'ปีที่ 2',names:['เชียงใหม่','ภูเก็ต','ชลบุรี','กระบี่','ขอนแก่น','สงขลา','ประจวบคีรีขันธ์']},
  {title:'ยอดสินเชื่อที่ปล่อยรายจังหวัด',unit:'ล้านบาท',who:'จังหวัด',pre:'จังหวัด',what:'ยอดสินเชื่อ',c1:'ปีที่ 1',c2:'ปีที่ 2',names:['ร้อยเอ็ด','ขอนแก่น','อุดรธานี','นครราชสีมา','สุรินทร์','มหาสารคาม','บุรีรัมย์']},
];
const tsF2=x=>(Math.round(x*100)/100).toFixed(2);
const tsT=x=>Math.abs(x-Math.round(x))<1e-6?String(Math.round(x)):tsF2(x);
const tsPc=p=>(p>0?'+':p<0?'-':'')+Math.abs(p)+'%';                 /* ในตาราง */
const tsPt=p=>(p>0?'+':p<0?'−':'')+nf(Math.abs(p))+'%';             /* ในข้อความ */
const tsMul=p=>nf(1+p/100);
const tsName=(th,nm)=>th.pre+nm;

/* ---------- สร้างตาราง ---------- */
function tsScene(lv){
  const th=rnd(TS_THEMES),m=lv<=1?4:5,names=shuffle(th.names.slice()).slice(0,m);
  const pc=lv<=2?[-30,-25,-20,-15,-10,-5,5,10,15,20,25,30,40,50]:[...Array(30).keys()].map(i=>i-32).concat([...Array(40).keys()].map(i=>i+4));
  const used=new Set();
  const rows=names.map(nm=>{let p;do p=rnd(pc);while(used.has(p)||p===0);used.add(p);
    const y1=lv<=1?ri(3,15)*20:ri(600,2600)/10;return{nm,y1,p}});
  /* ยอดรวมปีที่ 1 เป็นจำนวนเต็ม (ปรับทศนิยมของแถวสุดท้าย) */
  if(lv>1){const fr=Math.round(rows.reduce((a,r)=>a+r.y1,0)*10)%10;rows[m-1].y1=Math.round((rows[m-1].y1-fr/10)*10)/10}
  for(const r of rows){r.y2=Math.round(r.y1*(1+r.p/100)*10)/10;if(Math.round((r.y2/r.y1-1)*100)!==r.p)return null}
  const T1=Math.round(rows.reduce((a,r)=>a+r.y1,0)*10)/10,T2=Math.round(rows.reduce((a,r)=>a+r.y2,0)*10)/10;
  return{th,rows,T1,T2,tp:(T2-T1)/T1*100,hide:new Set(),how:{}};
}
/* ค่าที่ผู้สอบใช้ได้: ช่องที่แสดงใช้ค่าในตาราง ช่อง ? คิดจากช่องอื่นแบบเดียวกับที่ผู้สอบต้องคิด */
function tsVal(S,k,i){
  const r=S.rows[i],h=S.how[i];
  if(k==='y1'){if(h==='y1')return r.y2/(1+r.p/100);if(h==='y1T')return S.T1-S.rows.reduce((a,_,j)=>j===i?a:a+tsVal(S,'y1',j),0);return r.y1}
  if(k==='y2'){if(h==='y2')return r.y1*(1+r.p/100);return r.y2}
  if(k==='p'){if(h==='p'||h==='y1T'){const a=tsVal(S,'y1',i);return(r.y2-a)/a*100}return r.p}
}
function tsViz(S,no){
  const {th,rows}=S,H=S.hide;
  return{type:'table',title:`ตารางที่ ${no}: ${th.title} (หน่วย: ${th.unit})`,headers:[th.who,th.c1,th.c2,'อัตราการเปลี่ยนแปลง'],
    rows:[...rows.map((r,i)=>[r.nm,H.has('y1:'+i)?'?':tsF2(r.y1),H.has('y2:'+i)?'?':tsF2(r.y2),H.has('p:'+i)?'?':tsPc(r.p)]),
      ['รวม',tsT(S.T1),tsT(S.T2),H.has('tp')?'?':tsPc(Math.round(S.tp*10)/10)]]};
}

/* ---------- ตัวเลือก: ค่าที่ผู้สอบพลาดบ่อยก่อน แล้วเติมให้ห่างกันพอเห็นชัด เรียงน้อยไปมากแบบข้อสอบจริง ---------- */
function tsChoices(ans,mist,mode){
  const fmt=mode==='amt'?(x=>nf(Math.round(x))):mode==='pct'?(x=>tsPt(Math.round(x))):(x=>tsPt(Math.round(x*10)/10));
  const key=mode==='amt'?(x=>Math.round(x)):mode==='pct'?(x=>Math.round(x)):(x=>Math.round(x*10)/10);
  const gap=mode==='amt'?Math.max(2,Math.abs(ans)*.03):mode==='pct'?2:.8;
  const vals=[key(ans)];const ok=v=>isFinite(v)&&(mode!=='amt'||v>0)&&vals.every(w=>Math.abs(w-v)>=gap);
  for(const d of mist){const v=key(d);if(vals.length<4&&ok(v))vals.push(v)}
  for(let g=0;vals.length<4&&g<60;g++){const v=key(ans+(Math.random()<.5?-1:1)*gap*(1.3+Math.random()*3));if(ok(v))vals.push(v)}
  vals.sort((a,b)=>a-b);const choices=vals.map(fmt);
  return{choices,answer:vals.indexOf(key(ans)),keepOrder:true};
}
function tsNames(S,i){const o=shuffle(S.rows.map((_,j)=>j).filter(j=>j!==i)).slice(0,3),idx=shuffle([i,...o]);
  return{choices:idx.map(j=>S.rows[j].nm),answer:idx.indexOf(i)}}

/* ---------- เทคนิคคูณร้อยละแบบหา 10% กับ 1% (คิดในใจได้) ---------- */
function tsPctOf(x,p){
  const xr=Math.round(x),a=Math.abs(p),t=Math.floor(a/10),u=a%10,ten=xr/10,one=xr/100,ch=t*ten+u*one;
  const parts=[t?`${t} × ${nf(ten)}`:'',u?`${u} × ${nf(one)}`:''].filter(Boolean).join(' + ');
  return{xr,ch,res:xr+(p>0?ch:-ch),
    text:`10% ของ ${xr} = ${nf(ten)} · 1% = ${nf(one)} → ${a}% = ${parts} = ${nf(ch)}`,
    text2:`${xr} ${p>0?'+':'−'} ${nf(ch)} = ${nf(xr+(p>0?ch:-ch))}`};
}
const tsD=(o)=>({v:4,ask:'',given:[],idea:'',steps:[],video:null,trap:'',check:'',tip:'',...o,short:o.short?{given:[],calc:[],when:'',...o.short}:null});
const tsSt=(head,why,math,note)=>({head,why:why||'',math:math||'',note:note||''});

/* ---------- แบบคำถาม (S = ตาราง, i = แถว) ---------- */
const TSQ={
  /* หาปีที่ 2 จากปีที่ 1 และ % */
  y2(S,i){const {th}=S,r=S.rows[i],X=tsName(th,r.nm),ans=r.y1*(1+r.p/100),k=tsPctOf(r.y1,r.p),up=r.p>0;
    return{stem:`${th.what}${th.c2} ของ${X} มีค่าประมาณกี่${th.unit}`,...tsChoices(ans,[r.y1*(1-r.p/100),r.y1+r.p,r.y1*Math.abs(r.p)/100,r.y1/(1+r.p/100)],'amt'),
      steps:[[`${th.c2} = ${th.c1} × (1 ${up?'+':'−'} ${Math.abs(r.p)}%) = ${tsF2(r.y1)} × ${tsMul(r.p)} ≈ ${nf(ans)}`,`แถว${r.nm}: ${th.c1} ${tsF2(r.y1)}, เปลี่ยนแปลง ${tsPc(r.p)}`]],
      calcd:tsD({ask:`${th.what}${th.c2} ของ${X} ซึ่งในตารางเป็นช่อง ?`,given:[`${th.c1} = ${tsF2(r.y1)}`,`อัตราการเปลี่ยนแปลง = ${tsPc(r.p)} (${up?'เพิ่มขึ้น':'ลดลง'} ${Math.abs(r.p)}% จาก${th.c1})`],
        idea:`อัตราการเปลี่ยนแปลงบอกว่า${th.c2} ต่างจาก${th.c1} กี่เปอร์เซ็นต์ โดยคิดจาก${th.c1} เป็นฐาน (100%) ถ้า${up?'เพิ่ม':'ลด'} ${Math.abs(r.p)}% แปลว่า${th.c2} เท่ากับ ${100+r.p}% ของ${th.c1}`,
        steps:[tsSt(`เปลี่ยน ${tsPc(r.p)} เป็นตัวคูณ: 100% ${up?'+':'−'} ${Math.abs(r.p)}% = ${100+r.p}% = ${tsMul(r.p)}`,`ค่าเดิมคือ 100% ${up?'เพิ่ม':'ลด'}แล้วจึงเหลือ ${100+r.p}% ของค่าเดิม`),
          tsSt(`ปัดตัวเลขให้คิดง่าย: ${tsF2(r.y1)} ≈ ${k.xr}`,'ตัวเลือกห่างกันหลายหน่วย ปัดเศษทศนิยมแล้วยังเลือกถูก'),
          tsSt(`หา ${Math.abs(r.p)}% ของ ${k.xr} ด้วยเทคนิค 10% กับ 1%`,'เลื่อนจุดทศนิยม 1 ตำแหน่ง = 10% และ 2 ตำแหน่ง = 1% คิดในใจได้',k.text),
          tsSt(`${up?'บวกเพิ่ม':'หักออก'}จากค่าเดิม`,`เพราะ${up?'เพิ่มขึ้น':'ลดลง'} ${Math.abs(r.p)}%`,k.text2,`คิดละเอียด: ${tsF2(r.y1)} × ${tsMul(r.p)} = ${nf(ans)} → ตอบ ${nf(Math.round(ans))}`)],
        short:{name:'วิธีลัดตอนสอบ',formula:`${th.c2} = ${th.c1} × ${tsMul(r.p)}`,given:[`${k.xr} × ${tsMul(r.p)} ≈ ${nf(k.res)} เลือกตัวเลือกที่ใกล้ที่สุด`]},
        trap:`${up?'อย่าลบ':'อย่าบวก'} % กลับทิศ: ${tsF2(r.y1)} × ${nf(1-r.p/100)} ≈ ${nf(Math.round(r.y1*(1-r.p/100)))} เป็นตัวลวง · และอย่าเอา ${Math.abs(r.p)} ไป${up?'บวก':'ลบ'}ตรงๆ เพราะ % ไม่ใช่จำนวน`,
        check:`${nf(Math.round(ans))} ÷ ${tsF2(r.y1)} ≈ ${nf(Math.round(ans)/r.y1)} คือ${up?'เพิ่ม':'ลด'}ประมาณ ${Math.abs(r.p)}% ✓`})}},
  /* หาปีที่ 1 จากปีที่ 2 และ % (ต้องหาร ไม่ใช่คูณ 1 − %) */
  y1(S,i){const {th}=S,r=S.rows[i],X=tsName(th,r.nm),ans=r.y2/(1+r.p/100),up=r.p>0,a=Math.round(ans);
    return{stem:`${th.what}${th.c1} ของ${X} มีค่าประมาณกี่${th.unit}`,...tsChoices(ans,[r.y2*(1-r.p/100),r.y2*(1+r.p/100),r.y2-r.p],'amt'),
      steps:[[`${th.c1} × ${tsMul(r.p)} = ${tsF2(r.y2)} → ${th.c1} = ${tsF2(r.y2)} ÷ ${tsMul(r.p)} ≈ ${nf(ans)}`,`แถว${r.nm}: ${th.c2} ${tsF2(r.y2)}, เปลี่ยนแปลง ${tsPc(r.p)}`]],
      calcd:tsD({ask:`${th.what}${th.c1} ของ${X} (ค่าก่อนเปลี่ยนแปลง)`,given:[`${th.c2} = ${tsF2(r.y2)}`,`อัตราการเปลี่ยนแปลง = ${tsPc(r.p)} ซึ่งคิดจาก${th.c1} เป็นฐาน`],
        idea:`${th.c2} เกิดจากเอา${th.c1} คูณ ${tsMul(r.p)} ดังนั้นย้อนกลับต้อง "หาร" ด้วย ${tsMul(r.p)} ห้ามเอา ${th.c2} ไป${up?'ลบ':'บวก'} ${Math.abs(r.p)}% เพราะ % นั้นคิดจาก${th.c1} ไม่ใช่จาก${th.c2}`,
        steps:[tsSt(`เขียนความสัมพันธ์: ${th.c1} × ${tsMul(r.p)} = ${tsF2(r.y2)}`,`${up?'เพิ่ม':'ลด'} ${Math.abs(r.p)}% จาก${th.c1} = ${100+r.p}% ของ${th.c1}`),
          tsSt(`ย้ายข้าง: ${th.c1} = ${tsF2(r.y2)} ÷ ${tsMul(r.p)}`,'คูณอยู่ฝั่งหนึ่ง ย้ายไปอีกฝั่งกลายเป็นหาร',`${tsF2(r.y2)} ÷ ${tsMul(r.p)} ≈ ${nf(ans)}`),
          tsSt(`หารทศนิยมยาก ให้ลองคูณตัวเลือกกลับ`,`ตัวเลือกที่ถูก เมื่อคูณ ${tsMul(r.p)} แล้วต้องได้ใกล้ ${tsF2(r.y2)}`,`${a} × ${tsMul(r.p)} = ${nf(a*(1+r.p/100))} ≈ ${tsF2(r.y2)} ✓`)],
        short:{name:'วิธีลัดตอนสอบ',formula:`ลองคูณตัวเลือก × ${tsMul(r.p)} ดูว่าข้อใดได้ใกล้ ${tsF2(r.y2)}`,given:[]},
        trap:`${tsF2(r.y2)} × ${nf(1-r.p/100)} ≈ ${nf(Math.round(r.y2*(1-r.p/100)))} ผิด เพราะเอา ${th.c2} เป็นฐาน${Math.abs(Math.round(r.y2*(1-r.p/100))-a)<2?' (ข้อนี้ค่าใกล้กันมาก แต่ข้อที่ % สูงจะห่างกันชัด)':''}`,
        check:`${a} ${up?'+':'−'} ${Math.abs(r.p)}% ของ ${a} = ${nf(a*(1+r.p/100))} ใกล้ ${tsF2(r.y2)} ✓`})}},
  /* หาอัตราการเปลี่ยนแปลง */
  p(S,i){const {th}=S,r=S.rows[i],X=tsName(th,r.nm),d=r.y2-r.y1,ans=d/r.y1*100,one=r.y1/100;
    return{stem:`${th.what}ของ${X} จาก${th.c1} เป็น${th.c2} มีอัตราการเปลี่ยนแปลงประมาณร้อยละเท่าใด`,...tsChoices(ans,[d/r.y2*100,-ans,r.y2/r.y1*100-100+(ans>0?5:-5)],'pct'),
      steps:[[`(${tsF2(r.y2)} − ${tsF2(r.y1)}) ÷ ${tsF2(r.y1)} × 100 = ${nf(d)} ÷ ${tsF2(r.y1)} × 100 ≈ ${tsPt(Math.round(ans*10)/10)}`,'ส่วนต่าง ÷ ค่าเดิม × 100']],
      calcd:tsD({ask:`${X}${d>0?'เพิ่มขึ้น':'ลดลง'}กี่เปอร์เซ็นต์เมื่อเทียบกับ${th.c1}`,given:[`${th.c1} = ${tsF2(r.y1)} (ฐาน)`,`${th.c2} = ${tsF2(r.y2)}`],
        idea:`อัตราการเปลี่ยนแปลง = ส่วนที่เปลี่ยน เทียบกับค่าเดิม (${th.c1}) คิดเป็นร้อยละ ค่าเดิมเป็นตัวหารเสมอ`,
        steps:[tsSt(`หาส่วนที่เปลี่ยน: ${tsF2(r.y2)} − ${tsF2(r.y1)} = ${nf(d)}`,`${d>0?'บวก แปลว่าเพิ่มขึ้น':'ติดลบ แปลว่าลดลง'}`),
          tsSt(`หา 1% ของค่าเดิม: ${tsF2(r.y1)} ÷ 100 ≈ ${nf(one)}`,'รู้ว่า 1% เท่ากับเท่าไร แล้วนับว่าส่วนที่เปลี่ยนมีกี่ 1%'),
          tsSt(`นับว่า ${nf(Math.abs(d))} มีกี่ 1%: ${nf(Math.abs(d))} ÷ ${nf(one)} ≈ ${nf(Math.abs(ans))}`,'จำนวน 1% ที่ได้คือร้อยละที่เปลี่ยน',`ตอบ ${tsPt(Math.round(ans))}`)],
        short:{name:'สูตร',formula:`% เปลี่ยนแปลง = (ใหม่ − เก่า) ÷ เก่า × 100`,given:[`(${tsF2(r.y2)} − ${tsF2(r.y1)}) ÷ ${tsF2(r.y1)} × 100 ≈ ${tsPt(Math.round(ans))}`]},
        trap:`หารด้วย${th.c2} ผิดฐาน: ${nf(d)} ÷ ${tsF2(r.y2)} × 100 ≈ ${tsPt(Math.round(d/r.y2*100))} · และระวังเครื่องหมาย ลดลงต้องเป็นค่าลบ`,
        check:`${tsF2(r.y1)} × ${tsMul(Math.round(ans))} = ${nf(r.y1*(1+Math.round(ans)/100))} ใกล้ ${tsF2(r.y2)} ✓`})}},
  /* หาปีที่ 1 จากยอดรวม (อาจต้องหาช่อง ? อีกช่องก่อน) */
  y1T(S,i){const {th}=S,r=S.rows[i],X=tsName(th,r.nm),ans=tsVal(S,'y1',i),others=S.rows.map((x,j)=>j).filter(j=>j!==i);
    const pre=others.filter(j=>S.how[j]==='y1'),known=others.filter(j=>S.how[j]!=='y1'),sumO=others.reduce((a,j)=>a+tsVal(S,'y1',j),0),sumK=known.reduce((a,j)=>a+S.rows[j].y1,0);
    const st=[];pre.forEach(j=>{const q=S.rows[j];st.push(tsSt(`หา${th.c1} ของ${q.nm}ที่เป็น ? ก่อน: ${tsF2(q.y2)} ÷ ${tsMul(q.p)} ≈ ${nf(q.y2/(1+q.p/100))}`,`ต้องรู้ค่าทุกแถวอื่นก่อน จึงเอายอดรวมมาลบได้ (${th.c2} ÷ ตัวคูณ)`))});
    st.push(tsSt(`รวม${th.c1} ของแถวอื่น: ${others.map(j=>nf(Math.round(tsVal(S,'y1',j)*100)/100)).join(' + ')} ≈ ${nf(sumO)}`,'ปัดเป็นจำนวนเต็มก่อนบวกก็ได้ ตัวเลือกห่างกันพอ'));
    st.push(tsSt(`${X} = รวม − แถวอื่น = ${tsT(S.T1)} − ${nf(sumO)} ≈ ${nf(ans)}`,'ทุกแถวรวมกันต้องเท่ากับแถว "รวม"'));
    return{stem:`${th.what}${th.c1} ของ${X} มีค่าประมาณกี่${th.unit}`,...tsChoices(ans,[S.T1-sumK,S.T2-others.reduce((a,j)=>a+S.rows[j].y2,0),r.y2],'amt'),
      steps:[[`${th.c1} ของ${r.nm} = รวม ${tsT(S.T1)} − แถวอื่นรวมกัน ${nf(sumO)} ≈ ${nf(ans)}`,`แถวรวม${pre.length?` และต้องหา${th.c1} ของ${pre.map(j=>S.rows[j].nm).join(', ')}ก่อน`:''}`]],
      calcd:tsD({ask:`${th.what}${th.c1} ของ${X} ซึ่งแถวนี้ไม่มี % ให้ใช้ (เป็น ? ทั้งคู่)`,given:[`${th.c1} รวมทุก${th.who} = ${tsT(S.T1)}`,...known.map(j=>`${S.rows[j].nm} = ${tsF2(S.rows[j].y1)}`),...pre.map(j=>`${S.rows[j].nm} = ? (แต่รู้${th.c2} ${tsF2(S.rows[j].y2)} และ ${tsPc(S.rows[j].p)})`)],
        idea:`แถวนี้ไม่มีอัตราการเปลี่ยนแปลงให้ใช้ จึงต้องใช้แถว "รวม": ทุกแถวบวกกันได้ยอดรวม ถ้ารู้ค่าแถวอื่นทั้งหมด เอายอดรวมลบออกก็ได้ค่าที่หายไป`,steps:st,
        short:{name:'วิธีลัดตอนสอบ',formula:`ช่องที่หายไป = รวม − (ผลรวมแถวอื่น)`,given:[]},
        trap:pre.length?`ถ้าลืมหาค่า ? ของ${pre.map(j=>S.rows[j].nm).join(', ')}ก่อน แล้วลบแค่แถวที่เห็น จะได้ ${nf(Math.round(S.T1-sumK))} ซึ่งผิด`:`อย่าใช้ยอดรวม${th.c2} แทน${th.c1} · ต้องลบทุกแถวให้ครบ`,
        check:`บวกทุกแถวรวม ${nf(Math.round(ans))} แล้วต้องได้ประมาณ ${tsT(S.T1)} ✓`})}},
  /* อัตราการเปลี่ยนแปลงของแถวที่ต้องหาปีที่ 1 จากยอดรวมก่อน */
  pT(S,i){const {th}=S,r=S.rows[i],X=tsName(th,r.nm),a=tsVal(S,'y1',i),d=r.y2-a,ans=d/a*100;
    return{stem:`${th.what}ของ${X} มีอัตราการเปลี่ยนแปลงประมาณร้อยละเท่าใด`,...tsChoices(ans,[d/r.y2*100,-ans,(r.y2-r.y1*1.1)/r.y1*100],'pct'),
      steps:[[`${th.c1} ของ${r.nm} ≈ ${nf(a)} (จากยอดรวม) → (${tsF2(r.y2)} − ${nf(a)}) ÷ ${nf(a)} × 100 ≈ ${tsPt(Math.round(ans*10)/10)}`,'ส่วนต่าง ÷ ค่าเดิม × 100']],
      calcd:tsD({ask:`ร้อยละที่${X}เปลี่ยนจาก${th.c1} ไป${th.c2}`,given:[`${th.c2} = ${tsF2(r.y2)}`,`${th.c1} = ? ต้องหาจากแถวรวมก่อน (≈ ${nf(a)} จากข้อก่อนหน้า)`],
        idea:`ต้องรู้ทั้งค่าเก่าและค่าใหม่ ค่าเก่าหาได้จาก รวม − แถวอื่น แล้วจึงคิด % = ส่วนต่าง ÷ ค่าเก่า × 100`,
        steps:[tsSt(`${th.c1} ของ${r.nm} ≈ ${nf(a)}`,'ได้จากยอดรวมลบแถวอื่น (วิธีเดียวกับข้อก่อนหน้า)'),tsSt(`ส่วนต่าง = ${tsF2(r.y2)} − ${nf(a)} = ${nf(d)}`,d>0?'เพิ่มขึ้น':'ลดลง'),
          tsSt(`${nf(d)} ÷ ${nf(a)} × 100 ≈ ${nf(ans)}%`,'เทียบกับค่าเก่า (ฐาน)',`1% ของ ${nf(Math.round(a))} ≈ ${nf(a/100)} → ${nf(Math.abs(d))} ÷ ${nf(a/100)} ≈ ${nf(Math.abs(ans))}`)],
        short:{name:'สูตร',formula:'% เปลี่ยนแปลง = (ใหม่ − เก่า) ÷ เก่า × 100',given:[]},
        trap:`หารด้วยค่าใหม่ ${tsF2(r.y2)} ผิดฐาน ได้ ${tsPt(Math.round(d/r.y2*100))}`,check:`${nf(Math.round(a))} × ${tsMul(Math.round(ans))} ≈ ${nf(Math.round(a)*(1+Math.round(ans)/100))} ใกล้ ${tsF2(r.y2)} ✓`})}},
  /* อัตราการเปลี่ยนแปลงของยอดรวม */
  tp(S){const {th}=S,d=S.T2-S.T1,ans=S.tp,avg=S.rows.reduce((a,r)=>a+r.p,0)/S.rows.length;
    return{stem:`${th.what}รวมทุก${th.who} มีอัตราการเปลี่ยนแปลงประมาณร้อยละเท่าใด`,...tsChoices(ans,[avg,d/S.T2*100,d],'pct1'),
      steps:[[`(${tsT(S.T2)} − ${tsT(S.T1)}) ÷ ${tsT(S.T1)} × 100 = ${nf(d)} ÷ ${tsT(S.T1)} × 100 ≈ ${tsPt(Math.round(ans*10)/10)}`,'ใช้แถวรวม']],
      calcd:tsD({ask:'ยอดรวมทั้งตารางเปลี่ยนไปกี่เปอร์เซ็นต์',given:[`รวม${th.c1} = ${tsT(S.T1)}`,`รวม${th.c2} = ${tsT(S.T2)}`],
        idea:'ใช้แถว "รวม" ตรงๆ เหมือนแถวอื่น ห้ามเอา % ของแต่ละแถวมาเฉลี่ย เพราะแต่ละแถวมีขนาดไม่เท่ากัน',
        steps:[tsSt(`ส่วนต่าง = ${tsT(S.T2)} − ${tsT(S.T1)} = ${nf(d)}`,d>0?'ยอดรวมเพิ่มขึ้น':'ยอดรวมลดลง'),tsSt(`1% ของ ${tsT(S.T1)} = ${nf(S.T1/100)}`,'หาค่า 1% ของฐาน'),
          tsSt(`${nf(d)} ÷ ${nf(S.T1/100)} ≈ ${nf(ans)}`,'นับว่าส่วนต่างมีกี่ 1%',`ตอบ ≈ ${tsPt(Math.round(ans*10)/10)}`)],
        short:{name:'สูตร',formula:'% เปลี่ยนแปลง = (รวมใหม่ − รวมเก่า) ÷ รวมเก่า × 100',given:[]},
        trap:`เฉลี่ย % ของแต่ละแถว ได้ ${tsPt(Math.round(avg*10)/10)} ซึ่งผิด`,check:`${tsT(S.T1)} × ${nf(1+Math.round(ans*10)/1000)} ≈ ${nf(S.T1*(1+Math.round(ans*10)/1000))} ใกล้ ${tsT(S.T2)} ✓`})}},
  /* แถวใดมีค่าปีที่ 2 มากที่สุด (ต้องคิดช่อง ? ก่อน) */
  max2(S){const {th}=S,v=S.rows.map((_,j)=>tsVal(S,'y2',j)),srt=v.slice().sort((a,b)=>b-a),i=v.indexOf(srt[0]);if(srt[0]<srt[1]*1.03)return null;
    const hid=S.rows.map((_,j)=>j).filter(j=>S.how[j]==='y2');
    return{stem:`${th.c2} ${th.who}ใดมี${th.what}มากที่สุด`,...tsNames(S,i),
      steps:[[`${th.c2}: ${S.rows.map((r,j)=>`${r.nm} ${nf(Math.round(v[j]))}`).join(', ')} → มากสุดคือ ${S.rows[i].nm}`,hid.length?'ช่อง ? ต้องคำนวณก่อน':'อ่านจากตาราง']],
      calcd:tsD({ask:`เทียบ${th.c2} ของทุก${th.who} หาค่าที่มากที่สุด`,given:[`ช่อง ? ใน${th.c2}: ${hid.length?hid.map(j=>S.rows[j].nm).join(', '):'ไม่มี'}`],
        idea:`ช่องที่เป็น ? อาจเป็นค่ามากที่สุดก็ได้ จึงต้องประมาณค่าช่อง ? ก่อนแล้วค่อยเทียบ ไม่ต้องคิดละเอียด`,
        steps:[...hid.map(j=>tsSt(`${S.rows[j].nm}: ${tsF2(S.rows[j].y1)} × ${tsMul(S.rows[j].p)} ≈ ${nf(Math.round(v[j]))}`,`${th.c2} = ${th.c1} × ตัวคูณ`)),
          tsSt(`เรียงค่า: ${S.rows.map((r,j)=>[r.nm,v[j]]).sort((a,b)=>b[1]-a[1]).map(x=>`${x[0]} ${nf(Math.round(x[1]))}`).join(' > ')}`,'เทียบทุกแถวรวมช่องที่คำนวณได้',`มากที่สุดคือ ${S.rows[i].nm}`)],
        trap:`อย่าดูแค่ช่องที่มีตัวเลข และอย่าดู % ที่มากที่สุด (% มากไม่ได้แปลว่าค่ามาก)`,check:''})}},
  /* แถวใดเพิ่มขึ้นมากที่สุดเป็นจำนวน */
  inc(S){const {th}=S,d=S.rows.map((r,j)=>tsVal(S,'y2',j)-tsVal(S,'y1',j)),srt=d.slice().sort((a,b)=>b-a),i=d.indexOf(srt[0]);if(srt[0]<=0||srt[0]-srt[1]<2)return null;
    const pmax=S.rows.map((_,j)=>tsVal(S,'p',j)),pi=pmax.indexOf(Math.max(...pmax));
    return{stem:`${th.who}ใดมี${th.what}เพิ่มขึ้นมากที่สุด เมื่อคิดเป็นจำนวน${th.unit} (ไม่ใช่ร้อยละ)`,...tsNames(S,i),
      steps:[[`ส่วนเพิ่ม (${th.c2} − ${th.c1}): ${S.rows.map((r,j)=>`${r.nm} ${d[j]>=0?'+':'−'}${nf(Math.abs(Math.round(d[j]*10)/10))}`).join(', ')}`,'ช่อง ? คำนวณก่อน']],
      calcd:tsD({ask:`${th.who}ที่${th.what}เพิ่มขึ้นเป็นจำนวนมากที่สุด`,given:['ต้องรู้ทั้งสองปีของทุกแถว (ช่อง ? คำนวณก่อน)'],
        idea:`"เพิ่มขึ้นเป็นจำนวน" = ${th.c2} − ${th.c1} ต่างจาก "เพิ่มขึ้นเป็นร้อยละ" ค่าฐานใหญ่แม้ % น้อยก็เพิ่มได้มาก`,
        steps:[tsSt(`หาส่วนเพิ่มทุกแถว`,'ส่วนเพิ่ม = ค่าใหม่ − ค่าเก่า',S.rows.map((r,j)=>`${r.nm}: ${nf(Math.round(tsVal(S,'y2',j)*10)/10)} − ${nf(Math.round(tsVal(S,'y1',j)*10)/10)} = ${nf(Math.round(d[j]*10)/10)}`).join(' · ')),
          tsSt(`มากที่สุดคือ ${S.rows[i].nm} (+${nf(Math.round(d[i]*10)/10)})`,'เทียบส่วนเพิ่ม')],
        trap:pi!==i?`${S.rows[pi].nm}มี % เพิ่มมากสุด แต่ฐานเล็กกว่า จำนวนที่เพิ่มจึงน้อยกว่า`:`อย่าตอบจาก % อย่างเดียว ต้องดูจำนวนจริง`,check:''})}},
  /* สัดส่วนของแถวในยอดรวมปีที่ 2 */
  share2(S,i){const {th}=S,r=S.rows[i],X=tsName(th,r.nm),v=tsVal(S,'y2',i),ans=v/S.T2*100;
    return{stem:`${th.what}${th.c2} ของ${X} คิดเป็นประมาณร้อยละเท่าใดของยอดรวม${th.c2}`,...tsChoices(ans,[v/S.T1*100,tsVal(S,'y1',i)/S.T1*100,100/S.rows.length],'pct1'),
      steps:[[`${nf(Math.round(v*100)/100)} ÷ ${tsT(S.T2)} × 100 ≈ ${nf(Math.round(ans*10)/10)}%`,'ส่วน ÷ ทั้งหมด × 100']],
      calcd:tsD({ask:`${X}เป็นกี่ส่วนในร้อยส่วนของยอดรวม${th.c2}`,given:[`${th.c2} ของ${r.nm} = ${S.how[i]==='y2'?`? (≈ ${tsF2(r.y1)} × ${tsMul(r.p)} = ${nf(v)})`:tsF2(r.y2)}`,`รวม${th.c2} = ${tsT(S.T2)}`],
        idea:'ร้อยละของทั้งหมด = ส่วนที่สนใจ ÷ ทั้งหมด × 100 ต้องใช้ยอดรวมปีเดียวกัน',
        steps:[...(S.how[i]==='y2'?[tsSt(`หา${th.c2} ของ${r.nm}ก่อน: ${tsF2(r.y1)} × ${tsMul(r.p)} ≈ ${nf(v)}`,'ช่องนี้เป็น ?')]:[]),
          tsSt(`1% ของ ${tsT(S.T2)} = ${nf(S.T2/100)}`,'หาค่า 1% ของยอดรวม'),tsSt(`${nf(Math.round(v*100)/100)} ÷ ${nf(S.T2/100)} ≈ ${nf(ans)}`,'นับว่ามีกี่ 1%',`ตอบ ≈ ${nf(Math.round(ans*10)/10)}%`)],
        short:{name:'สูตร',formula:'ร้อยละของทั้งหมด = ส่วน ÷ รวม × 100',given:[]},
        trap:`หารด้วยยอดรวม${th.c1} (${tsT(S.T1)}) ผิดปี ได้ ${nf(Math.round(v/S.T1*1000)/10)}%`,check:`${nf(S.T2/100)} × ${nf(Math.round(ans*10)/10)} ≈ ${nf(S.T2*Math.round(ans*10)/1000)} ใกล้ ${nf(Math.round(v*100)/100)} ✓`})}},
  /* ผลต่างปีที่ 2 ของสองแถว */
  diff2(S,i,j){const {th}=S,a=tsVal(S,'y2',i),b=tsVal(S,'y2',j),hi=a>=b?i:j,lo=a>=b?j:i,ans=Math.abs(a-b),A=S.rows[hi],B=S.rows[lo];
    return{stem:`${th.c2} ${th.what}ของ${tsName(th,A.nm)} มากกว่า${tsName(th,B.nm)} ประมาณกี่${th.unit}`,...tsChoices(ans,[Math.abs(A.y1-B.y1),a+b,Math.abs(A.p-B.p)],'amt'),
      steps:[[`${nf(Math.round(Math.max(a,b)*100)/100)} − ${nf(Math.round(Math.min(a,b)*100)/100)} ≈ ${nf(ans)}`,`ใช้คอลัมน์${th.c2}`]],
      calcd:tsD({ask:`ผลต่างของ${th.c2} ระหว่าง${A.nm}กับ${B.nm}`,given:[`${A.nm} = ${S.how[hi]==='y2'?'? (ต้องคำนวณ)':tsF2(A.y2)}`,`${B.nm} = ${S.how[lo]==='y2'?'? (ต้องคำนวณ)':tsF2(B.y2)}`],
        idea:`มากกว่ากี่หน่วย = ค่ามาก − ค่าน้อย ในปีเดียวกัน`,
        steps:[...[hi,lo].filter(k=>S.how[k]==='y2').map(k=>tsSt(`หา${th.c2} ของ${S.rows[k].nm}: ${tsF2(S.rows[k].y1)} × ${tsMul(S.rows[k].p)} ≈ ${nf(tsVal(S,'y2',k))}`,'ช่องนี้เป็น ?')),
          tsSt(`${nf(Math.round(Math.max(a,b)*100)/100)} − ${nf(Math.round(Math.min(a,b)*100)/100)} = ${nf(ans)}`,'ลบกัน',`ตอบ ≈ ${nf(Math.round(ans))}`)],
        trap:`อย่าใช้คอลัมน์${th.c1} ผิดปี (ได้ ${nf(Math.round(Math.abs(A.y1-B.y1)))})`,check:''})}},
  /* ระดับง่าย: ปีที่ 1 แถวใดน้อยที่สุด */
  min1(S){const {th}=S,v=S.rows.map(r=>r.y1),i=v.indexOf(Math.min(...v));if(v.filter(x=>x<v[i]*1.03).length>1)return null;
    return{stem:`${th.c1} ${th.who}ใดมี${th.what}น้อยที่สุด`,...tsNames(S,i),steps:[[`${th.c1}: ${S.rows.map(r=>`${r.nm} ${tsF2(r.y1)}`).join(', ')} → น้อยสุดคือ ${S.rows[i].nm}`,'อ่านจากตาราง']],
      calcd:tsD({ask:`ค่าที่น้อยที่สุดในคอลัมน์${th.c1}`,idea:'ดูคอลัมน์ที่ถามให้ถูก แล้วไล่เทียบทีละแถว',steps:[tsSt(`เทียบหลักร้อยและหลักสิบก่อน`,'ไม่ต้องดูทศนิยมถ้าหลักหน้าต่างกัน',`น้อยที่สุดคือ ${S.rows[i].nm} (${tsF2(v[i])})`)],trap:`อย่าดูคอลัมน์${th.c2} หรือแถวรวม`})}},
};

/* ---------- 1 ตาราง → 5 ข้อ ตามระดับ ---------- */
function tsSet(lv,no){
  for(let g=0;g<40;g++){
    const S=tsScene(lv);if(!S)continue;
    const m=S.rows.length,ix=shuffle([...Array(m).keys()]),[a,b,c,d]=ix;let plan;
    if(lv<=1){S.how={[a]:'y2',[b]:'p',[c]:'y2'};plan=[['y2',a],['p',b],['y2',c],['diff2',d,b],['min1']]}
    else if(lv===2){S.how={[a]:'y2',[b]:'y1',[c]:'p'};plan=[['y2',a],['y1',b],['p',c],rnd([['tp'],['share2',d]]),['max2']]}
    else if(lv===3){S.how={[a]:'y2',[b]:'y1',[c]:'p',[d]:'y1T'};plan=[['y2',a],['y1',b],['p',c],['y1T',d],rnd([['tp'],['max2'],['share2',a]])]}
    else{S.how={[a]:'y2',[b]:'y1',[d]:'y1T'};plan=[['y1',b],['y1T',d],['pT',d],...shuffle([['inc'],['share2',a],['max2'],['tp']]).slice(0,2)]}
    for(const [k,i] of Object.entries(S.how)){const h={y1T:['y1','p']}[i]||[i];h.forEach(x=>S.hide.add(x+':'+k))}
    if(plan.some(p=>p[0]==='tp'))S.hide.add('tp');
    const viz=tsViz(S,no),out=[];
    for(const [k,...args] of plan){const q=TSQ[k](S,...args);if(!q)break;
      out.push({kind:'mc',stem:`จากตารางที่ ${no} ${q.stem}`,choices:q.choices,answer:q.answer,keepOrder:!!q.keepOrder,steps:q.steps,calcd:q.calcd,viz,topic:'การวิเคราะห์ข้อมูล'})}
    if(out.length===plan.length&&out.every(q=>q.answer>=0&&new Set(q.choices).size===q.choices.length))return out;
  }
  return null;
}
/* ชุดกราฟ/ตารางแบบเดิม (visuals.js genData1) 5 ข้อจากข้อมูลชุดเดียว ไว้สลับให้ไม่จำเจ */
function tsChartSet(lv,no){
  for(let g=0;g<20;g++){
    const sc=genDataSc(lv);if(!sc)continue;const out=[],seen=new Set();
    for(let t=0;t<80&&out.length<5;t++){const q=genData1(lv,sc);if(q&&!seen.has(q.stem)){seen.add(q.stem);out.push(q)}}
    if(out.length===5){sc.viz.title=`ข้อมูลชุดที่ ${no}: ${sc.viz.title}`;return out.map(q=>({...q,stem:q.stem.replace(/^จากข้อมูล /,`จากข้อมูลชุดที่ ${no} `),topic:'การวิเคราะห์ข้อมูล'}))}
  }
  return null;
}
function genTableSets(level,n,onlyTable){
  const lv=Math.min(5,Math.max(1,Math.round(+level||1))),out=[];
  for(let no=1;out.length<n&&no<30;no++){const set=(!onlyTable&&Math.random()<.2&&tsChartSet(lv,no))||tsSet(lv,no);if(set)out.push(...set.slice(0,n-out.length))}
  return out;
}
LOCAL.data=genTableSets;
/* ผูกวิชา "ตาราง" ที่แอดมินเพิ่ม (core.js tableSubj) ซึ่งสร้างไว้ก่อนที่ LOCAL จะมี */
SUBJ.forEach(s=>{if(s.tableAlias)LOCAL[s.id]=(l,n)=>genTableSets(l,n,true)});
