/* figseq.js — อนุกรมรูปภาพที่ระบบวาดเอง (ต่อจาก generators.js / spatial2.js) แทนการตัดรูปจากเอกสาร
   แบบที่พบบ่อยในข้อสอบจริง: วงกลม 8 ช่องที่ลวดลายเลื่อน · รูปในกรอบหมุนทีละ 90° · รูปเลื่อนในตาราง 3×3 · จำนวนเส้น/จุดเพิ่มตามกฎ
   ทุกรูปมาจากค่าตัวเลขของแต่ละองค์ประกอบ คำตอบจึงคำนวณได้แน่นอน */

/* ตัวกลาง: els = [{v:i=>ค่าในรูปที่ i, alts:[ค่าลวง], rule:'กฎ', say:v=>'คำบรรยาย'}] · รูปที่ 0–3 ให้ดู รูปที่ 4 คือคำตอบ */
function figSeqQ(level,els,draw,stem,ok){
  const st=i=>els.map(e=>e.v(i)),ans=st(4),key=s=>s.join(','),alts=[];
  els.forEach((e,j)=>{for(const v of e.alts){const s=ans.slice();s[j]=v;alts.push(s)}});
  if(level<=2&&els.length>1)for(let g=0;g<4;g++){const s=ans.slice();els.forEach((e,j)=>{if(Math.random()<.6)s[j]=rnd(e.alts)});alts.push(s)}
  const seen=new Set([key(ans)]),dist=[];
  for(const s of shuffle(alts)){const k=key(s);if(!seen.has(k)&&(!ok||ok(s))&&dist.length<3){seen.add(k);dist.push(s)}}
  if(dist.length<3)return null;
  for(let i=0;i<5;i++)if(ok&&!ok(st(i)))return null;
  const say=s=>els.map((e,j)=>e.say(s[j])).filter(Boolean).join(' · ');
  const opt=s=>({svg:draw(s),txt:say(s)});
  return mkPicMC(stem||'รูปใดควรเป็นรูปถัดไปของอนุกรมนี้',seqRow([0,1,2,3].map(i=>draw(st(i))).concat(frameSVG(null,true))),[opt(ans),...dist.map(opt)],
    o=>[...els.map(e=>[e.rule,'ดูองค์ประกอบนี้ในรูปที่ติดกัน']),[`รูปถัดไปจึงเป็น ${say(ans)} ตรงกับตัวเลือก ${TH[o.findIndex(x=>x.ok)]}`,'ใช้กฎทุกข้อพร้อมกัน']],
    `อนุกรม 4 รูป: ${[0,1,2,3].map(i=>say(st(i))).join(' | ')} | ?`);
}
const fsDir=v=>v>0?'ตามเข็มนาฬิกา':'ทวนเข็มนาฬิกา';
/* องค์ประกอบที่เดินวนรอบ n ตำแหน่ง ก้าวละ d (หรือก้าวเพิ่มขึ้น 1,2,3,4 เมื่อ grow) */
function fsCyc(n,d,grow){const v0=ri(0,n-1),v=i=>md(v0+(grow?Math.sign(d)*i*(i+1)/2:d*i),n);
  return {v,alts:[v(3),v(5),md(v(4)+1,n),md(v(4)-1,n),md(v(4)+Math.floor(n/2),n),md(v0-(v(4)-v0),n)]}}
const fsStep=(d,grow,unit)=>grow?`ครั้งละ 1, 2, 3, 4 ${unit} (ก้าวเพิ่มขึ้นทีละ 1)`:`ครั้งละ ${Math.abs(d)} ${unit}`;

