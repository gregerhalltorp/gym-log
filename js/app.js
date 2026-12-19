const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAYS=['A','B','C'];
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmt=n=>n==null?'':String(n).replace('.',',');
const num=s=>{s=String(s??'').trim().replace(',','.');if(!s)return null;const v=Number(s);return Number.isFinite(v)?v:null};
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ymd(new Date());
const dlabel=s=>{const [y,m,d]=String(s).split('-').map(Number);return d+' '+MON[m-1]+(y!==new Date().getFullYear()?' '+y:'')};
const restSec=t=>{const m=String(t||'').match(/(\d+)/);if(!m)return 0;return /min/.test(t)?+m[1]*60:+m[1]};
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const sid=(d,k)=>d+'_'+k;
const clone=o=>JSON.parse(JSON.stringify(o));
const filled=e=>!!(e&&e.sets&&e.sets.some(s=>s.w!=null||s.r!=null));

/* ---------- Storage (this device) ---------- */
const KEY='gymlog.v1';
const ex=(id,name,sets,reps,rest,unit,weighted)=>({id,name,sets,reps,rest,unit,weighted});
const DEFAULT_PROGRAM={days:{
  A:{name:'Squat focus',exercises:[ex('a1','Hack squat',4,'6–8','2–3 min','reps',true),ex('a2','Bench press',3,'8','60–90 s','reps',true),ex('a3','Barbell or dumbbell row',3,'8–10','60–90 s','reps',true),ex('a4','Walking lunges',3,'10 per leg','60–90 s','reps',true),ex('a5',"Captain's chair knee raises or reverse crunch",3,'12','Straight into plank','reps',false),ex('a6','Plank',3,'45 s','60 s after each round','s',false)]},
  B:{name:'Hinge focus',exercises:[ex('b1','Romanian deadlift',4,'8','2–3 min','reps',true),ex('b2','Overhead press',3,'8','60–90 s','reps',true),ex('b3','Pull-ups or lat pulldown',3,'8–10','60–90 s','reps',true),ex('b4','Bulgarian split squat',3,'8 per leg','60–90 s','reps',true),ex('b5','Pallof press',3,'10 per side','Straight into dead bug','reps',true),ex('b6','Dead bug',3,'10 per side','60 s after each round','reps',false)]},
  C:{name:'Strength and carries',exercises:[ex('c1','Deadlift or trap bar deadlift',3,'5','2–3 min','reps',true),ex('c2','Incline dumbbell press',3,'10','60–90 s','reps',true),ex('c3','Seated cable row',3,'10','60–90 s','reps',true),ex('c4','Leg press or goblet squat',3,'12','60–90 s','reps',true),ex('c5','Calf raises',3,'15','60 s','reps',true),ex('c6','Ab wheel',3,'8–10','Straight into carry','reps',false),ex('c7',"Farmer's carry (per hand)",3,'30–40 m','Straight into side plank','m',true),ex('c8','Side plank',2,'30 s per side','60 s after each round','s',false)]}
}};
let store={program:clone(DEFAULT_PROGRAM),sessions:{},lastBackup:null},storageOk=true;
try{const raw=localStorage.getItem(KEY);if(raw){const s=JSON.parse(raw);if(s&&s.program&&s.sessions)store=s}}catch(e){storageOk=false}
let persisted=false;
function persist(){
  try{localStorage.setItem(KEY,JSON.stringify(store));if(!persisted&&navigator.storage&&navigator.storage.persist){persisted=true;navigator.storage.persist().catch(()=>{})}return true}
  catch(e){storageOk=false;return false}
}
const program=()=>store.program;
const sessions=()=>store.sessions;

let view='train',day=null,date=today(),draft=null,touched=false,saveT=null;
let hfilter='all',pday='A',pdraft=null,pdirty=false,pending=null;

