const PHRASES = {
  done: ["خلصت المهمة! خطوة وحدة أقرب للهدف.","عاش! هاي المهمة صارت تاريخ.","برافو عليك، الاستمرار هو السر.","كل مهمة تخلصها تزيد ثقتك.","أنجزت! جسمك وعقلك يشكرونك.","هيك يكون الشغل، خطوة خطوة.","خلصت وما توقفت، هذا اللي يفرق.","ممتاز! معدلك يشكرك.","مهمة أقل، إنجاز أكثر.","عاش من جد! هاي هي الطريقة.","خلصتها! دقيقة صدق راحت للهدف.","إنجاز جديد، وفخر جديد.","هيك الطلبة الشاطرين يسوون.","ما تركتها للنص، خلصتها. ممتاز.","خطوة مهمة، وما زال الطريق واضح.","كل دقيقة التزمت بيها راح تنفعك.","خلصت! ارتاح دقيقة وكمل.","ما في أحلى من إحساس الإنجاز.","عاش! هاي المهمة كانت تستاهل.","خطوة بخطوة، والنتيجة حلوة."],
  encourage: ["يلا نبدأ، البداية أهم خطوة.","اقعد، افتح، ابدأ. الباقي يجي.","خمس دقايق وتبدأ، بس ابدأ.","ما تحتاج حماس، تحتاج بداية.","خطوة وحدة، وبعدها تكمل.","أنت أقدر من اللي تظن.","المهمة صغيرة، والهمة كبيرة.","توكل وابدأ، الله يوفق.","اليوم وقتك، استثمره.","ما في وقت أحسن من هسة."],
  daily: ["صباح الخير، يوم موفق.","اليوم يومك، استثمره.","خطوة جديدة، هدف جديد.","المهمة اليوم، راحة باچر.","أنت أقدر من اللي تظن.","كل دقيقة قراءة، ربح.","الهدف واضح، والطريق سهل.","ابدأ بسم الله، والباقي سهل.","أنت تستاهل النجاح.","الهمة عالية، والهدف أعلى."]
};
const IRAQI_UNIS = [
  { name: "جامعة بغداد", colleges: [{ name:"الإدارة والاقتصاد", min:78 },{ name:"الهندسة", min:88 },{ name:"الطب", min:96 },{ name:"العلوم", min:82 }]},
  { name: "جامعة البصرة", colleges: [{ name:"الإدارة والاقتصاد", min:74 },{ name:"الهندسة", min:85 },{ name:"الطب", min:94 },{ name:"العلوم", min:78 }]},
  { name: "جامعة الموصل", colleges: [{ name:"الإدارة والاقتصاد", min:72 },{ name:"الهندسة", min:84 },{ name:"الطب", min:93 },{ name:"العلوم", min:76 }]},
  { name: "الجامعة المستنصرية", colleges: [{ name:"الإدارة والاقتصاد", min:76 },{ name:"الهندسة", min:86 },{ name:"الطب", min:95 },{ name:"العلوم", min:80 }]}
];
const SUBJECT_COLORS = ["#00BCC8","#FF8A3D","#FF6B9D","#A855F7","#D0FF00","#4ADE80","#FACC15"];
const STORAGE_KEY = 'dirasati_v1';
const DEFAULT_STATE = { settings:{name:'',reduceMotion:false}, subjects:[], tasks:[], routines:[], goal:{current:null,target:null,university:'',college:''} };
let state = load(), currentTab = 'tasks', calView = 'day', voiceActive = false, voiceTranscript = '', voiceRecognition = null;

function load(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    const s = raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(DEFAULT_STATE));
    (s.tasks||[]).forEach(t=>{
      if(t.isReading && t.readingStartedAt){
        const elapsed = (Date.now() - t.readingStartedAt)/1000;
        if(elapsed>0 && elapsed<4*3600) t.readSeconds = (t.readSeconds||0)+elapsed;
        t.isReading=false; t.readingStartedAt=null;
      }
    });
    return Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), s);
  }catch(e){ return JSON.parse(JSON.stringify(DEFAULT_STATE)); }
}
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
const uid = ()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const pad = n=>String(n).padStart(2,'0');
const fmtTime = d=>{ const dt=new Date(d); return `${pad(dt.getHours())}:${pad(dt.getMinutes())}`; };
const dayNames = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const isSameDay = (a,b)=>{ const x=new Date(a),y=new Date(b); return x.toDateString()===y.toDateString(); };