/* 1) วงกลม 8 ช่อง: ช่องแรเงา จุดดำ และวงกลมเล็ก เดินรอบวงคนละจังหวะ */
const WH_R=28,whA=i=>(-90+45*i)*Math.PI/180,whP=(r,a)=>[32+r*Math.cos(a),32+r*Math.sin(a)];
function wheelSVG([sh,dt,rg]){
  const [x0,y0]=whP(WH_R,whA(sh)),[x1,y1]=whP(WH_R,whA(sh+1));
  let b=`<path class="shade" d="M32 32L${f1(x0)} ${f1(y0)}A${WH_R} ${WH_R} 0 0 1 ${f1(x1)} ${f1(y1)}Z"/>`;
  b+=`<circle class="s ln" cx="32" cy="32" r="${WH_R}"/>`;
  for(let i=0;i<4;i++){const [a,c]=whP(WH_R,whA(i)),[e,f]=whP(WH_R,whA(i+4));b+=`<path class="s ln" d="M${f1(a)} ${f1(c)}L${f1(e)} ${f1(f)}"/>`}
  if(dt!=null){const [x,y]=whP(20,whA(dt+.5));b+=`<circle class="ink" cx="${f1(x)}" cy="${f1(y)}" r="3.6"/>`}
  if(rg!=null){const [x,y]=whP(11,whA(rg+.5));b+=`<circle class="s ln" cx="${f1(x)}" cy="${f1(y)}" r="2.8"/>`}
  return svgBox(64,64,b,'วงกลมแบ่ง 8 ช่อง');
}
function genWheel(level){
  const steps=level<=1?[1,-1]:level<=3?[1,-1,2,-2]:[1,-1,2,-2,3,-3];
  const nEl=level<=1?ri(1,2):level<=2?2:3,grow=level===5&&Math.random()<.5;
  const names=['ช่องแรเงา','จุดดำ','วงกลมเล็ก'],units=['ช่อง','ช่อง','ช่อง'],els=[];
  const sayF=[v=>`แรเงาช่องที่ ${v+1}`,v=>v==null?'':`จุดดำในช่องที่ ${v+1}`,v=>v==null?'':`วงกลมเล็กในช่องที่ ${v+1}`];
  for(let j=0;j<nEl;j++){const d=rnd(steps),g=grow&&j===0,c=fsCyc(8,d,g);
    els.push({...c,rule:`${names[j]}เลื่อน${fsDir(d)} ${fsStep(d,g,units[j])} (วงกลมมี 8 ช่อง เดินครบรอบแล้ววนต่อ)`,say:sayF[j]})}
  return figSeqQ(level,els,s=>wheelSVG([s[0],s[1]??null,s[2]??null]),'รูปใดควรเป็นรูปถัดไปของอนุกรมนี้ (ช่องนับตามเข็มนาฬิกาเริ่มจากช่องขวาของแนวบน)');
}

/* 2) รูปในกรอบหมุนทีละ 90° (ตัวลวงมีภาพกลับด้าน) และสามเหลี่ยมที่มุมกรอบเลื่อน */
function frameRotSVG([r,c,f]){
  const tr=`translate(32 32) rotate(${90*r}) scale(${f?-1:1} 1) translate(-32 -32)`;
  let b=`<rect class="s ln" x="3" y="3" width="58" height="58"/>`;
  b+=`<g transform="${tr}"><path class="sym" d="M24 46V18H42M24 31H37"/><circle class="ink" cx="42" cy="46" r="3.4"/></g>`;
  if(c!=null){const T=[[[3,3],[17,3],[3,17]],[[61,3],[47,3],[61,17]],[[61,61],[47,61],[61,47]],[[3,61],[17,61],[3,47]]][c];b+=poly(T,'ink')}
  return svgBox(64,64,b,'รูปในกรอบสี่เหลี่ยม');
}
const FR_CN=['ซ้ายบน','ขวาบน','ขวาล่าง','ซ้ายล่าง'];
function genFrameRot(level){
  const dr=rnd(level<=2?[1,-1]:[1,-1,2]),rot=fsCyc(4,dr,false),els=[];
  els.push({...rot,alts:[...new Set([...rot.alts])],rule:`รูปในกรอบหมุน${fsDir(dr)} ครั้งละ ${90*Math.abs(dr)}°${dr===2?' (กลับหัวสลับไปมา)':''}`,say:v=>`รูปหมุน ${90*v}° จากรูปแรก`});
  if(level>=2){const dc=rnd([1,-1]),c=fsCyc(4,dc,false);els.push({...c,rule:`สามเหลี่ยมที่มุมกรอบเลื่อน${fsDir(dc)} ครั้งละ 1 มุม`,say:v=>`สามเหลี่ยมมุม${FR_CN[v]}`})}
  els.push({v:()=>0,alts:[1],rule:'รูปแค่หมุน ไม่ได้พลิก ตัวเลือกที่เป็นภาพกลับด้าน (ภาพในกระจก) จึงผิด',say:v=>v?'ภาพกลับด้าน':''});
  /* ค่า "หมุน" ของรูปตั้งต้นต้องเป็น 0 ในคำบรรยาย: เลื่อนค่าทั้งหมดให้รูปแรกเป็น 0 */
  const r0=els[0].v(0),base=els[0].v;els[0].v=i=>md(base(i)-r0,4);els[0].alts=els[0].alts.map(v=>md(v-r0,4));
  return figSeqQ(level,els,s=>frameRotSVG(level>=2?s:[s[0],null,s[1]]));
}

