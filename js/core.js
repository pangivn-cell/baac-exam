/* core.js — ข้อมูลวิชา ตั้งค่าที่จำไว้ ตัวช่วยทั่วไป */
/* รายการตั้งต้น — rebuildSubjects() คัดลอกไปสร้าง SUBJ ใหม่ทุกครั้งที่ config จากส่วนกลางเปลี่ยน */
const SUBJ_BASE=[
 {id:'ineq',name:'เงื่อนไขสัญลักษณ์',desc:'อสมการ 2 บรรทัด ตัดสินข้อสรุปว่า จริง ไม่จริง หรือสรุปไม่ได้',ai:false},
 {id:'series',name:'อนุกรม',desc:'อนุกรมตัวเลข หาจำนวนถัดไปหรือจำนวนที่หายไป',ai:false},
 {id:'math',name:'คณิตศาสตร์ทั่วไป',desc:'ร้อยละ อัตราส่วน กำไรขาดทุน ความเร็ว อายุ และโจทย์ปัญหา',ai:false},
 {id:'addseq',name:'บวกเลขต่อเนื่อง',desc:'บวกจำนวนหลายจำนวนติดกัน ฝึกสมาธิ ความเร็ว และความแม่นยำ · ทำเต็มติดกันยิ่งมาก โจทย์ยิ่งยาวและยาก (มีลบปน ตัวเลือกต่างกันแค่หลักเดียว)',ai:false,bankShare:0,calcGen:true},
 {id:'ratio',name:'อัตราส่วน',desc:'แบ่งเงินตามอัตราส่วน ผลต่าง ผสมน้ำ มาตราส่วน ต่ออัตราส่วน ให้เงินกัน อายุ เติมน้ำ ระดับง่ายถึงยากมาก มีวิธีลัดหาค่า 1 ส่วน',ai:false},
 {id:'speed',name:'ความเร็ว ระยะทาง เวลา',desc:'หาระยะทาง/เวลา/ความเร็ว แปลงหน่วย กม./ชม.↔ม./วินาที ความเร็วเฉลี่ยไป-กลับ รถวิ่งสวนกัน ไล่ตาม ไปช้า-ไปเร็ว รถไฟผ่านเสา/สะพาน/สวนกัน เรือตามน้ำ-ทวนน้ำ วิ่งรอบสนาม มีรูปประกอบ เฉลยละเอียดพร้อมวิธีลัดและตัวลวง',ai:false},
  {id:'area',name:'การหาพื้นที่',desc:'สี่เหลี่ยม สามเหลี่ยม คางหมู วงกลม ไร่-งาน-ตารางวา ทางเดินรอบที่ดิน ถนนตัดกัน ปูกระเบื้อง ราคาที่ดิน มีรูปทุกข้อ เฉลยละเอียดพร้อมเทคนิคลัด',ai:false},
 {id:'agecount',name:'นับอายุ',desc:'โจทย์อายุพ่อ แม่ ลูก ปู่ ย่า และหลาน ระดับง่ายถึงยากมาก',ai:false},
 {id:'animallegs',bankShare:.2,name:'นับขาสัตว์',desc:'นับขาสัตว์ 2/4/6/8 ขา และสัตว์ไม่มีขา ระดับง่ายถึงยากมาก',ai:false},
 {id:'countobj',name:'นับของ',desc:'ดูรูปของที่มีค่าต่อหน่วย (ผลไม้ ผัก เสื้อผ้า รถ คน สัตว์ ขนม ดอกไม้ ฯลฯ) กับของในตะกร้า แล้วตอบคำถามต่อเนื่องจากรูปเดียวกัน รอบใหม่ได้รูปใหม่ไม่ซ้ำ',ai:false,scene:true},
 {id:'logic',name:'เงื่อนไขภาษา',desc:'ให้ข้อความเงื่อนไข 2–3 ข้อ แล้วเลือกข้อสรุปที่ถูกต้อง',ai:false},
 {id:'oper',name:'โอเปอเรชั่น',desc:'แบบข้อสอบจริง: ให้ตัวอย่าง เช่น 3 * 2 = 11, 3 * 8 = 17 แล้วหา 4 * 9 = ? (ผู้สอบหากติกาเอง) · ระดับสูงมีถามตัวที่หายไป · มีแบบกำหนดกติกาให้ (a ★ b = 2a + b) ปนบ้าง · เฉลยบอกวิธีหากติกาทีละขั้น',ai:false},
 {id:'thai',name:'ภาษาไทย',desc:'การเข้าใจภาษา การใช้ภาษา เรียงประโยค และคำผิด · โจทย์สร้างโดย AI',ai:true},
 {id:'thai_order',name:'ภาษาไทย · เรียงประโยค',desc:'เรียงลำดับข้อความ/ประโยค 4–5 ส่วน (ก ข ค ง) ให้ได้ใจความที่ถูกต้องและสละสลวย แบบข้อสอบ ก.พ. · เฉลยบอกวิธีหาประโยคแรก คำเชื่อม และลำดับเหตุผล',ai:true,thaiPart:0,child:'thai'},
 {id:'thai_read',name:'ภาษาไทย · บทความ / การสรุปใจความ',desc:'อ่านบทความหรือข้อความสั้น แล้วตอบใจความสำคัญ จุดประสงค์ของผู้เขียน ข้อสรุป การตีความ และคำถามจากเนื้อเรื่อง · เฉลยชี้ประโยคในบทความที่ใช้ตอบ',ai:true,thaiPart:1,child:'thai'},
 {id:'thai_spell',name:'ภาษาไทย · คำที่มักเขียนผิด',desc:'เลือกคำที่เขียนถูก/ผิด คำที่มักสะกดผิด การันต์ วรรณยุกต์ คำยืม ตามพจนานุกรมฉบับราชบัณฑิตยสถาน · เฉลยบอกคำที่ถูกพร้อมเทคนิคจำ',ai:true,thaiPart:2,child:'thai'},
 {id:'eng',name:'ภาษาอังกฤษ',desc:'4 ส่วนแบบข้อสอบจริง: Conversation บทสนทนา · Structure/Grammar โครงสร้างและไวยากรณ์ · Vocabulary คำศัพท์ · Reading การอ่านจับใจความ · ระบบสร้างโจทย์เอง เฉลยภาษาไทยพร้อมเทคนิค',ai:false},
 {id:'eng_conv',name:'อังกฤษ · บทสนทนา (Conversation)',desc:'สถานการณ์ทั่วไป การทักทาย การขอร้อง การตอบคำถาม และสำนวนภาษาที่ใช้บ่อย · เฉลยภาษาไทยพร้อมเทคนิค',ai:false,engPart:0,child:'eng'},
 {id:'eng_gram',name:'อังกฤษ · ไวยากรณ์ (Grammar)',desc:'Parts of speech, Tenses, Subject-Verb Agreement, Active/Passive Voice, If-Clause และการเปรียบเทียบ · เฉลยภาษาไทยพร้อมเทคนิค',ai:false,engPart:1,child:'eng'},
 {id:'eng_vocab',name:'อังกฤษ · คำศัพท์ (Vocabulary)',desc:'คำศัพท์ในชีวิตประจำวัน ที่ทำงาน การศึกษา และข่าวสารทั่วไป รวมถึงคำเหมือน คำตรงข้าม และรากศัพท์ · เฉลยภาษาไทยพร้อมเทคนิค',ai:false,engPart:2,child:'eng'},
 {id:'eng_read',name:'อังกฤษ · การอ่านจับใจความ (Reading)',desc:'อ่านบทความสั้น อีเมล หรือประกาศ เพื่อหาใจความสำคัญและรายละเอียด · เฉลยภาษาไทยพร้อมเทคนิค',ai:false,engPart:3,child:'eng'},
 {id:'dir',name:'ทิศทาง',desc:'อ่านแผนที่ การเดินและหันตามทิศ ระยะทาง (มีแผนที่ประกอบ)',ai:false},
 {id:'data',name:'การวิเคราะห์ข้อมูล',desc:'1 ตาราง 5 คำถาม แบบข้อสอบจริง: หาช่อง ? จากอัตราการเปลี่ยนแปลง (%) และแถวรวม ร้อยละของทั้งหมด เทียบค่ามากสุด · มีกราฟแท่ง/กราฟเส้นสลับ · ระบบคำนวณเฉลยเอง พร้อมวิธีคิดทีละขั้น',ai:false,sets:5},
 {id:'spatial',name:'มิติสัมพันธ์',desc:'นับลูกบาศก์ มองภาพด้านข้าง ลูกบาศก์ทาสี นับรูปสามเหลี่ยม/สี่เหลี่ยม รูปคลี่กล่อง หมุนและพลิกรูป รูปที่แตกต่าง พับกระดาษเจาะรู อนุกรมรูปภาพ · ภาพซ่อน วงกลม 8 ช่อง รูปหมุนในกรอบ · คลังโจทย์ที่ระบบวาดเอง 100 ข้อ เฉลยถูกแน่นอน',ai:false,figOnly:true},
];
const SUBJ=[];      /* เต็มโดย rebuildSubjects() */
/* ความรู้เฉพาะตำแหน่ง: [id, ชื่อ, ขอบเขต, คำค้นในคลังความรู้] */
const SPEC_BASE=[
 ['credit','สินเชื่อ','หลักการให้สินเชื่อ ประเภทสินเชื่อ เงื่อนไขและขั้นตอนการขอสินเชื่อ',['สินเชื่อ','เงินกู้','ผู้กู้','วงเงิน']],
 ['creditan','วิเคราะห์สินเชื่อ','การวิเคราะห์ความสามารถชำระหนี้ งบการเงิน กระแสเงินสด และหลักประกัน',['วิเคราะห์สินเชื่อ','ความสามารถในการชำระหนี้','กระแสเงินสด','งบการเงิน','DSCR','หลักประกัน']],
 ['c5','5C','หลักพิจารณาสินเชื่อ 5C: Character, Capacity, Capital, Collateral, Condition',['5C','5 C','Character','Capacity','Collateral','Condition']],
 ['c7','7C','หลักพิจารณาสินเชื่อ 7C (5C เพิ่ม Coverage/Control และ Country/Community ตามแต่ละตำรา)',['7C','7 C','Coverage','Control']],
 ['ncb','NCB','บริษัทข้อมูลเครดิตแห่งชาติ รายงานเครดิตบูโร และกฎหมายธุรกิจข้อมูลเครดิต',['NCB','เครดิตบูโร','ข้อมูลเครดิต','รายงานข้อมูลเครดิต']],
 ['pdpa','PDPA','พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562',['PDPA','ข้อมูลส่วนบุคคล','คุ้มครองข้อมูล','เจ้าของข้อมูล','ผู้ควบคุมข้อมูล']],
 ['mconduct','Market Conduct','การดูแลผู้ใช้บริการทางการเงินอย่างเป็นธรรมตามแนวทางธนาคารแห่งประเทศไทย',['Market Conduct','ผู้ใช้บริการทางการเงิน','อย่างเป็นธรรม','การเสนอขาย']],
 ['debtmgmt','บริหารหนี้','การติดตามทวงถามหนี้ การปรับโครงสร้างหนี้ และการแก้ไขหนี้',['ปรับโครงสร้างหนี้','บริหารหนี้','ติดตามหนี้','ทวงถามหนี้','ไกล่เกลี่ย']],
 ['debtclass','จัดชั้นหนี้','การจัดชั้นสินทรัพย์ หนี้ค้างชำระ NPL และการกันเงินสำรอง',['จัดชั้น','NPL','กันเงินสำรอง','ค้างชำระ','TFRS 9','ด้อยคุณภาพ']],
 ['bankfin','การเงินธนาคาร','ดอกเบี้ย เงินฝาก สภาพคล่อง ความเสี่ยง และคณิตศาสตร์การเงินธนาคาร',['อัตราดอกเบี้ย','เงินฝาก','สภาพคล่อง','ความเสี่ยง','เงินกองทุน']],
 ['agecon','เศรษฐกิจการเกษตร','เศรษฐกิจเกษตรไทย ราคาสินค้าเกษตร สหกรณ์ และตลาดสินค้าเกษตร',['เกษตรกร','สหกรณ์','สินค้าเกษตร','เศรษฐกิจการเกษตร','ผลผลิต']],
 ['baac','ความรู้ ธ.ก.ส.','บทบาท พันธกิจ โครงสร้าง และผลิตภัณฑ์ของ ธ.ก.ส.',['ธ.ก.ส.','ธกส','BAAC','ธนาคารเพื่อการเกษตรและสหกรณ์']],
];
/* ความรู้เฉพาะตำแหน่งงานการเงิน: รูปแบบเดียวกับ SPEC_BASE (ใน SPEC ช่องที่ 5 = กลุ่ม 'fin') */
const FIN_BASE=[
 ['fin_acct','การบัญชีการเงิน','หลักการบัญชี มาตรฐานรายงานทางการเงิน (TFRS) การบันทึกบัญชี รายการปรับปรุง และการจัดทำงบการเงิน',['การบัญชีการเงิน','มาตรฐานการบัญชี','TFRS','งบการเงิน','บันทึกบัญชี','รายการปรับปรุง']],
 ['fin_cost','การบัญชีต้นทุนและการบัญชีบริหาร','ต้นทุนผลิตภัณฑ์ ต้นทุนผันแปร/คงที่ จุดคุ้มทุน งบประมาณ และการตัดสินใจทางการบริหาร',['บัญชีต้นทุน','บัญชีบริหาร','จุดคุ้มทุน','ต้นทุนผันแปร','ต้นทุนคงที่','งบประมาณ']],
 ['fin_fsa','การวิเคราะห์งบการเงิน','อัตราส่วนทางการเงิน สภาพคล่อง ความสามารถทำกำไร ประสิทธิภาพการใช้สินทรัพย์ และภาระหนี้สิน',['อัตราส่วนทางการเงิน','วิเคราะห์งบการเงิน','ROE','ROA','อัตราส่วนหมุนเวียน','D/E']],
 ['fin_corp','การเงินธุรกิจ','มูลค่าเงินตามเวลา การจัดหาเงินทุน ต้นทุนเงินทุน การประเมินโครงการลงทุน NPV IRR ระยะเวลาคืนทุน',['การเงินธุรกิจ','มูลค่าปัจจุบัน','NPV','IRR','ต้นทุนเงินทุน','ระยะเวลาคืนทุน']],
 ['fin_market','ตลาดการเงินและการลงทุน','ตลาดเงิน ตลาดทุน ตราสารหนี้ ตราสารทุน อนุพันธ์ ผลตอบแทนและความเสี่ยงของการลงทุน',['ตลาดเงิน','ตลาดทุน','ตราสารหนี้','หุ้นกู้','พันธบัตร','อนุพันธ์']],
 ['fin_banking','การเงินการธนาคารและนโยบายการเงิน','ระบบสถาบันการเงิน ธนาคารแห่งประเทศไทย นโยบายการเงิน เงินกองทุนตามหลัก Basel และการบริหารสินทรัพย์และหนี้สิน (ALM)',['นโยบายการเงิน','ธนาคารแห่งประเทศไทย','Basel','เงินกองทุน','ALM','สถาบันการเงิน']],
 ['fin_econ','เศรษฐศาสตร์','เศรษฐศาสตร์จุลภาคและมหภาค อุปสงค์ อุปทาน ความยืดหยุ่น เงินเฟ้อ GDP และนโยบายการคลัง',['เศรษฐศาสตร์','อุปสงค์','อุปทาน','เงินเฟ้อ','GDP','นโยบายการคลัง']],
 ['fin_tax','ภาษีอากร','ภาษีเงินได้บุคคลธรรมดาและนิติบุคคล ภาษีมูลค่าเพิ่ม ภาษีหัก ณ ที่จ่าย ภาษีธุรกิจเฉพาะ และอากรแสตมป์',['ภาษีเงินได้','ภาษีมูลค่าเพิ่ม','หัก ณ ที่จ่าย','ภาษีธุรกิจเฉพาะ','อากรแสตมป์','ประมวลรัษฎากร']],
 ['fin_control','การควบคุมภายในและการตรวจสอบ','การควบคุมภายในตามแนว COSO การตรวจสอบภายใน การบริหารความเสี่ยงองค์กร และธรรมาภิบาล',['ควบคุมภายใน','COSO','ตรวจสอบภายใน','บริหารความเสี่ยง','ธรรมาภิบาล']],
 ['fin_aml','การป้องกันการฟอกเงิน (AML/CFT)','กฎหมายป้องกันและปราบปรามการฟอกเงิน การรู้จักลูกค้า (KYC/CDD) และการรายงานธุรกรรมต่อ ปปง.',['ฟอกเงิน','AML','KYC','CDD','ปปง','รายงานธุรกรรม']],
];
const SPEC=[];      /* เต็มโดย rebuildSubjects() · [id, ชื่อ, ขอบเขต, คำค้น, กลุ่ม 'spec'|'fin'] */
/* กลุ่มวิชา: gen = ความรู้ความสามารถทั่วไป · spec/fin = ความรู้เฉพาะตำแหน่ง (ใช้กลไกเดียวกัน: AI ออกโจทย์จากบัตรความรู้ตามหัวข้อ) */
const GRP_LABEL={gen:'ความรู้ความสามารถทั่วไป',spec:'ความรู้เฉพาะตำแหน่งงานสินเชื่อ',fin:'ความรู้เฉพาะตำแหน่งงานการเงิน'};
const JOB_GRPS=['spec','fin'],ALL_OF={spec:'specall',fin:'finall'};
const isJobG=g=>g==='spec'||g==='fin';
const isAllSub=id=>id==='specall'||id==='finall';
/* รายวิชาที่แอดมินเพิ่ม/ซ่อน (Firestore config/subjects ทุกคนอ่านได้) จำไว้ในเครื่องเพื่อใช้ตั้งแต่ตอนเปิดหน้า
   add: [{id,name,desc,group:'gen'|'spec',kw:[]}]  hide: [id]  เปลี่ยนแล้ว cloud.js จะสร้างเมนูใหม่ให้ทันที (ไม่รีโหลดหน้า) */