function taskProgress(t){
  const now=Date.now(), s=new Date(t.startTime).getTime(), e=new Date(t.endTime).getTime();
  if(now<=s) return 0; if(now>=e) return 1; return (now-s)/(e-s);
}
function taskState(t){
  const now=Date.now(), s=new Date(t.startTime).getTime(), e=new Date(t.endTime).getTime();
  if(now<s) return 'notstarted'; if(now>e) return 'finished'; return t.isReading?'running':'paused';
}
function taskStateLabel(s){ return {notstarted:'لم تبدأ',running:'جارية',paused:'متوقفة',finished:'منتهية'}[s]; }
function todayReadSeconds(){ const n=new Date(); n.setHours(0,0,0,0); return state.tasks.filter(t=>isSameDay(t.startTime,n)).reduce((s,t)=>s+(t.readSeconds||0),0); }
function todayPlannedSeconds(){ const n=new Date(); n.setHours(0,0,0,0); return state.tasks.filter(t=>isSameDay(t.startTime,n)).reduce((s,t)=>s+(new Date(t.endTime)-new Date(t.startTime))/1000,0); }
function subjectReadSeconds(id){ return state.tasks.filter(t=>t.subjectId===id).reduce((s,t)=>s+(t.readSeconds||0),0); }
function getPhrase(cat,seed){ const arr=PHRASES[cat]||PHRASES.daily; return arr[Math.abs(seed||Math.floor(Date.now()/86400000))%arr.length]; }

function render(){ renderHeader(); renderMain(); renderNav(); }
function renderHeader(){
  const h=document.getElementById('app-header'), hr=new Date().getHours();
  const greet = hr<12?'صباح الخير':hr<18?'مساء الخير':'مساء النور';
  const name = state.settings.name?`، ${state.settings.name}`:'';
  h.innerHTML = `<div class="greeting">${greet}${name}</div><div class="title">مهامي</div><div class="subtitle">${getPhrase('daily')}</div>${currentTab==='tasks'?renderWeekStrip():''}`;
}
function renderWeekStrip(){
  const now=new Date(), day=now.getDay();
  const start=new Date(now); start.setDate(now.getDate()-((day+1)%7)); start.setHours(0,0,0,0);
  let html='';
  for(let i=0;i<7;i++){
    const d=new Date(start); d.setDate(start.getDate()+i);
    const dt=state.tasks.filter(t=>isSameDay(t.startTime,d));
    const pl=dt.reduce((s,t)=>s+(new Date(t.endTime)-new Date(t.startTime))/1000,0);
    const rd=dt.reduce((s,t)=>s+(t.readSeconds||0),0);
    const pct=pl?Math.min(rd/pl,1):0, isT=isSameDay(d,now), isF=d>now&&!isT;
    const face=isF?'➖':pct>=0.99?'😄':pct>0?'😐':'😴';
    html+=`<div class="week-day ${isT?'today':''} ${isF?'future':''}" onclick="showDayDetails('${d.toISOString()}')"><div class="wd-name">${dayNames[d.getDay()].slice(0,4)}</div><div class="wd-face">${face}</div></div>`;
  }
  return `<div class="week-strip">${html}</div>`;
}
function renderMain(){
  const m=document.getElementById('app-main');
  if(currentTab==='tasks') m.innerHTML=renderTasksScreen();
  else if(currentTab==='calendar') m.innerHTML=renderCalendarScreen();
  else if(currentTab==='subjects') m.innerHTML=renderSubjectsScreen();
  else if(currentTab==='voice') m.innerHTML=renderVoiceScreen();
  else if(currentTab==='goal') m.innerHTML=renderGoalScreen();
}
function renderNav(){
  const tabs=[{id:'tasks',icon:'📋',label:'مهامي'},{id:'calendar',icon:'📅',label:'التقويم'},{id:'subjects',icon:'📚',label:'المنهج'},{id:'voice',icon:'🎙️',label:'التسميع'},{id:'goal',icon:'🎯',label:'هدفي'}];
  document.getElementById('app-nav').innerHTML = tabs.map(t=>`<button class="nav-btn ${currentTab===t.id?'active':''}" onclick="switchTab('${t.id}')"><span class="icon">${t.icon}</span><span>${t.label}</span></button>`).join('');
}
function switchTab(id){ currentTab=id; render(); }

