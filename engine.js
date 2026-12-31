// Works out which course fills which requirement. No page code in here.
const SUBJ = {CS:'COMPSCI',EE:'EL ENG',ELENG:'EL ENG',ENG:'ENGIN',E:'ENGIN',ENGINEERING:'ENGIN',DS:'DATA',SOC:'SOCIOL',STATS:'STAT',STATISTICS:'STAT',
  IEOR:'IND ENG',INDENG:'IND ENG',BIOENG:'BIO ENG',CIVENG:'CIV ENG',MECENG:'MEC ENG',NUCENG:'NUC ENG',CHMENG:'CHM ENG',POLSCI:'POL SCI',PBHLTH:'PBHLTH',COGNITIVESCIENCE:'COGSCI',JOURNALISM:'JOURN',CPLAN:'CYPLAN',MATHEMATICS:'MATH'};
function tidy(s){
  const m = String(s).toUpperCase().trim().replace(/\s+/g,' ').match(/^([A-Z &]+?)\s*([CWNH]?\d+[A-Z]*)$/);
  if(!m) return String(s).toUpperCase().trim().replace(/\s+/g,' ');
  const sub = m[1].trim();
  return (SUBJ[sub.replace(/ /g,'')]||sub)+' '+m[2];
}
const bare = c => tidy(c).replace(/ [CWN](?=\d)/,' ');
const ALIAS = {}, CATALOG = [], BYKEY = {};
for(const r of [...OTHERS,...HCE,...ELECTIVES]){
  const k = bare(r[0]); if(BYKEY[k]||ALIAS[k]) continue;
  const c = {code:r[0],title:r[1],units:r[2],note:r[3],also:r[4],key:k};
  CATALOG.push(c); BYKEY[k]=c;
  if(r[4]) for(const a of r[4].split('/')) if(/\d/.test(a)) ALIAS[bare(a)]=k;
}
Object.assign(ALIAS,{'STAT 140':'DATA 140','STAT 102':'DATA 102'});
const key = c => { const b=bare(c); return ALIAS[b]||b; };
const num = c => +(tidy(c).match(/ [A-Z]?(\d+)/)||[0,0])[1];
const subj = c => tidy(c).replace(/ [A-Z]?\d.*$/,'');
const occKey = c => String(c).toUpperCase().trim().replace(/\s+/g,' ').replace(/^([A-Z]+)(A\d)/,'$1 $2');
const isUD = c => { const n=num(c); return n>=100 && n<300; };
const isAC = c => /\dAC$/.test(tidy(c));

const HCE_K = new Set(HCE.map(r=>key(r[0]))), EL_K = new Set(ELECTIVES.map(r=>key(r[0])));
const CLUSTER_K = new Set(['DATA 100','COMPSCI 188','COMPSCI 189','MATH 170','STAT 133','STAT 134','DATA 140','STAT 154']);
const isEEUD = k => /^(EL ENG|COMPSCI|EECS) /.test(k) && num(k)>=100 && num(k)<195 && !/ 151L[AB]$/.test(k);

const GP = {'A+':4,A:4,'A-':3.7,'B+':3.3,B:3,'B-':2.7,'C+':2.3,C:2,'C-':1.7,'D+':1.3,D:1,'D-':.7,F:0};
const passed = g => g!=='F' && g!=='NP';
const lettered = g => passed(g) && g!=='P';
const cMinus = g => lettered(g) && !(g in GP && GP[g]<1.7);