function summ(e,x){
  const sets=(e.sets||[]).filter(s=>s.w!=null||s.r!=null);
  if(!sets.length)return '';
  const ws=sets.map(s=>s.w),rs=sets.map(s=>s.r),u=x&&x.unit;
  let w='';
  if(ws.some(v=>v!=null))w=(ws.every(v=>v===ws[0])?fmt(ws[0]):ws.map(v=>v==null?'–':fmt(v)).join(' / '))+' kg';
  const r=rs.some(v=>v!=null)?rs.map(v=>v==null?'–':fmt(v)).join(' / ')+(u==='s'?' s':u==='m'?' m':''):'';
  return [w,r].filter(Boolean).join(' × ');
}
function sorted(){return Object.entries(sessions()).sort((a,b)=>b[1].date.localeCompare(a[1].date)||b[0].localeCompare(a[0]))}
function lastFor(xid,exclude){
  for(const [id,s] of sorted()){if(id===exclude)continue;const e=s.entries&&s.entries[xid];if(filled(e))return {s,e}}
  return null;
}
function nextDay(){const l=sorted()[0];return l?DAYS[(DAYS.indexOf(l[1].day)+1)%3]:'A'}
function status(t){$('status').textContent=t}

/* ---------- Train ---------- */
function makeDraft(){
  const s=sessions()[sid(date,day)],d={date,day,entries:{}};
  for(const x of program().days[day].exercises){
    const se=s&&s.entries&&s.entries[x.id],n=Math.max(+x.sets||1,se&&se.sets?se.sets.length:0),sets=[];
    for(let i=0;i<n;i++){const q=se&&se.sets&&se.sets[i];sets.push({w:q&&q.w!=null?q.w:null,r:q&&q.r!=null?q.r:null})}
    d.entries[x.id]={name:x.name,sets,note:(se&&se.note)||''};
  }
  if(s&&s.entries)for(const k in s.entries)if(!d.entries[k])d.entries[k]=clone(s.entries[k]);
  return d;
}
function renderDays(){
  const nx=nextDay();
  $('days').innerHTML=DAYS.map(k=>{
    const p=program().days[k],last=sorted().find(([,s])=>s.day===k);
    const sub=k===nx?'<span class="nx">Up next</span>':`<span>${last?'Last '+esc(dlabel(last[1].date)):'Not done yet'}</span>`;
    return `<button class="day" data-d="${k}" aria-pressed="${k===day}"><b>Day ${k}</b><span>${esc(p?p.name:'')}</span>${sub}</button>`;
  }).join('');
  $('date').value=date;
}
function setRow(x,s,i,l){
  const q=l&&l.e.sets[i],lw=q&&q.w!=null?fmt(q.w):'',lr=q&&q.r!=null?fmt(q.r):'',u=x.unit==='s'?'s':x.unit==='m'?'m':'reps',id=esc(x.id);
  const r=`<label class="f"><input inputmode="decimal" data-k="r" id="r-${id}-${i}" aria-label="Set ${i+1} ${u}" placeholder="${esc(lr)}" value="${esc(fmt(s.r))}"><i>${u}</i></label>`;
  if(x.weighted===false)return `<div class="set nw" data-i="${i}"><span class="n">${i+1}</span>${r}</div>`;
  return `<div class="set" data-i="${i}"><span class="n">${i+1}</span><label class="f"><input inputmode="decimal" data-k="w" id="w-${id}-${i}" aria-label="Set ${i+1} weight" placeholder="${esc(lw)}" value="${esc(fmt(s.w))}"><i>kg</i></label><span class="x">×</span>${r}</div>`;
}
function card(x){
  const e=draft.entries[x.id],l=lastFor(x.id,sid(date,day)),rest=restSec(x.rest);
  const last=l?`Last time, ${esc(dlabel(l.s.date))}: <strong>${esc(summ(l.e,x))}</strong>${l.e.note?` · <em>${esc(l.e.note)}</em>`:''}`:'No earlier sessions logged';
  return `<div class="card" data-x="${esc(x.id)}"><h3>${esc(x.name)}</h3>
<div class="tgt">${esc(x.sets)} × ${esc(x.reps)}${x.rest?' · rest '+esc(x.rest):''}</div>
<div class="last">${last}</div>
<div class="sets">${e.sets.map((s,i)=>setRow(x,s,i,l)).join('')}</div>
<input class="note" data-k="note" id="n-${esc(x.id)}" aria-label="Note for ${esc(x.name)}" placeholder="Note" value="${esc(e.note)}">
<div class="acts">${l&&x.weighted!==false?'<button class="btn" data-a="copy">Use last weights</button>':''}<button class="btn" data-a="add">+ Set</button>${e.sets.length>1?'<button class="btn" data-a="del">− Set</button>':''}${rest?`<button class="btn pri" data-a="rest" data-s="${rest}">Rest ${mmss(rest)}</button>`:''}</div></div>`;
}
function renderCards(){
  if(!day){day=nextDay();renderDays()}
  if(!draft)draft=makeDraft();
  const exs=program().days[day].exercises;
  let html=exs.length?exs.map(card).join(''):'<p class="empty">No exercises for this day yet. Add some under Program.</p>';
  if(!Object.keys(sessions()).length)html='<div class="panel notice"><p>New here? If you have a backup file, import it on the App page (the gear icon) to bring in your history.</p></div>'+html;
  if(!storageOk)html='<div class="panel notice"><p>This browser won’t let the app save data. Open it from your Home Screen, or turn off private browsing.</p></div>'+html;
  $('cards').innerHTML=html;
  if(!touched)status(sessions()[sid(date,day)]?'Saved':'');
}
function exById(k){return program().days[day].exercises.find(q=>q.id===k)}
$('cards').addEventListener('input',ev=>{
  const t=ev.target,c=t.closest('.card');if(!c||!draft)return;
  const e=draft.entries[c.dataset.x],k=t.dataset.k;if(!e||!k)return;
  if(k==='note')e.note=t.value;else e.sets[+t.closest('.set').dataset.i][k]=num(t.value);
  touched=true;queueSave();
});
$('cards').addEventListener('click',ev=>{
  const b=ev.target.closest('button[data-a]');if(!b)return;
  const c=b.closest('.card'),x=exById(c.dataset.x),e=draft.entries[x.id],a=b.dataset.a;
  if(a==='rest'){startTimer(+b.dataset.s);return}
  if(a==='add')e.sets.push({w:e.sets.length?e.sets[e.sets.length-1].w:null,r:null});
  if(a==='del'&&e.sets.length>1)e.sets.pop();
  if(a==='copy'){const l=lastFor(x.id,sid(date,day));if(l){const lw=l.e.sets.filter(q=>q.w!=null);e.sets.forEach((s,i)=>{const v=l.e.sets[i]&&l.e.sets[i].w!=null?l.e.sets[i].w:(lw.length?lw[lw.length-1].w:null);if(s.w==null)s.w=v})}}
  c.outerHTML=card(x);touched=true;queueSave();
});
function hasData(d){return Object.values(d.entries).some(e=>filled(e)||e.note)}
function queueSave(){clearTimeout(saveT);const d=draft;saveT=setTimeout(()=>{saveT=null;save(d)},300)}
function flush(){if(saveT){clearTimeout(saveT);saveT=null;save(draft)}}
function save(d){
  if(!d)return;const id=sid(d.date,d.day);
  if(!hasData(d)&&!sessions()[id]){if(d===draft)status('');return}
  store.sessions[id]=clone({...d,updated:Date.now()});
  const ok=persist();if(d===draft)status(ok?'Saved':'Couldn’t save on this device');
}
addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
$('days').addEventListener('click',ev=>{const b=ev.target.closest('.day');if(!b)return;flush();day=b.dataset.d;draft=null;touched=false;renderDays();renderCards()});
$('date').addEventListener('change',ev=>{flush();date=ev.target.value||today();draft=null;touched=false;renderDays();renderCards()});