function renderTasksScreen(){
  const today=state.tasks.filter(t=>isSameDay(t.startTime,new Date())).sort((a,b)=>new Date(a.startTime)-new Date(b.startTime));
  return `${renderGpaCard()}<div class="card-dark" style="text-align:center">${getCharacterState()}</div><h2 style="font-family:var(--font-head);font-weight:700;font-size:20px;margin:20px 0 12px">مهام اليوم</h2>${today.length===0?renderEmptyTasks():today.map(renderTaskCard).join('')}<button class="fab" onclick="openAddTask()">+</button>`;
}
function renderGpaCard(){
  const g=state.goal;
  if(!g.target) return `<div class="gpa-card" onclick="openGoal()"><div class="gpa-wave"></div><div class="gpa-content"><div class="gpa-title">🎯 اختر هدفك</div><div class="gpa-phrase">حدد معدلك المستهدف وشد الهمة</div></div></div>`;
  const diff=g.current?g.target-g.current:null;
  const grade=g.target>=90?'امتياز':g.target>=80?'جيد جداً':g.target>=70?'جيد':'مقبول';
  const phrase=diff===null?'أضف معدلك الحالي لمعرفة الفرق':diff>0?`باقي ${diff.toFixed(1)} للهدف`:'أنت على الهدف أو فوقه!';
  return `<div class="gpa-card" onclick="openGoal()"><div class="gpa-wave"></div><div class="gpa-content"><div class="gpa-title">🎯 معدلك المستهدف</div><div class="gpa-value">${g.target}</div><div class="gpa-grade">${grade}</div><div class="gpa-phrase">${phrase}</div></div></div>`;
}
function renderTaskCard(t){
  const pct=taskProgress(t), st=taskState(t), accent=t.accentColor||'var(--primary)', rm=Math.floor((t.readSeconds||0)/60);
  return `<div class="task-card" data-task-id="${t.id}" style="--accent:${accent}"><div class="accent"></div><div class="task-head"><div><div class="task-subject">${t.subjectName}</div><div class="task-title">${t.title}</div><div class="task-time">${fmtTime(t.startTime)} → ${fmtTime(t.endTime)} · ${taskStateLabel(st)}${rm>0?` · قرأت ${rm}د`:''}</div></div><div class="task-pct progress-label">${Math.round(pct*100)}%</div></div><div class="progress-bar"><div class="progress-fill" style="width:${pct*100}%"></div></div><div class="task-actions">${st==='running'?`<button class="btn-sm btn-stop" onclick="stopReading('${t.id}')">⏸ توقفت</button>`:st!=='finished'?`<button class="btn-sm btn-start" onclick="startReading('${t.id}')">▶ بدأت القراءة</button>`:''}<button class="btn-sm btn-edit" onclick="openTask('${t.id}')">✏️ تعديل</button></div></div>`;
}
function renderEmptyTasks(){ return `<div class="empty"><div class="empty-face">📝</div><div class="empty-title">ما عندك مهام اليوم</div><div class="empty-text">أضف مهمة وابدأ</div><button class="btn-primary" onclick="openAddTask()">+ أضف مهمة</button></div>`; }
function getCharacterState(){
  const rd=todayReadSeconds(), pl=todayPlannedSeconds(), pct=pl?rd/pl:0, hr=new Date().getHours();
  if(pct>=0.99) return renderCharacter('proud');
  if(hr>=23||hr<6) return renderCharacter('tired');
  if(pct>=0.5) return renderCharacter('excited');
  if(pct>0) return renderCharacter('focused');
  return renderCharacter('waiting');
}
function renderCharacter(st){
  const c={excited:'var(--lime)',focused:'var(--primary)',tired:'#888',proud:'var(--lime)',waiting:'var(--orange)'}[st];
  return `<div class="character state-${st}"><svg viewBox="0 0 80 80" width="80" height="80"><ellipse cx="40" cy="42" rx="28" ry="26" fill="${c}"/><circle cx="30" cy="38" r="6" fill="#fff"/><circle cx="50" cy="38" r="6" fill="#fff"/><circle cx="30" cy="38" r="3" fill="#1F1F1F"/><circle cx="50" cy="38" r="3" fill="#1F1F1F"/><path d="M32 52 Q40 58 48 52" stroke="#1F1F1F" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg></div>`;
}
function renderCalendarScreen(){
  return `<div style="display:flex;gap:8px;margin-bottom:16px">${['day','week','month'].map(v=>`<button class="btn-sm ${calView===v?'btn-lime':'btn-edit'}" onclick="calView='${v}';render()">${{day:'اليوم',week:'الأسبوع',month:'الشهر'}[v]}</button>`).join('')}</div>${calView==='day'?renderCalDay():calView==='week'?renderCalWeek():renderCalMonth()}`;
}
function renderCalDay(){
  const now=new Date(), hours=[];
  for(let h=7;h<=23;h++){
    const hs=new Date(now); hs.setHours(h,0,0,0); const he=new Date(now); he.setHours(h+1,0,0,0);
    const ts=state.tasks.filter(t=>{ const s=new Date(t.startTime),e=new Date(t.endTime); return isSameDay(s,now)&&s<he&&e>hs; });
    const nl=now.getHours()===h?`<div class="cal-now" style="top:${(now.getMinutes()/60)*60}px"></div>`:'';
    hours.push(`<div class="cal-hour"><div class="cal-hour-label">${pad(h)}:00</div><div class="cal-hour-slot" onclick="openAddTask('${hs.toISOString()}')">${nl}${ts.map(t=>{ const s=new Date(t.startTime),e=new Date(t.endTime); const tm=Math.max(0,(s-hs)/60000), bm=Math.min(60,(e-hs)/60000); return `<div class="cal-task" style="top:${(tm/60)*60}px;height:${Math.max(((bm-tm)/60)*60,20)}px;background:${t.accentColor||'var(--primary)'}" onclick="event.stopPropagation();openTask('${t.id}')">${t.subjectName}</div>`; }).join('')}</div></div>`);
  }
  return `<div class="cal-day">${hours.join('')}</div>`;
}
function renderCalWeek(){
  const now=new Date(), day=now.getDay(); const start=new Date(now); start.setDate(now.getDate()-((day+1)%7)); start.setHours(0,0,0,0);
  let html='';
  for(let i=0;i<7;i++){ const d=new Date(start); d.setDate(start.getDate()+i); const count=state.tasks.filter(t=>isSameDay(t.startTime,d)).length; html+=`<div class="cal-week-day ${isSameDay(d,now)?'today':''}" onclick="showDayDetails('${d.toISOString()}')"><div>${dayNames[d.getDay()].slice(0,4)}</div><div class="num">${d.getDate()}</div><div style="font-size:10px;margin-top:2px">${count>0?`${count} مهمة`:'—'}</div></div>`; }
  return `<div class="cal-week">${html}</div>`;
}
function renderCalMonth(){
  const now=new Date(), y=now.getFullYear(), m=now.getMonth(), first=new Date(y,m,1), last=new Date(y,m+1,0).getDate(), off=(first.getDay()+1)%7, cells=[];
  for(let i=0;i<off;i++){ const p=new Date(y,m,-(off-i-1)); cells.push(`<div class="cal-month-day other">${p.getDate()}</div>`); }
  for(let d=1;d<=last;d++){ const dt=new Date(y,m,d), count=state.tasks.filter(t=>isSameDay(t.startTime,dt)).length, isT=isSameDay(dt,now); cells.push(`<div class="cal-month-day ${isT?'today':''}" onclick="showDayDetails('${dt.toISOString()}')"><div>${d}</div><div class="dots">${count>0?'<div class="dot"></div>'.repeat(Math.min(count,3)):''}</div></div>`); }
  return `<div class="cal-month">${cells.join('')}</div>`;
}
function showDayDetails(iso){ const d=new Date(iso), ts=state.tasks.filter(t=>isSameDay(t.startTime,d)); openSheet(`<h2>${dayNames[d.getDay()]} ${d.getDate()}/${d.getMonth()+1}</h2>${ts.length===0?'<p style="color:var(--text-dim)">ما في مهام بهذا اليوم</p>':ts.map(renderTaskCard).join('')}<button class="btn-primary" style="margin-top:12px" onclick="openAddTask('${iso}')">+ أضف مهمة</button>`); }
function renderSubjectsScreen(){
  return `<h2 style="font-family:var(--font-head);font-weight:700;font-size:22px;margin-bottom:16px">المواد والمنهج</h2>${state.subjects.length===0?`<div class="empty"><div class="empty-face">📚</div><div class="empty-title">ما في مواد بعد</div><div class="empty-text">أضف أول مادة وابدأ</div><button class="btn-primary" onclick="openAddSubject()">+ أضف مادة</button></div>`:state.subjects.map(renderSubjectCard).join('')}${state.subjects.length>0?`<button class="btn-primary" style="margin-top:16px" onclick="openAddSubject()">+ أضف مادة</button>`:''}`;
}
function renderSubjectCard(s){
  const rh=subjectReadSeconds(s.id)/3600, pct=s.requiredHours?Math.min(rh/s.requiredHours,1):0, rem=Math.max(0,s.requiredHours-rh);
  return `<div class="subject-card"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div class="subject-name">${s.name}</div><button class="btn-sm btn-edit" onclick="openAddTopic('${s.id}')">+ موضوع</button></div><div class="subject-hours"><div><strong>${s.requiredHours}h</strong>مطلوبة</div><div><strong>${rh.toFixed(1)}h</strong>منجزة</div><div><strong>${rem.toFixed(1)}h</strong>متبقية</div></div><div class="subject-bar"><div class="subject-bar-fill" style="width:${pct*100}%"></div></div>${s.topics&&s.topics.length?`<div style="margin-top:12px;font-size:13px;color:#666">${s.topics.length} موضوع محفوظ</div>`:''}</div>`;
}
function renderVoiceScreen(){
  return `<h2 style="font-family:var(--font-head);font-weight:700;font-size:22px;margin-bottom:16px">التسميع</h2><div class="card-dark" style="text-align:center;padding:24px"><div class="voice-wave" id="voice-wave">${Array(12).fill(0).map(()=>'<div class="voice-bar" style="height:20px"></div>').join('')}</div><button class="voice-btn ${voiceActive?'recording':''}" onclick="toggleVoice()">${voiceActive?'⏹':'🎙️'}</button><div style="margin-top:16px;font-size:14px;color:var(--text-dim)">${voiceActive?'أسمعك...':'اضغط للتسجيل'}</div></div>${voiceTranscript?`<div class="card-dark" style="margin-top:16px"><div style="font-size:13px;color:var(--text-dim);margin-bottom:8px">التفريغ:</div><div style="line-height:1.6">${voiceTranscript}</div></div>`:''}<div style="margin-top:16px;padding:16px;background:rgba(168,85,247,.1);border-radius:16px;font-size:13px;color:var(--text-dim)">💡 التسميع يحتاج متصفح Chrome أو Edge.</div>`;
}
function toggleVoice(){
  if(voiceActive){ stopVoice(); return; }
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){ showToast('متصفحك ما يدعم التسميع'); return; }
  voiceRecognition=new SR(); voiceRecognition.lang='ar-SA'; voiceRecognition.continuous=true; voiceRecognition.interimResults=true; voiceTranscript='';
  voiceRecognition.onresult=(e)=>{ let t=''; for(let i=e.resultIndex;i<e.results.length;i++) t+=e.results[i][0].transcript; voiceTranscript=t; render(); };
  voiceRecognition.onerror=()=>stopVoice(); voiceRecognition.onend=()=>{ if(voiceActive) voiceRecognition.start(); };
  voiceRecognition.start(); voiceActive=true; render(); animateWave();
}
function stopVoice(){ voiceActive=false; if(voiceRecognition){ try{voiceRecognition.stop();}catch(e){} voiceRecognition=null; } render(); }
function animateWave(){ if(!voiceActive) return; document.querySelectorAll('.voice-bar').forEach(b=>b.style.height=(10+Math.random()*50)+'px'); setTimeout(animateWave,120); }
function renderGoalScreen(){
  const g=state.goal;
  return `<h2 style="font-family:var(--font-head);font-weight:700;font-size:22px;margin-bottom:16px">هدفي والمعدل</h2><div class="card-dark"><div class="field"><label>المعدل الحالي</label><input type="number" min="0" max="100" step="0.1" value="${g.current||''}" onchange="state.goal.current=parseFloat(this.value)||null;save();render()"></div><div class="field"><label>المعدل المستهدف</label><input type="number" min="0" max="100" step="0.1" value="${g.target||''}" onchange="state.goal.target=parseFloat(this.value)||null;save();render()"></div><div class="field"><label>الجامعة</label><select onchange="state.goal.university=this.value;save();render()"><option value="">اختر جامعة</option>${IRAQI_UNIS.map(u=>`<option ${g.university===u.name?'selected':''}>${u.name}</option>`).join('')}</select></div>${g.university?`<div class="field"><label>الكلية</label><select onchange="state.goal.college=this.value;save();render()"><option value="">اختر كلية</option>${(IRAQI_UNIS.find(u=>u.name===g.university)?.colleges||[]).map(c=>`<option ${g.college===c.name?'selected':''}>${c.name} (${c.min}%)</option>`).join('')}</select></div>`:''}</div>${g.current&&g.target?`<div class="card-dark" style="text-align:center"><div style="font-size:13px;color:var(--text-dim);margin-bottom:8px">الفرق</div><div style="font-family:var(--font-head);font-weight:700;font-size:36px;color:${g.target>g.current?'var(--lime)':'var(--primary)'}">${g.target>g.current?`+${(g.target-g.current).toFixed(1)}`:'✓'}</div></div>`:''}`;
}
function openSheet(html,onMount){ const root=document.getElementById('modal-root'); root.innerHTML=`<div class="sheet-overlay" onclick="closeSheet()"></div><div class="sheet">${html}</div>`; root.classList.add('open'); if(onMount) onMount(root); }
function closeSheet(){ const root=document.getElementById('modal-root'); root.classList.remove('open'); root.innerHTML=''; }
function openAddTask(presetIso){
  if(state.subjects.length===0){ closeSheet(); openAddSubject(true); return; }
  const now=presetIso?new Date(presetIso):new Date(); now.setSeconds(0); now.setMilliseconds(0);
  const end=new Date(now.getTime()+3600000);
  const toL=d=>{ const x=new Date(d); return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`; };
  let sel=SUBJECT_COLORS[0];
  openSheet(`<h2>مهمة جديدة</h2><form id="task-form"><div class="field"><label>المادة</label><select name="subjectId" required><option value="">اختر مادة</option>${state.subjects.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select></div><div class="field"><label>العنوان</label><input name="title" placeholder="مثال: قراءة الفصل الأول" required></div><div class="field-row"><div class="field"><label>من</label><input type="datetime-local" name="startTime" value="${toL(now)}" required></div><div class="field"><label>إلى</label><input type="datetime-local" name="endTime" value="${toL(end)}" required></div></div><div class="field"><label>اللون</label><div class="color-picker">${SUBJECT_COLORS.map(c=>`<button type="button" class="color-dot ${c===sel?'selected':''}" style="background:${c}" data-color="${c}"></button>`).join('')}</div></div><button type="submit" class="btn-primary">حفظ</button><button type="button" class="btn-sm btn-edit" style="width:100%;margin-top:8px" onclick="closeSheet()">إلغاء</button></form>`, root=>{
    root.querySelectorAll('.color-dot').forEach(dot=>dot.addEventListener('click',()=>{ sel=dot.dataset.color; root.querySelectorAll('.color-dot').forEach(d=>d.classList.remove('selected')); dot.classList.add('selected'); }));
    root.querySelector('#task-form').addEventListener('submit',e=>{
      e.preventDefault(); const f=e.target, st=new Date(f.startTime.value), en=new Date(f.endTime.value);
      if(en<=st){ showToast('النهاية لازم تكون بعد البداية'); return; }
      const subj=state.subjects.find(s=>s.id===f.subjectId.value);
      state.tasks.push({ id:uid(), subjectId:subj.id, subjectName:subj.name, title:f.title.value, startTime:st.toISOString(), endTime:en.toISOString(), accentColor:sel, readSeconds:0, isReading:false, readingStartedAt:null, phraseShown:false });
      save(); closeSheet(); render(); showToast('تمت إضافة المهمة ✓');
    });
  });
}
function openTask(id){
  const t=state.tasks.find(x=>x.id===id); if(!t) return;
  const toL=d=>{ const x=new Date(d); return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`; };
  openSheet(`<h2>تعديل المهمة</h2><form id="edit-form"><div class="field"><label>العنوان</label><input name="title" value="${t.title}" required></div><div class="field-row"><div class="field"><label>من</label><input type="datetime-local" name="startTime" value="${toL(t.startTime)}" required></div><div class="field"><label>إلى</label><input type="datetime-local" name="endTime" value="${toL(t.endTime)}" required></div></div><button type="submit" class="btn-primary">حفظ</button><button type="button" class="btn-sm" style="width:100%;margin-top:8px;background:var(--pink);color:#fff" onclick="deleteTask('${id}')">🗑 حذف</button><button type="button" class="btn-sm btn-edit" style="width:100%;margin-top:8px" onclick="closeSheet()">إلغاء</button></form>`, root=>{
    root.querySelector('#edit-form').addEventListener('submit',e=>{
      e.preventDefault(); const f=e.target, st=new Date(f.startTime.value), en=new Date(f.endTime.value);
      if(en<=st){ showToast('النهاية لازم تكون بعد البداية'); return; }
      t.title=f.title.value; t.startTime=st.toISOString(); t.endTime=en.toISOString();
      save(); closeSheet(); render(); showToast('تم التحديث ✓');
    });
  });
}
function deleteTask(id){ if(!confirm('تأكيد حذف المهمة؟')) return; state.tasks=state.tasks.filter(t=>t.id!==id); save(); closeSheet(); render(); showToast('تم الحذف'); }
function openAddSubject(fromTask){
  openSheet(`<h2>مادة جديدة</h2><form id="subj-form"><div class="field"><label>اسم المادة</label><input name="name" placeholder="مثال: إدارة أعمال" required></div><div class="field"><label>الساعات المطلوبة (أسبوعياً)</label><input type="number" name="hours" min="1" max="100" value="10" required></div><button type="submit" class="btn-primary">حفظ</button><button type="button" class="btn-sm btn-edit" style="width:100%;margin-top:8px" onclick="closeSheet()">إلغاء</button></form>`, root=>{
    root.querySelector('#subj-form').addEventListener('submit',e=>{
      e.preventDefault(); const f=e.target;
      state.subjects.push({ id:uid(), name:f.name.value, requiredHours:parseFloat(f.hours.value)||10, topics:[] });
      save(); closeSheet(); render(); if(fromTask) openAddTask(); showToast('تمت إضافة المادة ✓');
    });
  });
}
function openAddTopic(sid){
  const s=state.subjects.find(x=>x.id===sid);
  openSheet(`<h2>موضوع جديد · ${s.name}</h2><form id="topic-form"><div class="field"><label>اسم الموضوع</label><input name="name" placeholder="مثال: الفصل الأول" required></div><div class="field"><label>ملاحظات (اختياري)</label><textarea name="notes" rows="3"></textarea></div><button type="submit" class="btn-primary">حفظ</button><button type="button" class="btn-sm btn-edit" style="width:100%;margin-top:8px" onclick="closeSheet()">إلغاء</button></form>`, root=>{
    root.querySelector('#topic-form').addEventListener('submit',e=>{
      e.preventDefault(); const f=e.target; s.topics=s.topics||[];
      s.topics.push({ id:uid(), name:f.name.value, notes:f.notes.value, done:false });
      save(); closeSheet(); render(); showToast('تمت إضافة الموضوع ✓');
    });
  });
}
function openGoal(){
  openSheet(`<h2>هدفك</h2><form id="goal-form"><div class="field"><label>اسمك (اختياري)</label><input name="name" value="${state.settings.name||''}"></div><div class="field"><label>المعدل الحالي</label><input type="number" name="current" min="0" max="100" step="0.1" value="${state.goal.current||''}"></div><div class="field"><label>المعدل المستهدف</label><input type="number" name="target" min="0" max="100" step="0.1" value="${state.goal.target||''}"></div><button type="submit" class="btn-primary">حفظ</button><button type="button" class="btn-sm btn-edit" style="width:100%;margin-top:8px" onclick="closeSheet()">إلغاء</button></form>`, root=>{
    root.querySelector('#goal-form').addEventListener('submit',e=>{
      e.preventDefault(); const f=e.target;
      state.settings.name=f.name.value; state.goal.current=parseFloat(f.current.value)||null; state.goal.target=parseFloat(f.target.value)||null;
      save(); closeSheet(); render(); showToast('تم الحفظ ✓');
    });
  });
}
function startReading(id){
  const t=state.tasks.find(x=>x.id===id); if(!t) return;
  state.tasks.forEach(o=>{ if(o.id!==id&&o.isReading&&o.readingStartedAt){ o.readSeconds=(o.readSeconds||0)+(Date.now()-o.readingStartedAt)/1000; o.isReading=false; o.readingStartedAt=null; } });
  t.isReading=true; t.readingStartedAt=Date.now(); save(); render(); showToast('بدأت القراءة ✓');
}
function stopReading(id){
  const t=state.tasks.find(x=>x.id===id); if(!t||!t.isReading) return;
  if(t.readingStartedAt) t.readSeconds=(t.readSeconds||0)+(Date.now()-t.readingStartedAt)/1000;
  t.isReading=false; t.readingStartedAt=null; save(); render(); showToast('توقفت · '+getPhrase('encourage'));
}
function showToast(msg,color){ const root=document.getElementById('toast-root'), el=document.createElement('div'); el.className='toast'; if(color) el.style.background=color; el.textContent=msg; root.appendChild(el); setTimeout(()=>el.remove(),3500); }
function tick(){
  document.querySelectorAll('[data-task-id]').forEach(el=>{
    const task=state.tasks.find(t=>t.id===el.dataset.taskId); if(!task) return;
    const pct=taskProgress(task), bar=el.querySelector('.progress-fill'), lbl=el.querySelector('.progress-label');
    if(bar) bar.style.width=(pct*100)+'%'; if(lbl) lbl.textContent=Math.round(pct*100)+'%';
  });
  const now=Date.now();
  state.tasks.forEach(t=>{
    if(!t.phraseShown && new Date(t.endTime).getTime()<=now && t.readSeconds>0){ t.phraseShown=true; showToast(getPhrase('done'),'var(--lime)'); }
    if(t.isReading && new Date(t.endTime).getTime()<=now){ if(t.readingStartedAt) t.readSeconds=(t.readSeconds||0)+(now-t.readingStartedAt)/1000; t.isReading=false; t.readingStartedAt=null; }
  });
  save();
}
render(); setInterval(tick,1000); setInterval(()=>{ if(state.tasks.some(t=>t.isReading)) save(); },5000);
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ state.tasks.forEach(t=>{ if(t.isReading&&t.readingStartedAt){ t.readSeconds=(t.readSeconds||0)+(Date.now()-t.readingStartedAt)/1000; t.isReading=false; t.readingStartedAt=null; } }); save(); } });