const SUBJ_CFG_KEY='exam-subjects';
let SUBJ_CFG={add:[],hide:[],rename:{},alias:{}};
try{SUBJ_CFG={add:[],hide:[],rename:{},alias:{},...(JSON.parse(localStorage.getItem(SUBJ_CFG_KEY)||'null')||{})}}catch(e){}
/* สร้าง SUBJ/SPEC ใหม่จาก SUBJ_CFG — เรียกซ้ำได้ตลอดโดยไม่ต้องรีโหลดหน้า */
/* ---------- กลุ่มวิชาในหมวดความรู้ความสามารถทั่วไป ----------
   วิชากลุ่ม (เลือกแล้วสุ่มผสมโจทย์จากวิชาย่อย) อยู่ใน SUBJ_MIX ไม่อยู่ใน SUBJ เพื่อไม่ให้ถูกนับเป็นหัวข้อของบัตรความรู้/ข้อสอบ/สอบจริง
   kids: id วิชาย่อยตามลำดับในเมนู · '@ชื่อ' = วิชาที่แอดมินเพิ่มหรือวิชาจากไฟล์ ซึ่งชื่อขึ้นต้นด้วยคำนั้น */
const MIX_BASE=[
 {id:'mathall',name:'คณิตศาสตร์ / การคิดวิเคราะห์',desc:'สุ่มผสมโจทย์จากทุกวิชาย่อย: อนุกรม คณิตทั่วไป ตาราง เงื่อนไขสัญลักษณ์ อุปมาอุปไมย เงื่อนไขภาษา โอเปอเรชั่น อัตราส่วน ทิศทาง นับขา/อายุ/สิ่งของ พื้นที่ ความเร็ว บวกเลข และมิติสัมพันธ์ · เลือกวิชาย่อยด้านล่างเพื่อฝึกเฉพาะเรื่อง',
  kids:['series','math','data','ineq','@อุปมา','logic','@ตรรก','oper','ratio','dir','count3','area','speed','addseq','spatial','@ความละเอียด']},
 {id:'count3',name:'นับขา / นับอายุ / นับสิ่งของ',desc:'สุ่มผสมโจทย์นับขาสัตว์ นับอายุ และนับสิ่งของจากรูป',parent:'mathall',kids:['animallegs','agecount','countobj']},
];
const SUBJ_MIX=[];
/* ชื่อที่แสดงในเมนูตามการแบ่งวิชาใหม่ (ชื่อจริงของวิชาใช้ผูกกับคลังข้อสอบ จึงไม่เปลี่ยน) */
const SUBJ_DISP={math:'คณิตทั่วไป',data:'ตาราง',ratio:'อัตราส่วน / ร้อยละ',speed:'ความเร็ว / ระยะทาง',area:'หาพื้นที่',addseq:'บวกเลขหลายจำนวน',
  eng_conv:'Conversation',eng_gram:'Grammar',eng_vocab:'Vocabulary',eng_read:'Reading',thai_order:'เรียงประโยค',thai_read:'บทความ / การสรุปใจความ',thai_spell:'คำที่มักเขียนผิด'};