const REQS = [
  {id:'m51',p:'major',sec:'Lower division',label:'Calculus I',opts:['MATH 51']},
  {id:'m52',p:'major',sec:'Lower division',label:'Calculus II',opts:['MATH 52']},
  {id:'m53',p:'major',sec:'Lower division',label:'Multivariable calculus',opts:['MATH 53']},
  {id:'m54',p:'major',sec:'Lower division',label:'Linear algebra',opts:['MATH 54','MATH 56']},
  {id:'m55',p:'major',sec:'Lower division',label:'Discrete mathematics',opts:['MATH 55']},
  {id:'u110',p:'major',sec:'Upper division core',label:'Abstract linear algebra',opts:['MATH 110']},
  {id:'u113',p:'major',sec:'Upper division core',label:'Abstract algebra',opts:['MATH 113']},
  {id:'u104',p:'major',sec:'Upper division core',label:'Real analysis',opts:['MATH 104']},
  {id:'u185',p:'major',sec:'Upper division core',label:'Complex analysis',opts:['MATH 185']},
  {id:'u128',p:'major',sec:'Upper division core',label:'Numerical analysis',opts:['MATH 128A']},
  {id:'cl0',p:'major',sec:'Data Science cluster',label:'Cluster elective',pool:'cluster'},
  {id:'cl1',p:'major',sec:'Data Science cluster',label:'Cluster elective',pool:'cluster'},
  {id:'cl2',p:'major',sec:'Data Science cluster',label:'Cluster elective',pool:'cluster'},
  {id:'e66',p:'eecs',sec:'Lower division',label:'EL ENG 66, formerly EECS 16A',opts:['EL ENG 66']},
  {id:'e64',p:'eecs',sec:'Lower division',label:'EL ENG 64, formerly EECS 16B',opts:['EL ENG 64']},
  {id:'epr',p:'eecs',sec:'Lower division',label:'Programming',opts:['ENGIN 7','COMPSCI 61A']},
  {id:'e61',p:'eecs',sec:'Lower division',label:'COMPSCI 61B or 61C',opts:['COMPSCI 61B','COMPSCI 61C']},
  {id:'ee0',p:'eecs',sec:'Upper division',label:'EE, CS or EECS course',pool:'eecs'},
  {id:'ee1',p:'eecs',sec:'Upper division',label:'EE, CS or EECS course',pool:'eecs'},
  {id:'ee2',p:'eecs',sec:'Upper division',label:'EE, CS or EECS course',pool:'eecs'},
  {id:'dfo',p:'ds',sec:'Lower division',label:'Foundations',opts:['DATA 8','STAT 20']},
  {id:'dpr',p:'ds',sec:'Lower division',label:'Programming',opts:['ENGIN 7','COMPSCI 61A','DATA 88C']},
  {id:'dpb',p:'ds',sec:'Lower division',label:'Probability',opts:['MATH 55','COMPSCI 70','DATA 88S','DATA 89','CIV ENG 93','MATH 10B']},
  {id:'dg0',p:'ds',sec:'Upper division',label:'Gateway',pool:'gate'},
  {id:'dh0',p:'ds',sec:'Upper division',label:'Human contexts and ethics',pool:'hce'},
  {id:'de0',p:'ds',sec:'Upper division',label:'Approved elective',pool:'elec'},
  {id:'de1',p:'ds',sec:'Upper division',label:'Approved elective',pool:'elec'},
];
const NEED_OF = {major:lettered,eecs:lettered,ds:cMinus};
function inPool(pool,c,path){
  const k=key(c.code), x=c.extra||[];
  if(pool==='cluster') return CLUSTER_K.has(k)||x.includes('cluster');
  if(pool==='eecs') return isEEUD(k)||x.includes('eecs');
  if(pool==='hce') return HCE_K.has(k);
  if(pool==='elec') return EL_K.has(k)||x.includes('elec');
  if(pool==='gate') return path==='B' ? (k==='DATA 131A') : k==='DATA 100';
}
const RANK = {done:2,now:1,planned:0};