/* ---------- Timer ---------- */
let tEnd=0,tInt=null,ac=null;
function startTimer(s){
  try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){}
  tEnd=Date.now()+s*1000;$('timer').className='on';document.body.classList.add('timing');clearInterval(tInt);tick();tInt=setInterval(tick,250);
}
function tick(){
  const l=Math.ceil((tEnd-Date.now())/1000);
  if(l>0){$('tleft').textContent=mmss(l);return}
  clearInterval(tInt);$('tleft').textContent='Rest done';$('timer').className='on done';
  try{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.2;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.4)}catch(e){}
  try{navigator.vibrate&&navigator.vibrate(300)}catch(e){}
}
$('tplus').addEventListener('click',()=>{if(Date.now()>tEnd)startTimer(30);else tEnd+=30000;tick()});
$('tstop').addEventListener('click',()=>{clearInterval(tInt);$('timer').className='';document.body.classList.remove('timing')});

/* ---------- History ---------- */
let delArm=null;
function renderHistory(){
  $('hfilt').innerHTML=['all',...DAYS].map(k=>`<button data-f="${k}" aria-pressed="${k===hfilter}">${k==='all'?'All':'Day '+k}</button>`).join('');
  const list=sorted().filter(([,s])=>hfilter==='all'||s.day===hfilter);
  $('hlist').innerHTML=list.map(([id,s])=>{
    const p=program().days[s.day],exs=p?p.exercises:[],ent=s.entries||{};
    const order=[...exs.map(x=>x.id).filter(k=>ent[k]),...Object.keys(ent).filter(k=>!exs.some(x=>x.id===k))];
    const rows=order.map(k=>{const e=ent[k];if(!filled(e)&&!e.note)return '';return `<tr><td>${esc(e.name||k)}${e.note?`<small>${esc(e.note)}</small>`:''}</td><td>${esc(summ(e,exs.find(q=>q.id===k)))||'–'}</td></tr>`}).join('');
    const arm=delArm===id;
    return `<article class="ses" data-id="${esc(id)}"><div class="sh"><h3>${esc(dlabel(s.date))}</h3><span>Day ${esc(s.day)}${p?' · '+esc(p.name):''}</span></div><table class="rows">${rows}</table><div class="acts"><button class="btn" data-a="open">Edit</button>${arm?'<button class="btn pri" data-a="del2">Delete for good</button><button class="btn" data-a="cancel">Keep</button>':'<button class="btn" data-a="del">Delete</button>'}</div></article>`;
  }).join('')||'<p class="empty">No sessions logged yet.</p>';
}
$('hfilt').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;hfilter=b.dataset.f;renderHistory()});
$('hlist').addEventListener('click',ev=>{
  const b=ev.target.closest('button[data-a]');if(!b)return;const id=b.closest('.ses').dataset.id,s=sessions()[id],a=b.dataset.a;
  if(a==='open'){day=s.day;date=s.date;draft=null;touched=false;show('train');return}
  if(a==='del'){delArm=id;renderHistory();return}
  if(a==='cancel'){delArm=null;renderHistory();return}
  if(a==='del2'){delArm=null;delete store.sessions[id];persist();if(id===sid(date,day)){draft=null;touched=false}renderHistory()}
});