/* 3) รูปเลื่อนในตาราง 3×3 ตามลำดับการอ่าน (ซ้าย→ขวา บน→ล่าง สุดตารางวนกลับช่องแรก) */
const MV_SH=[['วงกลมดำ',(x,y)=>`<circle class="ink" cx="${x}" cy="${y}" r="6"/>`],['สามเหลี่ยม',(x,y)=>poly([[x,y-7],[x+7,y+6],[x-7,y+6]],'s fl')],['สี่เหลี่ยมโปร่ง',(x,y)=>`<rect class="s ln" x="${x-6}" y="${y-6}" width="12" height="12"/>`]];
function moveSVG(ps){
  let b='';for(let i=1;i<3;i++)b+=`<path class="gr" d="M${4+i*19} 4V61M4 ${4+i*19}H61"/>`;
  b+=`<rect class="s ln" x="4" y="4" width="57" height="57"/>`;
  ps.forEach((p,j)=>{b+=MV_SH[j][1](13.5+(p%3)*19,13.5+Math.floor(p/3)*19)});
  return svgBox(65,65,b,'ตาราง 3×3');
}
function genMove(level){
  const n=level<=1?1:level<=2?2:3,steps=level<=1?[1,-1]:level<=3?[1,-1,2,3]:[1,-1,2,-2,3,4],els=[];
  for(let j=0;j<n;j++){const d=rnd(steps),c=fsCyc(9,d,false);
    els.push({...c,rule:`${MV_SH[j][0]}เลื่อน${d>0?'ไปข้างหน้า':'ถอยหลัง'}ทีละ ${Math.abs(d)} ช่องตามลำดับการอ่าน (ซ้าย→ขวา บน→ล่าง สุดตารางวนกลับ)`,say:v=>`${MV_SH[j][0]}แถว ${Math.floor(v/3)+1} หลัก ${v%3+1}`})}
  return figSeqQ(level,els,moveSVG,'รูปใดควรเป็นรูปถัดไปของอนุกรมนี้',s=>new Set(s).size===s.length);
}

