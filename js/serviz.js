/* ---------- รูปเฉลยอนุกรม: ตารางผลต่างทีละชั้น (แบบปิรามิด) หรือ ลูกศรบอกการกระทำระหว่างตัว ----------
   ใช้ได้ทั้งโจทย์ที่ระบบสร้าง (genSeries1 ใส่ q.serSeq/serOps มาให้) และข้อสอบจริงในคลัง (อ่านตัวเลขจากโจทย์ แล้วเติมคำตอบ) */
const SV_SIGN=v=>v>0?'+'+v.toLocaleString('en-US'):v<0?'−'+(-v).toLocaleString('en-US'):'0';
const SV_NUM=v=>Number.isInteger(v)?v.toLocaleString('en-US'):String(+v.toFixed(4));
/* ตารางผลต่าง: ไล่ลบตัวที่ติดกันจนได้แถวที่ค่าเท่ากันหมด (ไม่เกิน 3 ชั้น) */
function svDiffRows(t){
  const rows=[t.slice()];
  for(let k=0;k<3;k++){const r=rows[rows.length-1],d=r.slice(1).map((v,i)=>v-r[i]);if(d.length<2)return null;rows.push(d);
    if(d.every(x=>x===d[0]))return d[0]===0&&k===0?null:rows;
    if(k>=1&&d.length>=3&&d[0]&&d.every((x,i)=>!i||x===d[i-1]*(d[1]/d[0]))&&Number.isInteger(d[1]/d[0])&&Math.abs(d[1]/d[0])>1){rows.geo=d[1]/d[0];return rows}}
  return null;
}
function svRatio(t){if(t.some(v=>!v))return null;const r=t[1]/t[0];return Number.isInteger(r)&&Math.abs(r)>1&&t.every((v,i)=>!i||v===t[i-1]*r)?r:null}
function svInter(t){if(t.length<6)return null;const od=t.filter((_,i)=>i%2===0),ev=t.filter((_,i)=>i%2===1),ar=s=>s.slice(1).every((v,i)=>v-s[i]===s[1]-s[0]);
  return ar(od)&&ar(ev)&&od[1]-od[0]!==ev[1]-ev[0]?[od[1]-od[0],ev[1]-ev[0]]:null}

function svFib(t){if(t.length<5)return null;
  if(t.every((v,i)=>i<2||v===t[i-1]+t[i-2]))return {ops:t.slice(1).map((_,i)=>i>=1?'+'+SV_NUM(t[i-1]):null),cap:'แต่ละตัว = สองตัวก่อนหน้าบวกกัน'};
  if(t.length>=6&&t.every((v,i)=>i<3||v===t[i-1]+t[i-2]+t[i-3]))return {ops:t.slice(1).map((_,i)=>i>=2?'+'+SV_NUM(t[i-1]+t[i-2]):null),cap:'แต่ละตัว = สามตัวก่อนหน้าบวกกัน'};
  return null}
function svAff(t){if(t.length<5||t[1]===t[0])return null;const m=(t[2]-t[1])/(t[1]-t[0]);if(!Number.isInteger(m)||m<2)return null;const c=t[1]-t[0]*m;
  if(!c||!t.every((v,i)=>!i||v===t[i-1]*m+c))return null;return {m,c,lab:`×${m} ${SV_SIGN(c)}`}}
function svAlt(t){if(t.length<5)return null;
  const opOf=(a,b)=>a&&Number.isInteger(b/a)&&Math.abs(b/a)>1?{f:x=>x*(b/a),lab:'×'+(b/a)}:b&&a%b===0&&Number.isInteger(a/b)&&Math.abs(a/b)>1&&a/b!==1?{f:x=>x/(a/b),lab:'÷'+(a/b)}:{f:x=>x+(b-a),lab:SV_SIGN(b-a)};
  const A=opOf(t[0],t[1]),B=opOf(t[1],t[2]);if(A.lab===B.lab)return null;
  if(!t.every((v,i)=>!i||v===(i%2===1?A:B).f(t[i-1])))return null;return {ops:t.slice(1).map((_,i)=>(i%2===0?A:B).lab)}}