/* ---------- Program ---------- */
function renderProgram(){
  $('pdays').innerHTML=DAYS.map(k=>`<button data-d="${k}" aria-pressed="${k===pday}">Day ${k}</button>`).join('');
  if(!pdraft)pdraft=clone(program());
  const d=pdraft.days[pday],n=d.exercises.length;
  const opt=(x,v,t)=>`<option value="${v}"${(x.unit||'reps')===v?' selected':''}>${t}</option>`;
  $('pedit').innerHTML=`<label class="lab">Day name<input id="pname" data-k="dname" value="${esc(d.name)}"></label>`+d.exercises.map((x,i)=>{const id=esc(x.id);return `<div class="pex" data-i="${i}">
<label class="lab">Exercise<input data-k="name" id="pn-${id}" value="${esc(x.name)}"></label>
<div class="pg"><label class="lab">Sets<input data-k="sets" id="ps-${id}" inputmode="numeric" value="${esc(x.sets)}"></label><label class="lab">Reps or time<input data-k="reps" id="pr-${id}" value="${esc(x.reps)}"></label><label class="lab">Rest<input data-k="rest" id="pt-${id}" value="${esc(x.rest)}"></label><label class="lab">Log as<select data-k="unit" id="pu-${id}">${opt(x,'reps','Reps')}${opt(x,'s','Seconds')}${opt(x,'m','Metres')}</select></label></div>
<label class="chk"><input type="checkbox" data-k="weighted" id="pw-${id}"${x.weighted!==false?' checked':''}>Log weight</label>
<div class="acts"><button class="btn" data-a="up"${i?'':' disabled'}>Move up</button><button class="btn" data-a="down"${i<n-1?'':' disabled'}>Move down</button><button class="btn" data-a="rm">Remove</button></div></div>`}).join('')
  +`<div class="acts"><button class="btn" data-a="new">+ Add exercise</button></div><div class="acts savebar"><button class="btn pri" data-a="psave">Save program</button><button class="btn" data-a="pundo">Discard changes</button><span id="pstat">${pdirty?'Unsaved changes':''}</span></div>`;
}
function pmark(){pdirty=true;const s=$('pstat');if(s)s.textContent='Unsaved changes'}
$('pdays').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;pday=b.dataset.d;renderProgram()});
$('pedit').addEventListener('input',ev=>{
  const t=ev.target,k=t.dataset.k;if(!k||!pdraft)return;const d=pdraft.days[pday];
  if(k==='dname'){d.name=t.value;pmark();return}
  const x=d.exercises[+t.closest('.pex').dataset.i];
  if(k==='weighted')x.weighted=t.checked;else if(k==='sets')x.sets=Math.max(1,parseInt(t.value)||1);else x[k]=t.value;
  pmark();
});
$('pedit').addEventListener('click',ev=>{
  const b=ev.target.closest('button[data-a]');if(!b||!pdraft)return;const a=b.dataset.a,exs=pdraft.days[pday].exercises,box=b.closest('.pex'),i=box?+box.dataset.i:-1;
  if(a==='up'&&i>0){[exs[i-1],exs[i]]=[exs[i],exs[i-1]];pmark()}
  if(a==='down'&&i<exs.length-1){[exs[i+1],exs[i]]=[exs[i],exs[i+1]];pmark()}
  if(a==='rm'){exs.splice(i,1);pmark()}
  if(a==='new'){exs.push({id:'x'+Date.now().toString(36),name:'New exercise',sets:3,reps:'10',rest:'60–90 s',unit:'reps',weighted:true});pmark()}
  if(a==='pundo'){pdraft=null;pdirty=false}
  if(a==='psave'){store.program=clone(pdraft);const ok=persist();pdirty=!ok;$('pstat').textContent=ok?'Saved':'Couldn’t save on this device';draft=null;touched=false;return}
  renderProgram();
});