const subjById=id=>SUBJ.find(s=>s.id===id)||SUBJ_MIX.find(s=>s.id===id);
const subjDisp=s=>s?(s.disp||s.name):'';
/* วิชาย่อยของวิชาหลัก (ภาษาไทย/อังกฤษ = child · กลุ่มคณิต = parent) */
const subjKids=root=>!root?[]:root.mixOf?root.mixOf.map(subjById).filter(Boolean):SUBJ.filter(x=>x.child===root.id);
/* วิชาหลักบนสุดของวิชานี้ */
function subjRoot(s){let r=s,g=0;while(r&&g++<5){const up=r.child?subjById(r.child):r.parent?subjById(r.parent):null;if(!up)break;r=up}return r}
function buildMix(){
  SUBJ_MIX.length=0;
  for(const m of MIX_BASE)SUBJ_MIX.push({...m,ai:false,group:'gen',mixOf:[]});
  for(const m of SUBJ_MIX){
    m.mixOf=m.kids.map(k=>k[0]==='@'?(SUBJ.find(s=>s.group==='gen'&&!s.child&&String(s.name).startsWith(k.slice(1)))||{}).id:k).filter(id=>id&&subjById(id));
    for(const id of m.mixOf){const s=subjById(id);if(s)s.parent=m.id}
  }
  for(const s of SUBJ)if(SUBJ_DISP[s.id]&&!(SUBJ_CFG.rename||{})[s.id])s.disp=SUBJ_DISP[s.id];
  const an=SUBJ.find(s=>s.parent==='mathall'&&/^อุปมา/.test(s.name));if(an)an.disp='อุปมาอุปไมย';
}
const TABLE_SUBJ=/^ตาราง/;
/* วิชาที่ถูกรวมเข้าวิชาอื่น: id เดิม → id ใหม่ (ใช้ตอนกด "ทำต่อ" ของรอบที่ค้างไว้) */
const SUBJ_REDIRECT={};
/* ชื่อวิชาเดิม → ชื่อวิชาที่รวมเข้าไป (คอร์สวิดีโอที่ตั้งชื่อวิชาเดิมไว้ ไปรวมกับวิชาใหม่) */
const SUBJ_NAME_MAP={};
function rebuildSubjects(){
  SUBJ.length=0;SPEC.length=0;
  for(const s of SUBJ_BASE)SUBJ.push({...s});
  for(const x of SPEC_BASE)SPEC.push([x[0],x[1],x[2],x[3].slice(),'spec']);
  for(const x of FIN_BASE)SPEC.push([x[0],x[1],x[2],x[3].slice(),'fin']);
  const RN={...(SUBJ_CFG.rename||{})};
  for(const a of SUBJ_CFG.add||[]){if(!a||!a.id||!a.name)continue;const nm=RN[a.id]||a.name;
    if(isJobG(a.group))SPEC.push([a.id,nm,a.desc||nm,[...(a.kw&&a.kw.length?a.kw:[nm]),a.name].filter(Boolean),a.group]);else SUBJ.push({id:a.id,name:nm,desc:a.desc||'โจทย์สร้างโดย AI',ai:true,custom:true,kw:[...(a.kw||[]),a.name].filter(Boolean)})}
  SUBJ.forEach(s=>s.group='gen');
  /* เปลี่ยนชื่อวิชา: ชื่อที่แสดงใช้ rename[id] · ชื่อเดิมยังเก็บไว้เป็นคำค้น */
  for(const s of SUBJ)if(RN[s.id]&&s.name!==RN[s.id]){s.kw=[...(s.kw||[]),s.name];s.name=RN[s.id]}else if(RN[s.id])s.name=RN[s.id];
  SUBJ.push({id:'specall',name:'รวมทุกวิชา',desc:'สุ่มโจทย์จากทุกหัวข้อความรู้เฉพาะตำแหน่ง',ai:true,group:'spec',kw:[]});
  SPEC.forEach(x=>{if(RN[x[0]]){if(!x[3].includes(x[1]))x[3].push(x[1]);x[1]=RN[x[0]]}});
  SPEC.forEach(([id,name,scope,kw,g])=>{if(g==='spec')SUBJ.push({id,name,desc:scope,ai:true,group:'spec',kw})});
  /* ผลิตภัณฑ์จาก Product Catalog (psc.js): มีข้อมูลในตัว ไม่ต้องมี AI ก็ออกโจทย์ได้ · ไม่อยู่ใน SPEC จึงไม่ถูกสุ่มเข้า "รวมทุกวิชา" ที่ให้ AI แต่งเอง */
  SUBJ.push({id:'psc',name:'ผลิตภัณฑ์ ธ.ก.ส.',desc:'สินเชื่อ เงินฝาก สลาก ประกัน มาตรการหนี้ และโครงการรัฐ จาก Product Catalog BAAC (เข้าสู่ระบบก่อน) · เฉลยบอกเรื่อง หัวข้อ และเลขที่บันทึก พร้อมลิงก์หน้าผลิตภัณฑ์ให้ศึกษาต่อ · มี AI จะได้โจทย์สถานการณ์เพิ่ม',ai:false,psc:true,group:'spec',kw:[]});
  /* บัญชีและการเงินเบื้องต้น (acct.js + acctfin.js): ขอบเขตข้อสอบเฉพาะตำแหน่ง ระบบสร้างโจทย์เอง ไม่ต้องใช้ AI · ไม่อยู่ใน SPEC จึงไม่ถูกส่งให้ AI ใน "รวมทุกวิชา" */
  SUBJ.push({id:'acct',name:RN.acct||'บัญชีและการเงินเบื้องต้น',desc:'บัญชีเบื้องต้น: สมการบัญชี เดบิต/เครดิต รายการปรับปรุง ค่าเสื่อมราคา ต้นทุนขาย สินค้าคงเหลือ งบกระทบยอด · งบการเงิน: งบแสดงฐานะการเงิน งบกำไรขาดทุน งบกระแสเงินสด อัตราส่วน · การเงิน: ดอกเบี้ยเชิงเดียว/ทบต้น อัตราที่แท้จริง เช่าซื้อ PV/FV หุ้น หุ้นกู้ D/E ROE วางแผนการเงิน · ระบบสร้างโจทย์เอง ทำเต็มติดกันโจทย์ยิ่งยาก',ai:false,bankShare:0,calcGen:true,group:'spec',kw:['บัญชีเบื้องต้น','การเงินเบื้องต้น']});
  /* ความรู้เฉพาะตำแหน่งงานการเงิน: รวมทุกวิชา + หัวข้อ (AI ออกโจทย์จากบัตรความรู้ เหมือนหมวดสินเชื่อ) */
  SUBJ.push({id:'finall',name:'รวมทุกวิชา (การเงิน)',desc:'สุ่มโจทย์จากทุกหัวข้อความรู้เฉพาะตำแหน่งงานการเงิน',ai:true,group:'fin',kw:[]});
  SPEC.forEach(([id,name,scope,kw,g])=>{if(g==='fin')SUBJ.push({id,name,desc:scope,ai:true,group:'fin',kw})});
  for(const a of SUBJ_CFG.add||[]){const s=SUBJ.find(x=>x.id===a.id);if(s)s.custom=true}
  /* วิชาที่แอดมินเพิ่มชื่อขึ้นต้นด้วย "ตาราง" ซ้ำกับวิชาการวิเคราะห์ข้อมูล (ตัวสร้างโจทย์ตารางเดียวกัน): รวมเข้าวิชานั้น ไม่แสดงแยก */
  for(let i=SUBJ.length-1;i>=0;i--){const s=SUBJ[i];
    if(s.custom&&s.group==='gen'&&TABLE_SUBJ.test(String(s.name).trim())){SUBJ_REDIRECT[s.id]='data';const d=SUBJ.find(x=>x.id==='data');if(d){d.kw=[...(d.kw||[]),s.name];SUBJ_NAME_MAP[s.name]=d.name}SUBJ.splice(i,1)}}
  /* ซ่อนรายวิชา: เอาออกจากเมนูและการสร้างโจทย์ ข้อมูลในคลังยังอยู่ (เปิดกลับได้) */
  SUBJ_ALL=SUBJ.map(s=>({id:s.id,name:s.name,group:s.group,custom:!!s.custom}));
  for(const id of SUBJ_CFG.hide||[]){const i=SUBJ.findIndex(s=>s.id===id);if(i>=0)SUBJ.splice(i,1);const j=SPEC.findIndex(x=>x[0]===id);if(j>=0)SPEC.splice(j,1)}
  if(typeof attachLogicGen==='function')attachLogicGen();
  if(typeof attachSpellGen==='function')attachSpellGen();
  if(typeof attachAccGen==='function')attachAccGen();   /* ตรรกศาสตร์: ตัวสร้างโจทย์ในเครื่อง (logic.js) */
  GEN_TOPICS=SUBJ.filter(s=>s.group==='gen'&&!s.child).map(s=>s.name);
  buildMix();
  if(typeof refreshSpecTopics==='function')refreshSpecTopics();
}
let SUBJ_ALL=[],GEN_TOPICS=[];
rebuildSubjects();
/* ชื่อวิชาเดิม → ชื่อปัจจุบัน (ใช้แปลงบัตรความรู้เก่าที่เก็บชื่อเดิมไว้) */
const topicName=t=>((SUBJ_CFG.alias||{})[t]||t);
const isSpecSub=id=>id==='spec'||id==='fin'||isAllSub(id)||SPEC.some(x=>x[0]===id)||String(id).startsWith('doc_');
const LEVEL_TXT={1:'ง่ายมาก พื้นฐาน ขั้นตอนเดียว',2:'ง่าย 1–2 ขั้นตอน',3:'ปานกลาง ระดับข้อสอบ ก.พ. ทั่วไป',4:'ยาก หลายขั้นตอน มีตัวลวง',5:'ยากมาก ระดับแข่งขันสูง ตัวลวงแนบเนียน'};
const LBL={T:'จริง',F:'ไม่จริง',U:'สรุปไม่ได้'};
const TFU=['T','F','U'];
const TH=['ก','ข','ค','ง','จ'];
const isTFU=q=>q.kind==='ineq'||(q.kind==='ineq2'&&q.fmt==='tfu');
const qLabel=q=>q.kind==='ineq'?q.text:q.kind==='ineq2'?(q.fmt==='tfu'?`${q.lines.join(' และ ')} ⇒ ${q.text}`:`${q.lines.join(' และ ')} ⇒ ข้อใดถูกแน่นอน`):q.stem;