function flatten(plan){
  const best={}, all=[];
  for(const t of plan.terms) for(const c of t.courses){
    const occ=t.school==='occ';
    const o={...c,k:occ?occKey(c.code):key(c.code),occ,status:t.status,term:t.id,grade:c.grade||''};
    all.push(o);
    if(!passed(o.grade)) continue;
    for(const k of occ?(EQUIV[o.k]||[]):[o.k]){const b=best[k]; if(!b||RANK[o.status]>RANK[b.status]) best[k]={...o,k};}
  }
  for(const e of EQUIV_PAIRS){ const got=e.need.map(n=>all.find(o=>o.occ&&o.k===n&&passed(o.grade)));
    if(got.every(Boolean)&&!best[e.gives]) best[e.gives]={...got.sort((a,b)=>RANK[a.status]-RANK[b.status])[0],k:e.gives,code:e.need.join(' + '),ids:got.map(g=>g.id)}; }
  return {all,list:Object.values(best)};
}
function subsets(arr,max){           // every subset up to max items, as masks
  const out=[{m:0,v:0,l:[]}];
  for(const a of arr) for(let i=0,n=out.length;i<n;i++) if(out[i].l.length<max)
    out.push({m:out[i].m|a.b,v:out[i].v+a.v,l:[...out[i].l,a]});
  return out;
}
const bits=n=>{let c=0;while(n){n&=n-1;c++}return c;};

function solve(plan,set={}){
  const off=set.off||[], REQ=REQS.filter(r=>!off.includes(r.p));
  const strict=set.strict!==false, path=set.path==='B'?'B':'A';
  const {all,list}=flatten(plan), fill={};
  const by=(a,b)=>RANK[b.status]-RANK[a.status];
  for(const r of REQ) if(r.opts){
    const ok=list.filter(c=>r.opts.includes(c.k)&&NEED_OF[r.p](c.grade)).sort((a,b)=>by(a,b)||r.opts.indexOf(a.k)-r.opts.indexOf(b.k));
    if(ok[0]) fill[r.id]=ok[0];
  }
  // Statistics 20 only works with 61A or Data C88C
  if(fill.dfo&&fill.dfo.k==='STAT 20'&&fill.dpr&&fill.dpr.k==='ENGIN 7'){
    const alt=list.find(c=>['COMPSCI 61A','DATA 88C'].includes(c.k)&&cMinus(c.grade)); if(alt) fill.dpr=alt; else delete fill.dpr;
  }
  // An upper division probability course can stand in, but then it is used up
  let spent=null;
  if(!fill.dpb&&!off.includes('ds')){ const alt=list.find(c=>['STAT 134','DATA 140','IND ENG 172','EECS 126'].includes(c.k)&&cMinus(c.grade)); if(alt){fill.dpb=alt;spent=alt.k;} }

  const pick=(pool,prog,cap)=>off.includes(prog)?[]:list.filter(c=>inPool(pool,c,path)&&NEED_OF[prog](c.grade)&&!(prog==='ds'&&c.k===spent)).sort(by).slice(0,cap);
  const P={cl:pick('cluster','major',8),ee:pick('eecs','eecs',8),g:pick('gate','ds',1),h:pick('hce','ds',4),el:pick('elec','ds',8)};
  if(path==='B') P.g2=off.includes('ds')?[]:list.filter(c=>c.k==='STAT 133'&&cMinus(c.grade));
  const id={},ids=[]; for(const c of [...P.cl,...P.ee,...P.g,...P.h,...P.el,...(P.g2||[])]) if(!(c.k in id)){id[c.k]=1<<ids.length;ids.push(c);}
  const W=a=>a.map(c=>({c,b:id[c.k],v:100+RANK[c.status]}));
  const math=ids.reduce((m,c)=>/^MATH /.test(c.k)?m|id[c.k]:m,0);
  const twin=(id['STAT 134']||0)|(id['DATA 140']||0);
  const val=(a,b)=>b.v-a.v;
  const CL=subsets(W(P.cl),3).filter(s=>!(id['STAT 134']&&id['DATA 140']&&(s.m&twin)===twin)).sort(val);
  const EE=subsets(W(P.ee),3).sort(val);
  const nEl=path==='B'?1:2, DS=[];
  for(const g of subsets(W(P.g),1)) for(const g2 of path==='B'?subsets(W(P.g2),1):[{m:0,v:0,l:[]}])
    for(const h of subsets(W(P.h),1)) for(const e of subsets(W(P.el),nEl)){
      if((g.m|g2.m|h.m)&e.m) continue;
      const m=g.m|g2.m|h.m|e.m; if(bits(m&math)>1) continue;
      DS.push({m,v:g.v*1.005+g2.v+h.v+e.v,g,g2,h,e});
    }
  DS.sort(val);
  let best=null,top=-1;
  for(const c of CL){
    if(c.v+EE[0].v+DS[0].v<=top) break;
    for(const e of EE){
      if(c.v+e.v+DS[0].v<=top) break;
      const o1=bits(c.m&e.m); if(o1>1) continue;
      for(const d of DS){
        const raw=c.v+e.v+d.v; if(raw<=top) break;
        const o2=bits(c.m&d.m); if(o2>1||(strict&&o1+o2>1)) continue;
        const o3=bits(e.m&d.m); if(strict&&o3) continue;
        const v=raw-(o1+o2+o3)*.1; if(v>top){top=v;best={c,e,d};}
      }
    }
  }
  const order=l=>l.map(x=>x.c);
  if(best){
    order(best.c.l).forEach((c,i)=>fill['cl'+i]=c);
    order(best.e.l).forEach((c,i)=>fill['ee'+i]=c);
    const d=best.d; if(d.g.l[0])fill.dg0=d.g.l[0].c; if(d.h.l[0])fill.dh0=d.h.l[0].c;
    if(path==='B'){ if(d.g2.l[0])fill.de0=d.g2.l[0].c; if(d.e.l[0])fill.de1=d.e.l[0].c; }
    else order(d.e.l).forEach((c,i)=>fill['de'+i]=c);
  }
  const uses={}; for(const r of REQ){const c=fill[r.id]; if(c)(uses[c.k]=uses[c.k]||[]).push(r);}
  const shared=ids.filter(c=>new Set((uses[c.k]||[]).filter(r=>r.pool).map(r=>r.p)).size>1);
  const missing=REQ.filter(r=>!fill[r.id]);
  return {REQ,all,list,fill,uses,shared,missing,done:REQ.filter(r=>fill[r.id]&&fill[r.id].status==='done').length};
}
function reqLabel(r,path){ return path==='B'&&r.id==='de0'?'Gateway, STAT 133':path==='B'&&r.id==='dg0'?'Gateway, DATA C131A':r.id==='dg0'?'Gateway, DATA C100':r.label; }