/* 4) นับจำนวน: เส้นในกรอบเพิ่ม/ลดตามกฎ และจุดด้านล่างเปลี่ยนตามกฎของตัวเอง */
function countSVG([nl,nd]){
  let b=`<rect class="s ln" x="3" y="3" width="58" height="58"/>`;const top=nd!=null?40:56;
  for(let i=1;i<=nl;i++){const x=3+58*i/(nl+1);b+=`<path class="s ln" d="M${f1(x)} 9V${top}"/>`}
  if(nd!=null)for(let i=1;i<=nd;i++)b+=`<circle class="ink" cx="${f1(3+58*i/(nd+1))}" cy="50" r="2.8"/>`;
  return svgBox(64,64,b,'รูปมีเส้นและจุด');
}
function genCountFig(level){
  const grow=level>=4&&Math.random()<.5,d=grow?1:rnd(level<=2?[1,2]:[1,2,-1,3]);
  const n0=grow?1:d>0?ri(1,3):ri(6,9),L=i=>grow?n0+i*(i+1)/2:n0+d*i;
  if(L(4)<1||L(4)>12||L(5)<1)return null;
  const els=[{v:L,alts:[L(3),L(5),L(4)+1,L(4)-1,L(4)+2].filter(v=>v>=1&&v<=13),rule:grow?`จำนวนเส้นเพิ่มขึ้น 1, 2, 3, 4 (เพิ่มทีละมากขึ้น 1): ${[0,1,2,3,4].map(L).join(', ')}`:`จำนวนเส้น${d>0?'เพิ่ม':'ลด'}ทีละ ${Math.abs(d)}: ${[0,1,2,3,4].map(L).join(', ')}`,say:v=>`เส้น ${v} เส้น`}];
  if(level>=2){const alt=Math.random()<.5,e=rnd([1,-1]),m0=alt?ri(1,2):e>0?1:6,a2=ri(2,4),D=i=>alt?(i%2?a2:m0):m0+e*i;
    if(alt&&a2===m0)return null;
    els.push({v:D,alts:[D(3),D(4)+1,D(4)-1,D(4)+2].filter(v=>v>=1&&v<=7),rule:alt?`จำนวนจุดสลับไปมา ${m0}, ${a2}, ${m0}, ${a2} → รูปที่ 5 มี ${D(4)} จุด`:`จำนวนจุด${e>0?'เพิ่ม':'ลด'}ทีละ 1: ${[0,1,2,3,4].map(D).join(', ')}`,say:v=>`จุด ${v} จุด`})}
  return figSeqQ(level,els,s=>countSVG([s[0],s[1]??null]));
}
/* 5) ภาพซ่อน: หาข้อที่มีรูปที่กำหนดซ่อนอยู่ (รูปร่าง ขนาด ทิศทางเดียวกัน)
   รูปทุกรูปเป็นเส้นบนตารางจุด (แนวนอน ตั้ง ทแยงสองทาง) จึงตรวจด้วยโค้ดได้ว่ารูปที่กำหนดอยู่ในข้อใดบ้าง:
   ข้อถูกต้องมีครบทุกเส้นที่ตำแหน่งหนึ่ง ข้อลวงต้องไม่มีที่ตำแหน่งใดเลย (ข้อลวงซ่อนรูปที่หมุน/พลิก/ต่างไป 1 เส้นไว้แทน) */
const HD_DIR=[[1,0],[0,1],[1,1],[1,-1],[-1,0],[0,-1],[-1,-1],[-1,1]];
const hdKey=(a,b)=>{const [p,q]=a[0]<b[0]||(a[0]===b[0]&&a[1]<b[1])?[a,b]:[b,a];return p.join(',')+'>'+q.join(',')};
const hdPts=k=>k.split('>').map(t=>t.split(',').map(Number));
function hdNorm(S){const P=S.flatMap(hdPts),mx=Math.min(...P.map(p=>p[0])),my=Math.min(...P.map(p=>p[1]));return [...new Set(S.map(k=>{const [a,b]=hdPts(k);return hdKey([a[0]-mx,a[1]-my],[b[0]-mx,b[1]-my])}))].sort()}
const hdMap=(S,f)=>hdNorm(S.map(k=>{const [a,b]=hdPts(k);return hdKey(f(a),f(b))}));
const hdSize=S=>{const P=S.flatMap(hdPts);return [Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))]};
const hdShift=(S,dx,dy)=>S.map(k=>{const [a,b]=hdPts(k);return hdKey([a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy])});
/* รูปที่กำหนดอยู่ในภาพนี้ที่ตำแหน่งใดหรือไม่ */
function hdHas(set,T,N){const [w,h]=hdSize(T);for(let dx=0;dx+w<=N;dx++)for(let dy=0;dy+h<=N;dy++)if(hdShift(T,dx,dy).every(k=>set.has(k)))return [dx,dy];return null}
/* เดินสุ่มบนตารางจุด ให้ได้รูปที่เส้นต่อกันเป็นชิ้นเดียว */
function hdShape(k,lim){
  for(let g=0;g<60;g++){const pts=[[0,0]],S=new Set();let cur=[0,0];
    for(let t=0;t<200&&S.size<k;t++){const [dx,dy]=rnd(HD_DIR),nx=[cur[0]+dx,cur[1]+dy];
      const P=[...pts,nx];if(Math.max(...P.map(p=>p[0]))-Math.min(...P.map(p=>p[0]))>lim||Math.max(...P.map(p=>p[1]))-Math.min(...P.map(p=>p[1]))>lim){cur=rnd(pts);continue}
      const key=hdKey(cur,nx);if(!S.has(key)){S.add(key);pts.push(nx)}cur=Math.random()<.75?nx:rnd(pts)}
    if(S.size<k)continue;const T=hdNorm([...S]),[w,h]=hdSize(T);
    /* ต้องไม่สมมาตร: หมุนหรือพลิกแล้วต้องได้รูปที่ต่างออกไป จึงใช้เป็นตัวลวงได้ */
    const v=[p=>[-p[1],p[0]],p=>[-p[0],-p[1]],p=>[-p[0],p[1]]].map(f=>hdMap(T,f).join('|'));
    if(w>=1&&h>=1&&v.every(x=>x!==T.join('|')))return T}
  return null;
}
function hdAlter(T){const S=T.slice(),i=ri(0,S.length-1),[a]=hdPts(S[i]);S.splice(i,1);
  const pts=[...new Map(S.flatMap(hdPts).concat([a]).map(p=>[p.join(','),p])).values()];
  for(let g=0;g<30;g++){const p=rnd(pts),[dx,dy]=rnd(HD_DIR),q=[p[0]+dx,p[1]+dy],k=hdKey(p,q);if(!S.includes(k)&&k!==T[i]){const R=hdNorm([...S,k]);if(R.join('|')!==T.join('|'))return R}}return null}