/* ---------- prefs (per-viewer convenience) ---------- */
let P={subject:'ineq',count:5,mode:'now',levels:{},weak:{}};
/* งานที่ต้องรอให้ทุกไฟล์ใน js/ โหลดครบก่อน (ฟังก์ชันอยู่คนละไฟล์) */
const onAppReady=fn=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>fn()):fn();
try{const s=JSON.parse(localStorage.getItem('exam-drill-v1')||'null');if(s)P={...P,...s}}catch(e){}
if(P.subject&&!String(P.subject).startsWith('doc_')&&!SUBJ.some(s=>s.id===P.subject))P.subject=SUBJ[0].id;
const save=()=>{try{localStorage.setItem('exam-drill-v1',JSON.stringify(P))}catch(e){}};
/* ข้อมูลส่วนตัวในเครื่องแยกตามบัญชี: คะแนน/ระดับ (exam-drill-v1) ประวัติสอบ บันทึกข้อที่ตอบ ข้อสอบจริงที่ทำค้าง ชุดฝึกที่ทำค้าง
   คีย์หลักเป็นของบัญชีเจ้าของปัจจุบัน (exam-owner = uid, '' = ไม่ได้เข้าสู่ระบบ) · บัญชีอื่นเก็บไว้ที่ คีย์@uid
   เปลี่ยนบัญชี → เก็บของเดิม ดึงของบัญชีใหม่ แล้วโหลดหน้าใหม่ 1 ครั้ง · ของที่ทำตอนไม่ได้เข้าสู่ระบบ ยกให้บัญชีแรกที่เข้าสู่ระบบ */