function svgSeriesDiff(rows,hi){
  const n=rows[0].length,dx=68,dy=54,W=n*dx+20,H=rows.length*dy+44,X=(k,i)=>10+dx/2+i*dx+k*dx/2,Y=k=>34+k*dy;let g='';
  rows.forEach((r,k)=>{if(!k)return;r.forEach((v,i)=>{g+=`<line x1="${X(k-1,i)}" y1="${Y(k-1)+8}" x2="${X(k,i)}" y2="${Y(k)-18}" class="svl"/><line x1="${X(k-1,i+1)}" y1="${Y(k-1)+8}" x2="${X(k,i)}" y2="${Y(k)-18}" class="svl"/>`})});
  const L=rows.length-1,lr=rows[L];
  g+=`<rect x="${X(L,0)-30}" y="${Y(L)-22}" width="${X(L,lr.length-1)-X(L,0)+60}" height="34" rx="17" class="svpill"/>`;
  rows.forEach((r,k)=>r.forEach((v,i)=>{const isA=!k&&i===hi;
    if(isA)g+=`<rect x="${X(0,i)-27}" y="${Y(0)-24}" width="54" height="34" rx="7" class="svans"/>`;
    g+=`<text x="${X(k,i)}" y="${Y(k)+1}" text-anchor="middle" class="${k===L?'svc':k?'svd':'svn'}${isA?' sva':''}">${k?SV_SIGN(v):SV_NUM(v)}</text>`}));
  g+=`<text x="${W/2}" y="${H-6}" text-anchor="middle" class="svcap">${rows.geo?`ผลต่างชั้นที่ ${L} คูณ ${rows.geo} ทุกครั้ง แล้วไล่ย้อนขึ้นทีละชั้น`:L===1?'ผลต่างคงที่ → บวกเท่าเดิมทุกครั้ง':`ลบทีละคู่จนผลต่างชั้นที่ ${L} เท่ากัน แล้วไล่ย้อนขึ้นทีละชั้น`}</text>`;
  return `<svg class="svser" viewBox="0 0 ${W} ${H}" role="img" aria-label="ตารางผลต่างของอนุกรม">${g}</svg>`;
}
/* ลูกศรระหว่างตัว: ops[i] = การกระทำจากตัวที่ i ไปตัวที่ i+1 · inter: [ป้ายชุดคี่, ป้ายชุดคู่] กระโดดข้ามทีละตัว */
function svgSeriesChain(t,hi,ops,inter,cap){
  const n=t.length,dx=70,W=n*dx+20,yN=inter?92:84,H=inter?178:128,X=i=>10+dx/2+i*dx;let g='';
  const arc=(i,j,lab,up)=>{const x1=X(i),x2=X(j),mx=(x1+x2)/2,h=(j-i>1?46:38)*(up?-1:1),y0=yN+(up?-22:16);
    g+=`<path d="M${x1},${y0} Q${mx},${y0+h} ${x2-4},${y0+(up?-2:2)}" class="sva2" marker-end="url(#svarr)"/><text x="${mx}" y="${y0+h*.62+(up?0:12)}" text-anchor="middle" class="svop">${lab}</text>`};
  if(inter)t.forEach((_,i)=>{if(i>=2)arc(i-2,i,SV_SIGN(inter[i%2]),i%2===0)});
  else ops.forEach((lab,i)=>lab&&arc(i,i+1,lab,true));
  t.forEach((v,i)=>{if(i===hi)g+=`<rect x="${X(i)-28}" y="${yN-24}" width="56" height="34" rx="7" class="svans"/>`;
    g+=`<text x="${X(i)}" y="${yN+1}" text-anchor="middle" class="svn${i===hi?' sva':''}">${SV_NUM(v)}</text>`});
  g+=`<text x="${W/2}" y="${H-6}" text-anchor="middle" class="svcap">${cap||''}</text>`;
  return `<svg class="svser" viewBox="0 0 ${W} ${H}" role="img" aria-label="ความสัมพันธ์ของอนุกรม"><defs><marker id="svarr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="svah"/></marker></defs>${g}</svg>`;
}
/* อ่านอนุกรมจากโจทย์ในคลัง: บรรทัดที่มีแต่ตัวเลขกับ ? ตัวเดียว · คำตอบต้องเป็นตัวเลข */
function svParse(q){
  if(!q||!Array.isArray(q.choices)||!(q.answer>=0))return null;
  const a=+String(q.choices[q.answer]).replace(/^[ก-ง]\s*[.)]\s*/,'').replace(/,/g,'').trim();if(!isFinite(a)||String(q.choices[q.answer]).trim()==='')return null;
  for(const line of String(q.stem||'').split('\n')){
    let s=line.replace(/จงหาตัวถัดไป|ข้อใดคือเลขที่อยู่ในลำดับต่อไปนี้\s*:?/g,'').replace(/[…_.]{2,}|…|_+/g,' ? ').trim();
    if(!/,\s/.test(s))s=s.replace(/(\d),(\d{3})(?!\d)/g,'$1$2');   /* 1,024 = พันกว่า ไม่ใช่ตัวคั่น */
    if(!/\?/.test(s)&&/^[-−\d\s,.]+$/.test(s))s+=' ?';
    if(!/^[-−\d\s,.?()]+$/.test(s)||(s.match(/\?/g)||[]).length!==1)continue;
    const tok=s.replace(/\(\s*\?\s*\)/,'?').split(/\s*,\s*|\s+/).filter(Boolean);
    if(tok.length<4||tok.some(x=>x!=='?'&&!/^-?−?\d+(\.\d+)?$/.test(x)))continue;
    const hi=tok.indexOf('?'),t=tok.map(x=>x==='?'?a:+x.replace('−','-'));return {t,hi};
  }
  return null;
}
function seriesSvg(q){
  let t,hi,ops=null,inter=null,cap='';
  if(q.serSeq){t=q.serSeq;hi=q.serIdx;ops=q.serOps||null;inter=q.serInter||null;cap=q.serCap||''}
  else{const p=svParse(q);if(!p)return '';t=p.t;hi=p.hi}
  const rows=svDiffRows(t);
  if(rows&&(!ops||rows.length<=3))return svgSeriesDiff(rows,hi);
  if(inter)return svgSeriesChain(t,hi,null,inter,cap||'แยกเป็น 2 ชุดสลับกัน: ชุดบน (ตำแหน่งคี่) กับชุดล่าง (ตำแหน่งคู่)');
  if(ops)return svgSeriesChain(t,hi,ops,null,cap);
  const f=svFib(t);if(f)return svgSeriesChain(t,hi,f.ops,null,f.cap);
  const af=svAff(t);if(af)return svgSeriesChain(t,hi,t.slice(1).map(()=>af.lab),null,`แต่ละตัว = ตัวก่อนหน้า ${af.lab}`);
  const al=svAlt(t);if(al)return svgSeriesChain(t,hi,al.ops,null,'ทำ 2 อย่างสลับกันไปเรื่อยๆ');
  const r=svRatio(t);if(r)return svgSeriesChain(t,hi,t.slice(1).map(()=>'×'+r),null,`คูณ ${r} ทุกครั้ง`);
  const iv=svInter(t);if(iv)return svgSeriesChain(t,hi,null,iv,'แยกเป็น 2 ชุดสลับกัน: ชุดบน (ตำแหน่งคี่) กับชุดล่าง (ตำแหน่งคู่)');
  return '';
}