function hdPanel(S,N,u,hi,lab){
  const line=(k,cls)=>{const [a,b]=hdPts(k);return `<path class="${cls}" d="M${4+a[0]*u} ${4+a[1]*u}L${4+b[0]*u} ${4+b[1]*u}"/>`};
  let b='';if(N)for(let x=0;x<=N;x++)for(let y=0;y<=N;y++)b+=`<circle class="gr" cx="${4+x*u}" cy="${4+y*u}" r=".6"/>`;
  b+=[...S].map(k=>line(k,'s ln hdl')).join('');if(hi)b+=hi.map(k=>line(k,'s ln acc hdh')).join('');
  const [w,h]=N?[N,N]:hdSize([...S]);return svgBox(w*u+8,h*u+8,b,lab);
}
function genHidden(level){
  const N=level<=2?4:5,k=[0,3,4,5,6,7][level],extra=[0,6,8,11,14,17][level],u=20;
  const T=hdShape(k,level<=2?2:3);if(!T)return null;
  const embed=(F,avoid)=>{const [w,h]=hdSize(F);if(w>N||h>N)return null;
    for(let g=0;g<40;g++){const dx=ri(0,N-w),dy=ri(0,N-h),set=new Set(hdShift(F,dx,dy)),base=[...set];
      /* เส้นเพิ่มส่วนใหญ่ต่อจากเส้นที่มีอยู่ ให้รูปที่ซ่อนกลืนไปกับภาพ ไม่ลอยแยกให้เห็นง่าย */
      let t=0;while(set.size<base.length+extra&&t++<600){const P=[...set].flatMap(hdPts),[x,y]=Math.random()<.8?rnd(P):[ri(0,N),ri(0,N)],[ex,ey]=rnd(HD_DIR),q=[x+ex,y+ey];if(q[0]>=0&&q[0]<=N&&q[1]>=0&&q[1]<=N)set.add(hdKey([x,y],q))}
      if(avoid&&hdHas(set,T,N))continue;return {set,pos:[dx,dy]}}
    return null};
  const ans=embed(T,false);if(!ans)return null;
  const vars=shuffle([[p=>[-p[1],p[0]],'รูปที่หมุนไป 90°'],[p=>[-p[0],-p[1]],'รูปที่หมุนไป 180° (กลับหัว)'],[p=>[p[1],-p[0]],'รูปที่หมุนไป 90° อีกทาง'],[p=>[-p[0],p[1]],'รูปที่พลิกซ้าย-ขวา'],[p=>[p[0],-p[1]],'รูปที่พลิกบน-ล่าง']]).map(([f,n])=>[hdMap(T,f),n]);
  const al=hdAlter(T);if(al)vars.splice(ri(0,2),0,[al,'รูปที่คล้ายกันแต่เส้นต่างไป 1 เส้น']);
  const dist=[],seen=new Set([T.join('|')]);
  for(const [F,n] of vars){if(dist.length>=3)break;const id=F.join('|');if(seen.has(id))continue;const e=embed(F,true);if(e){seen.add(id);dist.push({...e,n})}}
  if(dist.length<3)return null;
  const hi=hdShift(T,...ans.pos);
  const opt=(e,ok)=>({svg:hdPanel(e.set,N,u,null,'ภาพตัวเลือก'),txt:ok?'ภาพที่มีรูปที่กำหนดซ่อนอยู่':`ภาพที่ซ่อน${e.n}`});
  return mkPicMC('ภาพใดมีรูปที่กำหนดให้ซ่อนอยู่ โดยมีรูปร่าง ขนาด และทิศทางเดียวกันทุกประการ',
    hdPanel(new Set(T),0,u,null,'รูปที่กำหนด'),[opt(ans,true),...dist.map(e=>opt(e,false))],
    o=>[['ดูลักษณะเด่นของรูปที่กำหนดก่อน เช่น เส้นทแยงอยู่ตรงไหน มุมหันไปทางใด แล้วหาส่วนนั้นในแต่ละภาพ','วิธีหา'],
      [`ข้อ ${TH[o.findIndex(x=>x.ok)]} มีรูปที่กำหนดครบทุกเส้น ทิศทางเดิม (เส้นสีในรูปเฉลย)`,'คำตอบ'],
      ...o.filter(x=>!x.ok).map(x=>[`ข้อ ${TH[o.indexOf(x)]} ไม่มีรูปที่กำหนด มีแต่${x.txt.replace('ภาพที่ซ่อน','')}`,'ข้อลวง'])],
    `รูปที่กำหนดมี ${T.length} เส้น ซ่อนในภาพตาราง ${N}×${N}`,{exSvg:hdPanel(ans.set,N,u,hi,'เฉลย: รูปที่ซ่อนอยู่')});
}
Object.assign(SPA_GEN,{wheel:genWheel,frot:genFrameRot,move:genMove,cfig:genCountFig,hidden:genHidden});