/* ---------- Backup ---------- */
function renderBackup(){
  const n=Object.keys(sessions()).length,lb=store.lastBackup;
  $('bwhen').textContent=`${n} session${n===1?'':'s'} on this device. `+(lb?'Last export: '+dlabel(ymd(new Date(lb)))+'.':'Not exported yet.');
}
$('bexport').addEventListener('click',async()=>{
  flush();
  const data={app:'gym-log',version:1,exported:new Date().toISOString(),program:store.program,sessions:store.sessions};
  const name='gym-log-backup-'+today()+'.json',blob=new Blob([JSON.stringify(data,null,1)],{type:'application/json'});
  let done=false;
  try{const file=new File([blob],name,{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name});done=true}}
  catch(e){if(e&&e.name==='AbortError'){$('bstat').textContent='Export cancelled.';return}}
  if(!done){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
  store.lastBackup=Date.now();persist();renderBackup();$('bstat').textContent='Backup exported.';
});
$('bfile').addEventListener('change',async ev=>{
  const f=ev.target.files&&ev.target.files[0];ev.target.value='';if(!f)return;
  try{
    const d=JSON.parse(await f.text());
    if(!d||d.app!=='gym-log'||typeof d.sessions!=='object')throw 0;
    const ss=Object.entries(d.sessions).filter(([,s])=>s&&s.date&&s.day&&s.entries);
    if(d.program&&!(d.program.days&&DAYS.every(k=>d.program.days[k]&&Array.isArray(d.program.days[k].exercises))))throw 0;
    pending={sessions:Object.fromEntries(ss),program:d.program||null};
    const dates=ss.map(([,s])=>s.date).sort();
    $('bconfirm').innerHTML=`<p>This file has <b>${ss.length} session${ss.length===1?'':'s'}</b>${dates.length?` (${esc(dlabel(dates[0]))} – ${esc(dlabel(dates[dates.length-1]))})`:''}${pending.program?' and a program':''}. Importing adds them to this device. A session on the same day is replaced${pending.program?', and the program is replaced':''}.</p><div class="acts"><button class="btn pri" id="bdo">Import</button><button class="btn" id="bno">Cancel</button></div>`;
    $('bstat').textContent='';
  }catch(e){pending=null;$('bconfirm').innerHTML='';$('bstat').textContent='That file isn’t a Gym log backup.'}
});
$('bconfirm').addEventListener('click',ev=>{
  const id=ev.target.id;if(id!=='bdo'&&id!=='bno')return;
  if(id==='bdo'&&pending){Object.assign(store.sessions,clone(pending.sessions));if(pending.program){store.program=clone(pending.program);pdraft=null;pdirty=false}const ok=persist();draft=null;touched=false;day=null;$('bstat').textContent=ok?'Import done.':'Couldn’t save on this device.'}
  pending=null;$('bconfirm').innerHTML='';
  if(id==='bdo')renderBackup();
});

