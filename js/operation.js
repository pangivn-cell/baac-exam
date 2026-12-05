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
/* ---------- แบบข้อสอบจริง: ให้ตัวอย่าง 2 บรรทัด (เช่น 3 * 2 = 11, 3 * 8 = 17) แล้วถาม 4 * 9 = ? ----------
   ผู้สอบต้องหากติกาเอง · ตรวจด้วยโค้ดว่าทุกกติกาในชุด OPP ที่ตรงกับตัวอย่าง ให้คำตอบเดียวกันเสมอ (ไม่มีทางตีความได้สองแบบ)
   ถ้าสองบรรทัดยังกำกวม ให้ตัวอย่างบรรทัดที่สามเพิ่ม · ระดับ 4+ มีถามตัวที่หายไป เช่น 5 * ? = 24 */
const OPP=(()=>{const L=[],add=(lv,t,d,f,s)=>L.push({lv,t,d,f,s});
  for(let p=2;p<=5;p++){
    add(1,`${p}a + b`,`นำตัวหน้าคูณ ${p} แล้วบวกตัวหลัง`,(a,b)=>p*a+b,(a,b)=>`${p} × ${a} + ${b}`);
    add(1,`a + ${p}b`,`ตัวหน้าบวกกับตัวหลังคูณ ${p}`,(a,b)=>a+p*b,(a,b)=>`${a} + ${p} × ${b}`);
    add(1,`${p}a − b`,`นำตัวหน้าคูณ ${p} แล้วลบตัวหลัง`,(a,b)=>p*a-b,(a,b)=>`${p} × ${a} − ${b}`);
    add(1,`${p}(a + b)`,`นำสองตัวบวกกัน แล้วคูณ ${p}`,(a,b)=>p*(a+b),(a,b)=>`${p} × (${a} + ${b})`);
    for(let q=2;q<=5;q++)if(q!==p)add(3,`${p}a + ${q}b`,`ตัวหน้าคูณ ${p} บวกตัวหลังคูณ ${q}`,(a,b)=>p*a+q*b,(a,b)=>`${p} × ${a} + ${q} × ${b}`);
  }
  for(let k=1;k<=9;k++){
    add(1,`a × b + ${k}`,`นำสองตัวคูณกัน แล้วบวก ${k}`,(a,b)=>a*b+k,(a,b)=>`${a} × ${b} + ${k}`);
    add(1,`a × b − ${k}`,`นำสองตัวคูณกัน แล้วลบ ${k}`,(a,b)=>a*b-k,(a,b)=>`${a} × ${b} − ${k}`);
    add(1,`a + b + ${k}`,`นำสองตัวบวกกัน แล้วบวก ${k}`,(a,b)=>a+b+k,(a,b)=>`${a} + ${b} + ${k}`);
  }
  add(2,'a² + b','ตัวหน้ายกกำลังสอง แล้วบวกตัวหลัง',(a,b)=>a*a+b,(a,b)=>`${a}² + ${b} = ${a*a} + ${b}`);
  add(2,'a² − b','ตัวหน้ายกกำลังสอง แล้วลบตัวหลัง',(a,b)=>a*a-b,(a,b)=>`${a}² − ${b} = ${a*a} − ${b}`);
  add(2,'a + b²','ตัวหน้าบวกกับตัวหลังยกกำลังสอง',(a,b)=>a+b*b,(a,b)=>`${a} + ${b}² = ${a} + ${b*b}`);
  add(2,'b² − a','ตัวหลังยกกำลังสอง แล้วลบตัวหน้า',(a,b)=>b*b-a,(a,b)=>`${b}² − ${a} = ${b*b} − ${a}`);
  add(2,'a × b + a','นำสองตัวคูณกัน แล้วบวกตัวหน้า',(a,b)=>a*b+a,(a,b)=>`${a} × ${b} + ${a}`);
  add(2,'a × b + b','นำสองตัวคูณกัน แล้วบวกตัวหลัง',(a,b)=>a*b+b,(a,b)=>`${a} × ${b} + ${b}`);
  add(2,'a × b − a','นำสองตัวคูณกัน แล้วลบตัวหน้า',(a,b)=>a*b-a,(a,b)=>`${a} × ${b} − ${a}`);
  add(2,'a × b − b','นำสองตัวคูณกัน แล้วลบตัวหลัง',(a,b)=>a*b-b,(a,b)=>`${a} × ${b} − ${b}`);
  add(3,'a² + b²','ยกกำลังสองทั้งสองตัวแล้วบวกกัน',(a,b)=>a*a+b*b,(a,b)=>`${a}² + ${b}² = ${a*a} + ${b*b}`);
  add(3,'a² − b²','ยกกำลังสองทั้งสองตัวแล้วลบกัน',(a,b)=>a*a-b*b,(a,b)=>`${a}² − ${b}² = ${a*a} − ${b*b}`);
  add(3,'(a + b)²','บวกกันก่อน แล้วยกกำลังสอง',(a,b)=>(a+b)**2,(a,b)=>`(${a} + ${b})² = ${a+b}²`);
  add(3,'(a − b)²','ลบกันก่อน แล้วยกกำลังสอง',(a,b)=>(a-b)**2,(a,b)=>`(${a} − ${b})² = ${a-b}²`);
  add(3,'a × b + a + b','นำสองตัวคูณกัน แล้วบวกทั้งสองตัวเพิ่ม',(a,b)=>a*b+a+b,(a,b)=>`${a} × ${b} + ${a} + ${b}`);
  add(3,'a × b − (a + b)','นำสองตัวคูณกัน แล้วลบผลบวกของสองตัว',(a,b)=>a*b-a-b,(a,b)=>`${a} × ${b} − (${a} + ${b})`);
  add(3,'a × (a + b)','ตัวหน้าคูณกับผลบวกของสองตัว',(a,b)=>a*(a+b),(a,b)=>`${a} × (${a} + ${b}) = ${a} × ${a+b}`);
  add(3,'2 × a × b','นำสองตัวคูณกัน แล้วคูณ 2',(a,b)=>2*a*b,(a,b)=>`2 × ${a} × ${b}`);
  return L})();
