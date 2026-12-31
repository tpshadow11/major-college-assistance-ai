{
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const clone=o=>JSON.parse(JSON.stringify(o)), uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const PROG={igetc:'IGETC at Orange Coast',major:'Applied Mathematics major',eecs:'EECS minor',ds:'Data Science minor',college:'College and campus'};
const SEAS={Transfer:-1,Spring:0,Summer:1,Fall:2}, STAT={done:'Completed',now:'In progress',planned:'Planned'};
const GRADES=['','A+','A','A-','B+','B','B-','C+','C','C-','D+','D','D-','F','P','NP'];
const LS='gradtracker-v1', dlg=$('#dlg'), dl=$('#dl');
let placed=false, X=null;
let S={plans:{},set:{active:null,transfer:null,strict:true,path:'A',off:[],lang:'none',langName:'',cert:'no',checks:{}}}, hist=[], db=null, ready=false, R=null, U=null;
let open=new Set(['igetc','major','eecs','ds']);

const plan=()=>S.plans[S.set.active];
const tname=t=>t.season==='Transfer'?'Before Berkeley':t.season+' '+t.year;
const isOcc=t=>t.school==='occ', progs=()=>['major','eecs','ds'].filter(q=>!(S.set.off||[]).includes(q));
const usesOf=c=>R.REQ.filter(q=>{const f=R.fill[q.id];return f&&(f.id===c.id||(f.ids||[]).includes(c.id));});
const tkey=t=>t.year*3+SEAS[t.season];
const sortTerms=p=>p.terms.sort((a,b)=>tkey(a)-tkey(b)||(isOcc(a)?-1:1));
const info=c=>OCC[occKey(c.code)]||BYKEY[key(c.code)]||{};
const find=id=>{for(const t of plan().terms)for(const c of t.courses)if(c.id===id)return{t,c};};
const lastTerm=()=>[...plan().terms].reverse().find(t=>t.courses.length);

/* ---------- saving ---------- */
let base=''; const sent={}; let chain=Promise.resolve();
const say=t=>$('#save').textContent=t;
function save(){
  try{localStorage.setItem(LS,JSON.stringify(S));}catch(e){}
  if(!db){say(ready?'Saved in this browser only':'Opening your plan');return;}
  const jobs=[];
  for(const [id,p] of Object.entries(S.plans)){const j=JSON.stringify(p);if(sent[id]!==j){sent[id]=j;jobs.push(()=>db.doc(base+'/plan-'+id).set(JSON.parse(j)));}}
  for(const id of Object.keys(sent))if(id!=='$'&&!S.plans[id]){delete sent[id];jobs.push(()=>db.doc(base+'/plan-'+id).delete());}
  const j=JSON.stringify(S.set);if(sent.$!==j){sent.$=j;jobs.push(()=>db.doc(base+'/settings').set(JSON.parse(j)));}
  if(!jobs.length)return;
  say('Saving');
  chain=chain.then(async()=>{try{for(const f of jobs)await f();say('Saved');}catch(e){if(/permission|denied|forbidden|not.?allowed/i.test(String(e&&(e.code||e.name)+' '+e.message))){db=null;return say('Saved in this browser only');}for(const k in sent)if(k!=='$')sent[k]='?';sent.$='?';say('Not saved. Your next change tries again.');}});
}
function change(f){ hist.push(clone(S)); if(hist.length>60)hist.shift(); f(); Object.values(S.plans).forEach(sortTerms); render(); save(); }
async function boot(){
  let local=null; try{local=JSON.parse(localStorage.getItem(LS));}catch(e){}
  const useLocal=()=>{if(ready)return;ready=true;if(local&&local.plans)S=local;render();say('Saved in this browser only');};
  const timer=setTimeout(useLocal,10000);
  try{
    const has=window.claude&&claude.use, [d,user]=has?await Promise.all([claude.use('db'),claude.use('user')]):[];
    const me=d&&user?await user.id():null;
    if(!me){clearTimeout(timer);return useLocal();}
    base='data/users/'+me;
    const got=await d.collection(base).get();
    if(got.metadata&&got.metadata.fromCache&&!got.docs.length) return;     // offline: the timer falls back
    if(ready&&hist.length) return;                                         // already editing the local copy
    const plans={}; let set=null, moved=false;
    got.docs.forEach(x=>{const v=clone(x.data());if(x.id==='settings')set=v;else if(x.id.startsWith('plan-'))plans[x.id.slice(5)]=v;});
    if(!Object.keys(plans).length&&await user.isOwner()){                  // first version kept one shared plan
      const [ps,st]=await Promise.all([d.collection('plans').get(),d.doc('settings/main').get()]);
      ps.docs.forEach(x=>{plans[x.id]=clone(x.data());moved=true;}); if(st.exists)set=clone(st.data());
    }
    clearTimeout(timer); db=d; ready=true; S.plans=plans; if(set)S.set={...S.set,...set};
    if(!moved){for(const i in plans)sent[i]=JSON.stringify(plans[i]);if(set)sent.$=JSON.stringify(S.set);}
    if(!S.plans[S.set.active])S.set.active=Object.keys(S.plans)[0]||null;
    render(); say(Object.keys(S.plans).length?'Saved':''); if(moved)save();
  }catch(e){clearTimeout(timer);useLocal();}
}

/* ---------- drawing ---------- */
function college(){
  const u=U,n=v=>Math.round(v*10)/10, ac=R.all.filter(c=>isAC(c.code)&&passed(c.grade));
  const m=(label,goal,all,done)=>({label,goal,all,done,st:done>=goal?'done':all>=goal?'planned':'open',txt:`${n(done)} done, ${n(all)} with your plan, ${goal} needed`});
  const chk=(id,label,txt)=>({id,label,txt,st:S.set.checks[id]?'done':'open',manual:true});
  const cert=S.set.cert==='full', L=S.set.lang, b1=plan().terms.find(t=>!isOcc(t)&&t.year), before26=b1&&tkey(b1)<2026*3+2;
  const langOk=X.ls.lang||L==='sch3'||(L==='hs3'&&before26);
  const need=[!X.ls.r1a&&'reading and composition, part A',!X.ls.r1b&&'reading and composition, part B',!X.ls.qr&&'quantitative reasoning',!langOk&&'language'].filter(Boolean), bn=Object.keys(X.breadth).length;
  const auto=(id,label,ok,txt)=>ok?{id,label,txt:cert?'Covered by your full UC IGETC certification':txt,st:'done'}:chk(id,label,txt);
  const rows=[m('Total units',120,u.total,u.done),m('Upper division units',36,u.ud,u.udDone),m('Upper division units outside Math',6,u.out,u.outDone),
    m('Senior residence units',24,u.senior,u.seniorDone),
    {label:'American Cultures',st:ac.some(c=>c.status==='done')?'done':ac.length?'planned':'open',txt:ac[0]?ac[0].code:'One AC course. OCC has none on the approved list.'},
    chk('ahi','American History and Institutions','IGETC does not cover it. U.S. history or government courses, in high school or at OCC, can. Check CalCentral.'),
    auto('elw','Entry Level Writing',cert,'A full UC IGETC or Cal-GETC certification covers it'),
    auto('ess','Essential Skills',cert||!need.length,need.length?'Still to show: '+need.join(', '):'Your OCC courses and language cover reading and composition, math and language'),
    auto('breadth','Seven-Course Breadth',cert||bn===7,X.any?`OCC courses cover ${bn} of 7${bn<7?'. Open: '+LS_BREADTH.filter((_,i)=>!X.breadth[i]).map(b=>b[0]).join(', '):''}`:'A full UC IGETC certification covers it')];
  if(!u.known){rows[0].txt=`${n(u.done)} done, ${n(u.total)} with your plan, counting only listed courses`;rows[3].txt='Enter your transfer units below to work this out';}
  return rows;
}
const st=c=>!c?'open':c.status==='done'?'done':'planned';
function render(){
  $('#undo').disabled=!hist.length;
  const ids=Object.keys(S.plans).sort((a,b)=>(S.plans[a].order||0)-(S.plans[b].order||0));
  $('#plan').innerHTML=ids.map(i=>`<option value="${esc(i)}"${i===S.set.active?' selected':''}>${esc(S.plans[i].name)}</option>`).join('');
  $('#plan').hidden=ids.length<2;
  const p=plan();
  document.body.classList.toggle('new',ready&&!p);
  if(!p){ if(!ready)return;
    $('#verdict').textContent='Plan your transfer and track your major';$('#detail').textContent='Add your college courses and see which transfer, major and minor requirements they already meet.';$('#meters').innerHTML='';$('#reqs').innerHTML='';
    $('#terms').innerHTML='<div class="empty"><h3>Where did you start?</h3><p>You can change everything later. The planner covers Orange Coast College to UC Berkeley Applied Mathematics (Data Science cluster), with optional EECS and Data Science minors.</p><div class="row"><button class="b go" data-do="blankocc">I started at Orange Coast</button><button class="b" data-do="blank">I started at Berkeley</button></div></div>';return;}
  R=solve(p,S.set);X=solveTransfer(p,S.set);U=units(p,S.set.transfer);
  const C=college(), path=S.set.path, left=R.REQ.length-R.done, on=progs(), names=on.length===3?'your major and both minors':on.length===2?'your major and minor':'your major', miss=R.missing;
  $('#verdict').textContent=miss.length?`${miss.length} requirement${miss.length>1?'s':''} still need${miss.length>1?'':'s'} a course`:left?'This plan covers '+names:'You have finished '+names;
  const todo=[...new Set(R.REQ.filter(r=>R.fill[r.id]&&R.fill[r.id].status!=='done').map(r=>R.fill[r.id].code))];
  const spare=R.list.filter(c=>c.status!=='done'&&!c.occ&&!R.uses[c.k]&&!isAC(c.code)&&!/151L[AB]$/.test(c.k)).map(c=>c.code);
  $('#detail').textContent=(miss.length?'Open: '+miss.map(r=>reqLabel(r,path)+' ('+{major:'major',eecs:'EECS',ds:'Data Science'}[r.p]+')').join(', ')+'. ':'')+(todo.length?`Still to pass: ${todo.join(', ')}. `:'')+(spare.length?`Not needed for any requirement: ${spare.join(', ')}.`:'');
  const seg={college:C.map(r=>r.st)};if(X.any)seg.igetc=X.slots.map(g=>st(X.fill[g.id]));for(const q of on)seg[q]=REQS.filter(r=>r.p===q).map(r=>st(R.fill[r.id]));
  const rank={done:0,planned:1,open:2};
  $('#meters').innerHTML=Object.keys(PROG).filter(q=>seg[q]).map(q=>{const a=[...seg[q]].sort((x,y)=>rank[x]-rank[y]);return`<button class="meter ${q}" data-prog="${q}"><span>${PROG[q]}<small>${a.filter(x=>x==='done').length} of ${a.length}</small></span><div class="bar">${a.map(x=>`<i class="${x}"></i>`).join('')}</div></button>`}).join('');

  const y=scrollY;
  $('#reqs').innerHTML=transferPanel()+on.map(q=>{
    const rs=REQS.filter(r=>r.p===q);let sec='';
    const g=gpa([...new Set(rs.filter(r=>q!=='major'||!r.sec.startsWith('Lower')).map(r=>R.fill[r.id]).filter(Boolean))]);
    return`<details class="prog ${q}" data-p="${q}"${open.has(q)?' open':''}><summary>${PROG[q]}<small>${rs.filter(r=>R.fill[r.id]).length} of ${rs.length} covered</small></summary><div class="in">${rs.map(r=>{
      const c=R.fill[r.id],s=st(c),h=r.sec!==sec?`<h3>${sec=r.sec}</h3>`:'';
      const t=c&&p.terms.find(t=>t.id===c.term);
      return h+`<button class="req ${s}" data-req="${r.id}"><i class="tick ${s}"></i><span><b>${c?esc(c.code):esc(reqLabel(r,path))}</b>${c?`<small>${esc(reqLabel(r,path))}</small>`:''}</span><em>${c?esc(tname(t)):'Choose course'}</em></button>`}).join('')}
      ${g!=null?`<p class="note">GPA from the grades you entered: <b>${g.toFixed(2)}</b>. The minimum is 2.0.</p>`:''}${NOTES[q]()}</div></details>`}).join('')
  +`<details class="prog college" data-p="college"${open.has('college')?' open':''}><summary>${PROG.college}<small>${C.filter(r=>r.st!=='open').length} of ${C.length} covered</small></summary><div class="in">${C.map(r=>r.manual?
    `<label class="chk"><input type="checkbox" id="k-${r.id}" data-check="${r.id}"${S.set.checks[r.id]?' checked':''}><span>${r.label}<small>${r.txt}</small></span></label>`:
    `<div class="req ${r.st}"><i class="tick ${r.st}"></i><span><b>${r.label}</b><small>${esc(r.txt)}</small></span></div>`).join('')}
    <label class="fld">All transfer units on your record<input type="number" id="transfer" min="0" max="150" inputmode="decimal" placeholder="e.g. 60" value="${S.set.transfer??''}"></label>
    <p class="note">Leave this empty to use the OCC courses you listed. Up to 70 lower division transfer units count toward the 120. <a href="https://lsadvising.berkeley.edu/sites/default/files/ls_degree_reqs_transfer_students_fa25after.pdf">L&amp;S transfer rules</a></p></div></details>`
  +`<details class="prog college" data-p="dates"${open.has('dates')?' open':''}><summary>Paperwork and advisor checks</summary><div class="in">${paperwork()}</div></details>`;
  $('#terms').innerHTML=p.terms.map(t=>`<div class="term${isOcc(t)?' occ':''}" data-term="${esc(t.id)}"><h3>${esc(tname(t))}<span>${t.courses.reduce((s,c)=>s+ +c.units,0)} units</span></h3><p class="sch">${isOcc(t)?'Orange Coast College':t.season==='Transfer'?'Transfer credit':'UC Berkeley'}</p>
    <select data-status="${esc(t.id)}" id="s-${esc(t.id)}" aria-label="Status of ${esc(tname(t))}">${Object.entries(STAT).map(([k,v])=>`<option value="${k}"${t.status===k?' selected':''}>${v}</option>`).join('')}</select>
    ${t.courses.map(c=>card(c,t)).join('')}<button class="b add" data-add="${esc(t.id)}">Add course</button></div>`).join('');
  scrollTo(0,y);
  if(!placed){placed=true;const n=p.terms.find(t=>t.status!=='done'),i=p.terms.indexOf(n),el=$('#terms').children[Math.max(0,i-1)];if(n&&el)$('#terms').scrollLeft=el.offsetLeft-$('#terms').offsetLeft;}
}
function tags(c,t){
  if(!passed(c.grade||''))return'<span class="f">Not passed, does not count</span>';
  const u=usesOf(c),out=[],by={};
  if(isOcc(t)){const g=X.slots.filter(g=>X.fill[g.id]&&X.fill[g.id].id===c.id);if(g.length)out.push(`<span class="igetc">IGETC ${g.map(g=>g.n).join(', ')}</span>`);}
  u.forEach(r=>(by[r.p]=by[r.p]||[]).push(r));
  for(const q in by)out.push(`<span class="${q}">${{major:'Major',eecs:'EECS',ds:'Data Science'}[q]}</span>`);
  if(!isOcc(t)&&isAC(c.code))out.push('<span class="college">American Cultures</span>');
  if(!out.length)out.push(`<span class="x">${/151L[AB]$/.test(key(c.code))?'Lab for EECS 151':'Units only'}</span>`);
  return out.join('');
}
const eqv=c=>{const k=occKey(c.code),pr=EQUIV_PAIRS.find(e=>e.need.includes(k));return (EQUIV[k]||[]).join(' and ')||(pr?pr.gives+' with '+pr.need.filter(n=>n!==k).join(' and '):'');};
function card(c,t0){
  const t=c.title||info(c).title||'';
  return`<button class="course" draggable="true" data-course="${esc(c.id)}"><b>${esc(c.code)}<span>${esc(c.units)} units${c.grade?', '+esc(c.grade):''}</span></b>${t?`<small>${esc(t)}</small>`:''}${isOcc(t0)&&eqv(c)?`<small class="eq">Counts as ${esc(eqv(c))}</small>`:''}<div class="tags">${tags(c,t0)}</div></button>`;
}
function transferPanel(){
  if(!X.any&&!plan().terms.some(isOcc))return`<div class="in" style="padding:16px 20px;border-bottom:1px solid var(--line)"><b>Transferring from Orange Coast College?</b><p class="note" style="margin:4px 0 10px">Add your OCC semesters to see how those courses count here.</p><button class="b" data-do="occterm">Add OCC semester</button></div>`;
  const row=(id,label,c,n)=>{const s=st(c),t=c&&c.term&&plan().terms.find(t=>t.id===c.term);return`<button class="req ${s}" ${id==='g6'?'data-do="lang"':`data-req="${id}"`}><i class="tick ${s}"></i><span><b>${c?esc(c.code):label}</b>${c?`<small>${c.note?esc(c.note):label}</small>`:''}</span><em>${n?'Area '+n:t?esc(tname(t)):'Choose course'}</em></button>`;};
  const L=S.set.lang||'none';
  return`<details class="prog igetc" data-p="igetc"${open.has('igetc')?' open':''}><summary>${PROG.igetc}<small>${X.slots.length-X.open.length} of ${X.slots.length} covered</small></summary><div class="in">
  <h3>UC IGETC areas</h3>${X.slots.map(g=>row(g.id,g.label,X.fill[g.id],g.n)).join('')}
  <label class="fld">Language<select id="lang" style="max-width:220px">${Object.entries(LANGS).map(([k,v])=>`<option value="${k}"${L===k?' selected':''}>${v}</option>`).join('')}</select></label>
  ${L!=='none'?`<label class="fld">Which language<input id="langName" maxlength="40" style="width:180px" value="${esc(S.set.langName||'')}" placeholder="e.g. Vietnamese"></label>`:''}
  ${L==='hs2'||L==='sch2'?`<p class="note">${L==='hs2'?'Two years meets IGETC area 6A with a C or better.':'Two years, from grade 6 up, meets IGETC area 6A with a C or better.'} Berkeley's own language rule asks for three, so two years count only through a full UC IGETC certification.</p>`:''}
  ${L==='exam'?'<p class="note">IGETC and Berkeley use different score cutoffs. Check both.</p>':''}
  <label class="fld">Certified on your OCC transcript<select id="cert"><option value="no">Not yet</option><option value="partial"${S.set.cert==='partial'?' selected':''}>Partly</option><option value="full"${S.set.cert==='full'?' selected':''}>In full, UC IGETC</option></select></label>
  <p class="note">${S.set.cert==='partial'?'L&amp;S does not accept partial certification. ':''}Certification is not automatic: OCC issues it when you ask, with your high school transcript on file if you use it for language. Courses need a C or better.</p>
  <h3>Mathematics AS-T</h3>${AST.map(a=>row(a.id,a.label,X.ast[a.id])).join('')}
  <p class="note">The AS-T also needs 60 transferable units and a 2.0 GPA. You have ${X.cs.reduce((n,c)=>n+(cGrade(c.grade)?+c.units:0),0)} listed. <a href="https://assist.org/transfer/results?year=75&amp;institution=74&amp;agreement=79&amp;agreementType=to&amp;view=agreement&amp;viewBy=major">ASSIST agreements</a> <a href="https://orangecoastcollege.edu/services-support/counseling/transfer-center/igetc-opt3-24-25-ada.pdf">OCC IGETC rules</a></p></div></details>`;
}
const NOTES={
  major:()=>`<p class="note">Letter grades only, with a 2.0 in the upper division courses. Your faculty advisor signs off on the three-course cluster. <a href="https://math.berkeley.edu/undergraduate/major/applied">Math requirements</a></p>`,
  eecs:()=>`<p class="note">Letter grades only. Courses numbered 195 to 199 don't count. EECS minors get no enrollment priority. <a href="https://eecs.berkeley.edu/resources/undergrads/minors/eecs/">EECS minor requirements</a></p>`,
  ds:()=>`<label class="fld">Pathway<select id="path"><option value="A"${S.set.path!=='B'?' selected':''}>DATA C100</option><option value="B"${S.set.path==='B'?' selected':''}>DATA C131A + STAT 133</option></select></label>
    <label class="chk"><input type="checkbox" id="strict"${S.set.strict!==false?' checked':''}><span>Use the strict L&amp;S overlap rule<small>One upper division course shared between the major and both minors in total, and none shared between the minors. Untick to use the looser rules on the minors' own pages.</small></span></label>
    <p class="note">${R.shared.length?'Shared now: '+R.shared.map(c=>esc(c.code)).join(', ')+'. ':'Nothing is shared now. '}Letter grades of C- or better, 2.0 overall. No more than one Math department course. <a href="https://cdss.berkeley.edu/dsus/academics/data-science-minor">Minor requirements</a> <a href="https://docs.google.com/document/d/1OvQls_dcVndFVqcgufywEnUzXHovrWKLLFTXa8a3VyI/edit">Elective list</a></p>`
};
const START={'Spring 2027':'January 19, 2027','Summer 2027':'May 24, 2027'};
function paperwork(){
  const t=lastTerm(),n=t?tname(t):'your last semester',d=START[n];
  const c=(id,a,b)=>`<label class="chk"><input type="checkbox" id="k-${id}" data-check="${id}"${S.set.checks[id]?' checked':''}><span>${a}<small>${b}</small></span></label>`;
  return`<p class="note">Based on finishing in ${esc(n)}.</p>`+
  c('ds-dec','Declare the Data Science minor',`Before the first day of classes of your graduation term${d?': '+d:''}`)+
  c('ee-dec','Declare the EECS minor','At least one semester before you graduate. You need four requirements done or in progress.')+
  c('cluster','Get the Data Science cluster approved','Faculty advisor sign-off')+
  c('overlap','Ask whether the minors may share a course','The Data Science page allows it. L&amp;S does not allow it between its own minors and applies the stricter rule.')+
  c('ee-form','Send the EECS completion form','By the tenth week of your final semester')+
  c('ds-form','Send the Data Science completion form','During your graduation term, by the last day of classes')+
  `<p class="note">Rules were read from department pages in December 2026. CalCentral and your advisors have the final say. <a href="https://lsadvising.berkeley.edu/majors-minors/minors">L&amp;S minor rules</a></p>`;
}

/* ---------- dialogs ---------- */
const show=h=>{dl.innerHTML='<button class="b close" data-do="close">Close</button>'+h;if(!dlg.open)dlg.showModal();dl.scrollTop=0;};
const termOpts=(sel,occ)=>plan().terms.filter(t=>isOcc(t)===!!occ).map(t=>`<option value="${esc(t.id)}"${t.id===sel?' selected':''}>${esc(tname(t))}</option>`).join('');
let ctx={};
function without(id){const q=clone(plan());q.terms.forEach(t=>t.courses=t.courses.filter(c=>c.id!==id));return solve(q,S.set);}
function courseDlg(id){
  const f=find(id);if(!f)return;const{c,t}=f,i=info(c),u=usesOf(c),w=without(id),oc=isOcc(t),ig=oc?X.slots.filter(g=>X.fill[g.id]&&X.fill[g.id].id===c.id):[];
  const gone=w.missing.filter(r=>!R.missing.some(m=>m.id===r.id));
  const x=c.extra||[],box=(k,l)=>`<label class="chk"><input type="checkbox" id="x-${k}" data-extra="${k}"${x.includes(k)?' checked':''}><span>${l}</span></label>`;
  show(`<h2>${esc(c.code)}</h2><p>${esc(c.title||i.title||'')}${i.note?`<br><span style="color:var(--dim)">${esc(i.note[0].toUpperCase()+i.note.slice(1))}</span>`:''}</p>
  ${oc?`<p class="msg">${eqv(c)?`ASSIST lists it as ${esc(eqv(c))} at Berkeley. `:OCC[occKey(c.code)]?'It transfers as units, with no direct Berkeley match in this tool. ':'It is not on the 2024-2025 UC-transferable list. Check the year you took it. '}${ig.length?'It fills IGETC area '+ig.map(g=>g.n).join(' and ')+'. ':''}${(OCC[occKey(c.code)]||{areas:[]}).areas.length?'Approved for IGETC '+OCC[occKey(c.code)].areas.join(', ')+'.':''}</p>`:''}
  <p class="msg"${oc&&!u.length?' hidden':''}>${u.length?'Fills '+u.map(r=>esc(reqLabel(r,S.set.path))+' ('+PROG[r.p]+')').join(' and ')+'. ':'Adds units but fills no major or minor requirement. '}${t.status!=='done'?gone.length?`Without it, you would still need: ${gone.map(r=>esc(reqLabel(r,S.set.path))+' ('+PROG[r.p]+')').join(', ')}.`:'You could drop it and still cover the same requirements.':''}</p>
  <div class="row"><label>Semester<select id="c-term">${termOpts(t.id,oc)}</select></label><label>Units<input id="c-units" type="number" min="0" max="20" step="0.5" value="${esc(c.units)}"></label><label>Grade<select id="c-grade">${GRADES.map(g=>`<option${g===(c.grade||'')?' selected':''} value="${g}">${g||'Not entered'}</option>`).join('')}</select></label></div>
  ${oc?'':`<details><summary style="padding:8px 0;font-size:15px">An advisor approved this as something else</summary>${box('cluster','Counts as a major cluster elective')}${box('eecs','Counts as an EECS upper division course')}${box('elec','Counts as a Data Science elective')}</details>`}
  <div class="row"><button class="b warn" data-remove="${esc(id)}">Remove course</button></div>`);
  ctx={id};
}
function eligible(r){return CATALOG.filter(c=>r.opts?r.opts.includes(c.key):inPool(r.pool==='elec'&&S.set.path==='B'&&r.id==='de0'?'x33':r.pool,c,S.set.path)||(r.id==='de0'&&S.set.path==='B'&&c.key==='STAT 133'));}
const occItem=o=>({code:o.code,title:o.title,units:o.units,key:o.code,occ:true,note:[o.areas.length&&'IGETC '+o.areas.join(', '),eqv(o)&&'counts as '+eqv(o)].filter(Boolean).join('. ')});
const OCC_LIST=OCC_ROWS.map(r=>occItem(OCC[r[0]]));
function slotOf(id){const g=IGETC.find(g=>g.id===id),a=AST.find(a=>a.id===id);
  if(g)return{label:g.label,prog:'IGETC area '+g.n,cur:X.fill[id],src:OCC_LIST.filter(c=>inArea(OCC[c.code],g,9999)&&(c.units>=3||id==='g5c'))};
  if(a)return{label:a.label,prog:'Mathematics AS-T',cur:X.ast[id],src:OCC_LIST.filter(c=>a.opts.includes(c.code))};}
function picker({req,term}){
  const sl=req&&slotOf(req),r=req&&!sl&&REQS.find(x=>x.id===req),cur=sl?sl.cur:r&&R.fill[r.id],T=term&&plan().terms.find(t=>t.id===term),occ=!!sl||!!(T&&isOcc(T));
  if(cur&&cur.status==='done'&&cur.id)return courseDlg(cur.id);
  const mine=plan().terms.filter(t=>isOcc(t)===occ);
  if(!mine.length)return termDlg(occ);
  const def=term||(cur&&cur.status!=='done'?cur.term:(mine.find(t=>t.status!=='done')||mine.at(-1)).id);
  const via=r&&r.opts?OCC_LIST.filter(c=>(EQUIV[c.code]||[]).some(k=>r.opts.includes(k))).map(c=>c.code):[];
  ctx={req,term,cur,occ,sl};
  show(`<h2>${sl?sl.label:r?esc(reqLabel(r,S.set.path)):occ?'Add Orange Coast courses':'Add courses'}</h2>${sl||r?`<p>${sl?sl.prog:PROG[r.p]}${cur?`. Filled by ${esc(cur.code)} now.`:''}</p>`:''}
  ${via.length?`<p class="msg">At Orange Coast College, ${via.join(' or ')} also meets this.</p>`:''}
  <div class="row"><label style="flex:2 1 220px">Search<input id="q" autocomplete="off" placeholder="Code or title, such as ${occ?'PSYC A100':'EE 123'}"></label><label>Put it in<select id="p-term">${termOpts(def,occ)}</select></label></div>
  <p class="note" id="added" role="status" style="margin:0"></p>
  ${cur&&!cur.occ?`<label class="chk"><input type="checkbox" id="p-swap" checked><span>Take ${esc(cur.code)} out of the plan</span></label>`:''}
  <div class="hits" id="hits"></div>${cur&&cur.id?`<button class="b" data-course="${esc(cur.id)}">Edit ${esc(cur.code)}</button>`:''}`);
  hits();if(matchMedia('(pointer:fine)').matches)$('#q').focus();
}
function hits(){
  const q=$('#q').value.trim(),occ=ctx.occ,r=ctx.sl||(ctx.req&&REQS.find(x=>x.id===ctx.req)),src=ctx.sl?ctx.sl.src:occ?OCC_LIST:r?eligible(r):CATALOG,clean=occ?occKey:tidy,ky=occ?occKey:key;
  const Q=q.toUpperCase(),kq=q?(occ?q:bare(q)):'',sq=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'');
  const have=new Set(occ?X.cs.map(c=>c.k):R.all.filter(c=>!c.occ).map(c=>c.k));
  let l=src.filter(c=>!have.has(c.key)&&(!q||sq(c.key).includes(sq(kq))||sq(c.code+' '+(c.also||'')).includes(sq(q))||c.title.toUpperCase().includes(Q)));
  const n=l.length;l=l.slice(0,60);
  const could=c=>[CLUSTER_K.has(c.key)&&'major cluster',isEEUD(c.key)&&'EECS upper division',HCE_K.has(c.key)&&'ethics',EL_K.has(c.key)&&'Data Science elective'].filter(Boolean).join(', ');
  const lim=c=>/^COMPSCI 1/.test(c.key)?'CS majors get fall and spring seats first':'';
  $('#hits').innerHTML=l.map(c=>`<button class="req open" data-pick="${esc(c.key)}"><i></i><span><b>${esc(c.code)}</b><small>${esc(c.title)}</small><small>${esc([c.also&&c.also!==c.code?'Also '+c.also.split('/').slice(1).join(', '):'',!r&&!occ&&could(c)?'Could count as '+could(c):'',c.note,lim(c)].filter(Boolean).join('. '))}</small></span><em>${c.units} units</em></button>`).join('')
   +(n>60?`<p class="note">${n-60} more. Search to narrow the list.</p>`:'')
   +(!n&&!q?'<p class="note">Every course on this list is already in your plan.</p>':'')
   +(q&&/\d/.test(q)&&!src.some(c=>c.key===ky(q))&&!have.has(ky(q))?`<div class="msg" style="margin:10px 0"><p>${r?`${esc(clean(q))} is not on the list for this requirement.`:`${esc(clean(q))} is not in the built-in list.`} You can still add it to your plan.</p><div class="row" style="margin-top:8px"><label>Units<input id="cu" type="number" min="0" max="20" step="0.5" value="4"></label><button class="b go" data-custom="${esc(clean(q))}">Add ${esc(clean(q))}</button></div></div>`:'');
}
function addCourse(c){
  const tid=$('#p-term').value,sw=$('#p-swap')&&$('#p-swap').checked&&ctx.cur;
  change(()=>{const p=plan();if(sw)p.terms.forEach(t=>t.courses=t.courses.filter(x=>key(x.code)!==sw.k));p.terms.find(t=>t.id===tid).courses.push({id:uid(),code:c.code,units:c.units,grade:'',extra:[]});});
  if(ctx.term){$('#added').textContent='Added '+c.code+'. Keep going, or close when you are done.';$('#q').value='';hits();if(matchMedia('(pointer:fine)').matches)$('#q').focus();}else dlg.close();
}
function termDlg(occ){const y=new Date().getFullYear();show(`<h2>Add a semester</h2><div class="row"><label>School<select id="n-c"><option value="">UC Berkeley</option><option value="occ"${occ===true?' selected':''}>Orange Coast College</option></select></label><label>Season<select id="n-s"><option>Fall</option><option>Spring</option><option>Summer</option></select></label><label>Year<input id="n-y" type="number" min="2015" max="2045" value="${occ===true?y-1:Math.max(y,2027)}"></label><button class="b go" data-do="newterm">Add</button></div><p id="n-m" class="note"></p>
  ${plan().terms.some(t=>!t.courses.length)?'<h3>Empty semesters</h3>'+plan().terms.filter(t=>!t.courses.length).map(t=>`<div class="fld">${esc(tname(t))}<button class="b warn" data-rmterm="${esc(t.id)}">Remove</button></div>`).join(''):''}`);}
