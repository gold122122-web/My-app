(() => {
  'use strict';

  const STORE_KEY = 'my2027_complete_v1';
  const RUB = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
  const SHORT_RUB = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
  const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const MONTH_SHORT = ['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'];
  const DAYS = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
  const DAY_SHORT = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const INCOME_TARGETS = [0,10000,20000,30000,40000,50000,60000,70000,80000,90000,100000,120000];
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2,9)}`);
  const number = v => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const money = v => RUB.format(number(v));
  const compactMoney = v => `${SHORT_RUB.format(number(v))} ₽`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeExternalUrl = value => { try { const u=new URL(String(value||'')); return ['http:','https:'].includes(u.protocol)?esc(u.href):''; } catch { return ''; } };
  const pad = n => String(n).padStart(2,'0');
  const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const fromKey = key => { const [y,m,d] = String(key).split('-').map(Number); return new Date(y, (m||1)-1, d||1, 12); };
  const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
  const mondayOf = d => { const x = new Date(d); x.setHours(12,0,0,0); x.setDate(x.getDate() - ((x.getDay()+6)%7)); return x; };
  const dateLabel = (d, opts={day:'numeric', month:'short'}) => d.toLocaleDateString('ru-RU',opts);
  const prettyRange = key => { const a=fromKey(key), b=addDays(a,6); return `${dateLabel(a,{day:'numeric',month:'long'})} — ${dateLabel(b,{day:'numeric',month:'long'})}`; };
  const isBetween = (date, start, end) => date >= start && date <= end;
  const safeText = el => (el?.value ?? '').trim();
  const defaultState = () => ({
    version: "3.10.1",
    profile: { country: 'Россия', currency: 'RUB', name: '' },
    settings: { apartmentPrice: 7000000, carPrice: 300000, downPaymentPercent: 20, mortgageRate: '', mortgageYears: 20, monthlyEssentials: 0, targetSavings: 100000, openingCash: 0, openingSavings: 0, incomeTargets: [...INCOME_TARGETS], firstWeek: '2026-12-28', dailyCapacityMinutes: 150 },
    funds: { housing: 0, car: 0, emergency: 0, unallocated: 0 },
    tasks: [], projects: [], clients: [], invoices: [], portfolio: [], budgets: [], transactions: [], books: [], readingLogs: [], guitarSongs: [], guitarSessions: [], workouts: [], tracks: [], reviews: {}, deletedSeedTasks: [], hiddenGoals: [], customGoals: [], timeEntries: [],
    createdAt: new Date().toISOString()
  });
  let state = defaultState();
  let activeView = 'dashboard';
  let activeWeek = dateKey(mondayOf(new Date('2027-01-01T12:00:00')));
  let toastTimer = null;
  let financeChartYear = null;
  let financeTab = 'overview';
  let financeTransactionFilter = 'all';
  try { localStorage.removeItem('my2027_cloud_session_v1'); for (const k of Object.keys(localStorage)) if (k.startsWith('my2027_cloud_baseline_v1_')) localStorage.removeItem(k); } catch {}

  function migrateLegacy(data) {
    const next=defaultState();
    const oldFinance=data.finance||{}; const oldGoals=data.goals||{};
    next.settings.apartmentPrice=number(oldFinance.apartmentPrice)||next.settings.apartmentPrice;
    next.settings.downPaymentPercent=number(oldFinance.downPaymentPercent)||next.settings.downPaymentPercent;
    next.settings.carPrice=number(oldFinance.carPrice)||next.settings.carPrice;
    next.settings.mortgageRate=oldFinance.mortgageRate||'';
    next.settings.mortgageYears=number(oldFinance.mortgageYears)||20;
    next.settings.monthlyEssentials=number(oldFinance.monthlyExpenses)||0;
    next.funds.housing=number(oldFinance.housingSavings);
    next.funds.car=number(oldFinance.carSavings);
    next.funds.unallocated=Math.max(0,number(oldFinance.savingsTotal)-number(oldFinance.housingSavings)-number(oldFinance.carSavings));
    next.settings.incomeTargets[11]=number(oldGoals.monthlyIncome)||120000;
    const oldBookCount=Math.min(30,number(oldGoals.books));
    for(let i=0;i<oldBookCount;i++)next.books.push({id:uid(),title:`Ранее прочитанная книга ${i+1}`,author:'',pagesTotal:0,pagesRead:0,status:'completed',notes:'Перенесено из предыдущей версии — при желании замени названием.'});
    const oldSongCount=Math.min(5,number(oldGoals.guitarSongs));
    for(let i=0;i<oldSongCount;i++)next.guitarSongs.push({id:uid(),title:`Ранее освоенная песня ${i+1}`,artist:'',status:'learned',notes:'Перенесено из предыдущей версии — замени названием.'});
    const oldTrackCount=Math.min(3,number(oldGoals.tracks));
    for(let i=0;i<oldTrackCount;i++)next.tracks.push({id:uid(),title:`Ранее выпущенный трек ${i+1}`,status:'released',releaseDate:'',url:'',description:'Перенесено из предыдущей версии.'});
    const oldDayCategories=[['freelance','reading'],['freelance','sport','guitar','reading'],['freelance','guitar','music','reading'],['freelance','sport','guitar','reading'],['freelance','guitar','music','reading'],['freelance','sport','reading'],['freelance','reading','review']];
    for(const [weekKey,oldWeek] of Object.entries(data.weeks||{})){
      const seeded=taskTemplates(weekKey).map(t=>({...t,week:weekKey}));
      for(let d=0;d<7;d++) for(let i=0;i<oldDayCategories[d].length;i++){
        if(oldWeek?.tasks?.[`${d}-${i}`]){const task=seeded.find(t=>t.date===dateKey(addDays(fromKey(weekKey),d))&&t.category===oldDayCategories[d][i]&&!t.done);if(task)task.done=true;}
      }
      next.tasks.push(...seeded);
    }
    for(const [weekKey,r] of Object.entries(data.reviews||{})){
      next.reviews[weekKey]={wins:r.wins||'',obstacles:r.problems||'',next:r.next||'',stats:{income:number(r.income),saved:number(r.saved),pages:0,workouts:number(r.workouts),guitar:number(r.guitar),guitarMinutes:0,music:number(r.music),expenses:0,done:0,total:0,pct:0},savedAt:new Date().toISOString()};
    }
    return next;
  }
  function normalizeWorkouts(items) {
    const used = new Set();
    return (Array.isArray(items) ? items : []).map(item => {
      const workout = item && typeof item === 'object' ? {...item} : {};
      let id = String(workout.id || '').trim();
      if (!id || used.has(id)) id = `workout-${uid()}`;
      used.add(id);
      workout.id = id;
      return workout;
    });
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) {
        const legacyRaw=localStorage.getItem('my-2027-planner-v1');
        if(legacyRaw){const migrated=migrateLegacy(JSON.parse(legacyRaw));state=migrated;localStorage.setItem(STORE_KEY,JSON.stringify(state));return;}
        return;
      }
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      const base = defaultState();
      state = {
        ...base, ...data,
        profile: { ...base.profile, ...(data.profile || {}) },
        settings: { ...base.settings, ...(data.settings || {}), incomeTargets: Array.isArray(data.settings?.incomeTargets) ? data.settings.incomeTargets : [...INCOME_TARGETS] },
        funds: { ...base.funds, ...(data.funds || {}) },
        tasks: Array.isArray(data.tasks) ? data.tasks : [],
        projects: Array.isArray(data.projects) ? data.projects : [],
        transactions: Array.isArray(data.transactions) ? data.transactions : [],
        books: Array.isArray(data.books) ? data.books : [],
        readingLogs: Array.isArray(data.readingLogs) ? data.readingLogs : [],
        guitarSongs: Array.isArray(data.guitarSongs) ? data.guitarSongs : [],
        guitarSessions: Array.isArray(data.guitarSessions) ? data.guitarSessions : [],
        workouts: normalizeWorkouts(data.workouts),
        tracks: Array.isArray(data.tracks) ? data.tracks : [],
        reviews: data.reviews && typeof data.reviews === 'object' ? data.reviews : {},
        deletedSeedTasks: Array.isArray(data.deletedSeedTasks) ? data.deletedSeedTasks : [],
        hiddenGoals: Array.isArray(data.hiddenGoals) ? data.hiddenGoals : [],
        clients: Array.isArray(data.clients) ? data.clients : [], invoices: Array.isArray(data.invoices) ? data.invoices : [], portfolio: Array.isArray(data.portfolio) ? data.portfolio : [], budgets: Array.isArray(data.budgets) ? data.budgets : [],
        customGoals: Array.isArray(data.customGoals) ? data.customGoals : [],
        timeEntries: Array.isArray(data.timeEntries) ? data.timeEntries : []
      };
      delete state.settings.supabaseUrl; delete state.settings.supabaseAnonKey; delete state.settings.activeTimer; delete state.settings.pomodoroWork; delete state.settings.pomodoroBreak; delete state.coachHistory; delete state.habits; delete state.habitLogs;
    } catch (e) { console.warn('Не удалось прочитать локальные данные', e); }
  }
  function saveState() {
    try {
      state.workouts = normalizeWorkouts(state.workouts);
      delete state.settings.supabaseUrl; delete state.settings.supabaseAnonKey; delete state.settings.activeTimer; delete state.settings.pomodoroWork; delete state.settings.pomodoroBreak; delete state.coachHistory; delete state.habits; delete state.habitLogs;
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      const label = $('#saveStatus');
      if (label) { label.innerHTML = '<i></i> Сохранено'; label.title = 'Данные сохранены на этом устройстве'; }
    } catch (e) {
      const label = $('#saveStatus');
      if (label) { label.textContent = 'Ошибка сохранения'; label.classList.add('negative'); }
      toast('Не удалось сохранить данные. Экспортируй резервную копию.');
    }
  }
  function toast(message) {
    const el = $('#toast'); if (!el) return;
    el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove('show'), 2400);
  }
  function taskTemplates(weekKey) {
    const templates = [
      [['Фриланс: работа над портфолио или заказами','freelance',90],['Отправить 2 предложения клиентам','outreach',20],['Чтение — 25 страниц','reading',25]],
      [['Фриланс: поиск клиентов и работа над заказами','freelance',60],['Отправить 2 предложения клиентам','outreach',20],['Спорт: лёгкая тренировка','sport',40],['Гитара: практика','guitar',25],['Чтение — 25 страниц','reading',25]],
      [['Фриланс: работа над заказами','freelance',60],['Отправить 2 предложения клиентам','outreach',20],['Гитара: практика','guitar',25],['Музыка: работа над треком','music',45],['Чтение — 25 страниц','reading',25]],
      [['Фриланс: работа над заказами','freelance',60],['Отправить 2 предложения клиентам','outreach',20],['Спорт: лёгкая тренировка','sport',40],['Гитара: практика','guitar',25],['Чтение — 25 страниц','reading',25]],
      [['Фриланс: работа над заказами','freelance',60],['Отправить 2 предложения клиентам','outreach',20],['Гитара: практика','guitar',25],['Музыка: работа над треком','music',45],['Чтение — 25 страниц','reading',25]],
      [['Фриланс: глубокая рабочая сессия','freelance',120],['Спорт: прогулка или тренировка','sport',35],['Чтение — 25 страниц','reading',25]],
      [['Фриланс: завершить задачи недели','freelance',90],['Чтение — 25 страниц','reading',25],['Еженедельная сверка и план','review',30]]
    ];
    return templates.flatMap((day,idx)=>day.map((t,j)=>({id:`seed-${weekKey}-${idx}-${j}`,title:t[0],category:t[1],duration:t[2],date:dateKey(addDays(fromKey(weekKey),idx)),priority:t[1]==='freelance'?'high':'normal',done:false,seed:true,notes:''})));
  }
  function ensureWeek(key) {
    const existing = new Set(state.tasks.filter(t=>t.week===key).map(t=>t.id));
    const deleted = new Set(state.deletedSeedTasks||[]);
    const seeds = taskTemplates(key).filter(t=>!existing.has(t.id)&&!deleted.has(t.id));
    if (seeds.length) { state.tasks.push(...seeds.map(t=>({...t,week:key}))); saveState(); }
  }
  function tasksForWeek(key) { ensureWeek(key); return state.tasks.filter(t=>t.week===key || (t.date>=key && t.date<=dateKey(addDays(fromKey(key),6)))).sort((a,b)=>a.date.localeCompare(b.date)||Number(b.priority==='high')-Number(a.priority==='high')); }
  function financeTotals() {
    const tx = state.transactions;
    const income = tx.filter(t=>t.type==='income').reduce((s,t)=>s+number(t.amount),0);
    const expense = tx.filter(t=>t.type==='expense').reduce((s,t)=>s+number(t.amount),0);
    const deposits = tx.filter(t=>t.type==='save').reduce((s,t)=>s+number(t.amount),0);
    const withdrawals = tx.filter(t=>t.type==='withdraw').reduce((s,t)=>s+number(t.amount),0);
    const savings = Object.values(fundTotals()).reduce((sum,value)=>sum+number(value),0);
    const freeCash = number(state.settings.openingCash)+income-expense-deposits+withdrawals;
    return {income,expense,deposits,withdrawals,savings,freeCash,net:freeCash+savings};
  }
  function fundTotals() {
    const result = {housing:0,car:0,emergency:0,unallocated:number(state.settings.openingSavings)+number(state.funds.unallocated)};
    for (const k of ['housing','car','emergency']) result[k]=number(state.funds[k]);
    for (const t of state.transactions) if ((t.type==='save'||t.type==='withdraw') && result[t.fund]!==undefined) result[t.fund] += (t.type==='save'?1:-1)*number(t.amount);
    return result;
  }
  function downPayment() { return number(state.settings.apartmentPrice)*number(state.settings.downPaymentPercent)/100; }
  function monthIncome(year,month) { return state.transactions.filter(t=>t.type==='income' && String(t.date||'').slice(0,7)===`${year}-${pad(month+1)}`).reduce((s,t)=>s+number(t.amount),0); }
  function totalsForWeek(key) {
    const start=key,end=dateKey(addDays(fromKey(key),6));
    const inRange=fn=>fn.filter(x=>isBetween(x.date,start,end));
    const tx=inRange(state.transactions);
    const income=tx.filter(t=>t.type==='income').reduce((s,t)=>s+number(t.amount),0);
    const saved=tx.filter(t=>t.type==='save').reduce((s,t)=>s+number(t.amount),0);
    const pages=inRange(state.readingLogs).reduce((s,x)=>s+number(x.pages),0);
    return {income,saved,pages,workouts:inRange(state.workouts).length,guitar:inRange(state.guitarSessions).length,guitarMinutes:inRange(state.guitarSessions).reduce((s,x)=>s+number(x.minutes),0),music:state.tracks.filter(t=>t.releaseDate && isBetween(t.releaseDate,start,end)).length,expenses:tx.filter(t=>t.type==='expense').reduce((s,t)=>s+number(t.amount),0)};
  }
  function countLearnedSongs() { return state.guitarSongs.filter(s=>s.status==='learned').length; }
  function countReleasedTracks() { return state.tracks.filter(t=>t.status==='released').length; }
  function bookPagesRead() { return state.books.reduce((s,b)=>s+number(b.pagesRead),0); }
  function allWorkoutCount() { return state.workouts.length; }
  function currentWeekKey() { return activeWeek; }
  function defaultTaskDate() { const today=dateKey(new Date()); const end=dateKey(addDays(fromKey(activeWeek),6)); return today>=activeWeek&&today<=end?today:activeWeek; }
  function goalMetrics() {
    const f=financeTotals(),fund=fundTotals(),currentMonth=new Date();
    const annualMax=120000;
    const allGoals = [
      {id:'freelance',icon:'◫',name:'Фриланс и доход',desc:'Выйти на регулярные заказы и 120 000 ₽ в месяц к декабрю',value:monthIncome(2027,11),target:annualMax,display:`${money(monthIncome(2027,11))} / ${money(annualMax)}`,color:'green'},
      {id:'home',icon:'⌂',name:'Квартира',desc:`Первоначальный взнос — ${state.settings.downPaymentPercent}% от стоимости`,value:fund.housing,target:downPayment(),display:`${money(fund.housing)} / ${money(downPayment())}`,color:'blue'},
      {id:'car',icon:'▰',name:'Автомобиль',desc:'Отдельный накопительный фонд',value:fund.car,target:number(state.settings.carPrice),display:`${money(fund.car)} / ${money(state.settings.carPrice)}`,color:'orange'},
      {id:'books',icon:'▤',name:'30 книг',desc:'Читать понемногу, но регулярно',value:state.books.filter(b=>b.status==='completed').length,target:30,display:`${state.books.filter(b=>b.status==='completed').length} / 30 книг`,color:'purple'},
      {id:'guitar',icon:'♬',name:'Научиться играть на гитаре',desc:'Выучить и сыграть целиком 5 песен',value:countLearnedSongs(),target:5,display:`${countLearnedSongs()} / 5 песен`,color:'green'},
      {id:'music',icon:'♫',name:'Выпустить треки',desc:'Три законченных и опубликованных релиза',value:countReleasedTracks(),target:3,display:`${countReleasedTracks()} / 3 релиза`,color:'purple'},
      {id:'sport',icon:'↗',name:'Спорт',desc:'Ориентир — 3 тренировки каждую неделю',value:allWorkoutCount(),target:156,display:`${allWorkoutCount()} тренировок за год`,color:'orange'}
    ];
    for (const cg of (state.customGoals||[])) allGoals.push({id:cg.id,icon:cg.icon||'◎',name:cg.title,desc:cg.description||'Личная цель',value:number(cg.current),target:number(cg.target),display:`${number(cg.current)} / ${number(cg.target)} ${cg.unit||''}`,color:'green',custom:true});
    const hidden = new Set(state.hiddenGoals || []);
    return allGoals.filter(goal => goal.custom || !hidden.has(goal.id));
  }
  function percent(value,target) { return target>0 ? Math.max(0,Math.min(100,Math.round(value/target*100))) : 0; }
  function setSidebarOpen(force) {
    const sidebar=$('#sidebar'), scrollArea=$('#sidebarScroll'), backdrop=$('#sidebarBackdrop');
    if(!sidebar) return;
    const open=typeof force==='boolean'?force:!sidebar.classList.contains('open');
    sidebar.classList.toggle('open',open);
    backdrop?.classList.toggle('show',open);
    backdrop?.setAttribute('aria-hidden',String(!open));
    backdrop?.setAttribute('tabindex',open?'0':'-1');
    document.body.classList.toggle('sidebar-open',open);
    $('#mobileMenu')?.setAttribute('aria-expanded',String(open));
    if(open){
      // Reset the drawer to a usable position and keep scrolling on the drawer itself.
      if(scrollArea) scrollArea.scrollTop=0;
      requestAnimationFrame(()=>$('#sideNav button[data-view]')?.focus({preventScroll:true}));
    }
  }

  function setView(view) {
    activeView=view;
    $$('.view').forEach(el=>el.classList.toggle('active',el.id===`view-${view}`));
    $$('.nav-link').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
    $$('.mobile-nav button').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
    const title={dashboard:'Главная',goals:'Мои цели',planner:'Планировщик',freelance:'Фриланс',finance:'Финансы',growth:'Книги и гитара',sport:'Спорт',music:'Музыка',reviews:'Сверки и отчёты',analytics:'Аналитика',settings:'Настройки и данные'}[view]||'Мой 2027';
    $('#pageHeading').textContent=title;
    setSidebarOpen(false);
    renderView(view);
    if(view==='analytics') requestAnimationFrame(()=>{ if(activeView==='analytics') renderAnalytics(); });
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function pageHead(title,subtitle,actions='') { return `<div class="page-head"><div><h1 class="page-title">${title}</h1><p class="page-subtitle">${subtitle}</p></div><div class="page-actions">${actions}</div></div>`; }
  function metric(label,value,caption,icon) { return `<div class="panel metric-card"><div class="metric-label">${label}</div><div class="metric-value">${value}</div><div class="metric-caption">${caption||''}</div><div class="metric-icon">${icon||'✦'}</div></div>`; }
  function progressBar(p,color='') { return `<div class="progress ${color}"><span style="width:${percent(p,100)}%"></span></div>`; }
  function goalItem(g, allowDelete=false) { const p=percent(g.value,g.target); return `<div class="goal-item ${allowDelete?'with-delete':''}"><div class="goal-symbol">${esc(g.icon)}</div><div><div class="goal-name">${esc(g.name)}</div><div class="goal-desc">${esc(g.desc)}</div><div class="progress ${g.color||''}"><span style="width:${p}%"></span></div></div><div class="goal-number">${p}%<small>${esc(g.display)}</small></div>${allowDelete?`<button class="icon-action goal-delete" data-action="delete-goal" data-id="${esc(g.id)}" aria-label="Убрать цель" title="Удалить цель из списка">×</button>`:''}</div>`; }
  function weekTasksSummary(key) { const tasks=tasksForWeek(key); const done=tasks.filter(t=>t.done).length; return {tasks,done,pct:percent(done,tasks.length)}; }
  function renderDashboard() {
    const f=financeTotals(),fund=fundTotals(),key=currentWeekKey(),ws=weekTasksSummary(key),nowKey=dateKey(new Date()),today=state.tasks.filter(t=>t.date===nowKey).sort((a,b)=>Number(a.done)-Number(b.done));
    const recentProjects=state.projects.filter(p=>!['done','lost'].includes(p.status)).slice(0,4);
    const monthNow=new Date(); const mIncome=monthIncome(monthNow.getFullYear(),monthNow.getMonth());
    const greetings=state.profile.name?`С возвращением, ${esc(state.profile.name)}.`:'Твой год — твой проект.';
    const goals=goalMetrics();
    const nextTask=today.find(t=>!t.done)||ws.tasks.find(t=>!t.done);
    const startDate=fromKey(key);
    $('#view-dashboard').innerHTML=`
      <div class="grid layout-main-side" style="margin-bottom:14px">
        <section class="panel hero-panel">
          <div class="kicker">ТВОЙ ПЕРСОНАЛЬНЫЙ ПЛАН 2027</div>
          <h1 class="hero-title">${greetings}<br>Двигайся к важному каждый день.</h1>
          <p class="hero-copy">Собирай результаты по всем направлениям в одном месте: работа, деньги, здоровье и творчество. Не идеальный темп, а устойчивое движение.</p>
          <div class="hero-metrics"><div class="hero-metric"><strong>${money(mIncome)}</strong><span>доход в текущем месяце</span></div><div class="hero-metric"><strong>${money(f.savings)}</strong><span>накоплено всего</span></div><div class="hero-metric"><strong>${state.books.filter(b=>b.status==='completed').length}/30</strong><span>прочитано книг</span></div></div>
        </section>
        <section class="panel stack" style="justify-content:space-between">
          <div><div class="panel-head"><div><div class="kicker">СЛЕДУЮЩИЙ ШАГ</div><h3 class="panel-title" style="font-size:16px;margin-top:6px">${nextTask?esc(nextTask.title):'Добавь первую задачу'}</h3></div><span class="tag green">${nextTask?dateLabel(fromKey(nextTask.date),{day:'numeric',month:'short'}):'План'}</span></div><p class="panel-note">${nextTask?`${nextTask.duration||0} минут · ${categoryName(nextTask.category)}`:'Начни с небольшого действия — это лучше пустого плана.'}</p></div>
          <button class="button button-primary" data-action="${nextTask?'complete-task':'add-task'}" ${nextTask?`data-id="${esc(nextTask.id)}"`:''}>${nextTask?'Отметить выполненным':'＋ Добавить задачу'}</button>
          <div class="divider" style="margin:2px 0"></div><div class="between"><span class="muted tiny">Прогресс недели</span><strong class="positive">${ws.pct}%</strong></div>${progressBar(ws.pct)}<div class="muted tiny">${ws.done} из ${ws.tasks.length} задач выполнено · ${prettyRange(key)}</div>
        </section>
      </div>
      <div class="grid grid-4" style="margin-bottom:14px">
        ${metric('ДОХОД ЗА ГОД',money(f.income),`Расходы ${money(f.expense)}`,'₽')}
        ${metric('СВОБОДНЫЙ ОСТАТОК',money(f.freeCash),'После расходов и переводов в фонды','◉')}
        ${metric('НАКОПЛЕНИЯ',money(f.savings),`Жильё ${money(fund.housing)} · Авто ${money(fund.car)}`,'⌂')}
        ${metric('АКТИВНЫЕ ЗАКАЗЫ',String(state.projects.filter(p=>!['done','lost'].includes(p.status)).length),`Всего клиентов и проектов: ${state.projects.length}`,'◫')}
      </div>
      <div class="grid layout-main-side">
        <section class="panel"><div class="panel-head"><div><h3 class="panel-title">Мои главные цели</h3><p class="panel-note">Сводка по семи направлениям</p></div><button class="button button-soft button-small" data-nav="goals">Все цели →</button></div><div>${goals.map(goalItem).join('')}</div></section>
        <div class="stack">
          <section class="panel"><div class="panel-head"><div><h3 class="panel-title">Сегодня</h3><p class="panel-note">${dateLabel(new Date(),{weekday:'long',day:'numeric',month:'long'})}</p></div><button class="button button-soft button-small" data-nav="planner">План →</button></div>${today.length?today.slice(0,6).map(t=>`<label class="task-row ${t.done?'done':''}"><input class="task-check" type="checkbox" data-action="toggle-task" data-id="${esc(t.id)}" ${t.done?'checked':''}><span class="task-copy">${esc(t.title)}<div class="task-meta">${t.duration||0} мин · ${categoryName(t.category)}</div></span></label>`).join(''):'<div class="empty">На сегодня нет задач. Добавь важное дело.</div>'}</section>
          <section class="panel"><div class="panel-head"><div><h3 class="panel-title">Фриланс в работе</h3><p class="panel-note">Активные заказы и лиды</p></div><button class="button button-soft button-small" data-nav="freelance">Открыть →</button></div>${recentProjects.length?recentProjects.map(p=>`<div class="list-row"><div class="list-row-main"><div class="list-row-title">${esc(p.title)}</div><div class="list-row-sub">${esc(p.client||'Клиент не указан')}</div></div><span class="status ${statusClass(p.status)}">${statusName(p.status)}</span></div>`).join(''):'<div class="empty">Добавь потенциального клиента или первый заказ.</div>'}</section>
        </div>
      </div>`;
  }
  function renderGoals() {
    const g=goalMetrics().filter(x=>!x.custom); const f=financeTotals(),fund=fundTotals(); const hiddenCount=7-g.length;
    const restoreButton=hiddenCount?`<button class="button button-soft button-small" data-action="restore-goals">↶ Вернуть скрытые (${hiddenCount})</button>`:'';
    const goalContent=g.length?g.map(x=>goalItem(x,true)).join(''):'<div class="empty">Все цели скрыты. Их можно вернуть кнопкой выше.</div>';
    $('#navGoalsCount').textContent=String(g.length);
    $('#view-goals').innerHTML=pageHead('Мои цели','Убери отдельные цели из списка, не удаляя связанные книги, тренировки, заказы или финансовые записи.',`${restoreButton}<button class="button button-soft" data-action="add-custom-goal">＋ Личная цель</button><button class="button button-primary" data-action="add-task">＋ Задача</button>`)+`
      <div class="grid grid-3" style="margin-bottom:14px">${metric('ЦЕЛЕЙ В РАБОТЕ',String(g.length),'Финансы, профессия и личное развитие','◎')}${metric('НАКОПЛЕНО',money(f.savings),'Все накопительные фонды','₽')}${metric('ГОТОВЫХ РЕЗУЛЬТАТОВ',`${state.books.filter(b=>b.status==='completed').length+countLearnedSongs()+countReleasedTracks()}`, 'Книги, песни и релизы','✦')}</div>
      <div class="grid grid-2"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Прогресс по целям</h3><p class="panel-note">Нажми × у цели, чтобы убрать её из списка. Связанные данные останутся.</p></div></div>${goalContent}</section>
      <section class="stack"><div class="panel"><div class="panel-head"><div><h3 class="panel-title">Финансовые ориентиры</h3><p class="panel-note">Квартира планируется через ипотеку</p></div></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Стоимость квартиры</div><div class="list-row-sub">Первоначальный взнос ${number(state.settings.downPaymentPercent)}%</div></div><strong>${money(state.settings.apartmentPrice)}</strong></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Ориентир первоначального взноса</div><div class="list-row-sub">Редактируется в разделе финансов</div></div><strong>${money(downPayment())}</strong></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Фонд жилья</div><div class="list-row-sub">Отдельные переводы в накопления</div></div><strong>${money(fund.housing)}</strong></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Автомобиль</div><div class="list-row-sub">Отдельная накопительная цель</div></div><strong>${money(state.settings.carPrice)}</strong></div><div class="btn-row"><button class="button button-soft button-small" data-nav="finance">Открыть финансы →</button></div></div>
      <div class="panel"><h3 class="panel-title">Принцип работы с целями</h3><p class="panel-note">Не нужно закрывать все цели каждую неделю. Главное — каждую неделю совершать действия, которые к ним приближают.</p><div class="callout callout-green">Сначала — регулярный доход и контроль расходов. Затем — подушка безопасности и взносы на жильё и автомобиль.</div></div></section></div>`;
  }
  function categoryName(c) { return ({freelance:'Фриланс',outreach:'Поиск клиентов',reading:'Чтение',sport:'Спорт',guitar:'Гитара',music:'Музыка',review:'Сверка',personal:'Личное',other:'Другое'})[c]||'Другое'; }
  function renderPlanner() {
    const s=weekTasksSummary(activeWeek); const start=fromKey(activeWeek); const days=Array.from({length:7},(_,i)=>addDays(start,i));
    const completed=s.done,total=s.tasks.length;
    const cards=days.map((d,i)=>{const dayTasks=s.tasks.filter(t=>t.date===dateKey(d));return `<div class="day-card"><div class="day-head"><div><div class="day-title">${DAYS[i]}</div><div class="day-date">${dateLabel(d,{day:'numeric',month:'long'})}</div></div><span class="tag ${dayTasks.length&&dayTasks.every(t=>t.done)?'green':''}">${dayTasks.filter(t=>t.done).length}/${dayTasks.length}</span></div><div class="task-list">${dayTasks.length?dayTasks.map(t=>`<div class="task-row ${t.done?'done':''}"><input class="task-check" type="checkbox" data-action="toggle-task" data-id="${esc(t.id)}" ${t.done?'checked':''}><span class="task-copy">${esc(t.title)}<div class="task-meta">${t.duration||0} мин · ${categoryName(t.category)} ${t.priority==='high'?'· высокий приоритет':''}</div></span><button class="icon-action" data-action="edit-task" data-id="${esc(t.id)}" aria-label="Изменить задачу">···</button><button class="icon-action" data-action="delete-task" data-id="${esc(t.id)}" aria-label="Удалить задачу">×</button></div>`).join(''):'<div class="empty">Свободный день. Можно добавить задачу.</div>'}</div></div>`}).join('');
    $('#view-planner').innerHTML=pageHead('Планировщик','Планируй неделю, отмечай выполнение и не перегружай каждый день.',`<div class="week-controls"><button data-action="week-prev" aria-label="Предыдущая неделя">‹</button><span class="week-label">${prettyRange(activeWeek)}</span><button data-action="week-next" aria-label="Следующая неделя">›</button></div><button class="button button-primary" data-action="add-task">＋ Задача</button>`)+`
      <div class="grid grid-4" style="margin-bottom:14px">${metric('ВЫПОЛНЕНО',`${completed}/${total}`,'Задач за выбранную неделю','✓')}${metric('ПРОГРЕСС НЕДЕЛИ',`${s.pct}%`,'От выполненных задач','↗')}${metric('ПЛАНОВОЕ ВРЕМЯ',`${Math.round(s.tasks.reduce((n,t)=>n+number(t.duration),0)/60*10)/10} ч`,'Суммарная длительность','◷')}${metric('СЕРИЯ',`${state.tasks.filter(t=>t.done).length}`,'Выполненных задач всего','✦')}</div>
      <div class="grid layout-main-side"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Задачи по дням</h3><p class="panel-note">Готовый шаблон недели можно редактировать под свою загрузку</p></div><span class="tag green">${s.pct}% выполнено</span></div><div class="progress" style="margin-bottom:15px"><span style="width:${s.pct}%"></span></div><div class="schedule-list">${cards}</div></section>
      <section class="stack"><div class="panel"><h3 class="panel-title">Фокус этой недели</h3><p class="panel-note">Минимальные ориентиры для движения по всем направлениям</p><div class="list-row"><div class="list-row-main"><div class="list-row-title">Новые контакты</div><div class="list-row-sub">Ориентир — 10 целевых предложений за неделю</div></div><strong>${state.projects.filter(p=>p.status==='lead'&&p.createdAt?.slice(0,10)>=activeWeek&&p.createdAt?.slice(0,10)<=dateKey(addDays(fromKey(activeWeek),6))).length}/10</strong></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Чтение</div><div class="list-row-sub">Ориентир — 175 страниц</div></div><strong>${totalsForWeek(activeWeek).pages}/175</strong></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Гитара</div><div class="list-row-sub">4 коротких занятия</div></div><strong>${totalsForWeek(activeWeek).guitar}/4</strong></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Спорт</div><div class="list-row-sub">3 тренировки с постепенной нагрузкой</div></div><strong>${totalsForWeek(activeWeek).workouts}/3</strong></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Музыка</div><div class="list-row-sub">2 творческие сессии</div></div><strong>${state.tasks.filter(t=>t.week===activeWeek&&t.category==='music'&&t.done).length}/2</strong></div></div>
      <div class="panel"><h3 class="panel-title">Быстро добавить</h3><div class="btn-row"><button class="button button-soft button-small" data-action="add-task">＋ Задачу</button><button class="button button-soft button-small" data-action="add-workout">＋ Тренировку</button><button class="button button-soft button-small" data-action="add-reading">＋ Чтение</button><button class="button button-soft button-small" data-action="add-guitar-session">＋ Гитару</button></div></div></section></div>`;
  }
  function statusName(s) { return ({lead:'Новый контакт',proposal:'Предложение',progress:'В работе',review:'На проверке',done:'Завершён',lost:'Не состоялся'})[s]||'Новый контакт'; }
  function statusClass(s) { return ({lead:'status-lead',proposal:'status-proposal',progress:'status-progress',review:'status-review',done:'status-done',lost:'status-lost'})[s]||'status-lead'; }
  function renderFreelance() {
    const active=state.projects.filter(p=>!['done','lost'].includes(p.status));
    const pipeline=active.reduce((s,p)=>s+number(p.budget),0);
    const paid=state.transactions.filter(t=>t.type==='income'&&t.projectId).reduce((s,t)=>s+number(t.amount),0);
    const target=number(state.settings.incomeTargets[11]||120000);
    const current=monthIncome(2027,11);
    $('#view-freelance').innerHTML=pageHead('Фриланс','Клиенты, заказы, сроки, оплаты и портфолио — в одном рабочем пространстве.',`<button class="button button-soft" data-action="add-lead">＋ Контакт</button><button class="button button-primary" data-action="add-project">＋ Новый заказ</button>`)+`
      <div class="grid grid-4" style="margin-bottom:14px">${metric('АКТИВНЫЕ ПРОЕКТЫ',active.length,'В работе, предложении или на проверке','◫')}${metric('СУММА ВОРОНКИ',money(pipeline),'Потенциальная стоимость активных заказов','↗')}${metric('ПОЛУЧЕНО ПО ЗАКАЗАМ',money(paid),'Учтено через платежи в финансах','₽')}${metric('ЦЕЛЬ НА ДЕКАБРЬ',`${percent(current,target)}%`,`${money(current)} из ${money(target)}`,'◎')}</div>
      <div class="grid layout-main-side"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Клиенты и проекты</h3><p class="panel-note">Изменяй статусы и фиксируй оплату по каждому заказу</p></div><span class="tag">${state.projects.length} записей</span></div>${state.projects.length?`<div class="table-wrap"><table><thead><tr><th>Проект / клиент</th><th>Статус</th><th>Бюджет</th><th>Оплачено</th><th>Срок</th><th></th></tr></thead><tbody>${state.projects.slice().sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')).map(p=>`<tr><td><strong>${esc(p.title)}</strong><div class="muted tiny">${esc(p.client||'Клиент не указан')}</div></td><td><select class="mini-select" data-action="project-status" data-id="${esc(p.id)}">${['lead','proposal','progress','review','done','lost'].map(s=>`<option value="${s}" ${p.status===s?'selected':''}>${statusName(s)}</option>`).join('')}</select></td><td>${money(p.budget)}</td><td>${money(p.paid||0)}</td><td>${p.dueDate?dateLabel(fromKey(p.dueDate),{day:'numeric',month:'short'}):'—'}</td><td><div class="table-actions"><button class="icon-action" data-action="project-payment" data-id="${esc(p.id)}">＋ ₽</button><button class="icon-action" data-action="edit-project" data-id="${esc(p.id)}">···</button><button class="icon-action" data-action="delete-project" data-id="${esc(p.id)}">×</button></div></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty"><div class="empty-icon">◫</div>Пока нет клиентов и заказов.<br>Добавь первый контакт или проект — это станет началом воронки.</div>'}</section>
      <section class="stack"><div class="panel"><h3 class="panel-title">Как привлекать клиентов</h3><p class="panel-note">Основной фокус — 3D и дизайн. Монтаж добавляй в портфолио постепенно.</p><div class="list-row"><div class="list-row-main"><div class="list-row-title">3D-моделирование</div><div class="list-row-sub">Предметная визуализация, модели, рендеры</div></div><span class="tag green">Приоритет</span></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Дизайн и UI/UX</div><div class="list-row-sub">Карточки товаров, баннеры, интерфейсы</div></div><span class="tag green">Приоритет</span></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Видеомонтаж</div><div class="list-row-sub">Shorts, Reels, рекламные ролики</div></div><span class="tag blue">Развитие</span></div></div>
      <div class="panel"><h3 class="panel-title">План поиска</h3><div class="bar-list"><div class="bar-row"><span class="bar-label">Предложений</span><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100,state.projects.length*10)}%"></div></div><strong class="bar-value">${state.projects.length} контактов</strong></div><div class="bar-row"><span class="bar-label">Заказов</span><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100,state.projects.filter(p=>['progress','review','done'].includes(p.status)).length*20)}%"></div></div><strong class="bar-value">${state.projects.filter(p=>['progress','review','done'].includes(p.status)).length}</strong></div></div><p class="muted tiny">Ориентир — 10 индивидуальных предложений потенциальным клиентам каждую неделю. Учитывай их в задачах и заметках.</p></div></section></div>`;
  }
  function mortgageCalc() {
    const principal=Math.max(0,number(state.settings.apartmentPrice)-downPayment());
    const rate=number(state.settings.mortgageRate),months=Math.max(1,number(state.settings.mortgageYears)*12);
    if (!state.settings.mortgageRate || rate<0) return {payment:0,principal,overpay:0,valid:false};
    const r=rate/1200; const payment=r===0?principal/months:principal*r/(1-Math.pow(1+r,-months));
    return {payment,principal,overpay:Math.max(0,payment*months-principal),valid:Number.isFinite(payment)};
  }
  function financeYears() {
    const years = new Set([2027, new Date().getFullYear()]);
    for (const tx of state.transactions) {
      const year = Number(String(tx.date || '').slice(0, 4));
      if (Number.isInteger(year) && year >= 1900 && year <= 2200) years.add(year);
    }
    return [...years].sort((a, b) => b - a);
  }
  function getFinanceChartYear() {
    const years = financeYears();
    if (financeChartYear && years.includes(financeChartYear)) return financeChartYear;
    if (state.transactions.length) {
      const latest = state.transactions.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0];
      const year = Number(String(latest?.date || '').slice(0,4));
      financeChartYear = years.includes(year) ? year : 2027;
    } else financeChartYear = 2027;
    return financeChartYear;
  }
  function financeMonthSeries(year) {
    const data = Array.from({length:12}, () => ({income:0, expense:0, saved:0, withdrawn:0}));
    for (const tx of state.transactions) {
      const date = String(tx.date || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(date.slice(0,4)) !== Number(year)) continue;
      const month = Number(date.slice(5,7)) - 1;
      if (month < 0 || month > 11) continue;
      const amount = Math.max(0, number(tx.amount));
      if (tx.type === 'income') data[month].income += amount;
      else if (tx.type === 'expense') data[month].expense += amount;
      else if (tx.type === 'save') data[month].saved += amount;
      else if (tx.type === 'withdraw') data[month].withdrawn += amount;
    }
    return data;
  }
  function chartSvg(year) {
    const rows = financeMonthSeries(year);
    const series = [
      {key:'income', label:'Доходы', color:'#9cde72'},
      {key:'expense', label:'Расходы', color:'#e58a78'}
    ];
    const targets = Number(year) === 2027 ? state.settings.incomeTargets.map(number) : [];
    const values = rows.flatMap(row => series.map(item => row[item.key]));
    const max = Math.max(1000, ...values, ...targets);
    const w=720,h=176,padX=18,padY=13,innerW=w-padX*2,innerH=h-padY*2,groupW=innerW/12;
    const barW=15,gap=5,totalW=series.length*barW+gap;
    const bars=rows.map((row,i)=>series.map((item,j)=>{
      const value=row[item.key],barH=value>0?Math.max(2,value/max*innerH):0;
      const x=padX+i*groupW+(groupW-totalW)/2+j*(barW+gap),y=padY+innerH-barH;
      return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barW}" height="${barH.toFixed(2)}" rx="4" fill="${item.color}" opacity=".92"><title>${MONTHS[i]} · ${item.label}: ${money(value)}</title></rect>`;
    }).join('')).join('');
    let targetLine='';
    if(targets.length===12){const pts=targets.map((value,i)=>`${(padX+(i+.5)*groupW).toFixed(2)},${(padY+innerH-(value/max)*innerH).toFixed(2)}`).join(' ');targetLine=`<polyline points="${pts}" fill="none" stroke="#d7c58a" stroke-width="2" stroke-dasharray="5 5" opacity=".85"/>`;}
    const grid=[0,.5,1].map(t=>{const y=padY+innerH-t*innerH;return `<line x1="${padX}" y1="${y}" x2="${w-padX}" y2="${y}" stroke="#344238" stroke-width="1" opacity=".45"/>`;}).join('');
    const hasData=values.some(value=>value>0);
    return `<svg class="chart finance-chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Доходы и расходы по месяцам за ${year}">${grid}${bars}${targetLine}</svg>${hasData?'':'<p class="chart-empty">Нет операций за выбранный год. Добавь доход или расход — график обновится.</p>'}`;
  }

  function financeOperationItem(t) {
    const type=t.type||'income';
    const sign=type==='income'?'+':type==='expense'?'−':type==='save'?'↗':'↙';
    const tone=type==='income'?'income':type==='expense'?'expense':'transfer';
    const amountTone=type==='income'?'positive':type==='expense'?'negative':'muted';
    const detail=[txnTypeName(type),t.date?dateLabel(fromKey(t.date),{day:'numeric',month:'short',year:'numeric'}):'Дата не указана',t.category||fundName(t.fund)].filter(Boolean).join(' · ');
    return `<article class="finance-operation"><div class="finance-operation-mark ${tone}">${sign}</div><div class="finance-operation-copy"><strong>${esc(t.category||fundName(t.fund)||txnTypeName(type))}</strong><small>${esc(detail)}</small>${t.note?`<small class="finance-operation-note">${esc(t.note)}</small>`:''}</div><div class="finance-operation-side"><strong class="${amountTone}">${type==='income'?'+':type==='expense'?'−':''}${money(t.amount)}</strong><div class="finance-operation-actions"><button class="icon-action" data-action="edit-transaction" data-id="${esc(t.id)}" aria-label="Изменить операцию">Изм.</button><button class="icon-action" data-action="delete-transaction" data-id="${esc(t.id)}" aria-label="Удалить операцию">×</button></div></div></article>`;
  }

  function financeTabButton(id,label) {
    return `<button type="button" class="finance-tab ${financeTab===id?'active':''}" data-action="finance-tab" data-tab="${id}" aria-pressed="${financeTab===id}">${label}</button>`;
  }

  function renderFinance() {
    const f=financeTotals(),fund=fundTotals(),dp=downPayment(),mort=mortgageCalc();
    const chartYear=getFinanceChartYear();
    const monthKey=dateKey(new Date()).slice(0,7);
    const monthly=state.transactions.filter(t=>String(t.date||'').startsWith(monthKey));
    const monthIncome=monthly.filter(t=>t.type==='income').reduce((n,t)=>n+number(t.amount),0);
    const monthExpense=monthly.filter(t=>t.type==='expense').reduce((n,t)=>n+number(t.amount),0);
    const monthNet=monthIncome-monthExpense;
    const recent=state.transactions.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,5);
    const allOps=state.transactions.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    const filteredOps=financeTransactionFilter==='all'?allOps:allOps.filter(t=>t.type===financeTransactionFilter);
    const housePct=percent(fund.housing,dp),carPct=percent(fund.car,state.settings.carPrice),emergencyTarget=number(state.settings.monthlyEssentials)*3;
    const need=Math.max(0,dp-fund.housing),monthsLeft=Math.max(1,12-new Date().getMonth()),monthlyNeed=need/monthsLeft;
    const currentMonthLabel=new Date().toLocaleDateString('ru-RU',{month:'long',year:'numeric'});

    let body='';
    if(financeTab==='overview') {
      body=`<section class="finance-balance"><div class="finance-balance-top"><span>ДОСТУПНЫЕ СРЕДСТВА</span><span class="finance-live-dot">●</span></div><div class="finance-balance-value">${money(f.freeCash)}</div><div class="finance-balance-bottom"><span>Чистый капитал <strong>${money(f.net)}</strong></span><span>Накопления <strong>${money(f.savings)}</strong></span></div></section>
        <div class="finance-summary-grid"><div class="finance-summary-item"><span>Доходы · ${esc(currentMonthLabel)}</span><strong class="positive">${money(monthIncome)}</strong></div><div class="finance-summary-item"><span>Расходы · ${esc(currentMonthLabel)}</span><strong class="negative">${money(monthExpense)}</strong></div><div class="finance-summary-item"><span>Разница за месяц</span><strong class="${monthNet>=0?'positive':'negative'}">${monthNet>0?'+':''}${money(monthNet)}</strong></div></div>
        <div class="finance-overview-grid"><section class="panel finance-chart-panel"><div class="finance-section-head"><div><h3 class="panel-title">Денежный поток</h3><p class="panel-note">Доходы и расходы по месяцам</p></div><label class="chart-year-control"><select id="financeChartYear" aria-label="Выбрать год">${financeYears().map(y=>`<option value="${y}" ${y===chartYear?'selected':''}>${y}</option>`).join('')}</select></label></div>${chartSvg(chartYear)}<div class="chart-labels">${MONTH_SHORT.map(m=>`<span>${m}</span>`).join('')}</div><div class="chart-legend finance-chart-legend"><span><i style="background:#9cde72"></i>Доходы</span><span><i style="background:#e58a78"></i>Расходы</span>${chartYear===2027?'<span><i class="legend-dash"></i>План дохода</span>':''}</div></section>
        <section class="panel finance-savings-preview"><div class="finance-section-head"><div><h3 class="panel-title">Накопления</h3><p class="panel-note">${money(f.savings)} всего</p></div><button class="text-action" data-action="finance-tab" data-tab="savings">Подробнее →</button></div>
          <div class="finance-fund-line"><div><span>Квартира</span><strong>${money(fund.housing)}</strong></div><div class="progress blue"><span style="width:${housePct}%"></span></div></div>
          <div class="finance-fund-line"><div><span>Автомобиль</span><strong>${money(fund.car)}</strong></div><div class="progress orange"><span style="width:${carPct}%"></span></div></div>
          <div class="finance-fund-line"><div><span>Подушка</span><strong>${money(fund.emergency)}</strong></div><div class="progress"><span style="width:${percent(fund.emergency,emergencyTarget)}%"></span></div></div>
        </section></div>
        <section class="panel finance-recent-panel"><div class="finance-section-head"><div><h3 class="panel-title">Последние операции</h3><p class="panel-note">Недавние движения денег</p></div><button class="text-action" data-action="finance-tab" data-tab="operations">Все операции (${state.transactions.length}) →</button></div>${recent.length?`<div class="finance-operation-list">${recent.map(financeOperationItem).join('')}</div>`:'<div class="finance-empty"><span>₽</span><strong>Пока нет операций</strong><small>Добавь первый доход или расход — статистика появится здесь.</small><button class="button button-primary" data-action="add-transaction" data-type="income">＋ Добавить доход</button></div>'}</section>`;
    } else if(financeTab==='operations') {
      body=`<section class="panel finance-operations-panel"><div class="finance-section-head"><div><h3 class="panel-title">История операций</h3><p class="panel-note">${state.transactions.length} записей · сначала последние</p></div><select id="financeTransactionFilter" class="finance-filter" aria-label="Фильтр операций"><option value="all" ${financeTransactionFilter==='all'?'selected':''}>Все операции</option><option value="income" ${financeTransactionFilter==='income'?'selected':''}>Доходы</option><option value="expense" ${financeTransactionFilter==='expense'?'selected':''}>Расходы</option><option value="save" ${financeTransactionFilter==='save'?'selected':''}>Пополнения</option><option value="withdraw" ${financeTransactionFilter==='withdraw'?'selected':''}>Снятия</option></select></div>${filteredOps.length?`<div class="finance-operation-list">${filteredOps.map(financeOperationItem).join('')}</div>`:'<div class="finance-empty"><span>⌕</span><strong>Операций нет</strong><small>Измени фильтр или добавь новую запись.</small></div>'}</section>`;
    } else if(financeTab==='savings') {
      body=`<div class="finance-savings-total"><span>Всего накоплено</span><strong>${money(f.savings)}</strong><small>Доступный остаток отдельно: ${money(f.freeCash)}</small></div>
        <section class="panel"><div class="finance-section-head"><div><h3 class="panel-title">Мои фонды</h3><p class="panel-note">Переводи свободные деньги в выбранную цель</p></div><button class="button button-primary button-small" data-action="add-transaction" data-type="save">＋ Пополнить</button></div>
          <div class="finance-fund-card"><div class="finance-fund-heading"><div><strong>Квартира</strong><small>Первоначальный взнос · ${number(state.settings.downPaymentPercent)}%</small></div><b>${housePct}%</b></div><div class="finance-fund-amount"><strong>${money(fund.housing)}</strong><span>из ${money(dp)}</span></div><div class="progress blue"><span style="width:${housePct}%"></span></div></div>
          <div class="finance-fund-card"><div class="finance-fund-heading"><div><strong>Автомобиль</strong><small>Цель ${money(state.settings.carPrice)}</small></div><b>${carPct}%</b></div><div class="finance-fund-amount"><strong>${money(fund.car)}</strong><span>из ${money(state.settings.carPrice)}</span></div><div class="progress orange"><span style="width:${carPct}%"></span></div></div>
          <div class="finance-fund-card"><div class="finance-fund-heading"><div><strong>Финансовая подушка</strong><small>Ориентир на 3 месяца расходов</small></div><b>${percent(fund.emergency,emergencyTarget)}%</b></div><div class="finance-fund-amount"><strong>${money(fund.emergency)}</strong><span>из ${money(emergencyTarget)}</span></div><div class="progress"><span style="width:${percent(fund.emergency,emergencyTarget)}%"></span></div></div>
          <div class="finance-fund-card"><div class="finance-fund-heading"><div><strong>Общие накопления</strong><small>Пока не распределены по целям</small></div><strong>${money(fund.unallocated)}</strong></div></div>
          <div class="finance-inline-actions"><button class="button button-soft" data-action="withdraw-fund">Снять из фонда</button><button class="button button-soft" data-action="add-transaction" data-type="save">Перевести в фонд</button></div>
        </section>
        <section class="panel finance-forecast"><div><span>Осталось до первоначального взноса</span><strong>${money(need)}</strong></div><div><span>Ориентир ежемесячного взноса до конца года</span><strong>${money(monthlyNeed)}</strong></div><p class="panel-note">Расчёт ориентировочный. Сначала учитывай обязательные расходы и резерв на непредвиденные ситуации.</p></section>`;
    } else if(financeTab==='mortgage') {
      body=`<section class="panel finance-mortgage-panel"><div class="finance-section-head"><div><h3 class="panel-title">Расчёт ипотеки</h3><p class="panel-note">Меняй параметры — результат обновится после изменения поля</p></div><span class="tag blue">Сценарий</span></div>
        <div class="field-grid finance-mortgage-fields"><div class="field"><label for="finApartment">Стоимость квартиры, ₽</label><input id="finApartment" type="number" min="0" step="10000" value="${number(state.settings.apartmentPrice)}"></div><div class="field"><label for="finDownPercent">Первоначальный взнос, %</label><input id="finDownPercent" type="number" min="0" max="100" step="1" value="${number(state.settings.downPaymentPercent)}"></div><div class="field"><label for="finRate">Ставка, % годовых</label><input id="finRate" type="number" min="0" step="0.1" placeholder="Например, 18" value="${esc(state.settings.mortgageRate)}"></div><div class="field"><label for="finYears">Срок, лет</label><input id="finYears" type="number" min="1" max="40" value="${number(state.settings.mortgageYears)}"></div><div class="field"><label for="finCar">Цена автомобиля, ₽</label><input id="finCar" type="number" min="0" step="10000" value="${number(state.settings.carPrice)}"></div><div class="field"><label for="finEssentials">Обязательные расходы в месяц, ₽</label><input id="finEssentials" type="number" min="0" step="1000" value="${number(state.settings.monthlyEssentials)}"></div></div>
        <div class="finance-mortgage-results"><div><span>Первоначальный взнос</span><strong id="finDpValue">${money(dp)}</strong></div><div><span>Сумма кредита</span><strong id="finLoanValue">${money(mort.principal)}</strong></div><div><span>Платёж в месяц</span><strong id="mortgagePayment">${mort.valid?money(mort.payment):'—'}</strong></div><div><span>Переплата за срок</span><strong id="mortgageDetails">${mort.valid?money(mort.overpay):'Укажи ставку для расчёта'}</strong></div></div><p class="panel-note">Не включает страховку, оценку, комиссии и возможные изменения условий. Проверь актуальные условия у банка.</p>
      </section>`;
    } else {
      const month= dateKey(new Date()).slice(0,7);
      body=`<section class="panel"><div class="finance-section-head"><div><h3 class="panel-title">Лимиты расходов</h3><p class="panel-note">Суммы за ${esc(currentMonthLabel)}</p></div><button class="button button-primary button-small" data-action="add-budget">＋ Новый лимит</button></div>${state.budgets.length?state.budgets.map(b=>{const spent=state.transactions.filter(t=>t.type==='expense'&&t.category===b.category&&String(t.date||'').startsWith(month)).reduce((a,t)=>a+number(t.amount),0);return `<div class="budget-row finance-budget-row"><div class="between"><div><strong>${esc(b.category)}</strong><small>${money(spent)} из ${money(b.monthlyLimit)}</small></div><strong>${percent(spent,b.monthlyLimit)}%</strong></div><div class="progress ${spent>b.monthlyLimit?'orange':''}"><span style="width:${percent(spent,b.monthlyLimit)}%"></span></div><div class="finance-inline-actions"><button class="text-action" data-action="edit-budget" data-id="${esc(b.id)}">Изменить</button><button class="text-action danger-action" data-action="delete-budget" data-id="${esc(b.id)}">Удалить</button></div></div>`}).join(''):'<div class="finance-empty"><span>⌁</span><strong>Лимитов пока нет</strong><small>Добавь категории, для которых хочешь контролировать расходы.</small></div>'}</section>`;
    }

    $('#view-finance').innerHTML=pageHead('Финансы','Доходы, расходы и накопления — коротко и по делу.',`<button class="button button-soft" data-action="add-transaction" data-type="expense">− Расход</button><button class="button button-primary" data-action="add-transaction" data-type="income">＋ Доход</button>`)+
      `<div class="finance-quick-actions"><button class="finance-quick-transfer" data-action="add-transaction" data-type="save">↗ Перевод в накопления</button><button class="finance-export" data-action="export-csv">Экспорт CSV</button></div>
      <nav class="finance-tabs" aria-label="Разделы финансов">${financeTabButton('overview','Обзор')}${financeTabButton('operations','Операции')}${financeTabButton('savings','Накопления')}${financeTabButton('mortgage','Ипотека')}${financeTabButton('budget','Бюджет')}</nav>
      <div class="finance-tab-content">${body}</div>`;
    $('#financeChartYear')?.addEventListener('change',e=>{financeChartYear=Number(e.target.value)||2027;renderFinance();});
    $('#financeTransactionFilter')?.addEventListener('change',e=>{financeTransactionFilter=e.target.value||'all';renderFinance();});
    ['finApartment','finDownPercent','finRate','finYears','finCar','finEssentials'].forEach(id=>$('#'+id)?.addEventListener('change',saveFinanceFields));
  }

  function saveFinanceFields() {
    state.settings.apartmentPrice=Math.max(0,number($('#finApartment')?.value));
    state.settings.downPaymentPercent=Math.min(100,Math.max(0,number($('#finDownPercent')?.value)));
    state.settings.mortgageRate=$('#finRate')?.value.trim()||'';
    state.settings.mortgageYears=Math.max(1,number($('#finYears')?.value)||20);
    state.settings.carPrice=Math.max(0,number($('#finCar')?.value));
    state.settings.monthlyEssentials=Math.max(0,number($('#finEssentials')?.value));
    saveState();
    const dp=downPayment(),fund=fundTotals(),mort=mortgageCalc();
    if($('#finDpValue'))$('#finDpValue').textContent=money(dp);
    if($('#finLoanValue'))$('#finLoanValue').textContent=`Сумма кредита: ${money(mort.principal)}`;
    if($('#mortgagePayment'))$('#mortgagePayment').textContent=mort.valid?money(mort.payment):'—';
    if($('#mortgageDetails'))$('#mortgageDetails').textContent=mort.valid?`Переплата за срок: ${money(mort.overpay)}`:'Укажи ставку, чтобы рассчитать аннуитетный платёж.';
    if($('#housingFundProgress'))$('#housingFundProgress').style.width=percent(fund.housing,dp)+'%';
    if($('#carFundProgress'))$('#carFundProgress').style.width=percent(fund.car,state.settings.carPrice)+'%';
    if($('#emergencyFundProgress'))$('#emergencyFundProgress').style.width=percent(fund.emergency,number(state.settings.monthlyEssentials)*3)+'%';
  }
  function fundName(k) { return ({housing:'Фонд жилья',car:'Фонд автомобиля',emergency:'Финансовая подушка',unallocated:'Общие накопления'})[k]||'Накопления'; }
  function txnTypeName(t) { return ({income:'Доход',expense:'Расход',save:'В накопления',withdraw:'Из накоплений'})[t]||t; }
  function renderGrowth() {
    const completed=state.books.filter(b=>b.status==='completed').length,reading=state.books.filter(b=>b.status==='reading').length,pages=bookPagesRead(),gMinutes=state.guitarSessions.reduce((s,x)=>s+number(x.minutes),0);
    $('#view-growth').innerHTML=pageHead('Книги и гитара','Два навыка, которые развиваются через короткие, регулярные занятия.',`<button class="button button-soft" data-action="add-reading">＋ Записать чтение</button><button class="button button-primary" data-action="add-book">＋ Книга</button>`)+`
      <div class="grid grid-4" style="margin-bottom:14px">${metric('ПРОЧИТАНО КНИГ',`${completed}/30`,'Цель на год','▤')}${metric('СЕЙЧАС ЧИТАЮ',reading,'Активные книги','◉')}${metric('ПРОЧИТАНО СТРАНИЦ',pages,'По журналу чтения','▧')}${metric('ВРЕМЯ С ГИТАРОЙ',`${Math.round(gMinutes/60*10)/10} ч`,'Все записанные занятия','♬')}</div>
      <div class="grid grid-2"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Моя библиотека</h3><p class="panel-note">30 книг за год · ориентир 25 страниц в день</p></div><button class="button button-soft button-small" data-action="add-book">＋ Добавить</button></div>${state.books.length?`<div class="book-grid">${state.books.map(b=>`<div class="book-card"><div class="between"><h4>${esc(b.title)}</h4><span class="tag ${b.status==='completed'?'green':b.status==='reading'?'blue':''}">${bookStatusName(b.status)}</span></div><p>${esc(b.author||'Автор не указан')}</p><div class="between tiny"><span class="muted">${number(b.pagesRead)} / ${number(b.pagesTotal)} стр.</span><strong>${percent(b.pagesRead,b.pagesTotal)}%</strong></div><div class="progress book-progress"><span style="width:${percent(b.pagesRead,b.pagesTotal)}%"></span></div><div class="btn-row"><button class="button button-soft button-small" data-action="add-reading" data-id="${esc(b.id)}">＋ Страницы</button><button class="button button-ghost button-small" data-action="edit-book" data-id="${esc(b.id)}">Изменить</button><button class="button button-ghost button-small" data-action="delete-book" data-id="${esc(b.id)}">Удалить</button></div></div>`).join('')}</div>`:'<div class="empty"><div class="empty-icon">▤</div>Добавь первую книгу и записывай страницы по мере чтения.</div>'}</section>
      <section class="panel"><div class="panel-head"><div><h3 class="panel-title">Мой путь на гитаре</h3><p class="panel-note">4 занятия в неделю по 20–30 минут</p></div><button class="button button-soft button-small" data-action="add-guitar-song">＋ Песня</button></div><div class="between"><div><div class="metric-label">ОСВОЕНО ПЕСЕН</div><div class="money-large">${countLearnedSongs()} / 5</div></div><button class="button button-primary button-small" data-action="add-guitar-session">＋ Занятие</button></div><div class="progress" style="margin:11px 0 15px"><span style="width:${percent(countLearnedSongs(),5)}%"></span></div>${state.guitarSongs.length?state.guitarSongs.map(s=>`<div class="list-row"><div class="list-row-main"><div class="list-row-title">${esc(s.title)}</div><div class="list-row-sub">${esc(s.artist||'Исполнитель не указан')}</div></div><span class="tag ${s.status==='learned'?'green':'blue'}">${s.status==='learned'?'Выучена':'Учу'}</span><button class="icon-action" data-action="edit-guitar-song" data-id="${esc(s.id)}">···</button><button class="icon-action" data-action="delete-guitar-song" data-id="${esc(s.id)}">×</button></div>`).join(''):'<div class="empty">Добавь песни, которые хочешь научиться играть.</div>'}<div class="divider"></div><div class="between"><span class="muted tiny">Занятий всего</span><strong>${state.guitarSessions.length}</strong></div><div class="between"><span class="muted tiny">Последние 30 дней</span><strong>${state.guitarSessions.filter(x=>x.date>=dateKey(addDays(new Date(),-30))).length}</strong></div></section></div>`;
    const readingHistory=state.readingLogs.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,12);
    const guitarHistory=state.guitarSessions.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,12);
    $('#view-growth').insertAdjacentHTML('beforeend',`<div class="grid grid-2" style="margin-top:14px"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">История чтения</h3><p class="panel-note">Последние 12 записей страниц</p></div><span class="tag">${state.readingLogs.length}</span></div>${readingHistory.length?readingHistory.map(log=>{const b=state.books.find(x=>x.id===log.bookId);return `<div class="list-row"><div class="list-row-main"><div class="list-row-title">${esc(b?.title||'Книга удалена')}</div><div class="list-row-sub">${log.date?dateLabel(fromKey(log.date)):'Без даты'} · ${number(log.pages)} стр.</div></div><button class="icon-action danger-action" data-action="delete-reading-log" data-id="${esc(log.id)}" aria-label="Удалить запись чтения">×</button></div>`}).join(''):'<div class="empty">Здесь появятся записи о прочитанных страницах.</div>'}</section><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Журнал занятий на гитаре</h3><p class="panel-note">Последние 12 практик</p></div><span class="tag">${state.guitarSessions.length}</span></div>${guitarHistory.length?guitarHistory.map(x=>`<div class="list-row"><div class="list-row-main"><div class="list-row-title">${esc(x.focus||'Практика на гитаре')}</div><div class="list-row-sub">${x.date?dateLabel(fromKey(x.date)):'Без даты'} · ${number(x.minutes)} мин${x.note?' · '+esc(x.note):''}</div></div><button class="icon-action danger-action" data-action="delete-guitar-session" data-id="${esc(x.id)}" aria-label="Удалить занятие">×</button></div>`).join(''):'<div class="empty">Здесь появятся записи о занятиях.</div>'}</section></div>`);
  }
  function bookStatusName(s) { return ({planned:'В планах',reading:'Читаю',completed:'Прочитана'})[s]||'В планах'; }
  function openWorkoutDeleteModal(workoutId) {
    const workout = state.workouts.find(item => String(item.id) === String(workoutId));
    if (!workout) { toast('Тренировка уже отсутствует'); renderSport(); return; }
    const label = `${workout.type || 'Тренировка'}${workout.date ? ' · ' + dateLabel(fromKey(workout.date), {day:'numeric', month:'long', year:'numeric'}) : ''}`;
    $('#modalCard').innerHTML = `<div class="modal-head"><div><h2 class="modal-title" id="modalTitle">Удалить тренировку?</h2><p class="modal-desc">Запись будет удалена из истории и недельной статистики.</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">✕</button></div><div class="panel panel-flat" style="margin:8px 0 16px"><strong>${esc(label)}</strong><div class="muted tiny" style="margin-top:5px">${number(workout.minutes)} минут${workout.note ? ' · ' + esc(workout.note) : ''}</div></div><div class="modal-actions"><button class="button button-soft" type="button" data-action="close-modal">Отмена</button><button class="button button-danger" type="button" data-action="confirm-delete-workout" data-id="${esc(workout.id)}">Да, удалить</button></div>`;
    $('#modalLayer').classList.add('show');
    $('#modalLayer').setAttribute('aria-hidden','false');
    document.body.classList.add('modal-open');
  }
  function removeWorkout(workoutId) {
    const before = state.workouts.length;
    state.workouts = state.workouts.filter(item => String(item.id) !== String(workoutId));
    if (state.workouts.length === before) { closeModal(); toast('Не удалось найти эту тренировку. Обнови список и попробуй снова.'); renderSport(); return; }
    saveState();
    closeModal();
    renderSport();
    renderDashboard();
    renderGoals();
    renderAnalytics();
    renderReviews();
    toast('Тренировка удалена');
  }
  function renderSport() {
    const last30=state.workouts.filter(w=>String(w.date||'')>=dateKey(addDays(new Date(),-30)));
    const thisWeek=state.workouts.filter(w=>String(w.date||'')>=activeWeek&&String(w.date||'')<=dateKey(addDays(fromKey(activeWeek),6)));
    const minutes=state.workouts.reduce((sum,w)=>sum+number(w.minutes),0);
    const history=state.workouts.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    const workoutCards=history.map(w=>`<article class="workout-item" data-workout-card="${esc(w.id)}">
      <div class="workout-item-main">
        <div class="workout-item-date">${w.date?dateLabel(fromKey(w.date),{day:'numeric',month:'long',year:'numeric'}):'Дата не указана'}</div>
        <div class="workout-item-title">${esc(w.type||'Тренировка')}</div>
        <div class="workout-item-meta"><span>◷ ${number(w.minutes)} мин</span>${w.note?`<span>${esc(w.note)}</span>`:''}</div>
      </div>
      <div class="workout-item-actions">
        <button class="button button-danger button-small workout-delete-button" type="button" data-workout-delete="${esc(w.id)}" aria-label="Удалить тренировку ${esc(w.type||'')}">Удалить</button>
      </div>
    </article>`).join('');
    $('#view-sport').innerHTML=pageHead('Спорт','Начинай постепенно. Главный показатель — регулярность, восстановление и техника.',`<button class="button button-primary" data-action="add-workout">＋ Записать тренировку</button>`)+`
      <div class="grid grid-4" style="margin-bottom:14px">${metric('ТРЕНИРОВОК ВСЕГО',state.workouts.length,'Весь период','↗')}${metric('ЗА ЭТУ НЕДЕЛЮ',`${thisWeek.length}/3`,'Ориентир — три занятия','✓')}${metric('ЗА 30 ДНЕЙ',last30.length,'Регулярность','◷')}${metric('ВРЕМЯ ТРЕНИРОВОК',`${Math.round(minutes/60*10)/10} ч`,'Суммарная длительность','⌁')}</div>
      <div class="grid layout-main-side"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">История тренировок</h3><p class="panel-note">Удаление доступно непосредственно на каждой записи.</p></div><span class="tag green">${thisWeek.length} на неделе</span></div>${history.length?`<div class="workout-history">${workoutCards}</div>`:'<div class="empty">Тренировок пока нет. Начни с лёгкой прогулки или короткой тренировки.</div>'}</section>
      <section class="stack"><div class="panel"><h3 class="panel-title">Стартовая схема</h3><p class="panel-note">Простой вариант на первые 4 недели. Подстрой под самочувствие и доступный инвентарь.</p><div class="list-row"><div class="list-row-main"><div class="list-row-title">Вторник · всё тело</div><div class="list-row-sub">Лёгкая разминка, базовые движения, растяжка</div></div><span class="tag">30–40 мин</span></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Четверг · ходьба и мобилити</div><div class="list-row-sub">Умеренный темп, движения без боли</div></div><span class="tag">30–40 мин</span></div><div class="list-row"><div class="list-row-main"><div class="list-row-title">Суббота · всё тело</div><div class="list-row-sub">Повтори упражнения, не гонись за весами</div></div><span class="tag">30–40 мин</span></div><div class="callout callout-green" style="margin-top:12px">Если давно не тренировался, начинай с комфортной нагрузки. При боли, головокружении или плохом самочувствии остановись.</div></div><div class="panel"><h3 class="panel-title">Недельная цель</h3><div class="between" style="margin:12px 0 7px"><span class="muted small">Тренировки</span><strong>${thisWeek.length}/3</strong></div><div class="progress"><span style="width:${percent(thisWeek.length,3)}%"></span></div><p class="muted tiny">Сначала закрепи привычку 3 раза в неделю. Затем можно постепенно увеличивать объём.</p></div></section></div>`;
  }
  function renderMusic() {
    const released=countReleasedTracks(),active=state.tracks.filter(t=>t.status!=='released');
    const stages=[['idea','Идея'],['lyrics','Текст'],['beat','Бит'],['recording','Запись'],['production','Обработка / сведение'],['ready','Готов к релизу'],['released','Выпущен']];
    $('#view-music').innerHTML=pageHead('Музыка','Путь каждого трека — от идеи и текста до записи, сведения и публикации.',`<button class="button button-primary" data-action="add-track">＋ Новый трек</button>`)+`
      <div class="grid grid-4" style="margin-bottom:14px">${metric('РЕЛИЗЫ',`${released}/3`,'Годовая цель','♫')}${metric('В РАБОТЕ',active.length,'Идеи и текущие проекты','◷')}${metric('ГОТОВО К ВЫПУСКУ',state.tracks.filter(t=>t.status==='ready').length,'Заверши оформление и публикацию','✓')}${metric('МУЗЫКАЛЬНЫЕ СЕССИИ',state.tasks.filter(t=>t.category==='music'&&t.done).length,'Отмечено в недельном плане','♪')}</div>
      <div class="panel"><div class="panel-head"><div><h3 class="panel-title">Мои музыкальные проекты</h3><p class="panel-note">Меняй этап по мере работы. Релиз считается выполненным только после публикации.</p></div><span class="tag purple">${state.tracks.length} треков</span></div>${state.tracks.length?`<div class="project-grid">${state.tracks.map(t=>`<div class="track-card"><div class="between"><h4>${esc(t.title)}</h4><span class="tag ${t.status==='released'?'green':t.status==='ready'?'orange':'purple'}">${trackStage(t.status)}</span></div><p>${esc(t.description||'Без описания')} ${t.releaseDate?`· ${dateLabel(fromKey(t.releaseDate),{day:'numeric',month:'short',year:'numeric'})}`:''}</p><div class="field" style="margin:9px 0"><label>Этап проекта</label><select data-action="track-status" data-id="${esc(t.id)}">${stages.map(([v,n])=>`<option value="${v}" ${t.status===v?'selected':''}>${n}</option>`).join('')}</select></div><div class="btn-row"><button class="button button-soft button-small" data-action="edit-track" data-id="${esc(t.id)}">Изменить</button><button class="button button-ghost button-small" data-action="delete-track" data-id="${esc(t.id)}">Удалить</button></div></div>`).join('')}</div>`:'<div class="empty"><div class="empty-icon">♫</div>Добавь первую идею. Для первого релиза достаточно пройти весь цикл небольшими шагами.</div>'}</div>
      <div class="grid grid-3" style="margin-top:14px">${stages.slice(0,6).map(([v,n],i)=>`<div class="panel"><div class="kicker">ЭТАП ${i+1}</div><h3 class="panel-title" style="margin-top:5px">${n}</h3><p class="panel-note">${['Собери идеи и референсы.','Доработай текст и структуру.','Подготовь инструментал и аранжировку.','Запиши несколько дублей вокала.','Обработай вокал, сведи и проверь микс.','Подготовь обложку, описание и дату выхода.'][i]}</p></div>`).join('')}</div>`;
  }
  function trackStage(s) { return ({idea:'Идея',lyrics:'Текст',beat:'Бит',recording:'Запись',production:'Обработка',ready:'Готов к релизу',released:'Выпущен'})[s]||'Идея'; }
  function renderReviews() {
    const key=activeWeek,stats=totalsForWeek(key),ws=weekTasksSummary(key),existing=state.reviews[key]||{};
    const score=ws.pct;
    const hist=Object.entries(state.reviews).sort((a,b)=>b[0].localeCompare(a[0]));
    $('#view-reviews').innerHTML=pageHead('Сверки и отчёты','Каждое воскресенье подводи итоги: что выполнено, что помешало и что меняем.',`<div class="week-controls"><button data-action="week-prev">‹</button><span class="week-label">${prettyRange(key)}</span><button data-action="week-next">›</button></div>`)+`
      <div class="grid layout-main-side"><div class="stack"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Автоматические итоги недели</h3><p class="panel-note">Показатели собраны из задач, финансов и журналов</p></div><span class="tag green">${ws.done}/${ws.tasks.length} задач</span></div><div class="between"><div><div class="review-score">${score}%</div><div class="muted tiny">выполнение недельного плана</div></div><div style="width:55%;max-width:230px">${progressBar(score)}</div></div><div class="divider"></div><div class="review-metrics"><div class="review-metric"><strong>${money(stats.income)}</strong><span>Доход</span></div><div class="review-metric"><strong>${money(stats.saved)}</strong><span>Отложено</span></div><div class="review-metric"><strong>${stats.pages}</strong><span>Страниц</span></div><div class="review-metric"><strong>${stats.workouts}</strong><span>Тренировок</span></div><div class="review-metric"><strong>${stats.guitar}</strong><span>Занятий гитарой</span></div><div class="review-metric"><strong>${stats.guitarMinutes} мин</strong><span>Гитара, время</span></div><div class="review-metric"><strong>${stats.music}</strong><span>Релизов</span></div><div class="review-metric"><strong>${money(stats.expenses)}</strong><span>Расходы</span></div></div></section>
      <section class="panel"><div class="panel-head"><div><h3 class="panel-title">Твои выводы</h3><p class="panel-note">Заполни честно — отчёт сохранится в истории выбранной недели</p></div><span class="tag">${existing.savedAt?'Сохранён':'Черновик'}</span></div><form id="reviewForm"><div class="field-grid"><div class="field full"><label>Что получилось лучше всего?</label><textarea name="wins" placeholder="Например: получил первый заказ, закончил рендер, вернулся к занятиям...">${esc(existing.wins||'')}</textarea></div><div class="field full"><label>Что не получилось и почему?</label><textarea name="obstacles" placeholder="Без самокритики — только факты и причины.">${esc(existing.obstacles||'')}</textarea></div><div class="field full"><label>Главный фокус следующей недели</label><textarea name="next" placeholder="Выбери 1–3 приоритета на следующую неделю.">${esc(existing.next||'')}</textarea></div></div><div class="btn-row"><button class="button button-primary" type="submit">Сохранить сверку</button><button class="button button-soft" type="button" data-action="review-copy">Скопировать итоги</button></div></form></section></div>
      <section class="panel"><div class="panel-head"><div><h3 class="panel-title">История сверок</h3><p class="panel-note">Сравнивай недели и замечай динамику</p></div><span class="tag">${hist.length} отчётов</span></div>${hist.length?hist.map(([k,r])=>{const sc=r.stats?.pct??0;return `<div class="review-card" style="margin-bottom:9px"><div class="between"><strong class="small">${prettyRange(k)}</strong><span class="tag ${sc>=75?'green':sc>=45?'orange':'red'}">${sc}% плана</span></div><div class="review-metrics" style="margin-top:9px;grid-template-columns:repeat(2,1fr)"><div class="review-metric"><strong>${money(r.stats?.income||0)}</strong><span>Доход</span></div><div class="review-metric"><strong>${r.stats?.workouts||0}</strong><span>Тренировок</span></div></div>${r.wins?`<p class="muted tiny"><strong>Успех:</strong> ${esc(r.wins)}</p>`:''}${r.next?`<p class="muted tiny"><strong>Дальше:</strong> ${esc(r.next)}</p>`:''}</div>`}).join(''):'<div class="empty">История появится после первой сохранённой сверки.</div>'}</section></div>`;
    $('#reviewForm')?.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(e.currentTarget);state.reviews[key]={...(state.reviews[key]||{}),wins:String(fd.get('wins')||'').trim(),obstacles:String(fd.get('obstacles')||'').trim(),next:String(fd.get('next')||'').trim(),stats:{...stats,done:ws.done,total:ws.tasks.length,pct:ws.pct},savedAt:new Date().toISOString()};saveState();renderReviews();toast('Еженедельная сверка сохранена');});
  }
  function renderSettings() {
    $('#view-settings').innerHTML=pageHead('Настройки и данные','Данные хранятся на этом устройстве. Для переноса на телефон или компьютер используй резервную копию.',`<button class="button button-primary" data-action="export">↓ Резервная копия</button>`)+`
      <div class="grid grid-2"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Твои исходные параметры</h3><p class="panel-note">План настроен под Россию и рубли</p></div><span class="tag green">RUB · Россия</span></div><form id="settingsForm"><div class="field-grid"><div class="field"><label>Имя (необязательно)</label><input name="name" value="${esc(state.profile.name)}" placeholder="Как к тебе обращаться"></div><div class="field"><label>Страна</label><input value="Россия" disabled></div><div class="field"><label>Стоимость квартиры, ₽</label><input name="apartmentPrice" type="number" min="0" value="${number(state.settings.apartmentPrice)}"></div><div class="field"><label>Первоначальный взнос, %</label><input name="downPaymentPercent" type="number" min="0" max="100" value="${number(state.settings.downPaymentPercent)}"></div><div class="field"><label>Стоимость автомобиля, ₽</label><input name="carPrice" type="number" min="0" value="${number(state.settings.carPrice)}"></div><div class="field"><label>Цель накоплений на 2027, ₽</label><input name="targetSavings" type="number" min="0" value="${number(state.settings.targetSavings)}"><div class="field-hint">100 000 ₽ — предварительный ориентир, его можно пересмотреть после первых месяцев учёта.</div></div><div class="field"><label>Обязательные расходы в месяц, ₽</label><input name="monthlyEssentials" type="number" min="0" value="${number(state.settings.monthlyEssentials)}"></div><div class="field"><label>Плановая ставка ипотеки, %</label><input name="mortgageRate" type="number" min="0" step="0.1" value="${esc(state.settings.mortgageRate)}" placeholder="Укажи ставку банка"></div><div class="field"><label>Срок ипотеки, лет</label><input name="mortgageYears" type="number" min="1" max="40" value="${number(state.settings.mortgageYears)}"></div><div class="field"><label>Стартовый свободный остаток, ₽</label><input name="openingCash" type="number" min="0" value="${number(state.settings.openingCash)}"></div><div class="field"><label>Стартовые накопления (общие), ₽</label><input name="openingSavings" type="number" min="0" value="${number(state.settings.openingSavings)}"></div></div><div class="btn-row"><button class="button button-primary" type="submit">Сохранить параметры</button></div></form><p class="muted tiny">20% первоначального взноса — редактируемый расчётный сценарий, а не гарантия одобрения банка.</p></section>
      <div class="stack"><section class="panel"><h3 class="panel-title">Месячные цели по доходу</h3><p class="panel-note">Плановые ориентиры из стартового плана. Можно менять.</p><form id="incomeTargetsForm"><div class="field-grid">${MONTHS.map((m,i)=>`<div class="field"><label>${m}, ₽</label><input name="target-${i}" type="number" min="0" step="1000" value="${number(state.settings.incomeTargets[i]||0)}"></div>`).join('')}</div><div class="btn-row"><button class="button button-primary" type="submit">Сохранить цели по доходу</button></div></form></section>
      <section class="panel"><h3 class="panel-title">Данные приложения</h3><div class="setting-row"><div><div class="setting-title">Экспортировать все данные</div><div class="setting-desc">Скачает JSON-файл с задачами, заказами, финансами и журналами.</div></div><button class="button button-soft button-small" data-action="export">Экспорт</button></div><div class="setting-row"><div><div class="setting-title">Восстановить резервную копию</div><div class="setting-desc">Импортирует ранее сохранённый JSON-файл.</div></div><button class="button button-soft button-small" data-action="import">Импорт</button></div><div class="setting-row"><div><div class="setting-title">Удалить все данные</div><div class="setting-desc">Сбросит локальный прогресс на этом устройстве.</div></div><button class="button button-danger button-small" data-action="reset">Сброс</button></div></section>
      <section class="panel"><h3 class="panel-title">О приложении</h3><p class="muted tiny">Мой 2027 · LIFE OS 3.10.1. Данные хранятся локально в браузере на этом устройстве. Используй экспорт резервной копии для переноса на другое устройство.</p><div class="flex"><span class="tag green">PWA</span><span class="tag">Офлайн-кэш</span><span class="tag">Локальное хранение</span></div></section></div></div>`;
    $('#settingsForm')?.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(e.currentTarget);state.profile.name=String(fd.get('name')||'').trim();['apartmentPrice','downPaymentPercent','carPrice','targetSavings','monthlyEssentials','mortgageYears','openingCash','openingSavings'].forEach(k=>state.settings[k]=Math.max(0,number(fd.get(k))));state.settings.downPaymentPercent=Math.min(100,state.settings.downPaymentPercent);state.settings.mortgageRate=String(fd.get('mortgageRate')||'').trim();saveState();toast('Параметры сохранены');renderSettings();});
    $('#incomeTargetsForm')?.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(e.currentTarget);state.settings.incomeTargets=MONTHS.map((_,i)=>Math.max(0,number(fd.get(`target-${i}`))));saveState();toast('План доходов обновлён');renderSettings();});
  }
  // ===== LIFE OS 3.10.1: финансы, CRM и исправления =====
  function dateInWeek(date, key){const end=dateKey(addDays(fromKey(key),6));return date>=key&&date<=end;}
  function clientName(id){return state.clients.find(c=>c.id===id)?.name||'';}
  function getXP(){return state.tasks.filter(t=>t.done).length*10+state.workouts.length*20+state.books.filter(b=>b.status==='completed').length*100+state.guitarSessions.length*10+state.tracks.filter(t=>t.status==='released').length*150+state.projects.filter(p=>p.status==='done').length*50;}
  function getLevel(){const xp=getXP();return {xp,level:Math.floor(xp/300)+1,within:xp%300,next:300-(xp%300)};}
  function getAchievements(){const n=getLevel().xp;return [
    ['first-task','Первый шаг','Выполнить первую задачу',state.tasks.some(t=>t.done)],
    ['first-client','Первый клиент','Добавить первого клиента',state.clients.length>0],
    ['first-income','Первый заработок','Зафиксировать первый доход',state.transactions.some(t=>t.type==='income')],
    ['book-five','Книжный марафон','Прочитать 5 книг',state.books.filter(b=>b.status==='completed').length>=5],
    ['guitar-first','Первые аккорды','Записать первое занятие на гитаре',state.guitarSessions.length>0],
    ['sport-20','В движении','Провести 20 тренировок',state.workouts.length>=20],
    ['first-release','Премьера','Выпустить первый трек',countReleasedTracks()>=1],
    ['four-reviews','Регулярная сверка','Сохранить 4 еженедельных отчёта',Object.values(state.reviews).filter(r=>r&&r.savedAt).length>=4],
    ['xp-1000','Первый уровень мастерства','Набрать 1000 XP',n>=1000],
    ['week-75','Сильная неделя','Выполнить 75% задач выбранной недели',weekTasksSummary(activeWeek).pct>=75]
  ];}
  function renderAnalytics(){
    const el=$('#view-analytics');
    if(!el) return;
    try {
      const years=financeYears();
      const year=years.includes(Number(financeChartYear))?Number(financeChartYear):getFinanceChartYear();
      financeChartYear=year;
      const series=financeMonthSeries(year);
      const yearTx=state.transactions.filter(t=>String(t.date||'').slice(0,4)===String(year));
      const income=yearTx.filter(t=>t.type==='income').reduce((s,t)=>s+number(t.amount),0);
      const expenses=yearTx.filter(t=>t.type==='expense').reduce((s,t)=>s+number(t.amount),0);
      const saved=yearTx.filter(t=>t.type==='save').reduce((s,t)=>s+number(t.amount),0);
      const withdrawn=yearTx.filter(t=>t.type==='withdraw').reduce((s,t)=>s+number(t.amount),0);
      const net=income-expenses;
      const yearTasks=state.tasks.filter(t=>String(t.date||'').slice(0,4)===String(year));
      const done=yearTasks.filter(t=>t.done).length;
      const total=yearTasks.length;
      const taskPct=percent(done,total);
      const lv=getLevel(),ach=getAchievements(),unlocked=ach.filter(x=>x[3]);
      const booksDone=state.books.filter(b=>b.status==='completed').length;
      const workoutsYear=state.workouts.filter(w=>String(w.date||'').slice(0,4)===String(year)).length;
      const guitarYear=state.guitarSessions.filter(x=>String(x.date||'').slice(0,4)===String(year));
      const guitarMinutes=guitarYear.reduce((sum,x)=>sum+number(x.minutes),0);
      const releasedYear=state.tracks.filter(t=>t.status==='released'&&String(t.releaseDate||'').slice(0,4)===String(year)).length;
      const clientCount=state.clients.length;
      const projectCount=state.projects.length;
      const completedProjects=state.projects.filter(p=>p.status==='done').length;
      const avgProjects=state.projects.filter(p=>number(p.budget)>0);
      const avgCheck=avgProjects.length?avgProjects.reduce((sum,p)=>sum+number(p.budget),0)/avgProjects.length:0;
      const hoursLogged=state.timeEntries.filter(x=>String(x.date||'').slice(0,4)===String(year)).reduce((sum,x)=>sum+number(x.minutes),0)/60;
      const serviceTotals={};
      state.projects.forEach(p=>{const key=p.service||'Не указано';serviceTotals[key]=(serviceTotals[key]||0)+number(p.budget);});
      const services=Object.entries(serviceTotals).sort((a,b)=>b[1]-a[1]).slice(0,5);
      const maxMonth=Math.max(1,...series.map(m=>Math.max(m.income,m.expense)));
      const hasOps=yearTx.length>0;
      const monthRows=series.map((m,i)=>{
        const incomeWidth=m.income?Math.max(2,m.income/maxMonth*100):0;
        const expenseWidth=m.expense?Math.max(2,m.expense/maxMonth*100):0;
        const netMonth=m.income-m.expense;
        return `<div class="analytics-month-row">
          <div class="analytics-month-label">${MONTH_SHORT[i]}</div>
          <div class="analytics-month-tracks">
            <div class="analytics-track" aria-label="Доходы ${money(m.income)}"><span class="analytics-track-income" style="width:${incomeWidth}%"></span></div>
            <div class="analytics-track" aria-label="Расходы ${money(m.expense)}"><span class="analytics-track-expense" style="width:${expenseWidth}%"></span></div>
          </div>
          <div class="analytics-month-total ${netMonth>=0?'positive':'negative'}">${netMonth>0?'+':''}${compactMoney(netMonth)}</div>
        </div>`;
      }).join('');
      const goals=goalMetrics();
      const goalCards=goals.map(g=>{
        const p=percent(g.value,g.target);
        return `<div class="analytics-goal-row"><div class="analytics-goal-top"><strong>${esc(g.name)}</strong><span>${p}%</span></div><div class="progress ${g.color||''}"><span style="width:${p}%"></span></div><small>${esc(g.display)}</small></div>`;
      }).join('');
      const yearOptions=years.map(y=>`<option value="${y}" ${y===year?'selected':''}>${y}</option>`).join('');
      el.innerHTML=pageHead('Аналитика','Понятная сводка прогресса, денег и личных результатов.',
        `<label class="analytics-year-label">Год <select id="analyticsYear" aria-label="Выбрать год">${yearOptions}</select></label><button class="button button-soft" data-action="export-csv">↓ Экспорт</button>`)+
        `<div class="analytics-kpis">
          <section class="panel analytics-kpi"><span>Доходы за ${year}</span><strong class="positive">${money(income)}</strong><small>${yearTx.filter(t=>t.type==='income').length} операций</small></section>
          <section class="panel analytics-kpi"><span>Расходы за ${year}</span><strong class="negative">${money(expenses)}</strong><small>${yearTx.filter(t=>t.type==='expense').length} операций</small></section>
          <section class="panel analytics-kpi"><span>Чистый поток</span><strong class="${net>=0?'positive':'negative'}">${net>0?'+':''}${money(net)}</strong><small>Доходы минус расходы</small></section>
          <section class="panel analytics-kpi"><span>Выполнение задач</span><strong>${taskPct}%</strong><small>${done} из ${total} задач</small><div class="progress"><span style="width:${taskPct}%"></span></div></section>
        </div>
        <div class="analytics-layout">
          <section class="panel analytics-cashflow-panel">
            <div class="analytics-section-head"><div><h2 class="panel-title">Денежный поток</h2><p class="panel-note">Помесячное сравнение доходов и расходов</p></div><span class="tag">${yearTx.length} операций</span></div>
            <div class="analytics-legend"><span><i class="analytics-dot income"></i>Доходы</span><span><i class="analytics-dot expense"></i>Расходы</span><span class="analytics-net-note">Итог месяца — справа</span></div>
            ${hasOps?`<div class="analytics-month-list">${monthRows}</div>`:`<div class="analytics-empty"><div class="analytics-empty-icon">₽</div><strong>Пока нет операций за ${year} год</strong><span>Добавь доход или расход в разделе «Финансы» — здесь появится динамика по месяцам.</span><button class="button button-primary" data-nav="finance">Открыть финансы</button></div>`}
            <div class="analytics-cashflow-totals"><div><span>Пополнено в накопления</span><strong>${money(saved)}</strong></div><div><span>Снято из накоплений</span><strong>${money(withdrawn)}</strong></div></div>
          </section>
          <section class="panel analytics-freelance-panel">
            <div class="analytics-section-head"><div><h2 class="panel-title">Фриланс</h2><p class="panel-note">Клиенты и проекты</p></div><button class="text-action" data-nav="freelance">Открыть →</button></div>
            <div class="analytics-stat-list"><div><span>Клиенты</span><strong>${clientCount}</strong></div><div><span>Всего проектов</span><strong>${projectCount}</strong></div><div><span>Завершено проектов</span><strong>${completedProjects}</strong></div><div><span>Средний бюджет заказа</span><strong>${money(avgCheck)}</strong></div><div><span>Учтено рабочего времени</span><strong>${hoursLogged.toFixed(1)} ч</strong></div></div>
          </section>
        </div>
        <div class="analytics-detail-grid">
          <section class="panel"><div class="analytics-section-head"><div><h2 class="panel-title">Личное развитие</h2><p class="panel-note">Результаты за выбранный год и общий прогресс</p></div></div>
            <div class="analytics-stat-list"><div><span>Прочитано книг</span><strong>${booksDone} / 30</strong></div><div><span>Занятий на гитаре в ${year}</span><strong>${guitarYear.length}</strong></div><div><span>Время занятий на гитаре</span><strong>${Math.round(guitarMinutes/60*10)/10} ч</strong></div><div><span>Тренировок в ${year}</span><strong>${workoutsYear}</strong></div><div><span>Выпущенных треков в ${year}</span><strong>${releasedYear}</strong></div></div>
          </section>
          <section class="panel"><div class="analytics-section-head"><div><h2 class="panel-title">Цели года</h2><p class="panel-note">Прогресс по всем направлениям</p></div><button class="text-action" data-nav="goals">Все цели →</button></div><div class="analytics-goals-list">${goalCards||'<div class="empty">Добавь цель, чтобы увидеть прогресс.</div>'}</div></section>
        </div>
        <div class="analytics-detail-grid">
          <section class="panel"><div class="analytics-section-head"><div><h2 class="panel-title">Доход по услугам</h2><p class="panel-note">Плановые бюджеты по проектам</p></div></div>${services.length?`<div class="analytics-service-list">${services.map(([name,value])=>`<div><span>${esc(name)}</span><strong>${money(value)}</strong></div>`).join('')}</div>`:'<div class="analytics-empty compact"><span>Добавь услугу в карточку проекта — здесь появится распределение.</span></div>'}</section>
          <section class="panel"><div class="analytics-section-head"><div><h2 class="panel-title">Уровень и достижения</h2><p class="panel-note">Опыт за выполненные действия</p></div><span class="tag green">Уровень ${lv.level}</span></div>
            <div class="analytics-level"><strong>${lv.xp} XP</strong><span>Ещё ${lv.next} XP до следующего уровня</span></div><div class="progress"><span style="width:${lv.within/300*100}%"></span></div><div class="analytics-achievement-summary">Открыто ${unlocked.length} из ${ach.length} достижений</div><div class="achievement-grid">${ach.map(a=>`<div class="achievement ${a[3]?'unlocked':''}"><span>${a[3]?'🏆':'◇'}</span><strong>${esc(a[1])}</strong><small>${esc(a[2])}</small></div>`).join('')}</div>
          </section>
        </div>`;
      $('#analyticsYear')?.addEventListener('change',e=>{financeChartYear=Number(e.target.value)||2027;renderAnalytics();});
    } catch (error) {
      console.error('Ошибка отображения аналитики:',error);
      el.innerHTML=pageHead('Аналитика','Не удалось построить сводку. Данные не удалены.')+
        `<section class="panel analytics-error"><strong>Не удалось отобразить аналитику</strong><p>Попробуй открыть раздел ещё раз. Твои записи сохранены.</p><button class="button button-primary" data-action="refresh-analytics">Повторить</button></section>`;
    }
  }
  function renderCRMExtras(){
    const el=$('#view-freelance');if(!el)return;
    const due=(state.invoices||[]).filter(x=>x.status!=='paid'&&x.dueDate&&x.dueDate<dateKey(new Date())).length;
    const clientsHtml=state.clients.length?`<div class="table-wrap"><table><thead><tr><th>Клиент</th><th>Контакт</th><th>Источник</th><th></th></tr></thead><tbody>${state.clients.map(c=>`<tr><td><strong>${esc(c.name)}</strong><div class="muted tiny">${esc(c.company||'')}</div></td><td>${esc(c.email||c.phone||'—')}</td><td>${esc(c.source||'—')}</td><td><div class="table-actions"><button class="icon-action" data-action="edit-client" data-id="${esc(c.id)}">···</button><button class="icon-action" data-action="delete-client" data-id="${esc(c.id)}">×</button></div></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Добавь клиентов, чтобы вести историю контактов и связывать их с заказами.</div>';
    const invoicesHtml=state.invoices.length?state.invoices.slice().sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')).map(i=>`<div class="invoice-row"><div class="invoice-main"><strong>${esc(i.title||'Счёт')}</strong><small>${esc(clientName(i.clientId)||i.client||'Клиент не выбран')} · ${i.dueDate?dateLabel(fromKey(i.dueDate),{day:'numeric',month:'short'}):'без срока'}</small></div><strong>${money(i.amount)}</strong><span class="tag ${i.status==='paid'?'green':i.dueDate&&i.dueDate<dateKey(new Date())?'red':'orange'}">${i.status==='paid'?'Оплачен':i.status==='sent'?'Отправлен':'Черновик'}</span><div class="table-actions">${i.status!=='paid'?`<button class="icon-action" data-action="pay-invoice" data-id="${esc(i.id)}">✓</button>`:''}<button class="icon-action" data-action="edit-invoice" data-id="${esc(i.id)}">···</button><button class="icon-action" data-action="delete-invoice" data-id="${esc(i.id)}">×</button></div></div>`).join(''):'<div class="empty">Выставляй счета и отмечай оплату. Оплаченный счёт попадёт в финансовые операции.</div>';
    const portfolioHtml=state.portfolio.length?`<div class="project-grid">${state.portfolio.map(x=>`<div class="project-card">${safeExternalUrl(x.imageUrl)?`<a href="${safeExternalUrl(x.imageUrl)}" target="_blank" rel="noopener noreferrer"><img class="portfolio-preview" src="${safeExternalUrl(x.imageUrl)}" alt="${esc(x.title)}" loading="lazy"></a>`:''}<div class="between"><h4>${esc(x.title)}</h4><span class="tag">${esc(x.service||'Работа')}</span></div><p>${esc(x.description||'')}</p><div class="btn-row">${safeExternalUrl(x.url)?`<a class="button button-soft button-small" href="${safeExternalUrl(x.url)}" target="_blank" rel="noopener noreferrer">Открыть работу ↗</a>`:''}<button class="button button-ghost button-small" data-action="edit-portfolio" data-id="${esc(x.id)}">Изменить</button><button class="button button-ghost button-small" data-action="delete-portfolio" data-id="${esc(x.id)}">Удалить</button></div></div>`).join('')}</div>`:'<div class="empty">Добавь лучшие работы и ссылки на портфолио.</div>';
    el.insertAdjacentHTML('beforeend',`<div class="grid grid-2" style="margin-top:14px"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">CRM · Клиенты</h3><p class="panel-note">Контакты, источник, потенциальная ценность и заметки</p></div><button class="button button-primary button-small" data-action="add-client">＋ Клиент</button></div>${clientsHtml}</section><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Счета и оплаты</h3><p class="panel-note">Контроль выставленных счетов и задолженностей</p></div><button class="button button-primary button-small" data-action="add-invoice">＋ Счёт</button></div>${due?`<div class="callout" style="margin-bottom:10px">Просрочено счетов: ${due}. Проверь сроки и свяжись с клиентами.</div>`:''}${invoicesHtml}</section></div><section class="panel" style="margin-top:14px"><div class="panel-head"><div><h3 class="panel-title">Портфолио</h3><p class="panel-note">Лучшие работы и ссылки, которые можно отправлять клиентам</p></div><button class="button button-primary button-small" data-action="add-portfolio">＋ Работа</button></div>${portfolioHtml}</section>`);
  }
  function openGlobalSearch(){
    $('#modalCard').innerHTML=`<div class="modal-head"><div><h2 class="modal-title">Поиск по приложению</h2><p class="modal-desc">Задачи, клиенты, проекты, книги и музыкальные работы</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">✕</button></div><div class="field"><label>Что ищем?</label><input id="globalSearchInput" type="search" placeholder="Например, логотип, клиент, книга..." autocomplete="off"></div><div id="globalSearchResults" class="search-results"><div class="empty">Начни вводить запрос.</div></div>`;
    $('#modalLayer').classList.add('show');$('#modalLayer').setAttribute('aria-hidden','false');document.body.classList.add('modal-open');$('#globalSearchInput').focus();
    $('#globalSearchInput').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();const found=[];if(q.length<2){$('#globalSearchResults').innerHTML='<div class="empty">Введи минимум два символа.</div>';return;}
      state.tasks.filter(x=>(x.title+' '+(x.notes||'')).toLowerCase().includes(q)).slice(0,8).forEach(x=>found.push({kind:'Задача',title:x.title,sub:x.date,view:'planner',action:'edit-task',id:x.id}));
      state.clients.filter(x=>(x.name+' '+(x.company||'')+' '+(x.email||'')).toLowerCase().includes(q)).slice(0,5).forEach(x=>found.push({kind:'Клиент',title:x.name,sub:x.company||x.email||'',view:'freelance',action:'edit-client',id:x.id}));
      state.projects.filter(x=>(x.title+' '+(x.client||'')).toLowerCase().includes(q)).slice(0,5).forEach(x=>found.push({kind:'Проект',title:x.title,sub:x.client||'',view:'freelance',action:'edit-project',id:x.id}));
      state.books.filter(x=>(x.title+' '+(x.author||'')).toLowerCase().includes(q)).slice(0,5).forEach(x=>found.push({kind:'Книга',title:x.title,sub:x.author||'',view:'growth',action:'edit-book',id:x.id}));
      state.tracks.filter(x=>(x.title+' '+(x.description||'')).toLowerCase().includes(q)).slice(0,5).forEach(x=>found.push({kind:'Трек',title:x.title,sub:trackStage(x.status),view:'music',action:'edit-track',id:x.id}));
      state.portfolio.filter(x=>(x.title+' '+(x.description||'')+' '+(x.service||'')).toLowerCase().includes(q)).slice(0,5).forEach(x=>found.push({kind:'Портфолио',title:x.title,sub:x.service||'',view:'freelance',action:'edit-portfolio',id:x.id}));
      $('#globalSearchResults').innerHTML=found.length?found.map(x=>`<button class="search-result" data-action="search-open" data-view-target="${x.view}" data-item-action="${x.action}" data-id="${esc(x.id)}"><span class="tag">${x.kind}</span><span><strong>${esc(x.title)}</strong><small>${esc(x.sub)}</small></span><b>→</b></button>`).join(''):'<div class="empty">Ничего не найдено.</div>';
    });
  }
  function exportCSV(){const rows=[['Дата','Тип','Категория','Сумма','Комментарий'],...state.transactions.map(t=>[t.date,t.type,t.category,t.amount,t.note||''])];const csv='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(';')).join('\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='мой-2027-финансы.csv';a.click();URL.revokeObjectURL(url);toast('CSV выгружен');}
  function renderPlannerExtras(){const el=$('#view-planner');if(!el)return;const ws=weekTasksSummary(activeWeek),capacity=number(state.settings.dailyCapacityMinutes)||150,over=[];for(let i=0;i<7;i++){const d=dateKey(addDays(fromKey(activeWeek),i)),mins=ws.tasks.filter(t=>t.date===d).reduce((s,t)=>s+number(t.duration),0);if(mins>capacity)over.push(`${DAY_SHORT[i]} — ${mins} мин`);}el.insertAdjacentHTML('beforeend',`<div class="panel" style="margin-top:14px"><div class="between"><div><h3 class="panel-title">Баланс нагрузки</h3><p class="panel-note">Лимит ${capacity} минут в день</p></div></div>${over.length?`<div class="callout" style="margin-top:10px">Перегружены дни: ${over.map(esc).join(', ')}. Перенеси часть задач, чтобы оставить резерв.</div>`:'<div class="callout callout-green" style="margin-top:10px">План не превышает дневной лимит времени. Оставь небольшой резерв на непредвиденные дела.</div>'}</div>`);}
  function renderCustomGoalsExtras(){const el=$('#view-goals');if(!el)return;const list=state.customGoals||[];el.insertAdjacentHTML('beforeend',`<section class="panel" style="margin-top:14px"><div class="panel-head"><div><h3 class="panel-title">Личные цели</h3><p class="panel-note">Дополнительные измеримые цели, которые ты создаёшь сам</p></div><button class="button button-primary button-small" data-action="add-custom-goal">＋ Добавить</button></div>${list.length?list.map(x=>`<div class="custom-goal-row"><div><strong>${esc(x.icon||'◎')} ${esc(x.title)}</strong><p>${esc(x.description||'')}</p><div class="progress"><span style="width:${percent(x.current,x.target)}%"></span></div><small>${number(x.current)} / ${number(x.target)} ${esc(x.unit||'')}</small></div><div class="table-actions"><button class="icon-action" data-action="edit-custom-goal" data-id="${esc(x.id)}">···</button><button class="icon-action" data-action="delete-goal" data-id="${esc(x.id)}">×</button></div></div>`).join(''):'<div class="empty">Создай личную цель: накопить на обучение, подготовить портфолио или освоить новый навык.</div>'}</section>`);}
  function renderDashboardExtras(){
    const el=$('#view-dashboard');if(!el)return;
    const lv=getLevel(),today=dateKey(new Date()),pending=state.tasks.filter(t=>t.date===today&&!t.done),late=state.tasks.filter(t=>t.date<today&&!t.done),ws=weekTasksSummary(activeWeek),week=totalsForWeek(activeWeek);
    const notice=late.length?`${late.length} просроченных задач требуют пересмотра.`:pending.length?`На сегодня запланировано ${pending.length} незавершённых задач.`:'На сегодня нет незавершённых задач. Можно заняться важным проектом или восстановиться.';
    el.insertAdjacentHTML('beforeend',`<div class="grid grid-2" style="margin-top:14px"><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Твой уровень и достижения</h3><p class="panel-note">Опыт за выполненные действия и реальные результаты</p></div><span class="tag green">Уровень ${lv.level}</span></div><div class="between"><strong class="money-large">${lv.xp} XP</strong><span class="muted tiny">Ещё ${lv.next} XP до следующего уровня</span></div><div class="progress" style="margin-top:10px"><span style="width:${lv.within/300*100}%"></span></div><div class="btn-row" style="margin-top:12px"><button class="button button-soft button-small" data-nav="analytics">Все достижения →</button></div></section><section class="panel"><div class="panel-head"><div><h3 class="panel-title">Состояние плана</h3><p class="panel-note">Сводка выбранной недели</p></div><span class="tag">${ws.pct}% недели</span></div><div class="insight-inline"><strong>Сегодня</strong><p>${esc(notice)}</p></div><div class="list-row"><span class="muted small">Задач выполнено за неделю</span><strong>${ws.done}/${ws.tasks.length}</strong></div><div class="list-row"><span class="muted small">Доход за неделю</span><strong>${money(week.income)}</strong></div><div class="list-row"><span class="muted small">Тренировок за неделю</span><strong>${week.workouts}</strong></div><div class="btn-row" style="margin-top:10px"><button class="button button-soft button-small" data-nav="planner">Открыть план →</button><button class="button button-soft button-small" data-nav="finance">Финансы →</button></div></section></div>`);
  }
  function openExtendedModal(type,data={}){let title='',desc='',inner='';const isEdit=!!data.id;const form=x=>`<form id="modalForm"><div class="field-grid">${x}</div><div class="modal-actions"><button class="button button-soft" type="button" data-action="close-modal">Отмена</button><button class="button button-primary" type="submit">Сохранить</button></div></form>`;
    if(type==='client'){title=isEdit?'Изменить клиента':'Новый клиент';desc='Контактная карточка для CRM.';inner=form(field('Имя / название','name',data.name||'')+field('Компания','company',data.company||'')+field('Email','email',data.email||'','email')+field('Телефон / мессенджер','phone',data.phone||'')+field('Источник','source',data.source||'','select',{options:['','Биржа фриланса','Telegram','VK','Сайт / портфолио','Знакомые','Повторный клиент','Другое'].map(x=>({value:x,label:x||'Не указан'}))})+field('Потенциальный бюджет, ₽','potential',data.potential||0,'number')+field('Следующий контакт','nextContact',data.nextContact||'','date')+field('Заметки','notes',data.notes||'','textarea',{full:true}));}
    else if(type==='invoice'){title=isEdit?'Изменить счёт':'Новый счёт';desc='Оплату можно одним нажатием перенести в финансовые операции.';inner=form(field('Название / назначение','title',data.title||'Услуга')+field('Клиент','clientId',data.clientId||'','select',{options:[{value:'',label:'Не выбран'},...state.clients.map(c=>({value:c.id,label:c.name}))]})+field('Проект','projectId',data.projectId||'','select',{options:[{value:'',label:'Не выбран'},...state.projects.map(p=>({value:p.id,label:p.title}))]})+field('Сумма, ₽','amount',data.amount||0,'number')+field('Дата выставления','issueDate',data.issueDate||dateKey(new Date()),'date')+field('Срок оплаты','dueDate',data.dueDate||dateKey(addDays(new Date(),7)),'date')+field('Статус','status',data.status||'draft','select',{options:[{value:'draft',label:'Черновик'},{value:'sent',label:'Отправлен'},...(data.status==='paid'?[{value:'paid',label:'Оплачен'}]:[])]})+field('Комментарий','note',data.note||'','textarea',{full:true}));}
    else if(type==='custom-goal'){title=isEdit?'Изменить личную цель':'Новая личная цель';desc='Добавь личный измеримый ориентир к семи основным целям.';inner=form(field('Название','title',data.title||'')+field('Описание','description',data.description||'')+field('Текущее значение','current',data.current||0,'number')+field('Целевое значение','target',data.target||1,'number')+field('Единица измерения','unit',data.unit||'шагов')+field('Иконка (эмодзи)','icon',data.icon||'◎'));}
    else if(type==='portfolio'){title=isEdit?'Изменить работу':'Добавить работу в портфолио';desc='Сохрани ссылку на результат, чтобы использовать его в предложениях клиентам.';inner=form(field('Название работы','title',data.title||'')+field('Направление','service',data.service||'3D-моделирование','select',{options:['3D-моделирование','Дизайн / UI/UX','Видеомонтаж','Другое'].map(x=>({value:x,label:x}))})+field('Ссылка на работу','url',data.url||'','url')+field('Ссылка на превью (необязательно)','imageUrl',data.imageUrl||'','url')+field('Дата','date',data.date||dateKey(new Date()),'date')+field('Описание','description',data.description||'','textarea',{full:true}));}
    else if(type==='budget'){title=isEdit?'Изменить бюджет':'Лимит расходов';desc='Задай месячный лимит для категории расходов.';inner=form(field('Категория','category',data.category||'Еда')+field('Лимит в месяц, ₽','monthlyLimit',data.monthlyLimit||0,'number'));}
    else if(type==='time-entry'){title='Записать рабочее время';desc='Добавь длительность сессии вручную.';inner=form(field('Что делал','title',data.title||'Работа над проектом')+field('Дата','date',dateKey(new Date()),'date')+field('Минуты','minutes',data.minutes||30,'number')+field('Проект','projectId','','select',{options:[{value:'',label:'Без проекта'},...state.projects.map(p=>({value:p.id,label:p.title}))]})+field('Заметка','note','','textarea',{full:true}));}
    else return;
    $('#modalCard').innerHTML=`<div class="modal-head"><div><h2 class="modal-title" id="modalTitle">${title}</h2><p class="modal-desc">${desc}</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">✕</button></div>${inner}`;$('#modalLayer').classList.add('show');$('#modalLayer').setAttribute('aria-hidden','false');document.body.classList.add('modal-open');const frm=$('#modalForm');frm?.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(frm),v=k=>String(fd.get(k)||'').trim(),n=k=>Math.max(0,number(fd.get(k)));
      if(type==='client'){if(!v('name'))return toast('Укажи имя клиента');const x={id:data.id||uid(),name:v('name'),company:v('company'),email:v('email'),phone:v('phone'),source:v('source'),potential:n('potential'),nextContact:v('nextContact'),notes:v('notes')};const i=state.clients.findIndex(z=>z.id===x.id);if(i>=0)state.clients[i]=x;else state.clients.unshift(x);}
      if(type==='invoice'){if(n('amount')<=0)return toast('Укажи сумму счёта');const previous=state.invoices.find(z=>z.id===data.id);const x={id:data.id||uid(),title:v('title'),clientId:v('clientId'),projectId:v('projectId'),amount:n('amount'),issueDate:v('issueDate'),dueDate:v('dueDate'),status:v('status'),note:v('note')};if(previous?.status==='paid'){x.status='paid';const paidTx=state.transactions.find(t=>t.invoiceId===x.id);if(paidTx){const oldProject=state.projects.find(z=>z.id===paidTx.projectId);if(oldProject)oldProject.paid=Math.max(0,number(oldProject.paid)-number(paidTx.amount));paidTx.amount=x.amount;paidTx.projectId=x.projectId||'';paidTx.note=`Счёт: ${x.title}`;const newProject=state.projects.find(z=>z.id===paidTx.projectId);if(newProject)newProject.paid=number(newProject.paid)+number(paidTx.amount);}}const i=state.invoices.findIndex(z=>z.id===x.id);if(i>=0)state.invoices[i]=x;else state.invoices.unshift(x);}

      if(type==='custom-goal'){const x={id:data.id||uid(),title:v('title'),description:v('description'),current:n('current'),target:n('target'),unit:v('unit'),icon:v('icon')||'◎'};if(!x.title||x.target<=0)return toast('Укажи название и целевое значение');const i=state.customGoals.findIndex(z=>z.id===x.id);if(i>=0)state.customGoals[i]=x;else state.customGoals.push(x);}
      if(type==='portfolio'){if(!v('title'))return toast('Укажи название работы');const x={id:data.id||uid(),title:v('title'),service:v('service'),url:v('url'),imageUrl:v('imageUrl'),date:v('date'),description:v('description')};const i=state.portfolio.findIndex(z=>z.id===x.id);if(i>=0)state.portfolio[i]=x;else state.portfolio.unshift(x);}
      if(type==='budget'){if(!v('category')||n('monthlyLimit')<=0)return toast('Укажи категорию и лимит');const x={id:data.id||uid(),category:v('category'),monthlyLimit:n('monthlyLimit')};const i=state.budgets.findIndex(z=>z.id===x.id);if(i>=0)state.budgets[i]=x;else state.budgets.push(x);}
      if(type==='time-entry'){const mins=n('minutes');if(mins<=0)return toast('Укажи время больше нуля');const p=state.projects.find(x=>x.id===v('projectId'));state.timeEntries.unshift({id:uid(),title:v('title'),date:v('date'),minutes:mins,projectId:v('projectId'),note:v('note')});if(p)p.actualMinutes=number(p.actualMinutes)+mins;}
      saveState();closeModal();renderView(activeView);toast('Запись сохранена');});
  }
  async function enableNotifications(){if(!('Notification'in window))return toast('Браузер не поддерживает уведомления');const permission=await Notification.requestPermission();if(permission!=='granted')return toast('Разрешение на уведомления не выдано');toast('Уведомления разрешены');checkNotifications();}
  function checkNotifications(){if(!('Notification'in window)||Notification.permission!=='granted')return;const today=dateKey(new Date()),key='my2027_notified_'+today;if(localStorage.getItem(key))return;const due=state.tasks.filter(t=>t.date===today&&!t.done).length;if(due){new Notification('Мой 2027',{body:`На сегодня запланировано ${due} незавершённых задач.`});localStorage.setItem(key,'1');}}
  // ===== END LIFE OS 3.10.1 =====

  function renderView(view) {
    const fn={dashboard:renderDashboard,goals:renderGoals,planner:renderPlanner,freelance:renderFreelance,finance:renderFinance,growth:renderGrowth,sport:renderSport,music:renderMusic,reviews:renderReviews,settings:renderSettings,analytics:renderAnalytics}[view];
    try {
      if(fn) fn();
      if(view==='dashboard')renderDashboardExtras();
      if(view==='planner')renderPlannerExtras();
      if(view==='goals')renderCustomGoalsExtras();
      if(view==='freelance')renderCRMExtras();
    } catch(error) {
      console.error(`Ошибка раздела ${view}:`,error);
      const target=$(`#view-${view}`);
      if(target) target.innerHTML=`<section class="panel analytics-error"><strong>Не удалось открыть этот раздел</strong><p>Обнови страницу. Сохранённые данные не затронуты.</p><button class="button button-primary" data-action="retry-view" data-view-retry="${esc(view)}">Повторить</button></section>`;
    }
  }

  function field(label,name,value='',type='text',opts={}) {
    const attrs=opts.attrs||'';
    const placeholder=opts.placeholder?`placeholder="${esc(opts.placeholder)}"`:'';
    const id=opts.id||`field-${String(name).replace(/[^a-zA-Z0-9_-]/g,'-')}`;
    const labelHtml=`<label for="${esc(id)}">${esc(label)}</label>`;
    if(type==='select') return `<div class="field ${opts.full?'full':''}">${labelHtml}<select id="${esc(id)}" name="${esc(name)}" ${attrs}>${(opts.options||[]).map(o=>`<option value="${esc(o.value)}" ${String(value)===String(o.value)?'selected':''}>${esc(o.label)}</option>`).join('')}</select>${opts.hint?`<div class="field-hint">${opts.hint}</div>`:''}</div>`;
    if(type==='textarea') return `<div class="field ${opts.full?'full':''}">${labelHtml}<textarea id="${esc(id)}" name="${esc(name)}" rows="3" ${placeholder} ${attrs}>${esc(value)}</textarea>${opts.hint?`<div class="field-hint">${opts.hint}</div>`:''}</div>`;
    const hasAttr=(key)=>new RegExp(`\\b${key}\\s*=`, 'i').test(attrs);
    const inputmode=type==='number'&&!hasAttr('inputmode')?'inputmode="decimal"':'';
    const numeric=type==='number'?`${hasAttr('min')?'':'min="0"'} ${hasAttr('step')?'':'step="any"'}`:'';
    const enterHint=['text','email','url','search','tel'].includes(type)?'enterkeyhint="done"':'';
    const autoComplete=opts.autocomplete?`autocomplete="${esc(opts.autocomplete)}"`:'';
    return `<div class="field ${opts.full?'full':''}">${labelHtml}<input id="${esc(id)}" name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${placeholder} ${autoComplete} ${inputmode} ${numeric} ${enterHint} ${attrs}>${opts.hint?`<div class="field-hint">${opts.hint}</div>`:''}</div>`;
  }
  function openModal(type, data={}) {
    let title='',desc='',content='',submit='Сохранить';
    const edit=!!data.id;
    const modalForm=(inner)=>`<form id="modalForm"><div class="field-grid">${inner}</div><div class="modal-actions"><button class="button button-soft" type="button" data-action="close-modal">Отмена</button><button class="button button-primary" type="submit">${submit}</button></div></form>`;
    if(type==='task') {
      title=edit?'Изменить задачу':'Новая задача';desc='Запланируй конкретное действие, которое можно выполнить и отметить.';
      content=modalForm(field('Название задачи','title',data.title||'')+field('Дата','date',data.date||defaultTaskDate(),'date')+field('Категория','category',data.category||'freelance','select',{options:[['freelance','Фриланс'],['outreach','Поиск клиентов'],['reading','Чтение'],['sport','Спорт'],['guitar','Гитара'],['music','Музыка'],['review','Сверка'],['personal','Личное'],['other','Другое']].map(([value,label])=>({value,label}))})+field('Длительность, минут','duration',data.duration||30,'number')+field('Приоритет','priority',data.priority||'normal','select',{options:[{value:'low',label:'Низкий'},{value:'normal',label:'Обычный'},{value:'high',label:'Высокий'}]})+field('Заметка','notes',data.notes||'','textarea',{full:true}));
    } else if(type==='project') {
      title=edit?'Изменить проект':'Новый заказ';desc='Веди клиента, бюджет, срок и текущий этап заказа.';
      content=modalForm(field('Название проекта','title',data.title||'')+field('Клиент из CRM','clientId',data.clientId||'','select',{options:[{value:'',label:'Выбрать позже / без CRM'},...(state.clients||[]).map(c=>({value:c.id,label:c.name}))]})+field('Клиент / компания','client',data.client||'')+field('Услуга','service',data.service||'3D-моделирование','select',{options:['3D-моделирование','Дизайн / UI/UX','Видеомонтаж','Другое'].map(x=>({value:x,label:x}))})+field('Источник клиента','source',data.source||'','select',{options:['','Биржа фриланса','Telegram','VK','Знакомые','Сайт / портфолио','Повторный клиент','Другое'].map(x=>({value:x,label:x||'Не указан'}))})+field('Бюджет, ₽','budget',data.budget||0,'number')+field('Оплачено, ₽','paid',data.paid||0,'number')+field('Оценка времени, ч','estimatedHours',data.estimatedHours||0,'number')+field('Срок сдачи','dueDate',data.dueDate||'','date')+field('Статус','status',data.status||'lead','select',{options:[['lead','Новый контакт'],['proposal','Предложение'],['progress','В работе'],['review','На проверке'],['done','Завершён'],['lost','Не состоялся']].map(([value,label])=>({value,label}))})+field('Описание и следующий шаг','notes',data.notes||'','textarea',{full:true}));
    } else if(type==='transaction') {
      const txnType=data.type||'income';title=txnType==='income'?'Добавить доход':txnType==='expense'?'Добавить расход':txnType==='save'?'Пополнить накопления':'Снять из накоплений';desc='Операция сразу обновит финансовую статистику и соответствующий фонд.';
      const pr=state.projects.find(p=>p.id===data.projectId);
      content=modalForm(field('Тип операции','type',txnType,'select',{options:[{value:'income',label:'Доход'},{value:'expense',label:'Расход'},{value:'save',label:'Перевод в накопления'},{value:'withdraw',label:'Снятие из накоплений'}]})+field('Сумма, ₽','amount',data.amount||'','number')+field('Дата','date',data.date||dateKey(new Date()),'date')+field('Категория','category',data.category||(txnType==='income'?'Фриланс':txnType==='expense'?'Повседневные расходы':''), 'text',{placeholder:'Например, заказ, продукты, связь'})+field('Фонд','fund',data.fund||'housing','select',{options:[{value:'housing',label:'Квартира / взнос'},{value:'car',label:'Автомобиль'},{value:'emergency',label:'Финансовая подушка'},{value:'unallocated',label:'Общие накопления'}]})+field('Связать с заказом','projectId',data.projectId||'','select',{options:[{value:'',label:'Не связывать'},...state.projects.map(p=>({value:p.id,label:p.title}))]})+field('Комментарий','note',data.note||'','textarea',{full:true}));
      if(data.projectId&&pr) title='Учесть оплату по заказу';
    } else if(type==='book') {
      title=edit?'Изменить книгу':'Добавить книгу';desc='Счётчик книг и страниц автоматически учитывает завершённые книги.';
      content=modalForm(field('Название книги','title',data.title||'')+field('Автор','author',data.author||'')+field('Всего страниц','pagesTotal',data.pagesTotal||0,'number')+field('Прочитано страниц','pagesRead',data.pagesRead||0,'number')+field('Статус','status',data.status||'planned','select',{options:[{value:'planned',label:'В планах'},{value:'reading',label:'Читаю'},{value:'completed',label:'Прочитана'}]})+field('Заметка / оценка','notes',data.notes||'','textarea',{full:true}));
    } else if(type==='reading') {
      title='Записать чтение';desc='Добавь количество страниц за одно занятие.';
      content=modalForm(field('Книга','bookId',data.bookId||state.books.find(b=>b.status==='reading')?.id||'','select',{options:state.books.map(b=>({value:b.id,label:b.title}))})+field('Сколько страниц прочитано?','pages',data.pages||25,'number')+field('Дата','date',dateKey(new Date()),'date')+field('Заметка','note','','text',{placeholder:'Необязательно'}));
    } else if(type==='guitar-song') {
      title=edit?'Изменить песню':'Добавить песню в план';desc='Отмечай освоенные песни, которые можешь сыграть целиком.';
      content=modalForm(field('Название песни','title',data.title||'')+field('Исполнитель','artist',data.artist||'')+field('Статус','status',data.status||'learning','select',{options:[{value:'learning',label:'Учу'},{value:'learned',label:'Выучена'}]})+field('Что нужно отработать','notes',data.notes||'','textarea',{full:true}));
    } else if(type==='guitar-session') {
      title='Записать занятие на гитаре';desc='Фиксируй регулярность и время практики.';
      content=modalForm(field('Дата','date',dateKey(new Date()),'date')+field('Длительность, минут','minutes',data.minutes||25,'number')+field('Песня / упражнение','focus',data.focus||'','text',{placeholder:'Аккорды, бой, песня...'})+field('Что получилось','note',data.note||'','textarea',{full:true}));
    } else if(type==='workout') {
      title='Записать тренировку';desc='Начни с комфортного уровня, записывай нагрузку и самочувствие.';
      content=modalForm(field('Дата','date',dateKey(new Date()),'date')+field('Тип активности','type',data.type||'Лёгкая тренировка','select',{options:['Лёгкая тренировка','Силовая: всё тело','Ходьба','Бег / кардио','Мобилити / растяжка','Велосипед','Другое'].map(x=>({value:x,label:x}))})+field('Длительность, минут','minutes',data.minutes||30,'number')+field('Самочувствие и заметки','note',data.note||'','textarea',{full:true}));
    } else if(type==='track') {
      title=edit?'Изменить трек':'Новый музыкальный проект';desc='Проводи трек через этапы от идеи до опубликованного релиза.';
      content=modalForm(field('Название трека','title',data.title||'')+field('Этап','status',data.status||'idea','select',{options:[['idea','Идея'],['lyrics','Текст'],['beat','Бит'],['recording','Запись'],['production','Обработка / сведение'],['ready','Готов к релизу'],['released','Выпущен']].map(([value,label])=>({value,label}))})+field('Планируемая дата релиза','releaseDate',data.releaseDate||'','date')+field('Ссылка на релиз (необязательно)','url',data.url||'','url')+field('Описание / заметки','description',data.description||'','textarea',{full:true}));
    }
    const layer=$('#modalLayer');$('#modalCard').innerHTML=`<div class="modal-head"><div><h2 class="modal-title" id="modalTitle">${title}</h2><p class="modal-desc">${desc}</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">✕</button></div>${content}`;
    layer.classList.add('show');layer.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');
    const form=$('#modalForm');
    form?.addEventListener('submit',e=>{e.preventDefault();saveModal(type,new FormData(form),data);});
    if(type==='transaction') form?.elements.type.addEventListener('change',e=>{const title=$('#modalTitle');title.textContent=txnTypeName(e.target.value)==='Доход'?'Добавить доход':txnTypeName(e.target.value)==='Расход'?'Добавить расход':txnTypeName(e.target.value)==='В накопления'?'Пополнить накопления':'Снять из накоплений';form.querySelector('[name="fund"]').closest('.field').classList.toggle('hidden',!['save','withdraw'].includes(e.target.value));});
    if(type==='transaction'&&!['save','withdraw'].includes(data.type||'income')) form.querySelector('[name="fund"]').closest('.field').classList.add('hidden');
  }
  function closeModal() { $('#modalLayer').classList.remove('show');$('#modalLayer').setAttribute('aria-hidden','true');document.body.classList.remove('modal-open');$('#modalCard').innerHTML=''; }
  function saveModal(type,fd,data) {
    const v=k=>String(fd.get(k)||'').trim();const n=k=>Math.max(0,number(fd.get(k)));
    if(type==='task') {
      if(!v('title')) return toast('Введи название задачи');
      const t={id:data.id||uid(),title:v('title'),date:v('date')||dateKey(new Date()),category:v('category'),duration:n('duration'),priority:v('priority'),notes:v('notes'),done:data.done||false,seed:false};
      t.week=dateKey(mondayOf(fromKey(t.date))); const i=state.tasks.findIndex(x=>x.id===t.id); if(i>=0)state.tasks[i]={...state.tasks[i],...t};else state.tasks.push(t);
      // When a task is saved for another week (including dates before the initial 2027 plan),
      // navigate to that week so the newly created task is immediately visible.
      activeWeek=t.week; ensureWeek(activeWeek);
    } else if(type==='project') {
      if(!v('title'))return toast('Введи название проекта');
      const linkedClient=state.clients.find(c=>c.id===v('clientId'));const p={id:data.id||uid(),title:v('title'),clientId:v('clientId'),client:linkedClient?.name||v('client'),service:v('service')||data.service||'',source:v('source')||'',estimatedHours:n('estimatedHours'),budget:n('budget'),paid:n('paid'),dueDate:v('dueDate'),status:v('status'),notes:v('notes'),createdAt:data.createdAt||new Date().toISOString()};
      const i=state.projects.findIndex(x=>x.id===p.id);if(i>=0)state.projects[i]=p;else state.projects.unshift(p);
    } else if(type==='transaction') {
      const t=v('type'),amount=n('amount');if(amount<=0)return toast('Укажи сумму больше нуля');if(!v('date'))return toast('Укажи дату');
      const oldTx=data.id?state.transactions.find(x=>x.id===data.id):null;
      const originalTransactions=state.transactions;
      const transactionsWithoutOld=oldTx?originalTransactions.filter(x=>x.id!==oldTx.id):originalTransactions;
      state.transactions=transactionsWithoutOld;
      const tx={id:oldTx?oldTx.id:uid(),type:t,amount,date:v('date'),category:v('category'),fund:v('fund'),projectId:v('projectId'),note:v('note'),createdAt:oldTx?.createdAt||new Date().toISOString()};
      if(t==='withdraw' && amount>number(fundTotals()[tx.fund])){state.transactions=originalTransactions;return toast('В фонде недостаточно средств');}
      if(t==='save' && amount>Math.max(0,financeTotals().freeCash)){state.transactions=originalTransactions;return toast('Недостаточно свободных денег для такого перевода. Сначала учти доход или уменьши сумму.');}
      if(oldTx?.type==='income'&&oldTx.projectId){const oldProject=state.projects.find(p=>p.id===oldTx.projectId);if(oldProject)oldProject.paid=Math.max(0,number(oldProject.paid)-number(oldTx.amount));}
      state.transactions=[tx,...transactionsWithoutOld];
      financeChartYear=Number(String(tx.date||'').slice(0,4))||2027;
      if(tx.projectId&&t==='income'){const p=state.projects.find(p=>p.id===tx.projectId);if(p)p.paid=number(p.paid)+amount;}
    } else if(type==='book') {
      if(!v('title'))return toast('Введи название книги');
      const pagesTotal=n('pagesTotal'),pagesRead=Math.min(n('pagesRead'),pagesTotal||Infinity);
      const b={id:data.id||uid(),title:v('title'),author:v('author'),pagesTotal,pagesRead,status:v('status'),notes:v('notes')};
      const i=state.books.findIndex(x=>x.id===b.id);if(i>=0)state.books[i]=b;else state.books.unshift(b);
    } else if(type==='reading') {
      const book=state.books.find(b=>b.id===v('bookId'));if(!book)return toast('Сначала добавь книгу');
      const requested=n('pages');if(requested<=0)return toast('Укажи количество страниц');
      const remaining=book.pagesTotal?Math.max(0,number(book.pagesTotal)-number(book.pagesRead)):requested;if(remaining<=0)return toast('Эта книга уже отмечена как прочитанная');
      const pages=Math.min(requested,remaining);book.pagesRead=number(book.pagesRead)+pages;if(book.pagesTotal&&book.pagesRead>=book.pagesTotal)book.status='completed';else book.status='reading';
      state.readingLogs.unshift({id:uid(),bookId:book.id,pages,date:v('date')||dateKey(new Date()),note:v('note')});
    } else if(type==='guitar-song') {
      if(!v('title'))return toast('Введи название песни');
      const s={id:data.id||uid(),title:v('title'),artist:v('artist'),status:v('status'),notes:v('notes')};const i=state.guitarSongs.findIndex(x=>x.id===s.id);if(i>=0)state.guitarSongs[i]=s;else state.guitarSongs.unshift(s);
    } else if(type==='guitar-session') {
      const minutes=n('minutes');if(minutes<=0)return toast('Укажи длительность занятия');state.guitarSessions.unshift({id:uid(),date:v('date')||dateKey(new Date()),minutes,focus:v('focus'),note:v('note')});
    } else if(type==='workout') {
      const minutes=n('minutes');if(minutes<=0)return toast('Укажи длительность тренировки');state.workouts.unshift({id:uid(),date:v('date')||dateKey(new Date()),type:v('type'),minutes,note:v('note')});
    } else if(type==='track') {
      if(!v('title'))return toast('Введи название трека');
      const status=v('status');const tr={id:data.id||uid(),title:v('title'),status,releaseDate:status==='released'?(v('releaseDate')||dateKey(new Date())):v('releaseDate'),url:v('url'),description:v('description')};const i=state.tracks.findIndex(x=>x.id===tr.id);if(i>=0)state.tracks[i]=tr;else state.tracks.unshift(tr);
    }
    saveState();closeModal();renderView(activeView);toast('Изменения сохранены');
  }
  function exportData() {
    const blob=new Blob([JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`мой-2027-резервная-копия-${dateKey(new Date())}.json`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);toast('Резервная копия скачана');
  }
  async function importData(file) {
    try {const data=JSON.parse(await file.text());if(!data||typeof data!=='object')throw new Error('Файл не похож на резервную копию Мой 2027');
      if(!data.settings&&data.finance&&data.weeks){if(!confirm('Это резервная копия предыдущей версии. Перенести доступные настройки и прогресс?'))return;state=migrateLegacy(data);saveState();setView(activeView);toast('Данные предыдущей версии перенесены');return;}
      if(!data.settings||!Array.isArray(data.transactions)||!Array.isArray(data.tasks))throw new Error('Файл не похож на резервную копию Мой 2027');
      if(!confirm('Импорт заменит текущие данные на устройстве. Продолжить?'))return;
      const base=defaultState();state={...base,...data,profile:{...base.profile,...data.profile},settings:{...base.settings,...data.settings},funds:{...base.funds,...data.funds},tasks:Array.isArray(data.tasks)?data.tasks:[],projects:Array.isArray(data.projects)?data.projects:[],transactions:Array.isArray(data.transactions)?data.transactions:[],books:Array.isArray(data.books)?data.books:[],readingLogs:Array.isArray(data.readingLogs)?data.readingLogs:[],guitarSongs:Array.isArray(data.guitarSongs)?data.guitarSongs:[],guitarSessions:Array.isArray(data.guitarSessions)?data.guitarSessions:[],workouts:normalizeWorkouts(data.workouts),tracks:Array.isArray(data.tracks)?data.tracks:[],reviews:data.reviews||{},deletedSeedTasks:Array.isArray(data.deletedSeedTasks)?data.deletedSeedTasks:[],hiddenGoals:Array.isArray(data.hiddenGoals)?data.hiddenGoals:[],clients:Array.isArray(data.clients)?data.clients:[],invoices:Array.isArray(data.invoices)?data.invoices:[],portfolio:Array.isArray(data.portfolio)?data.portfolio:[],budgets:Array.isArray(data.budgets)?data.budgets:[],customGoals:Array.isArray(data.customGoals)?data.customGoals:[],timeEntries:Array.isArray(data.timeEntries)?data.timeEntries:[]};delete state.settings.supabaseUrl;delete state.settings.supabaseAnonKey;delete state.settings.activeTimer;delete state.settings.pomodoroWork;delete state.settings.pomodoroBreak;delete state.coachHistory;delete state.habits;delete state.habitLogs;saveState();setView(activeView);toast('Данные восстановлены');
    } catch(e){alert(`Не удалось импортировать файл: ${e.message}`)}
  }
  function changeWeek(delta) { activeWeek=dateKey(addDays(fromKey(activeWeek),7*delta));ensureWeek(activeWeek);renderView(activeView); }
  function action(el) {
    const a=el.dataset.action,id=el.dataset.id;
    if(a==='open-menu'){setSidebarOpen(true);return;}
    if(a==='refresh-analytics'){renderAnalytics();return;}
    if(a==='retry-view'){renderView(el.dataset.viewRetry||activeView);return;}
    if(a==='finance-tab'){const tab=el.dataset.tab;if(['overview','operations','savings','mortgage','budget'].includes(tab)){financeTab=tab;renderFinance();}return;}
    if(a==='confirm-delete-workout')return removeWorkout(id);
    if(a==='add-portfolio')return openExtendedModal('portfolio');
    if(a==='edit-portfolio'){const x=state.portfolio.find(z=>z.id===id);if(x)return openExtendedModal('portfolio',x);}
    if(a==='delete-portfolio'){if(confirm('Удалить работу из портфолио?')){state.portfolio=state.portfolio.filter(x=>x.id!==id);saveState();renderFreelance();toast('Работа удалена');}return;}
    if(a==='add-budget')return openExtendedModal('budget');
    if(a==='edit-budget'){const x=state.budgets.find(z=>z.id===id);if(x)return openExtendedModal('budget',x);}
    if(a==='delete-budget'){if(confirm('Удалить лимит категории? Финансовые операции останутся.')){state.budgets=state.budgets.filter(x=>x.id!==id);saveState();renderFinance();toast('Лимит удалён');}return;}
    if(a==='add-client')return openExtendedModal('client');
    if(a==='edit-client'){const x=state.clients.find(z=>z.id===id);if(x)return openExtendedModal('client',x);}
    if(a==='delete-client'){if(confirm('Удалить карточку клиента? Заказы и финансовые операции останутся.')){state.clients=state.clients.filter(x=>x.id!==id);saveState();renderFreelance();toast('Клиент удалён');}return;}
    if(a==='add-invoice')return openExtendedModal('invoice');
    if(a==='edit-invoice'){const x=state.invoices.find(z=>z.id===id);if(x)return openExtendedModal('invoice',x);}
    if(a==='delete-invoice'){if(confirm('Удалить этот счёт? Финансовые операции не изменятся.')){state.invoices=state.invoices.filter(x=>x.id!==id);saveState();renderFreelance();toast('Счёт удалён');}return;}
    if(a==='pay-invoice'){const inv=state.invoices.find(x=>x.id===id);if(!inv||inv.status==='paid')return;if(!confirm(`Отметить счёт «${inv.title}» как оплаченный и добавить доход ${money(inv.amount)}?`))return;inv.status='paid';const tx={id:uid(),type:'income',amount:number(inv.amount),date:dateKey(new Date()),category:'Оплата счёта',projectId:inv.projectId||'',note:`Счёт: ${inv.title}`,invoiceId:inv.id,createdAt:new Date().toISOString()};state.transactions.unshift(tx);financeChartYear=Number(tx.date.slice(0,4))||2027;const p=state.projects.find(x=>x.id===inv.projectId);if(p)p.paid=number(p.paid)+number(inv.amount);saveState();renderFreelance();toast('Оплата добавлена в доходы');return;}
    if(a==='delete-reading-log'){const log=state.readingLogs.find(x=>x.id===id);if(log&&confirm('Удалить запись чтения и вычесть её страницы из книги?')){const book=state.books.find(x=>x.id===log.bookId);if(book){book.pagesRead=Math.max(0,number(book.pagesRead)-number(log.pages));if(book.pagesTotal&&book.pagesRead<book.pagesTotal&&book.status==='completed')book.status=book.pagesRead>0?'reading':'planned';}state.readingLogs=state.readingLogs.filter(x=>x.id!==id);saveState();renderGrowth();toast('Запись чтения удалена');}return;}
    if(a==='delete-guitar-session'){if(confirm('Удалить это занятие на гитаре?')){state.guitarSessions=state.guitarSessions.filter(x=>x.id!==id);saveState();renderGrowth();toast('Занятие удалено');}return;}
    if(a==='add-custom-goal')return openExtendedModal('custom-goal');
    if(a==='edit-custom-goal'){const x=state.customGoals.find(z=>z.id===id);if(x)return openExtendedModal('custom-goal',x);}
    if(a==='export-csv')return exportCSV();
    if(a==='enable-notifications')return enableNotifications();
    if(a==='search-open'){const view=el.dataset.viewTarget,act=el.dataset.itemAction,itemId=el.dataset.id;closeModal();setView(view);setTimeout(()=>{const fake=document.createElement('button');fake.dataset.action=act;fake.dataset.id=itemId;action(fake);},60);return;}
    if(a==='close-modal')return closeModal();
    if(a==='add-task')return openModal('task');
    if(a==='edit-task'){const t=state.tasks.find(x=>x.id===id);if(t)return openModal('task',t);}
    if(a==='complete-task'){const t=state.tasks.find(x=>x.id===id);if(t){t.done=true;saveState();renderView(activeView);toast('Задача выполнена');}return;}
    if(a==='delete-task'){if(confirm('Удалить задачу?')){const old=state.tasks.find(x=>x.id===id);if(old?.seed){state.deletedSeedTasks=state.deletedSeedTasks||[];if(!state.deletedSeedTasks.includes(id))state.deletedSeedTasks.push(id);}state.tasks=state.tasks.filter(x=>x.id!==id);saveState();renderView(activeView);toast('Задача удалена');}return;}
    if(a==='delete-goal'){const custom=state.customGoals.find(x=>x.id===id);if(custom){if(confirm(`Удалить личную цель «${custom.title}»?`)){state.customGoals=state.customGoals.filter(x=>x.id!==id);saveState();renderGoals();renderDashboard();toast('Личная цель удалена');}return;}const goal=goalMetrics().find(x=>x.id===id);if(!goal)return;if(confirm(`Убрать цель «${goal.name}» из списка? Связанные данные не будут удалены.`)){state.hiddenGoals=state.hiddenGoals||[];if(!state.hiddenGoals.includes(id))state.hiddenGoals.push(id);saveState();renderGoals();renderDashboard();toast('Цель скрыта из списка');}return;}
    if(a==='restore-goals'){state.hiddenGoals=[];saveState();renderGoals();renderDashboard();toast('Все цели восстановлены');return;}
    if(a==='add-lead')return openModal('project',{status:'lead'});
    if(a==='add-project')return openModal('project',{status:'progress'});
    if(a==='edit-project'){const p=state.projects.find(x=>x.id===id);if(p)return openModal('project',p);}
    if(a==='delete-project'){if(confirm('Удалить проект из списка? Связанные операции в финансах останутся.')){state.projects=state.projects.filter(x=>x.id!==id);saveState();renderFreelance();toast('Проект удалён');}return;}
    if(a==='project-payment'){const p=state.projects.find(x=>x.id===id);if(p)return openModal('transaction',{type:'income',projectId:id,category:'Фриланс',note:`Оплата: ${p.title}`});}
    if(a==='add-transaction')return openModal('transaction',{type:el.dataset.type||'income'});
    if(a==='edit-transaction'){const t=state.transactions.find(x=>x.id===id);if(t)return openModal('transaction',t);}
    if(a==='withdraw-fund')return openModal('transaction',{type:'withdraw'});
    if(a==='delete-transaction'){if(confirm('Удалить эту операцию?')){const old=state.transactions.find(x=>x.id===id);if(old?.date)financeChartYear=Number(String(old.date).slice(0,4))||2027;if(old?.type==='income'&&old.projectId){const p=state.projects.find(x=>x.id===old.projectId);if(p)p.paid=Math.max(0,number(p.paid)-number(old.amount));}if(old?.invoiceId){const invoice=state.invoices.find(x=>x.id===old.invoiceId);if(invoice)invoice.status='sent';}state.transactions=state.transactions.filter(x=>x.id!==id);saveState();renderView(activeView);toast('Операция удалена');}return;}
    if(a==='add-book')return openModal('book');
    if(a==='edit-book'){const b=state.books.find(x=>x.id===id);if(b)return openModal('book',b);}
    if(a==='add-reading'){if(!state.books.length)return openModal('book');return openModal('reading',{bookId:id});}
    if(a==='delete-book'){if(confirm('Удалить книгу и её журнал чтения?')){state.books=state.books.filter(x=>x.id!==id);state.readingLogs=state.readingLogs.filter(x=>x.bookId!==id);saveState();renderGrowth();toast('Книга удалена');}return;}
    if(a==='add-guitar-song')return openModal('guitar-song');
    if(a==='edit-guitar-song'){const s=state.guitarSongs.find(x=>x.id===id);if(s)return openModal('guitar-song',s);}
    if(a==='delete-guitar-song'){if(confirm('Удалить песню из списка?')){state.guitarSongs=state.guitarSongs.filter(x=>x.id!==id);saveState();renderGrowth();toast('Песня удалена');}return;}
    if(a==='add-guitar-session')return openModal('guitar-session');
    if(a==='add-workout')return openModal('workout');
    if(a==='add-track')return openModal('track');
    if(a==='edit-track'){const t=state.tracks.find(x=>x.id===id);if(t)return openModal('track',t);}
    if(a==='delete-track'){if(confirm('Удалить этот музыкальный проект?')){state.tracks=state.tracks.filter(x=>x.id!==id);saveState();renderMusic();}return;}
    if(a==='week-prev')return changeWeek(-1);
    if(a==='week-next')return changeWeek(1);
    if(a==='export')return exportData();
    if(a==='import')return $('#importFile').click();
    if(a==='reset'){if(confirm('Точно удалить все данные приложения на этом устройстве? Это действие нельзя отменить. Сначала скачай резервную копию.')){state=defaultState();localStorage.removeItem(STORE_KEY);saveState();activeWeek=dateKey(mondayOf(new Date('2027-01-01T12:00:00')));ensureWeek(activeWeek);setView('dashboard');toast('Данные сброшены');}return;}
    if(a==='review-copy'){const st=totalsForWeek(activeWeek),ws=weekTasksSummary(activeWeek);const text=`Итоги недели ${prettyRange(activeWeek)}\nВыполнено задач: ${ws.done}/${ws.tasks.length} (${ws.pct}%)\nДоход: ${money(st.income)}\nОтложено: ${money(st.saved)}\nЧтение: ${st.pages} страниц\nСпорт: ${st.workouts} тренировок\nГитара: ${st.guitar} занятий (${st.guitarMinutes} мин)\nМузыкальные релизы: ${st.music}`;navigator.clipboard?.writeText(text).then(()=>toast('Итоги скопированы')).catch(()=>toast('Не удалось скопировать'));return;}
  }

  // Capture workout delete taps before general handlers. This also works for touch/PWA layouts.
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const button = target?.closest('[data-workout-delete]');
    if (!button) return;
    event.preventDefault();
    openWorkoutDeleteModal(button.getAttribute('data-workout-delete'));
  }, true);

  document.addEventListener('click',e=>{
    const nav=e.target.closest('[data-nav]');if(nav){setView(nav.dataset.nav);return;}
    const navBtn=e.target.closest('[data-view]');if(navBtn){setView(navBtn.dataset.view);return;}
    const act=e.target.closest('[data-action]');if(act){action(act);return;}
  });
  document.addEventListener('change',e=>{
    const el=e.target;
    if(el.dataset.action==='toggle-task'){const t=state.tasks.find(x=>x.id===el.dataset.id);if(t){t.done=el.checked;saveState();renderView(activeView);}}
    if(el.dataset.action==='project-status'){const p=state.projects.find(x=>x.id===el.dataset.id);if(p){p.status=el.value;saveState();renderFreelance();toast('Статус обновлён');}}
    if(el.dataset.action==='track-status'){const t=state.tracks.find(x=>x.id===el.dataset.id);if(t){t.status=el.value;if(el.value==='released'&&!t.releaseDate)t.releaseDate=dateKey(new Date());saveState();renderMusic();toast('Этап трека обновлён');}}
  });
  $('#quickAddBtn').addEventListener('click',()=>openModal('task'));
  $('#globalSearchBtn')?.addEventListener('click',openGlobalSearch);
  $('#profileButton').addEventListener('click',()=>setView('settings'));
  $('#mobileMenu').addEventListener('click',()=>setSidebarOpen());
  $('#sidebarBackdrop')?.addEventListener('click',e=>{if(e.target===$('#sidebarBackdrop'))setSidebarOpen(false);});
  $('#modalLayer').addEventListener('click',e=>{if(e.target===$('#modalLayer'))closeModal();});
  $('#importFile').addEventListener('change',e=>{const file=e.target.files?.[0];if(file)importData(file);e.target.value='';});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeModal();setSidebarOpen(false);}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openGlobalSearch();}});
  window.addEventListener('storage',e=>{if(e.key===STORE_KEY&&e.newValue){loadState();renderView(activeView);toast('Данные обновлены в другой вкладке');}});

  // Mobile viewport + keyboard handling for installed PWA browsers.
  function syncVisualViewport(){
    const vv=window.visualViewport;
    const height=vv?.height||window.innerHeight;
    const offset=vv?.offsetTop||0;
    document.documentElement.style.setProperty('--app-viewport-height',`${Math.round(height)}px`);
    document.documentElement.style.setProperty('--app-viewport-offset-top',`${Math.round(offset)}px`);
  }
  syncVisualViewport();
  window.visualViewport?.addEventListener('resize',syncVisualViewport,{passive:true});
  window.visualViewport?.addEventListener('scroll',syncVisualViewport,{passive:true});
  window.addEventListener('orientationchange',()=>setTimeout(syncVisualViewport,180),{passive:true});
  document.addEventListener('focusin',event=>{
    const field=event.target;
    if(!(field instanceof HTMLElement) || !field.matches('input,select,textarea') || !document.body.classList.contains('modal-open')) return;
    setTimeout(()=>{
      const scroller=field.closest('#modalForm .field-grid')||$('#modalCard');
      if(!scroller)return;
      const rect=field.getBoundingClientRect();
      const visibleBottom=(window.visualViewport?.height||window.innerHeight)-118;
      if(rect.bottom>visibleBottom)scroller.scrollBy({top:rect.bottom-visibleBottom+18,behavior:'smooth'});
      else if(rect.top<16)scroller.scrollBy({top:rect.top-16,behavior:'smooth'});
    },220);
  });

  loadState();
  delete state.settings.supabaseUrl; delete state.settings.supabaseAnonKey; delete state.settings.activeTimer; delete state.settings.pomodoroWork; delete state.settings.pomodoroBreak; delete state.coachHistory; delete state.habits; delete state.habitLogs;
  const firstWeek=state.settings.firstWeek||'2026-12-28';
  const actualWeek=dateKey(mondayOf(new Date()));
  activeWeek=actualWeek>firstWeek?actualWeek:firstWeek;
  ensureWeek(activeWeek);
  $('#todayDate').textContent=new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  renderView(activeView);
  saveState();
  setTimeout(checkNotifications,900);
  if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('./sw.js?v=3.10.1',{updateViaCache:'none'}).catch(err=>console.warn('SW registration failed',err));
})();
