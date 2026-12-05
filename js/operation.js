/* ---------- โอเปอเรชั่น (Operation): กำหนดเครื่องหมายใหม่ แล้วคำนวณตามกติกา ----------
   ระดับ 1 กติกาเชิงเส้น ถามค่าเดียว · 2 มีกำลังสอง/คูณกัน · 3 ซ้อนสองชั้น (x★y)★z · 4 สองเครื่องหมาย หรือหาค่าที่หายไป
   5 กติกามีเงื่อนไข (ถ้า a > b ...) ซ้อนหลายชั้น · เฉลยคำนวณด้วยโค้ด ตัวลวงมาจากวิธีคิดผิดที่พบบ่อย */
const OP_SYM=['★','◆','▲','●','⊕','⊗','#','@','◎','■'];
/* กติกา: t = ข้อความ (ใช้ a b), f = ฟังก์ชัน, s = แทนค่าให้ดูเป็นขั้น, sym = สลับ a b แล้วได้ค่าเท่าเดิมไหม */
function opRule(level){
  const p=ri(2,5),q=ri(2,4),k=ri(1,9);
  const lin=[
    {t:`${p}a + b`,f:(a,b)=>p*a+b,s:(a,b)=>`${p}(${a}) + ${b}`},
    {t:`a + ${q}b`,f:(a,b)=>a+q*b,s:(a,b)=>`${a} + ${q}(${b})`},
    {t:`${p}a − b`,f:(a,b)=>p*a-b,s:(a,b)=>`${p}(${a}) − ${b}`},
    {t:`a × b + ${k}`,f:(a,b)=>a*b+k,s:(a,b)=>`${a} × ${b} + ${k}`,sym:true},
    {t:`a + b − ${k}`,f:(a,b)=>a+b-k,s:(a,b)=>`${a} + ${b} − ${k}`,sym:true},
    {t:`${p}a + ${q}b`,f:(a,b)=>p*a+q*b,s:(a,b)=>`${p}(${a}) + ${q}(${b})`},
  ];
  const quad=[
    {t:`a² − b`,f:(a,b)=>a*a-b,s:(a,b)=>`${a}² − ${b} = ${a*a} − ${b}`},
    {t:`a² + b²`,f:(a,b)=>a*a+b*b,s:(a,b)=>`${a}² + ${b}² = ${a*a} + ${b*b}`,sym:true},
    {t:`ab − a`,f:(a,b)=>a*b-a,s:(a,b)=>`(${a})(${b}) − ${a}`},
    {t:`(a + b)²`,f:(a,b)=>(a+b)**2,s:(a,b)=>`(${a} + ${b})² = ${a+b}²`,sym:true},
    {t:`a² − b²`,f:(a,b)=>a*a-b*b,s:(a,b)=>`${a}² − ${b}² = ${a*a} − ${b*b}`},
    {t:`ab + a + b`,f:(a,b)=>a*b+a+b,s:(a,b)=>`(${a})(${b}) + ${a} + ${b}`,sym:true},
    {t:`${p}a − b²`,f:(a,b)=>p*a-b*b,s:(a,b)=>`${p}(${a}) − ${b}² = ${p*a} − ${b*b}`},
  ];
  return rnd(level<=1?lin:level===2?quad:[...lin,...quad,...quad]);
}
const opDef=(S,r)=>`กำหนดให้ a ${S} b = ${r.t}`;
const opGo=(S,r,a,b)=>`${a} ${S} ${b} = ${r.s(a,b)} = ${r.f(a,b)}`;
/* ตัวเลือก: สุ่มก่อนว่าคำตอบจะเป็นค่าที่เท่าไร (น้อยสุด…มากสุด เท่ากันทุกตำแหน่ง) แล้วเลือกตัวลวงจากวิธีคิดผิดที่เข้าตำแหน่งนั้น
   ตัวลวงที่ใช้ไม่ได้ ตัดขั้น "ระวังตัวลวง" ของมันออกจากเฉลยด้วย · ที่เหลือเติมด้วยค่าใกล้ๆ ฝั่งที่ต้องการ */