function plansDlg(){show(`<h2>Plans and settings</h2><p>Copy a plan to try a different set of courses without touching the original.</p>${Object.entries(S.plans).sort((a,b)=>a[1].order-b[1].order).map(([i,p])=>`<div class="fld"><input class="f1" id="pn-${esc(i)}" data-pname="${esc(i)}" value="${esc(p.name)}" aria-label="Plan name"><button class="b" data-copyplan="${esc(i)}">Copy</button>${Object.keys(S.plans).length>1?`<button class="b warn" data-rmplan="${esc(i)}">Delete</button>`:''}</div>`).join('')}
  <div><b>Track</b>${[['eecs','EECS minor'],['ds','Data Science minor']].map(([k,l])=>`<label class="chk"><input type="checkbox" id="o-${k}" data-track="${k}"${(S.set.off||[]).includes(k)?'':' checked'}><span>${l}</span></label>`).join('')}</div>
  <div><b>Backup</b><p class="note" style="margin:4px 0 8px">Copy your plans as text to move them to another browser. Paste a backup here to load it.</p><div class="row"><button class="b" data-do="backup">Copy backup</button><label style="flex:2 1 200px"><input id="restore" placeholder="Paste a backup" aria-label="Paste a backup"></label><button class="b" data-do="restore">Load</button></div><p class="note" id="b-m" role="status"></p></div>`);}