/* ---------- Views ---------- */
function show(v){
  view=v;for(const s of ['train','history','program','app'])$(s).hidden=s!==v;
  for(const b of $('nav').children){if(b.dataset.v===v)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
  if(v==='train'){renderDays();renderCards()}
  if(v==='history')renderHistory();
  if(v==='program')renderProgram();
  if(v==='app')renderBackup();
  scrollTo(0,0);
}
$('nav').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b){flush();show(b.dataset.v)}});
addEventListener('storage',ev=>{if(ev.key===KEY&&ev.newValue){try{store=JSON.parse(ev.newValue)}catch(e){}if(!touched){draft=null;if(view!=='program')show(view)}}});
show('train');

/* ---------- Updates ---------- */
const toast=$('toast');let toastT=null;
function showToast(html,ms){clearTimeout(toastT);toast.innerHTML=html;toast.hidden=false;if(ms)toastT=setTimeout(()=>{toast.hidden=true},ms)}
toast.addEventListener('click',ev=>{
  const id=ev.target.id;
  if(id==='upd-restart'){flush();location.reload()}
  if(id==='upd-close'){clearTimeout(toastT);toast.hidden=true}
});
// After a restart into a new version, say so once.
{
  const m=$('ver').textContent.match(/Version (\S+)/),v=m&&m[1];
  try{
    const seen=localStorage.getItem('gymlog.version');
    if(v&&v!=='dev'){if(seen&&seen!==v)showToast(`<span>Updated to version ${esc(v)}</span><button class="x" id="upd-close" aria-label="Dismiss">×</button>`,5000);localStorage.setItem('gymlog.version',v)}
  }catch(e){}
}
if('serviceWorker' in navigator&&location.protocol!=='file:')addEventListener('load',async()=>{
  try{
    const hadController=!!navigator.serviceWorker.controller;// false on the very first install: nothing to announce
    const reg=await navigator.serviceWorker.register('sw.js');
    const watch=w=>{
      if(!w||!hadController)return;
      showToast('<span>Downloading a new version…</span><button class="x" id="upd-close" aria-label="Dismiss">×</button>');
      w.addEventListener('statechange',()=>{
        if(w.state==='activated')showToast('<span>New version ready.</span><button class="btn pri" id="upd-restart">Restart</button><button class="x" id="upd-close" aria-label="Dismiss">×</button>');
        else if(w.state==='redundant')toast.hidden=true;
      });
    };
    if(reg.installing)watch(reg.installing);
    reg.addEventListener('updatefound',()=>watch(reg.installing));
    // Look for a new version whenever the app comes back to the screen.
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})});
  }catch(e){}
});