function opMC(stem,ans,traps,steps){
  const t=ri(0,3),tr=[...new Set(traps.filter(x=>x!=null&&isFinite(x)&&x!==ans))],use=[];let lo=0,hi=0;
  for(const x of tr){if(use.length>=3)break;if(x<ans&&lo<t){use.push(x);lo++}else if(x>ans&&hi<3-t){use.push(x);hi++}}
  const d=Math.max(1,Math.round(Math.abs(ans)*rnd([.05,.1,.15]))),have=new Set([ans,...use]);
  for(let i=1;lo<t;i++){const v=ans-i*d;if(!have.has(v)){have.add(v);use.push(v);lo++}}
  for(let i=1;hi<3-t;i++){const v=ans+i*d;if(!have.has(v)){have.add(v);use.push(v);hi++}}
  const gone=tr.filter(x=>!use.includes(x));
  const st=steps.filter(x=>!gone.some(v=>String(x[0]).includes(`ตัวลวง ${v}:`)));
  const choices=shuffle([ans,...use].map(nf));return{kind:'mc',stem,choices,answer:choices.indexOf(nf(ans)),steps:st,numBal:true};
}
function genOper1(level){
  const lv=Math.max(1,Math.min(5,level||1)),[S,T]=shuffle(OP_SYM.slice()).slice(0,2);
  const kind=lv<=2?'one':lv===3?rnd(['nest','nest','one']):lv===4?rnd(['two','find','nest']):rnd(['cond','two','find','nest']);
  if(kind==='one'){
    const r=opRule(lv);let x=ri(2,lv<=1?9:7),y=ri(1,lv<=1?9:6);if(x===y)x++;
    const ans=r.f(x,y),sw=r.sym?null:r.f(y,x);
    return opMC(`${opDef(S,r)}\n${x} ${S} ${y} มีค่าเท่าใด`,ans,[sw,ans+x,ans-y,ans+1,ans-2],[
      [`แทน a = ${x} (ตัวหน้า) และ b = ${y} (ตัวหลัง) ลงในกติกา ${r.t}`,'a คือตัวหน้าเครื่องหมาย b คือตัวหลังเสมอ'],
      [opGo(S,r,x,y),'คำนวณตามลำดับ: ยกกำลัง → คูณ/หาร → บวก/ลบ'],
      sw!=null&&sw!==ans?[`ระวังตัวลวง ${sw}: เกิดจากสลับ a กับ b (แทน a = ${y}, b = ${x})`,'เครื่องหมายที่กำหนดเองส่วนใหญ่สลับข้างแล้วค่าไม่เท่าเดิม']:null].filter(Boolean));
  }
  if(kind==='nest'){
    const r=opRule(lv>=4?3:2);let x=ri(1,5),y=ri(1,4),z=ri(1,4);
    const in1=r.f(x,y),ans=r.f(in1,z),inR=r.f(y,z),wrong=r.f(x,inR);
    if(Math.abs(ans)>5000)return null;
    return opMC(`${opDef(S,r)}\n(${x} ${S} ${y}) ${S} ${z} มีค่าเท่าใด`,ans,[wrong,in1,ans+z,ans-1,ans+2],[
      [`ทำในวงเล็บก่อน: ${opGo(S,r,x,y)}`,'วงเล็บต้องทำก่อนเสมอ'],
      [`นำผลลัพธ์เป็น a ตัวใหม่: ${opGo(S,r,in1,z)}`,`ได้ ${in1} จากขั้นแรก ไปแทนเป็นตัวหน้า`],
      wrong!==ans?[`ระวังตัวลวง ${wrong}: เกิดจากทำ ${y} ${S} ${z} ก่อน (ผิดลำดับวงเล็บ)`,'ต้องทำในวงเล็บที่โจทย์กำหนด ไม่ใช่จากขวาไปซ้าย']:null,
      in1!==ans?[`ระวังตัวลวง ${in1}: เป็นแค่ผลในวงเล็บ ยังทำไม่ครบ`,'โจทย์ซ้อนสองชั้น ต้องคำนวณสองรอบ']:null].filter(Boolean));
  }
  if(kind==='two'){
    const r1=opRule(1),r2=opRule(2);let x=ri(1,6),y=ri(1,5),z=ri(1,4);
    const in1=r1.f(x,y),ans=r2.f(in1,z),mix=r1.f(in1,z);
    if(Math.abs(ans)>5000)return null;
    return opMC(`${opDef(S,r1)}\nและ a ${T} b = ${r2.t}\n(${x} ${S} ${y}) ${T} ${z} มีค่าเท่าใด`,ans,[mix,in1,r2.f(z,in1),ans+1,ans-3],[
      [`ในวงเล็บใช้ ${S}: ${opGo(S,r1,x,y)}`,`${S} ใช้กติกา ${r1.t}`],
      [`ด้านนอกใช้ ${T}: ${opGo(T,r2,in1,z)}`,`${T} ใช้กติกา ${r2.t}`],
      mix!==ans?[`ระวังตัวลวง ${mix}: เกิดจากใช้กติกาของ ${S} ทั้งสองขั้น`,'ดูให้ดีว่าแต่ละขั้นเป็นเครื่องหมายไหน']:null].filter(Boolean));
  }
  if(kind==='find'){
    /* หาค่าที่หายไป: กติกาเชิงเส้นใน b แก้สมการได้ตรงๆ */
    const p=ri(2,5),q=ri(2,4),x=ri(2,8),b=ri(2,9);
    const r=rnd([{t:`${p}a + b`,f:(a,b)=>p*a+b,c:1,k:a=>p*a},{t:`a + ${q}b`,f:(a,b)=>a+q*b,c:q,k:a=>a},{t:`${p}a + ${q}b`,f:(a,b)=>p*a+q*b,c:q,k:a=>p*a}]);
    const R=r.f(x,b),rest=R-r.k(x);
    return opMC(`${opDef(S,r)}\nถ้า ${x} ${S} m = ${R} แล้ว m มีค่าเท่าใด`,b,[rest,R-x,b+1,b-1,Math.round((R+r.k(x))/r.c)],[
      [`แทน a = ${x}, b = m: ${r.t.replace(/a/g,`(${x})`).replace(/b/g,'m')} = ${R}`,'เขียนเป็นสมการก่อน'],
      [`${r.k(x)} + ${r.c===1?'':r.c}m = ${R} → ${r.c===1?'':r.c}m = ${R} − ${r.k(x)} = ${rest}`,'ย้ายค่าคงที่ไปอีกข้าง'],
      r.c>1?[`m = ${rest} ÷ ${r.c} = ${b}`,`ระวังตัวลวง ${rest}: ลืมหารด้วย ${r.c}`]:null,
      [`ตรวจ: ${x} ${S} ${b} = ${R} ✓`,'แทนคำตอบกลับต้องได้ตามโจทย์']].filter(Boolean));
  }
  /* cond: กติกามีเงื่อนไข */
  const p=ri(2,4),k=ri(1,5);
  const f=(a,b)=>a>b?a-b+k:a*b-p,txt=`a − b + ${k} ถ้า a > b และ a × b − ${p} ถ้า a ≤ b`;
  let x=ri(2,8),y=ri(2,8),z=ri(1,7);if(x===y)y++;
  const in1=f(x,y),ans=f(in1,z),other=(a,b)=>a>b?a*b-p:a-b+k,wrong=other(in1,z);
  const say=(a,b)=>a>b?`${a} > ${b} ใช้ a − b + ${k}: ${a} − ${b} + ${k} = ${f(a,b)}`:`${a} ≤ ${b} ใช้ a × b − ${p}: ${a} × ${b} − ${p} = ${f(a,b)}`;
  if(Math.abs(ans)>5000)return null;
  return opMC(`กำหนดให้ a ${S} b = ${txt}\n(${x} ${S} ${y}) ${S} ${z} มีค่าเท่าใด`,ans,[wrong,in1,f(x,f(y,z)),ans+1,ans-2],[
    [`ในวงเล็บ: ${say(x,y)}`,'เทียบ a กับ b ก่อนทุกครั้งว่าเข้าเงื่อนไขไหน'],
    [`ด้านนอก: ${say(in1,z)}`,`ผลในวงเล็บ (${in1}) เป็น a ตัวใหม่ แล้วเทียบกับ ${z} ใหม่`],
    wrong!==ans?[`ระวังตัวลวง ${wrong}: เกิดจากใช้เงื่อนไขผิดข้อในขั้นที่สอง`,'ห้ามใช้เงื่อนไขเดิมต่อโดยไม่เทียบใหม่']:null].filter(Boolean));
}
LOCAL.oper=(l,n)=>many(()=>genOper1(l),n);