/* กติกาที่ตรงกับทุกบรรทัดตัวอย่าง (ค้นทั้งชุด ไม่ใช่แค่ระดับนี้ เพราะผู้สอบอาจคิดกติกาไหนก็ได้) */
/* ชุดตรวจความกำกวม: กติกาที่ผู้สอบอาจคิดได้ รวมแบบมีค่าคงที่บวก/ลบ (เช่น 2a + b − 3, a × b + a − 4) */
const OPPX=(()=>{const F=OPP.map(r=>r.f);
  for(let k=-9;k<=9;k++){if(!k)continue;
    for(let p=0;p<=5;p++)for(let q=0;q<=5;q++)if(p+q&&(p<2||q<2))F.push((a,b)=>p*a+q*b+k);
    for(let p=-1;p<=1;p++)for(let q=-1;q<=1;q++)F.push((a,b)=>a*b+p*a+q*b+k);
    F.push((a,b)=>a*a+b+k,(a,b)=>a*a-b+k,(a,b)=>a+b*b+k,(a,b)=>b*b-a+k,(a,b)=>a*a+b*b+k,(a,b)=>a*a-b*b+k,(a,b)=>(a+b)**2+k,(a,b)=>(a-b)**2+k,(a,b)=>2*a*b+k,(a,b)=>a*(a+b)+k,(a,b)=>a*a+k,(a,b)=>b*b+k)}
  for(let p=0;p<=5;p++)for(let q=0;q<=5;q++)if(p+q)F.push((a,b)=>p*a+q*b);
  for(let p=-1;p<=1;p++)for(let q=-1;q<=1;q++)F.push((a,b)=>a*b+p*a+q*b);
  F.push((a,b)=>a*a,(a,b)=>b*b,(a,b)=>a*a*b,(a,b)=>a*b*b);
  return F.map(f=>({f}))})();