/* ---------- คลังโจทย์มิติสัมพันธ์ 100 ข้อ (แทนข้อที่ตัดรูปจากเอกสาร) ----------
   สร้างจากตัวสร้างทุกแบบด้วยเลขสุ่มที่ตั้งค่าตายตัว จึงได้ 100 ข้อชุดเดิมทุกครั้งที่เปิด · ระดับละ 20 ข้อ วนครบทุกแบบ
   ทำแล้วจำไว้ในเครื่อง ชุดถัดไปหยิบข้อที่ยังไม่เคยทำก่อน ครบแล้ววนใหม่ */
function spaRng(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let SPA_BANK=null;
function spaBank(){
  if(SPA_BANK)return SPA_BANK;
  const R=Math.random,keys=Object.keys(SPA_GEN),out=[],seen=new Set();Math.random=spaRng(20261206);
  try{for(let g=0;out.length<100&&g<3000;g++){const level=Math.floor(out.length/20)+1,k=keys[out.length%keys.length],q=SPA_GEN[k](level);
    const sk=q&&q.stem+(q.svg||"")+(q.chSvg||q.choices||[]).join("|");if(q&&!seen.has(sk)){seen.add(sk);out.push({...q,level,spaNo:out.length+1,spaKind:k})}}}
  finally{Math.random=R}
  return SPA_BANK=out;
}
const SPA_SEEN_K='spaSeen';
function spaPick(level,n){
  const B=spaBank(),t=Math.max(1,Math.min(5,level|0)),seen=new Set(JSON.parse(localStorage.getItem(SPA_SEEN_K)||'[]'));
  const near=B.filter(q=>q.level===t),more=B.filter(q=>Math.abs(q.level-t)===1);
  let pool=near.filter(q=>!seen.has(q.spaNo));
  if(pool.length<n){for(const q of near)seen.delete(q.spaNo);pool=shuffle(near.slice())}else pool=shuffle(pool);
  let out=pool.slice(0,n);if(out.length<n)out=out.concat(shuffle(more.slice()).slice(0,n-out.length));
  out.forEach(q=>seen.add(q.spaNo));try{localStorage.setItem(SPA_SEEN_K,JSON.stringify([...seen]))}catch(e){}
  return out.map(q=>JSON.parse(JSON.stringify(q)));
}
LOCAL.spatial=(level,n)=>{const a=spaPick(level,n);return a.length>=n?a:a.concat(genSpatial(level,n-a.length))};