/* ตั้งค่า AI และ key ก็ผูกกับบัญชี: ไม่ได้เข้าสู่ระบบจะไม่เห็น key ของบัญชีใด · key ที่ใส่ตอนไม่ได้เข้าสู่ระบบ ยกเข้าบัญชีแรกที่เข้าสู่ระบบ */
const AI_KEYS=['exam-drill-ai','exam-drill-ai-at','exam-drill-ai-kt'];
const ACCT_KEYS=['exam-drill-v1','exam-history-v1','exam-qlog','exam-mock-v1','exam-run',...AI_KEYS],OWNER_KEY='exam-owner';
/* รวม key ของตั้งค่า AI สองชุด (ชุดของบัญชีเป็นหลัก) · คืนรายการ key ที่ได้เพิ่ม */
function aiUnion(a,g){const add=[];if(!g)return{a,add};if(!a)a={};
  for(const [pv,c] of Object.entries(g)){if(!c||typeof c!=='object'||!('key' in c||'keys' in c))continue;
    const ks=k=>k?[...new Set((Array.isArray(k.keys)?k.keys:[k.key]).map(x=>String(x||'').trim()).filter(Boolean))]:[];
    const all=[...new Set([...ks(a[pv]),...ks(c)])];add.push(...ks(c));a[pv]={...c,...(a[pv]||{}),keys:all,key:(a[pv]&&a[pv].key)||all[0]||''}}
  if(!a.provider&&g.provider)a.provider=g.provider;return{a,add}}