function text(){
  const p=plan(),o=[p.name,'Applied Mathematics (Data Science cluster)'+progs().slice(1).map(q=>', '+PROG[q]).join(''),''];
  for(const t of p.terms){o.push(`${tname(t)}${isOcc(t)?', Orange Coast College':''} (${STAT[t.status].toLowerCase()}, ${t.courses.reduce((s,c)=>s+ +c.units,0)} units)`);t.courses.forEach(c=>o.push(`  ${c.code}, ${c.units} units${c.grade?', '+c.grade:''}`));o.push('');}
  if(X.any){o.push('UC IGETC, language: '+LANGS[S.set.lang||'none']+(S.set.langName?' ('+S.set.langName+')':''));X.slots.forEach(g=>o.push(`  ${g.n} ${g.label}: ${X.fill[g.id]?X.fill[g.id].code:'OPEN'}`));o.push('');}
  for(const q of progs()){o.push(PROG[q]);REQS.filter(r=>r.p===q).forEach(r=>o.push(`  ${reqLabel(r,S.set.path)}: ${R.fill[r.id]?R.fill[r.id].code:'OPEN'}`));o.push('');}
  o.push('Upper division courses shared between programs: '+(R.shared.map(c=>c.code).join(', ')||'none'));return o.join('\n');
}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b){if(e.target===dlg)dlg.close();return;}const d=b.dataset;
  if(d.tab)tab(d.tab);
  else if(d.prog){open.add(d.prog);tab('a');render();$(`details[data-p=${d.prog}]`).scrollIntoView({block:'start'});}
  else if(d.course)courseDlg(d.course);
  else if(d.req)picker({req:d.req});
  else if(d.add)picker({term:d.add});
  else if(d.pick)addCourse(ctx.occ?OCC[d.pick]:BYKEY[d.pick]);
  else if(d.do==='occterm')termDlg(true);
  else if(d.do==='lang')$('#lang').focus();
  else if(d.do==='backup'){const t=JSON.stringify({plans:S.plans,set:S.set});try{await navigator.clipboard.writeText(t);$('#b-m').textContent='Copied.';}catch(x){$('#restore').value=t;$('#b-m').textContent='Select the text in the box and copy it.';}}
  else if(d.do==='restore'){try{const v=JSON.parse($('#restore').value),ok=Object.values(v.plans).every(p=>typeof p.name==='string'&&p.terms.every(t=>SEAS[t.season]!=null&&t.courses.every(c=>typeof c.code==='string')));if(!ok||!Object.keys(v.plans).length)throw 0;change(()=>{S.plans=v.plans;S.set={...S.set,...v.set};if(!S.plans[S.set.active])S.set.active=Object.keys(S.plans)[0];});plansDlg();$('#b-m').textContent='Loaded.';}catch(x){$('#b-m').textContent='That text is not a backup from this tool. Nothing changed.';}}
  else if(d.do==='blankocc')change(()=>{const n=new Date(),y=n.getFullYear()+(n.getMonth()>6?1:0),T=(season,year,school)=>({id:uid(),season,year,school,status:(year+(season==='Fall'?.9:.45))<n.getFullYear()+n.getMonth()/12?'done':'planned',courses:[]});S.plans.main={name:'My plan',order:1,terms:[T('Fall',y-2,'occ'),T('Spring',y-1,'occ'),T('Fall',y-1,'occ'),T('Spring',y,'occ'),T('Fall',y,''),T('Spring',y+1,''),T('Fall',y+1,''),T('Spring',y+2,'')]};S.set.active='main';});
  else if(d.custom)addCourse({code:d.custom,units:+$('#cu').value||0});
  else if(d.remove){change(()=>{plan().terms.forEach(t=>t.courses=t.courses.filter(c=>c.id!==d.remove));});dlg.close();}
  else if(d.rmterm){change(()=>{const p=plan();p.terms=p.terms.filter(t=>t.id!==d.rmterm);});termDlg();}
  else if(d.copyplan){change(()=>{const i=uid();S.plans[i]=clone(S.plans[d.copyplan]);S.plans[i].name+=' copy';S.plans[i].order=Date.now();S.set.active=i;});plansDlg();}
  else if(d.rmplan){change(()=>{delete S.plans[d.rmplan];if(!S.plans[S.set.active])S.set.active=Object.keys(S.plans)[0];});plansDlg();}
  else if(d.do==='close')dlg.close();
  else if(d.do==='blank')change(()=>{S.plans.main={name:'My plan',order:1,terms:[{id:'tr',season:'Transfer',year:0,status:'done',courses:[]},{id:uid(),season:'Spring',year:2027,status:'planned',courses:[]}]};S.set.active='main';});
  else if(d.do==='newterm'){const s=$('#n-s').value,sc=$('#n-c').value,y=+$('#n-y').value;if(!(y>=2015&&y<=2045))return $('#n-m').textContent='Enter a year between 2015 and 2045.';if(plan().terms.some(t=>t.season===s&&t.year===y&&(t.school||'')===sc))return $('#n-m').textContent=`${s} ${y} is already in this plan.`;change(()=>plan().terms.push({id:uid(),season:s,year:y,school:sc,status:sc?'done':'planned',courses:[]}));dlg.close();}
  else if(b.id==='addterm'){if(plan())termDlg();}
  else if(b.id==='plans'){if(plan())plansDlg();}
  else if(b.id==='undo'){S=hist.pop();render();save();}
  else if(b.id==='copy'&&plan()){const t=text();try{await navigator.clipboard.writeText(t);b.textContent='Copied';setTimeout(()=>b.textContent='Copy plan for an advisor',1800);}catch(x){show(`<h2>Copy your plan</h2><p>Select the text and copy it.</p><pre style="white-space:pre-wrap;user-select:all">${esc(t)}</pre>`);}}
});
document.addEventListener('change',e=>{
  const x=e.target,d=x.dataset;
  if(x.id==='plan'){S.set.active=x.value;render();save();}
  else if(d.status)change(()=>{plan().terms.find(t=>t.id===d.status).status=x.value;});
  else if(d.check)change(()=>{S.set.checks[d.check]=x.checked;});
  else if(x.id==='transfer')change(()=>{const v=parseFloat(x.value);S.set.transfer=v>=0?v:null;});
  else if(x.id==='lang'||x.id==='langName'||x.id==='cert')change(()=>{S.set[x.id]=x.value.slice(0,40);});
  else if(d.track)change(()=>{const o=new Set(S.set.off||[]);x.checked?o.delete(d.track):o.add(d.track);S.set.off=[...o];});
  else if(x.id==='path')change(()=>{S.set.path=x.value;});
  else if(x.id==='strict')change(()=>{S.set.strict=x.checked;});
  else if(d.pname){if(x.value.trim())change(()=>{S.plans[d.pname].name=x.value.trim().slice(0,60);});}
  else if(ctx.id&&/^c-|^x-/.test(x.id)){change(()=>{const{c,t}=find(ctx.id);
    if(x.id==='c-units')c.units=Math.max(0,+x.value||0);
    if(x.id==='c-grade')c.grade=x.value;
    if(d.extra)c.extra=x.checked?[...(c.extra||[]),d.extra]:(c.extra||[]).filter(k=>k!==d.extra);
    if(x.id==='c-term'){t.courses=t.courses.filter(k=>k!==c);plan().terms.find(k=>k.id===x.value).courses.push(c);}});
    if(!d.extra){const f=x.id;courseDlg(ctx.id);$('#'+f).focus();}}
});
document.addEventListener('input',e=>{if(e.target.id==='q')hits();});
document.addEventListener('toggle',e=>{const p=e.target.dataset&&e.target.dataset.p;if(p&&e.target.isConnected)e.target.open?open.add(p):open.delete(p);},true);
let drag=null;
const T=e=>e.target.closest&&e.target.closest('.term'),clear=()=>document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));
document.addEventListener('dragstart',e=>{const c=e.target.closest('.course');if(c){drag=c.dataset.course;e.dataTransfer.setData('text/plain',drag);e.dataTransfer.effectAllowed='move';}});
document.addEventListener('dragover',e=>{const t=T(e);if(drag&&t){e.preventDefault();clear();t.classList.add('over');}});
document.addEventListener('drop',e=>{const t=T(e);clear();if(!drag||!t)return;e.preventDefault();const f=find(drag);drag=null;if(f&&f.t.id!==t.dataset.term&&isOcc(f.t)===isOcc(plan().terms.find(x=>x.id===t.dataset.term)))change(()=>{f.t.courses=f.t.courses.filter(c=>c!==f.c);plan().terms.find(x=>x.id===t.dataset.term).courses.push(f.c);});});
document.addEventListener('dragend',()=>{drag=null;clear();});
function tab(t){$('#main').className=t;document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===t));}
boot();
}