function gpa(cs){let u=0,p=0;for(const c of cs) if(!c.occ&&c.grade in GP){u+=c.units;p+=c.units*GP[c.grade];}return u?p/u:null;}

function units(plan,transfer){
  const ok=c=>passed(c.grade||'');
  const out=t=>t.season==='Transfer'||t.school==='occ';
  const listed=Math.min(70,plan.terms.filter(out).reduce((n,t)=>n+t.courses.reduce((s,c)=>s+(ok(c)?+c.units:0),0),0));
  const T=transfer==null?listed:Math.min(70,transfer);
  const r={transfer:T,known:transfer!=null,total:T,done:T,ud:0,udDone:0,out:0,outDone:0,senior:0,seniorDone:0};
  let run=T;
  for(const t of plan.terms){ if(out(t)) continue;
    const past=run>=90; let tu=0; const seen=t.courses.filter(ok);
    for(const c of seen){ const u=+c.units,d=t.status==='done'; tu+=u; if(d)r.done+=u;
      if(isUD(c.code)){ r.ud+=u; if(d)r.udDone+=u; if(subj(c.code)!=='MATH'){r.out+=u;if(d)r.outDone+=u;} } }
    if(past){r.senior+=tu;if(t.status==='done')r.seniorDone+=tu;}
    run+=tu;
  }
  r.total=run; return r;
}