function acctSwitch(uid){
  try{const ls=localStorage,cur=ls.getItem(OWNER_KEY),J=k=>{try{return JSON.parse(ls.getItem(k)||'null')}catch(e){return null}};
    /* ก่อนมีการแยก: ข้อมูลเดิมเป็นของบัญชีแรกที่เข้าสู่ระบบ · ถ้ายังไม่ได้เข้าสู่ระบบ ย้ายตั้งค่า AI ไปพักไว้ (ไม่แสดงให้ผู้ไม่ได้เข้าสู่ระบบ) รอยกให้บัญชีแรก */
    if(cur===null){if(uid){ls.setItem(OWNER_KEY,uid);return false}
      ls.setItem(OWNER_KEY,'');let moved=false;for(const k of AI_KEYS){const v=ls.getItem(k);if(v!=null){ls.setItem(k+'@?',v);ls.removeItem(k);moved=true}}return moved}
    if(cur===uid)return false;
    const prev=J('exam-drill-v1')||{},guest=cur===''&&uid?{P:prev,h:J('exam-history-v1')||[],q:J('exam-qlog')||{},ai:[J('exam-drill-ai'),J('exam-drill-ai@?')].filter(Boolean)}:null;
    for(const k of ACCT_KEYS){const v=ls.getItem(k);if(!guest){if(v==null)ls.removeItem(k+'@'+cur);else ls.setItem(k+'@'+cur,v)}
      const t=ls.getItem(k+'@'+uid);if(t==null)ls.removeItem(k);else ls.setItem(k,t);ls.removeItem(k+'@'+uid)}
    const pref={subject:prev.subject,count:prev.count,mode:prev.mode};
    let np=J('exam-drill-v1');if(!np)np={...pref,pass:0,unsyncedPass:0,unsyncedRounds:0};
    if(guest){const g=guest.P,u=g.unsyncedPass||0;
      if(u>0){np.pass=(np.pass||0)+u;np.unsyncedPass=(np.unsyncedPass||0)+u;np.unsyncedRounds=(np.unsyncedRounds||0)+(g.unsyncedRounds||0)}
      const h=(J('exam-history-v1')||[]).concat(Array.isArray(guest.h)?guest.h:[]);ls.setItem('exam-history-v1',JSON.stringify(h.slice(-300)));
      const q=J('exam-qlog')||{};for(const [k,e] of Object.entries(guest.q))if(e&&(!q[k]||q[k].t<e.t))q[k]=e;ls.setItem('exam-qlog',JSON.stringify(q));
      /* key ที่ใส่ตอนไม่ได้เข้าสู่ระบบ → รวมเข้าบัญชีนี้ (บันทึกเวลาเพิ่ม key เพื่อให้ซิงก์ขึ้นบัญชี) */
      let ai=J('exam-drill-ai'),add=[];for(const g of guest.ai){const r=aiUnion(ai,g);ai=r.a;add.push(...r.add)}
      if(ai&&guest.ai.length){const now=Date.now(),kt=J('exam-drill-ai-kt')||{add:{},del:{}};kt.add=kt.add||{};for(const k of add)kt.add[k]=now;
        ls.setItem('exam-drill-ai',JSON.stringify(ai));ls.setItem('exam-drill-ai-kt',JSON.stringify(kt));ls.setItem('exam-drill-ai-at',String(now))}
      for(const k of AI_KEYS)ls.removeItem(k+'@?')}
    ls.setItem('exam-drill-v1',JSON.stringify(np));ls.setItem(OWNER_KEY,uid);return true;
  }catch(e){return false}
}
/* ระดับรวมของผู้สอบ (ใช้กับทุกวิชา): ทำชุดข้อสอบผ่าน (ได้ 60% ขึ้นไป) = 1 คะแนน
   ระดับ 1 ที่ 5 คะแนน · ระดับถัดไปต้องเก็บเพิ่ม 1.5 เท่าของช่วงก่อนหน้า: 5 → 5+7.5=12.5 → 12.5+11.25=23.75 → 40.625 …
   คะแนนเป็นจำนวนเต็ม จึงต้องได้เกินเกณฑ์ (ระดับ 2 = 13 คะแนน, ระดับ 3 = 24, ระดับ 4 = 41) · เริ่มที่ระดับ 1 ตั้งแต่ 0 คะแนน */