const oppFit=ex=>OPPX.filter(r=>ex.every(([a,b,v])=>r.f(a,b)===v));
function genOperPat(lv){
  /* เลือกระดับกติกาก่อน (กติกาเชิงเส้นมีหลายค่าพารามิเตอร์ ถ้าสุ่มจากทั้งชุดจะออกแต่แบบง่าย) */
  const tier=lv<=1?1:lv===2?rnd([1,2,2]):rnd([1,2,3,3]),pool=OPP.filter(r=>r.lv===tier);
  const hi=lv<=1?9:lv<=3?9:12,miss=lv>=4&&Math.random()<.35;
  for(let tries=0;tries<200;tries++){
    const r=rnd(pool),pair=()=>[ri(1,hi),ri(1,hi)];
    const ex=[];for(let i=0;i<3;i++){let [a,b]=pair();if(i===1&&Math.random()<.25)a=ex[0][0];ex.push([a,b,r.f(a,b)])}
    let [x,y]=pair();
    if(ex.some(e=>e[2]<0||e[2]>400))continue;
    if(ex.some((e,i)=>ex.some((g,j)=>j<i&&g[0]===e[0]&&g[1]===e[1]))||ex.some(e=>e[0]===x&&e[1]===y))continue;
    const ans=r.f(x,y);if(ans<0||ans>400)continue;
    /* ใช้ 2 บรรทัดถ้าพอ ไม่พอค่อยเพิ่มเป็น 3 */
    let use=null;
    for(const k of[2,3]){const fit=oppFit(ex.slice(0,k));
      const ok=miss?fit.every(f=>{const s=[];for(let m=1;m<=20;m++)if(f.f(x,m)===ans)s.push(m);return s.length===1&&s[0]===y}):new Set(fit.map(f=>f.f(x,y))).size===1;
      if(ok){use=k;break}}
    if(!use)continue;
    const E=ex.slice(0,use);
    /* ตัวลวง: กติกาที่ตรงแค่บรรทัดแรก (ลืมตรวจบรรทัดอื่น) · คูณ/บวกตรงๆ */
    const half=OPP.filter(f=>f.f(E[0][0],E[0][1])===E[0][2]&&!E.every(([a,b,v])=>f.f(a,b)===v));
    const hv=miss?null:half.map(f=>f.f(x,y)).find(v=>v!==ans&&v>=0);
    const hr=hv!=null?half.find(f=>f.f(x,y)===hv):null;
    const ask=miss?`${x} * ? = ${ans}`:`${x} * ${y} = ?`;
    const stem=`${E.map(([a,b,v])=>`${a} * ${b} = ${v}`).join('\n')}\n${ask}`;
    const [a0,b0,v0]=E[0];
    const base=`บรรทัดแรก ${a0} * ${b0} = ${v0}: ลองคิดพื้นฐานก่อน ${a0} + ${b0} = ${a0+b0}, ${a0} × ${b0} = ${a0*b0}, ${a0}² = ${a0*a0}, ${b0}² = ${b0*b0}`;
    const steps=[
      [base,(()=>{const c=[[`${a0} + ${b0}`,a0+b0],[`${a0} × ${b0}`,a0*b0],[`${a0}²`,a0*a0],[`${b0}²`,b0*b0]].sort((x,y)=>Math.abs(x[1]-v0)-Math.abs(y[1]-v0))[0],d=v0-c[1];
        return `${c[0]} = ${c[1]} ใกล้ ${v0} ที่สุด${d?` ขาด/เกินอยู่ ${d>0?'+':'−'}${Math.abs(d)} แล้วดูว่า ${Math.abs(d)} เกี่ยวกับ ${a0} หรือ ${b0} หรือเป็นค่าคงที่`:' พอดี'} · ถ้าไม่มีค่าไหนใกล้ ลองคูณตัวหน้าหรือตัวหลังด้วย 2, 3, 4 ก่อน`})()],
      [`จะได้กติกา a * b = ${r.t} (${r.d})`,`a คือตัวหน้า b คือตัวหลังเครื่องหมาย *`],
      ...E.map(([a,b,v],i)=>[`ตรวจบรรทัดที่ ${i+1}: ${r.s(a,b)} = ${v} ✓`,i?'ต้องตรงทุกบรรทัด ถ้าตรงแค่บรรทัดแรกยังเชื่อไม่ได้':'ตรงกับโจทย์']),
      miss?[`แทนค่า: ${r.t.replace(/a/g,String(x)).replace(/b/g,'m')} = ${ans} → ลองค่า m ทีละตัว (หรือแก้สมการ) ได้ m = ${y}`,`ตรวจ: ${r.s(x,y)} = ${ans} ✓`]
          :[`แทนค่าโจทย์: ${x} * ${y} = ${r.s(x,y)} = ${ans}`,'ใช้กติกาเดียวกันกับตัวอย่าง'],
      hr?[`ระวังตัวลวง ${hv}: เกิดจากใช้กติกา ${hr.t} ซึ่งตรงแค่บรรทัดแรก`,'ต้องตรวจกติกากับทุกบรรทัดก่อนตอบ']:null,
    ].filter(Boolean);
    const traps=miss?[y+1,y-1,y+2,ans-x,Math.round(ans/x)]:[hv,x*y,x+y,ans+x,ans-y,ans+1];
    const q=opMC(stem,miss?y:ans,traps.filter(v=>v!=null&&v>=0),steps);return q;
  }
  return null;
}
function genOper1(level){
  const lv=Math.max(1,Math.min(5,level||1)),[S,T]=shuffle(OP_SYM.slice()).slice(0,2);
  /* ส่วนใหญ่เป็นแบบข้อสอบจริง (หากติกาจากตัวอย่าง) ที่เหลือเป็นแบบกำหนดกติกาให้ */
  if(Math.random()<.8){const q=genOperPat(lv);if(q)return q}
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
