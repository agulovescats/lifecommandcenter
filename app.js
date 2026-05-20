const STORE_KEY = "lifeCommandCenter.v1";

const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));

const today = () => new Date().toISOString().slice(0,10);
const ym = (date=today()) => date.slice(0,7);
const id = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4);
const num = v => Number(String(v ?? "").replace(/[^\d.-]/g,"")) || 0;
const clp = v => "$" + Math.round(num(v)).toLocaleString("es-CL");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function nextDayOfMonth(day){
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), day);
  if(d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setMonth(d.getMonth()+1);
  return d.toISOString().slice(0,10);
}
function daysUntil(dateStr){
  const a = new Date(today()+"T00:00:00");
  const b = new Date(dateStr+"T00:00:00");
  return Math.ceil((b-a)/(1000*60*60*24));
}
function weekStartISO(d=new Date()){
  const x = new Date(d);
  const day = x.getDay();
  const diff = x.getDate() - day + (day === 0 ? -6 : 1);
  x.setDate(diff); x.setHours(0,0,0,0);
  return x.toISOString().slice(0,10);
}
function isThisWeek(dateStr){
  const s = new Date(weekStartISO()+"T00:00:00");
  const e = new Date(s); e.setDate(e.getDate()+7);
  const d = new Date(dateStr+"T12:00:00");
  return d >= s && d < e;
}
function download(filename, text, type="text/plain"){
  const blob = new Blob([text], {type});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
function percent(a,b){ return b ? Math.max(0, Math.min(100, (a/b)*100)) : 0; }

function defaults(){
  const payDate = nextDayOfMonth(5);
  return {
    settings:{monthlyIncome:470000,paydayDay:5,mainBank:"BCI",lifetimeBank:"Banco de Chile",weeklyCap:45500},
    accounts:[
      {id:id(),name:"BCI Daily",type:"debit",balance:0,includeNetWorth:true},
      {id:id(),name:"Falabella CMR",type:"credit",balance:-150000,includeNetWorth:true},
      {id:id(),name:"Lifetime Vault",type:"savings",balance:33000,includeNetWorth:true},
      {id:id(),name:"Emergency / PC",type:"savings",balance:70000,includeNetWorth:true},
      {id:id(),name:"Cash",type:"cash",balance:0,includeNetWorth:true}
    ],
    budgets:[
      {id:id(),name:"Transporte",monthly:52000,group:"needs"},
      {id:id(),name:"Cafeína",monthly:40000,group:"wants"},
      {id:id(),name:"Tabaco",monthly:50000,group:"wants"},
      {id:id(),name:"Otros",monthly:40000,group:"misc"},
      {id:id(),name:"Gym",monthly:35000,group:"health"}
    ],
    bills:[
      {id:id(),name:"Gym",amount:35000,dueDay:5,category:"Gym",paidMonths:[]}
    ],
    debts:[
      {id:id(),name:"Falabella credit debt",balance:150000,apr:0,minPayment:150000,dueDay:5,notes:"Kill upfront on payday."}
    ],
    goals:[
      {id:id(),name:"Emergency / PC",target:1500000,saved:70000,monthly:100000},
      {id:id(),name:"Lifetime",target:5000000,saved:33000,monthly:100000}
    ],
    paychecks:[
      {id:id(),amount:470000,date:payDate,account:"BCI Daily",status:"expected",notes:"Salary"}
    ],
    transactions:[],
    workouts:[],
    bodyLogs:[],
    pcParts:[
      {id:id(),part:"CPU",model:"Ryzen 5 7600",price:195000,priority:"1 - critical",status:"wishlist",store:"",notes:"AM5 base."},
      {id:id(),part:"GPU",model:"NVIDIA RTX card",price:650000,priority:"1 - critical",status:"researching",store:"",notes:"1440p 144Hz, ray tracing."},
      {id:id(),part:"RAM",model:"White DDR5 32GB",price:120000,priority:"2 - high",status:"wishlist",store:"",notes:"White build."}
    ],
    music:[
      {id:id(),artist:"The Beach Boys",title:"Pet Sounds",format:"CD",country:"Japan",condition:"Near Mint",status:"wishlist",pricePaid:0,marketValue:0,source:"Discogs",notes:"Japanese reissue hunt."}
    ],
    habits:[
      {id:id(),name:"Log expenses",target:"daily",history:{}},
      {id:id(),name:"Gym/cardio or intentional rest",target:"daily",history:{}},
      {id:id(),name:"No credit card spending",target:"daily",history:{}},
      {id:id(),name:"Save before spending",target:"payday",history:{}}
    ],
    notes:[],
    archives:[]
  };
}

const app = {
  state: null,
  active: "dashboard",
  deferredPrompt: null,

  init(){
    this.state = this.load();
    this.bindNav();
    this.bindForms();
    this.handleInstall();
    this.render();
  },

  load(){
    try{
      const raw = localStorage.getItem(STORE_KEY);
      if(raw) return JSON.parse(raw);
    }catch(e){}
    return defaults();
  },

  save(){
    localStorage.setItem(STORE_KEY, JSON.stringify(this.state));
    this.render();
  },

  bindNav(){
    $$("[data-open]").forEach(btn => btn.addEventListener("click", () => this.open(btn.dataset.open)));
  },

  open(view){
    this.active = view;
    $$(".view").forEach(v => v.classList.toggle("active", v.id === view));
    $$(".dock [data-open]").forEach(b => b.classList.toggle("active", b.dataset.open === view));
    scrollTo({top:0,behavior:"smooth"});
    this.render();
  },

  bindForms(){
    $("#paycheckForm").addEventListener("submit", e => {
      e.preventDefault();
      const f = new FormData(e.target);
      this.state.paychecks.push({id:id(),amount:num(f.get("amount")),date:f.get("date"),account:f.get("account"),status:f.get("status"),notes:f.get("notes")});
      e.target.reset(); this.renderSelects(); this.save();
    });

    $("#txnForm").addEventListener("submit", e => {
      e.preventDefault();
      const f = new FormData(e.target);
      this.addTransaction({
        id:id(),type:f.get("type"),amount:num(f.get("amount")),date:f.get("date"),
        category:f.get("category"),account:f.get("account"),necessary:f.get("necessary"),note:f.get("note")
      });
      e.target.reset(); $('[name="date"]', e.target).value = today();
    });

    $("#workoutForm").addEventListener("submit", e => {
      e.preventDefault(); const f = new FormData(e.target);
      this.state.workouts.unshift({id:id(),date:f.get("date"),type:f.get("type"),duration:num(f.get("duration")),calories:num(f.get("calories")),rpe:num(f.get("rpe")),pr:f.get("pr"),notes:f.get("notes")});
      e.target.reset(); this.setDefaultDates(); this.save();
    });

    $("#bodyForm").addEventListener("submit", e => {
      e.preventDefault(); const f = new FormData(e.target);
      this.state.bodyLogs.unshift({id:id(),date:f.get("date"),weight:num(f.get("weight")),waist:num(f.get("waist")),protein:num(f.get("protein")),sleep:num(f.get("sleep")),steps:num(f.get("steps")),caffeine:num(f.get("caffeine")),nicotine:num(f.get("nicotine")),mood:f.get("mood")});
      e.target.reset(); this.setDefaultDates(); this.save();
    });

    $("#pcForm").addEventListener("submit", e => {
      e.preventDefault(); const f = new FormData(e.target);
      this.state.pcParts.push({id:id(),part:f.get("part"),model:f.get("model"),price:num(f.get("price")),priority:f.get("priority"),status:f.get("status"),store:f.get("store"),notes:f.get("notes")});
      e.target.reset(); this.save();
    });

    $("#musicForm").addEventListener("submit", e => {
      e.preventDefault(); const f = new FormData(e.target);
      this.state.music.unshift({id:id(),artist:f.get("artist"),title:f.get("title"),format:f.get("format"),country:f.get("country"),condition:f.get("condition"),status:f.get("status"),pricePaid:num(f.get("pricePaid")),marketValue:num(f.get("marketValue")),source:f.get("source"),notes:f.get("notes")});
      e.target.reset(); this.save();
    });

    $("#noteForm").addEventListener("submit", e => {
      e.preventDefault(); const f = new FormData(e.target);
      this.state.notes.unshift({id:id(),date:f.get("date"),tag:f.get("tag"),note:f.get("note")});
      e.target.reset(); this.setDefaultDates(); this.save();
    });

    $("#settingsForm").addEventListener("submit", e => {
      e.preventDefault(); const f = new FormData(e.target);
      this.state.settings.monthlyIncome = num(f.get("monthlyIncome"));
      this.state.settings.paydayDay = Math.min(31, Math.max(1, num(f.get("paydayDay")) || 5));
      this.state.settings.mainBank = f.get("mainBank");
      this.state.settings.lifetimeBank = f.get("lifetimeBank");
      this.state.settings.weeklyCap = num(f.get("weeklyCap"));
      this.save();
    });

    $("#importFile").addEventListener("change", async e => {
      const file = e.target.files[0]; if(!file) return;
      try{
        this.state = JSON.parse(await file.text());
        this.save(); alert("Backup imported.");
      }catch(err){ alert("That JSON is busted. Tragic."); }
    });

    $("#miniDialog").addEventListener("close", () => {
      $("#miniFields").innerHTML = "";
      $("#miniDialogForm").onsubmit = null;
    });
  },

  addTransaction(t){
    this.state.transactions.unshift(t);
    const acct = this.state.accounts.find(a => a.name === t.account);
    if(acct){
      if(t.type === "expense") acct.balance -= t.amount;
      if(t.type === "income") acct.balance += t.amount;
      if(t.type === "savings") acct.balance -= t.amount;
      if(t.type === "debt payment") acct.balance -= t.amount;
    }
    if(t.type === "debt payment"){
      const debt = this.state.debts[0];
      if(debt) debt.balance = Math.max(0, debt.balance - t.amount);
    }
    if(t.type === "savings"){
      const goal = this.state.goals.find(g => t.category.toLowerCase().includes(g.name.toLowerCase().split(" ")[0]));
      if(goal) goal.saved += t.amount;
    }
    this.save();
  },

  render(){
    this.renderSelects();
    this.setDefaultDates();
    this.renderDashboard();
    this.renderPaychecks();
    this.renderMoney();
    this.renderLife();
    this.renderPC();
    this.renderMusic();
    this.renderHabits();
    this.renderSettings();
  },

  setDefaultDates(){
    $$('input[type="date"]').forEach(inp => { if(!inp.value) inp.value = today(); });
  },

  renderSelects(){
    const accounts = this.state.accounts.map(a => `<option>${esc(a.name)}</option>`).join("");
    $("#paycheckAccountSelect").innerHTML = accounts;
    $("#txnAccountSelect").innerHTML = accounts;

    const cats = [...new Set([
      ...this.state.budgets.map(b => b.name),
      ...this.state.goals.map(g => g.name),
      ...this.state.debts.map(d => d.name),
      "Food","Subscriptions","Health","Other"
    ])].map(c => `<option>${esc(c)}</option>`).join("");
    $("#txnCategorySelect").innerHTML = cats;
  },

  monthIncome(month=ym()){
    const expected = this.state.paychecks.filter(p => ym(p.date) === month).reduce((s,p)=>s+p.amount,0);
    return expected || this.state.settings.monthlyIncome;
  },
  monthSpending(month=ym()){
    return this.state.transactions.filter(t => ym(t.date)===month && t.type==="expense").reduce((s,t)=>s+t.amount,0);
  },
  weekSpending(){
    return this.state.transactions.filter(t => t.type==="expense" && isThisWeek(t.date)).reduce((s,t)=>s+t.amount,0);
  },
  fixedPlan(){
    return this.state.bills.reduce((s,b)=>s+b.amount,0) + this.state.goals.reduce((s,g)=>s+g.monthly,0) + this.state.debts.reduce((s,d)=>s+d.minPayment,0);
  },
  safeSpend(){
    return this.monthIncome() - this.fixedPlan() - this.monthSpending();
  },
  netWorth(){
    const assets = this.state.accounts.filter(a=>a.includeNetWorth).reduce((s,a)=>s+a.balance,0);
    const debts = this.state.debts.reduce((s,d)=>s+d.balance,0);
    return assets - debts;
  },

  renderDashboard(){
    const safe = this.safeSpend();
    $("#safeSpend").textContent = clp(safe);
    $("#safeSpend").className = safe < 0 ? "badText" : safe < 50000 ? "warnText" : "goodText";

    const upcoming = this.state.paychecks.filter(p => p.status !== "received").sort((a,b)=>a.date.localeCompare(b.date))[0];
    $("#nextPaycheck").textContent = upcoming ? clp(upcoming.amount) : "None";
    $("#nextPaycheckHint").textContent = upcoming ? `${upcoming.date} · ${daysUntil(upcoming.date)} days · ${upcoming.account}` : "Add one in Paychecks.";

    const wl = this.state.settings.weeklyCap - this.weekSpending();
    $("#weekLeft").textContent = clp(wl);
    $("#weekLeft").className = wl < 0 ? "badText" : wl < 10000 ? "warnText" : "goodText";
    $("#weekLeftHint").textContent = `${clp(this.weekSpending())} spent of ${clp(this.state.settings.weeklyCap)} cap.`;

    $("#netWorth").textContent = clp(this.netWorth());
    $("#netWorth").className = this.netWorth() < 0 ? "badText" : "goodText";

    this.renderCategoryBars();
    this.drawSpendChart();

    $("#warnings").innerHTML = this.getWarnings().map(w => `<div class="item"><div class="itemTop"><div><div class="itemTitle">${esc(w.title)}</div><div class="itemSub">${esc(w.text)}</div></div><span class="tag ${w.level}">${w.level}</span></div></div>`).join("") || `<p class="muted">No warnings. Suspicious, but acceptable.</p>`;

    $("#goalPreview").innerHTML = this.state.goals.map(g => this.goalHTML(g)).join("");
    $("#todayHabits").innerHTML = this.state.habits.map(h => this.habitHTML(h, true)).join("");
  },

  getWarnings(){
    const out = [];
    const safe = this.safeSpend();
    if(safe < 0) out.push({level:"bad",title:"Negative safe-to-spend",text:"Your plan is mathematically choking. Cut spending or reduce planned savings."});
    else if(safe < 40000) out.push({level:"warn",title:"Low monthly buffer",text:"One dumb purchase can break the month. Incredible fragility, very human."});
    const wl = this.state.settings.weeklyCap - this.weekSpending();
    if(wl < 0) out.push({level:"bad",title:"Weekly cap breached",text:"Stop spending from this week’s category. Do not borrow from next week like a tiny government."});
    const tobacco = this.state.transactions.filter(t => ym(t.date)===ym() && t.category==="Tabaco").reduce((s,t)=>s+t.amount,0);
    if(tobacco > 25000) out.push({level:"warn",title:"Tobacco budget bleeding",text:`${clp(tobacco)} logged this month. Smoke is literally eating the PC build.`});
    const debt = this.state.debts.reduce((s,d)=>s+d.balance,0);
    if(debt > 0) out.push({level:"warn",title:"Debt still alive",text:`Remaining debt: ${clp(debt)}. Kill it before it starts paying rent in your brain.`});
    const upcoming = this.state.paychecks.filter(p => p.status !== "received").sort((a,b)=>a.date.localeCompare(b.date))[0];
    if(upcoming && daysUntil(upcoming.date) <= 3) out.push({level:"good",title:"Payday close",text:`${clp(upcoming.amount)} expected in ${daysUntil(upcoming.date)} days.`});
    return out;
  },

  renderCategoryBars(){
    const month = ym();
    const byCat = {};
    this.state.transactions.filter(t => ym(t.date)===month && t.type==="expense").forEach(t => byCat[t.category]=(byCat[t.category]||0)+t.amount);
    $("#categoryBars").innerHTML = this.state.budgets.map(b => {
      const spent = byCat[b.name] || 0;
      const p = percent(spent,b.monthly);
      const cls = p>100 ? "bad" : p>80 ? "warn" : "good";
      return `<div class="barRow"><div class="barMeta"><span>${esc(b.name)}</span><span>${clp(spent)} / ${clp(b.monthly)}</span></div><div class="bar"><div class="fill ${cls}" style="width:${p}%"></div></div></div>`;
    }).join("");
  },

  drawSpendChart(){
    const canvas = $("#spendChart"); if(!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width = canvas.clientWidth * devicePixelRatio;
    const H = canvas.height = 180 * devicePixelRatio;
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.clearRect(0,0,W,H);
    const daily = {};
    const month = ym();
    this.state.transactions.filter(t => ym(t.date)===month && t.type==="expense").forEach(t => daily[t.date]=(daily[t.date]||0)+t.amount);
    const days = Array.from({length:31},(_,i)=>String(i+1).padStart(2,"0")).map(d=>`${month}-${d}`);
    let cum=0; const vals=days.map(d => { cum += daily[d]||0; return cum; });
    this.drawLine(canvas, vals, clp(vals.at(-1)||0));
  },

  drawLine(canvas, vals, label){
    const ctx = canvas.getContext("2d");
    const w = canvas.clientWidth, h = canvas.clientHeight || 180;
    ctx.clearRect(0,0,w,h);
    ctx.strokeStyle = "#24324a"; ctx.lineWidth = 1;
    for(let i=0;i<4;i++){ const y=18+i*(h-42)/3; ctx.beginPath(); ctx.moveTo(12,y); ctx.lineTo(w-12,y); ctx.stroke(); }
    const max = Math.max(...vals, 1);
    ctx.strokeStyle = "#73a7ff"; ctx.lineWidth = 3; ctx.beginPath();
    vals.forEach((v,i)=>{
      const x = 14 + i*((w-28)/(vals.length-1 || 1));
      const y = h-22 - (v/max)*(h-48);
      i ? ctx.lineTo(x,y) : ctx.moveTo(x,y);
    });
    ctx.stroke();
    ctx.fillStyle = "#8da1bd"; ctx.font = "12px -apple-system";
    ctx.fillText(label, 14, 18);
  },

  renderPaychecks(){
    const income = this.monthIncome();
    const fixed = this.fixedPlan();
    const spent = this.monthSpending();
    $("#allocationEngine").innerHTML = `
      <div class="kv"><span>Monthly expected income</span><strong>${clp(income)}</strong></div>
      <div class="kv"><span>Planned savings</span><strong>${clp(this.state.goals.reduce((s,g)=>s+g.monthly,0))}</strong></div>
      <div class="kv"><span>Debt payments</span><strong>${clp(this.state.debts.reduce((s,d)=>s+d.minPayment,0))}</strong></div>
      <div class="kv"><span>Bills</span><strong>${clp(this.state.bills.reduce((s,b)=>s+b.amount,0))}</strong></div>
      <div class="kv"><span>Spent this month</span><strong>${clp(spent)}</strong></div>
      <div class="kv"><span>Safe to spend</span><strong class="${this.safeSpend()<0?'badText':this.safeSpend()<50000?'warnText':'goodText'}">${clp(this.safeSpend())}</strong></div>
    `;
    $("#paycheckList").innerHTML = this.state.paychecks.sort((a,b)=>a.date.localeCompare(b.date)).map(p => `
      <div class="item">
        <div class="itemTop">
          <div>
            <div class="itemTitle">${esc(p.account)} · ${clp(p.amount)}</div>
            <div class="itemSub">${esc(p.date)} · ${esc(p.status)} · ${esc(p.notes || "")}</div>
          </div>
          <div class="rowActions">
            <button class="ghost small" onclick="app.markPaycheck('${p.id}')">${p.status==="received"?"Undo":"Received"}</button>
            <button class="ghost small danger" onclick="app.removeById('paychecks','${p.id}')">Delete</button>
          </div>
        </div>
      </div>`).join("") || `<p class="muted">No paychecks. Add money before pretending to allocate it.</p>`;
  },

  markPaycheck(pid){
    const p = this.state.paychecks.find(x=>x.id===pid); if(!p) return;
    p.status = p.status === "received" ? "expected" : "received";
    if(p.status === "received"){
      const acct = this.state.accounts.find(a=>a.name===p.account);
      if(acct) acct.balance += p.amount;
      this.state.transactions.unshift({id:id(),type:"income",amount:p.amount,date:p.date,category:"Paycheck",account:p.account,necessary:"yes",note:p.notes || "Paycheck received"});
    }
    this.save();
  },

  seedNextPaycheck(){
    this.state.paychecks.push({id:id(),amount:this.state.settings.monthlyIncome,date:nextDayOfMonth(this.state.settings.paydayDay),account:this.state.accounts[0]?.name || "BCI Daily",status:"expected",notes:"Salary"});
    this.save();
  },

  renderMoney(){
    $("#accountsList").innerHTML = this.state.accounts.map(a => `
      <div class="item">
        <div class="itemTop">
          <div><div class="itemTitle">${esc(a.name)}</div><div class="itemSub">${esc(a.type)} · ${a.includeNetWorth ? "included" : "excluded"} in net worth</div></div>
          <div class="amount ${a.balance<0?'badText':'goodText'}">${clp(a.balance)}</div>
        </div>
        <div class="rowActions">
          <button class="ghost small" onclick="app.adjustAccount('${a.id}',1)">+ money</button>
          <button class="ghost small" onclick="app.adjustAccount('${a.id}',-1)">- money</button>
          <button class="ghost small danger" onclick="app.removeById('accounts','${a.id}')">Delete</button>
        </div>
      </div>`).join("");

    $("#budgetList").innerHTML = this.state.budgets.map(b => {
      const spent = this.state.transactions.filter(t=>ym(t.date)===ym() && t.type==="expense" && t.category===b.name).reduce((s,t)=>s+t.amount,0);
      const p = percent(spent,b.monthly), cls=p>100?"bad":p>80?"warn":"good";
      return `<div class="item">
        <div class="itemTop"><div><div class="itemTitle">${esc(b.name)}</div><div class="itemSub">${esc(b.group)} · monthly cap ${clp(b.monthly)}</div></div><div class="amount">${clp(spent)}</div></div>
        <div class="bar"><div class="fill ${cls}" style="width:${p}%"></div></div>
        <div class="rowActions"><button class="ghost small" onclick="app.editBudget('${b.id}')">Edit</button><button class="ghost small danger" onclick="app.removeById('budgets','${b.id}')">Delete</button></div>
      </div>`;
    }).join("");

    $("#billList").innerHTML = this.state.bills.map(b => {
      const paid = b.paidMonths.includes(ym());
      return `<div class="item">
        <div class="itemTop"><div><div class="itemTitle">${esc(b.name)}</div><div class="itemSub">Due day ${b.dueDay} · ${esc(b.category)}</div></div><div class="amount">${clp(b.amount)}</div></div>
        <div class="rowActions"><button class="ghost small" onclick="app.toggleBill('${b.id}')">${paid ? "Unmark" : "Mark paid"}</button><button class="ghost small danger" onclick="app.removeById('bills','${b.id}')">Delete</button></div>
      </div>`;
    }).join("");

    $("#debtList").innerHTML = this.state.debts.map(d => `
      <div class="item">
        <div class="itemTop"><div><div class="itemTitle">${esc(d.name)}</div><div class="itemSub">APR ${d.apr}% · due day ${d.dueDay} · min ${clp(d.minPayment)}</div></div><div class="amount badText">${clp(d.balance)}</div></div>
        <div class="rowActions"><button class="ghost small" onclick="app.payDebt('${d.id}')">Pay</button><button class="ghost small" onclick="app.editDebt('${d.id}')">Edit</button><button class="ghost small danger" onclick="app.removeById('debts','${d.id}')">Delete</button></div>
      </div>`).join("");

    $("#goalList").innerHTML = this.state.goals.map(g => this.goalHTML(g, true)).join("");
    $("#txnList").innerHTML = this.state.transactions.slice(0,80).map(t => `
      <div class="item">
        <div class="itemTop"><div><div class="itemTitle">${esc(t.category)} · ${esc(t.type)}</div><div class="itemSub">${esc(t.date)} · ${esc(t.account)} · ${esc(t.note || "")}</div></div><div class="amount ${t.type==='expense'?'badText':'goodText'}">${clp(t.amount)}</div></div>
        <div class="tagRow"><span class="tag">${esc(t.necessary || "")}</span></div>
        <div class="rowActions"><button class="ghost small danger" onclick="app.removeById('transactions','${t.id}')">Delete</button></div>
      </div>`).join("") || `<p class="muted">No transactions yet.</p>`;
  },

  goalHTML(g, controls=false){
    const p = percent(g.saved,g.target), cls=p>=100?"good":p>70?"warn":"good";
    return `<div class="item">
      <div class="itemTop"><div><div class="itemTitle">${esc(g.name)}</div><div class="itemSub">${clp(g.saved)} / ${clp(g.target)} · plan ${clp(g.monthly)}/mo</div></div><div class="amount">${Math.round(p)}%</div></div>
      <div class="bar"><div class="fill ${cls}" style="width:${p}%"></div></div>
      ${controls ? `<div class="rowActions"><button class="ghost small" onclick="app.addToGoal('${g.id}')">Add money</button><button class="ghost small" onclick="app.editGoal('${g.id}')">Edit</button><button class="ghost small danger" onclick="app.removeById('goals','${g.id}')">Delete</button></div>` : ""}
    </div>`;
  },

  toggleBill(bid){
    const b = this.state.bills.find(x=>x.id===bid); if(!b) return;
    const m = ym();
    b.paidMonths.includes(m) ? b.paidMonths = b.paidMonths.filter(x=>x!==m) : b.paidMonths.push(m);
    this.save();
  },

  renderLife(){
    this.drawBodyChart();
    const workouts = this.state.workouts.slice(0,5).map(w => `<div class="item"><div class="itemTop"><div><div class="itemTitle">${esc(w.type)} · ${esc(w.date)}</div><div class="itemSub">${w.duration || 0} min · ${w.calories || 0} kcal · RPE ${w.rpe || 0} · ${esc(w.pr || "")}</div><div class="itemSub">${esc(w.notes || "")}</div></div></div></div>`).join("");
    const body = this.state.bodyLogs.slice(0,5).map(b => `<div class="item"><div class="itemTop"><div><div class="itemTitle">Body · ${esc(b.date)}</div><div class="itemSub">Weight ${b.weight || "-"} kg · Waist ${b.waist || "-"} cm · Sleep ${b.sleep || "-"}h · Steps ${b.steps || "-"}</div><div class="itemSub">Protein ${b.protein || "-"}g · Nicotine ${b.nicotine || 0} · Mood ${esc(b.mood)}</div></div></div></div>`).join("");
    $("#lifeLogs").innerHTML = workouts + body || `<p class="muted">No body logs. The mirror remains statistically useless.</p>`;
  },

  drawBodyChart(){
    const mode = $("#bodyChartMode")?.value || "weight";
    const logs = [...this.state.bodyLogs].reverse().filter(x => x[mode]);
    const vals = logs.map(x => x[mode]);
    const canvas = $("#bodyChart"); if(!canvas) return;
    this.drawLine(canvas, vals.length ? vals : [0], vals.length ? `${mode}: ${vals.at(-1)}` : "No data");
  },

  renderPC(){
    const total = this.state.pcParts.reduce((s,p)=>s+p.price,0);
    const bought = this.state.pcParts.filter(p=>p.status==="bought").reduce((s,p)=>s+p.price,0);
    const remaining = total - bought;
    $("#pcSummary").innerHTML = `
      <div class="kv"><span>Total planned</span><strong>${clp(total)}</strong></div>
      <div class="kv"><span>Bought</span><strong>${clp(bought)}</strong></div>
      <div class="kv"><span>Remaining</span><strong>${clp(remaining)}</strong></div>
      <div class="kv"><span>Parts tracked</span><strong>${this.state.pcParts.length}</strong></div>
    `;
    $("#pcList").innerHTML = this.state.pcParts.sort((a,b)=>a.priority.localeCompare(b.priority)).map(p => `
      <div class="item">
        <div class="itemTop"><div><div class="itemTitle">${esc(p.part)} · ${esc(p.model)}</div><div class="itemSub">${esc(p.priority)} · ${esc(p.status)} · ${esc(p.store || "")}</div><div class="itemSub">${esc(p.notes || "")}</div></div><div class="amount">${clp(p.price)}</div></div>
        <div class="rowActions"><button class="ghost small" onclick="app.toggleStatus('pcParts','${p.id}','status',['wishlist','researching','ordered','bought'])">Next status</button><button class="ghost small danger" onclick="app.removeById('pcParts','${p.id}')">Delete</button></div>
      </div>`).join("");
  },

  renderMusic(){
    const owned = this.state.music.filter(m=>m.status==="owned");
    const value = owned.reduce((s,m)=>s+m.marketValue,0);
    const spent = owned.reduce((s,m)=>s+m.pricePaid,0);
    const wishlist = this.state.music.filter(m=>m.status==="wishlist").length;
    $("#musicStats").innerHTML = `
      <div class="kv"><span>Owned items</span><strong>${owned.length}</strong></div>
      <div class="kv"><span>Wishlist items</span><strong>${wishlist}</strong></div>
      <div class="kv"><span>Money spent</span><strong>${clp(spent)}</strong></div>
      <div class="kv"><span>Estimated value</span><strong>${clp(value)}</strong></div>
    `;
    $("#musicList").innerHTML = this.state.music.map(m => `
      <div class="item">
        <div class="itemTop"><div><div class="itemTitle">${esc(m.artist)} · ${esc(m.title)}</div><div class="itemSub">${esc(m.format)} · ${esc(m.country || "")} · ${esc(m.condition)} · ${esc(m.status)}</div><div class="itemSub">${esc(m.source || "")} · ${esc(m.notes || "")}</div></div><div class="amount">${clp(m.marketValue || m.pricePaid)}</div></div>
        <div class="rowActions"><button class="ghost small" onclick="app.toggleStatus('music','${m.id}','status',['wishlist','ordered','owned','sold'])">Next status</button><button class="ghost small danger" onclick="app.removeById('music','${m.id}')">Delete</button></div>
      </div>`).join("");
  },

  renderHabits(){
    $("#habitList").innerHTML = this.state.habits.map(h => this.habitHTML(h, false)).join("");
    $("#notesList").innerHTML = this.state.notes.slice(0,50).map(n => `
      <div class="item"><div class="itemTop"><div><div class="itemTitle">${esc(n.tag)} · ${esc(n.date)}</div><div class="itemSub">${esc(n.note)}</div></div><button class="ghost small danger" onclick="app.removeById('notes','${n.id}')">Delete</button></div></div>
    `).join("") || `<p class="muted">No notes. Peaceful little void.</p>`;
  },

  habitHTML(h, compact){
    const done = !!h.history[today()];
    const streak = this.habitStreak(h);
    return `<div class="checkItem">
      <div class="checkLeft">
        <button class="check ${done?'done':''}" onclick="app.toggleHabit('${h.id}')">${done?'✓':''}</button>
        <div><div class="itemTitle">${esc(h.name)}</div><div class="itemSub">${esc(h.target)} · ${streak} day streak</div></div>
      </div>
      ${compact ? "" : `<button class="ghost small danger" onclick="app.removeById('habits','${h.id}')">Delete</button>`}
    </div>`;
  },

  habitStreak(h){
    let count = 0;
    const d = new Date(today()+"T00:00:00");
    while(true){
      const iso = d.toISOString().slice(0,10);
      if(h.history[iso]){ count++; d.setDate(d.getDate()-1); } else break;
    }
    return count;
  },

  toggleHabit(hid){
    const h = this.state.habits.find(x=>x.id===hid); if(!h) return;
    h.history[today()] ? delete h.history[today()] : h.history[today()] = true;
    this.save();
  },

  renderSettings(){
    const s = this.state.settings;
    $("#settingsForm [name='monthlyIncome']").value = s.monthlyIncome;
    $("#settingsForm [name='paydayDay']").value = s.paydayDay;
    $("#settingsForm [name='mainBank']").value = s.mainBank;
    $("#settingsForm [name='lifetimeBank']").value = s.lifetimeBank;
    $("#settingsForm [name='weeklyCap']").value = s.weeklyCap;
    $("#archiveList").innerHTML = this.state.archives.map(a => `<div class="item"><div class="itemTop"><div><div class="itemTitle">${esc(a.month)}</div><div class="itemSub">Income ${clp(a.income)} · spent ${clp(a.spent)} · safe ${clp(a.safe)} · txns ${a.txnCount}</div></div></div></div>`).join("") || `<p class="muted">No archived months yet.</p>`;
  },

  openMiniForm(type){
    const dialog = $("#miniDialog"), fields = $("#miniFields"), title = $("#miniTitle");
    const configs = {
      account:{title:"Add account", fields:[["name","Name"],["type","Type"],["balance","Balance"],["includeNetWorth","Include in net worth? yes/no"]]},
      budget:{title:"Add budget", fields:[["name","Name"],["monthly","Monthly cap"],["group","Group"]]},
      bill:{title:"Add bill", fields:[["name","Name"],["amount","Amount"],["dueDay","Due day"],["category","Category"]]},
      debt:{title:"Add debt", fields:[["name","Name"],["balance","Balance"],["apr","APR"],["minPayment","Min payment"],["dueDay","Due day"],["notes","Notes"]]},
      goal:{title:"Add savings goal", fields:[["name","Name"],["target","Target"],["saved","Saved"],["monthly","Monthly plan"]]},
      habit:{title:"Add habit", fields:[["name","Name"],["target","Target / frequency"]]}
    };
    const c = configs[type]; if(!c) return;
    title.textContent = c.title;
    fields.innerHTML = c.fields.map(([n,l]) => `<label>${l}<input name="${n}"></label>`).join("");
    $("#miniDialogForm").onsubmit = e => {
      e.preventDefault();
      const f = new FormData(e.target);
      if(type==="account") this.state.accounts.push({id:id(),name:f.get("name"),type:f.get("type")||"debit",balance:num(f.get("balance")),includeNetWorth:String(f.get("includeNetWorth")).toLowerCase()!=="no"});
      if(type==="budget") this.state.budgets.push({id:id(),name:f.get("name"),monthly:num(f.get("monthly")),group:f.get("group")||"misc"});
      if(type==="bill") this.state.bills.push({id:id(),name:f.get("name"),amount:num(f.get("amount")),dueDay:num(f.get("dueDay"))||1,category:f.get("category")||"Other",paidMonths:[]});
      if(type==="debt") this.state.debts.push({id:id(),name:f.get("name"),balance:num(f.get("balance")),apr:num(f.get("apr")),minPayment:num(f.get("minPayment")),dueDay:num(f.get("dueDay"))||1,notes:f.get("notes")});
      if(type==="goal") this.state.goals.push({id:id(),name:f.get("name"),target:num(f.get("target")),saved:num(f.get("saved")),monthly:num(f.get("monthly"))});
      if(type==="habit") this.state.habits.push({id:id(),name:f.get("name"),target:f.get("target")||"daily",history:{}});
      dialog.close(); this.save();
    };
    dialog.showModal();
  },

  editBudget(bid){
    const b = this.state.budgets.find(x=>x.id===bid); if(!b) return;
    const v = prompt("New monthly cap", b.monthly); if(v!==null){ b.monthly=num(v); this.save(); }
  },
  editDebt(did){
    const d = this.state.debts.find(x=>x.id===did); if(!d) return;
    const v = prompt("New balance", d.balance); if(v!==null){ d.balance=num(v); this.save(); }
  },
  editGoal(gid){
    const g = this.state.goals.find(x=>x.id===gid); if(!g) return;
    const v = prompt("New target", g.target); if(v!==null){ g.target=num(v); this.save(); }
  },
  addToGoal(gid){
    const g = this.state.goals.find(x=>x.id===gid); if(!g) return;
    const v = prompt(`Add money to ${g.name}`, "10000"); if(v!==null){ g.saved += num(v); this.save(); }
  },
  payDebt(did){
    const d = this.state.debts.find(x=>x.id===did); if(!d) return;
    const v = prompt(`Pay how much toward ${d.name}?`, d.minPayment); if(v===null) return;
    const amount = num(v); d.balance = Math.max(0, d.balance - amount);
    this.state.transactions.unshift({id:id(),type:"debt payment",amount,date:today(),category:d.name,account:this.state.accounts[0]?.name || "",necessary:"yes",note:"Debt payment"});
    this.save();
  },
  adjustAccount(aid,sign){
    const a = this.state.accounts.find(x=>x.id===aid); if(!a) return;
    const v = prompt(`${sign>0?"Add":"Subtract"} amount`, "10000"); if(v!==null){ a.balance += sign*num(v); this.save(); }
  },
  toggleStatus(collection, itemId, field, order){
    const item = this.state[collection].find(x=>x.id===itemId); if(!item) return;
    const i = order.indexOf(item[field]); item[field] = order[(i+1) % order.length]; this.save();
  },
  removeById(collection, itemId){
    if(!confirm("Delete this item? Tiny irreversible human mistake check.")) return;
    this.state[collection] = this.state[collection].filter(x=>x.id!==itemId);
    this.save();
  },

  clearMonthTransactions(){
    if(!confirm("Clear this month’s transactions? Export first unless you enjoy pain.")) return;
    const m=ym();
    this.state.transactions = this.state.transactions.filter(t=>ym(t.date)!==m);
    this.save();
  },

  archiveMonth(){
    const m=ym();
    this.state.archives.unshift({month:m,income:this.monthIncome(m),spent:this.monthSpending(m),safe:this.safeSpend(),txnCount:this.state.transactions.filter(t=>ym(t.date)===m).length,createdAt:new Date().toISOString()});
    this.save();
    alert("Month archived.");
  },

  exportJSON(){
    download(`life-command-center-backup-${today()}.json`, JSON.stringify(this.state,null,2), "application/json");
  },

  csvRows(arr, columns){
    return [columns, ...arr.map(obj => columns.map(c => obj[c] ?? ""))]
      .map(r => r.map(x => `"${String(x).replaceAll('"','""')}"`).join(",")).join("\n");
  },

  exportCSV(kind){
    const map = {
      transactions:["date","type","category","amount","account","necessary","note"],
      body:["date","weight","waist","protein","sleep","steps","caffeine","nicotine","mood"],
      pc:["part","model","price","priority","status","store","notes"],
      music:["artist","title","format","country","condition","status","pricePaid","marketValue","source","notes"],
      notes:["date","tag","note"]
    };
    const data = kind==="body" ? this.state.bodyLogs : kind==="pc" ? this.state.pcParts : kind==="music" ? this.state.music : kind==="notes" ? this.state.notes : this.state.transactions;
    download(`${kind}-${today()}.csv`, this.csvRows(data, map[kind]), "text/csv");
  },

  exportAllCSV(){
    const all = {
      transactions:this.state.transactions,
      paychecks:this.state.paychecks,
      accounts:this.state.accounts,
      budgets:this.state.budgets,
      bills:this.state.bills,
      debts:this.state.debts,
      goals:this.state.goals,
      workouts:this.state.workouts,
      bodyLogs:this.state.bodyLogs,
      pcParts:this.state.pcParts,
      music:this.state.music,
      habits:this.state.habits,
      notes:this.state.notes
    };
    download(`life-command-center-all-${today()}.json`, JSON.stringify(all,null,2), "application/json");
  },

  factoryReset(){
    if(confirm("Factory reset everything? This is the big red button, genius.")){
      localStorage.removeItem(STORE_KEY);
      this.state = defaults();
      this.save();
    }
  },

  handleInstall(){
    window.addEventListener("beforeinstallprompt", e => {
      e.preventDefault();
      this.deferredPrompt = e;
      $("#installBtn").hidden = false;
    });
    $("#installBtn").addEventListener("click", async () => {
      if(!this.deferredPrompt) return;
      this.deferredPrompt.prompt();
      await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      $("#installBtn").hidden = true;
    });
  }
};

window.app = app;
document.addEventListener("DOMContentLoaded", () => app.init());

if("serviceWorker" in navigator){
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