const PASS_PCT=.6;
function levelInfo(n){n=Math.max(0,n||0);let lv=0,step=5,at=5,prev=0;while(n>=at){lv++;prev=at;step*=1.5;at+=step}
  if(!lv){lv=1;at=12.5}   /* เริ่มที่ระดับ 1 ตั้งแต่ 0 คะแนน ระดับ 2 ยังต้องได้เกิน 12.5 เหมือนเดิม */
  return{lv,from:prev,to:at,left:Math.ceil(at)-n}}
const myLevel=()=>levelInfo(P.pass).lv;
const lvOf=id=>myLevel();
/* เปลี่ยนจากระบบเดิม: นับชุดที่เคยผ่านจากประวัติสอบในเครื่องเป็นคะแนนเริ่มต้น */
if(P.pass==null){let h=[];try{h=JSON.parse(localStorage.getItem('exam-history-v1')||'[]')}catch(e){}
  P.pass=(Array.isArray(h)?h:[]).filter(x=>x&&x.pct>=PASS_PCT).length;P.unsyncedPass=P.pass;try{localStorage.setItem('exam-drill-v1',JSON.stringify(P))}catch(e){}}

/* ---------- helpers ---------- */
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
/* เอกสารนี้เป็นของบัญชีที่กำลังล็อกอินอยู่หรือไม่ (เอกสารที่ยังไม่เคยซิงก์ = ของเครื่องนี้ ใช้ได้เสมอ) */
const docMine=d=>!d||!d.ownerUid||typeof ME==='undefined'||!ME||d.ownerUid===ME.uid;
const fx=h=>h.replace(/≯/g,'<span class="nge">&gt;</span>').replace(/≮/g,'<span class="nge">&lt;</span>');
const c=(n,L)=>n===1?L:n+L;
const FR={2:'½',3:'⅓',4:'¼',5:'⅕'};
const rnd=a=>a[Math.floor(Math.random()*a.length)];
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/* ขนาดตัวอักษรของพื้นที่เนื้อหา (แถบ A− / A+ มุมขวาบน) จำไว้ในเครื่องนี้ */
(function(){
  const r=document.getElementById('fsr');if(!r)return;
  const set=v=>{v=Math.min(160,Math.max(80,Math.round(+v/10)*10||100));r.value=v;
    document.documentElement.style.setProperty('--fs',v/100);document.getElementById('fsv').textContent=v+'%';
    try{localStorage.setItem('exam-font',v)}catch(e){}};
  let v=100;try{v=+localStorage.getItem('exam-font')||100}catch(e){}
  set(v);
  r.addEventListener('input',()=>set(r.value));
  document.getElementById('fsdn').onclick=()=>set(+r.value-10);
  document.getElementById('fsup').onclick=()=>set(+r.value+10);
})();

/* ซ่อน/แสดงเมนูด้านซ้าย (จอคอม) จำไว้ในเครื่องนี้ · มือถือใช้ปุ่มเมนูด้านบนตามเดิม */
(function(){
  const b=document.getElementById('sidetog');if(!b)return;
  const set=off=>{document.body.classList.toggle('side-off',off);b.setAttribute('aria-pressed',off);b.textContent=off?'☰ แสดงเมนู':'☰ ซ่อนเมนู';
    try{localStorage.setItem('exam-side-off',off?'1':'')}catch(e){}};
  let off=false;try{off=localStorage.getItem('exam-side-off')==='1'}catch(e){}
  set(off);b.onclick=()=>set(!document.body.classList.contains('side-off'));
})();
