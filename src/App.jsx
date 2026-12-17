import React,{useState,useEffect} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {LayoutDashboard,CalendarDays,Refrigerator,ShoppingBasket,BookOpen,BarChart3,Settings as Cog} from 'lucide-react'
import {db} from './db'
import {seedIfEmpty,STAPLES} from './seed'
import {uid,naira,iso,addDays,weekStart,SLOTS,stockMap,status,addTx,shortages,generateShopping,cook,finishTrip,recipeCost,priceMap,autoPlan} from './logic'

const TABS=[['Dashboard',LayoutDashboard],['Planner',CalendarDays],['Kitchen',Refrigerator],['Market',ShoppingBasket],['Recipes',BookOpen],['Reports',BarChart3],['Settings',Cog]]
const useAll=t=>useLiveQuery(()=>db[t].toArray(),[],[])
const useSet=(k,d)=>useLiveQuery(async()=>(await db.settings.get(k))?.value??d,[k],d)
const confirmDo=(m,f)=>window.confirm(m)&&f()

export default function App(){
  const [tab,setTab]=useState('Dashboard');useEffect(()=>{seedIfEmpty()},[])
  const P={Dashboard,Planner,Kitchen,Market,Recipes,Reports,Settings}[tab]
  return <div className="app"><nav className="side"><h1>Kitchen Companion</h1><small>Plan Better. Eat Better. Waste Less.</small>
    {TABS.map(([n,I])=><button key={n} className={'nav '+(tab===n?'on':'')} onClick={()=>setTab(n)}><I size={18}/>{n}</button>)}</nav>
    <main><P go={setTab}/></main>
    <div className="bottom">{TABS.map(([n,I])=><button key={n} className={tab===n?'on':''} onClick={()=>setTab(n)}><I size={18}/>{n}</button>)}</div></div>
}

function Dashboard({go}){
  const items=useAll('items'),tx=useAll('tx'),plan=useAll('plan'),recipes=useAll('recipes'),shop=useAll('shopping'),exp=useAll('expenses')
  const budget=useSet('budget',20000),name=useSet('name','Chef'),ws=weekStart(),m=stockMap(items,tx),today=iso(new Date())
  const rec=Object.fromEntries(recipes.map(r=>[r.id,r])),spent=exp.filter(e=>e.date>=ws&&e.date<addDays(ws,7)).reduce((s,e)=>s+e.amount,0)
  const pct=Math.round(spent/budget*100),low=items.filter(i=>i.min>0&&m[i.id]<=i.min),soon=items.filter(i=>i.expiry&&i.expiry<=addDays(today,3))
  const h=new Date().getHours(),greet=h<12?'Good morning':h<17?'Good afternoon':'Good evening'
  return <><h1>{greet}, {name}!</h1><p className="muted">{new Date().toLocaleDateString('en-NG',{weekday:'long',day:'numeric',month:'long'})} · What are we cooking today?</p>
    <div className="card"><h2>Today</h2>{SLOTS.map(s=>{const p=plan.find(x=>x.date===today&&x.slot===s);return <div className="row sp" key={s}><span><b>{s}</b>: {p?rec[p.recipeId]?.name:<span className="muted">nothing planned</span>}</span>
      {p&&!p.cooked&&<button className="btn sm" onClick={()=>cook(p)}>Mark cooked</button>}{p?.cooked&&<span className="tag">Cooked</span>}</div>})}</div>
    <div className="grid"><div className="card stat"><b>{items.length}</b>Inventory items</div><div className="card stat"><b>{low.length}</b>Low / restock</div>
      <div className="card stat"><b>{shop.filter(s=>!s.done).length}</b>Left to buy</div><div className="card stat"><b>{soon.length}</b>Expiring ≤3 days</div></div>
    <div className="card"><h2>Weekly budget</h2><div className="row sp"><span>{naira(spent)} of {naira(budget)}</span><span>{naira(budget-spent)} left</span></div>
      <div className={'bar '+(pct>=100?'bad':pct>=70?'warn':'')}><i style={{width:Math.min(pct,100)+'%'}}/></div>
      {pct>=70&&<p className="tag warn">{pct>=100?'Budget exceeded':pct>=90?'90% of budget used':'70% of budget used'}</p>}</div>
    {soon.length>0&&<div className="card"><h2>Use soon</h2>{soon.map(i=><div key={i.id}>{i.name} — {i.expiry}</div>)}</div>}
    <div className="row"><button className="btn" onClick={()=>go('Planner')}>Plan the week</button><button className="btn alt" onClick={()=>go('Market')}>Market list</button></div></>
}

function Planner(){
  const recipes=useAll('recipes'),plan=useAll('plan'),items=useAll('items'),[off,setOff]=useState(0),[msg,setMsg]=useState('')
  const ws=addDays(weekStart(),off*7),rec=Object.fromEntries(recipes.map(r=>[r.id,r])),prices=priceMap(items),budget=useSet('budget',20000)
  const wp=plan.filter(p=>p.date>=ws&&p.date<addDays(ws,7)),est=wp.reduce((s,p)=>{const r=rec[p.recipeId];return s+(r?recipeCost(r,prices)*(p.servings||r.servings)/r.servings:0)},0)
  const set=async(date,slot,id)=>{const ex=plan.find(p=>p.date===date&&p.slot===slot);if(ex)await(id?db.plan.update(ex.id,{recipeId:id,cooked:false}):db.plan.delete(ex.id));else if(id){const r=rec[id];await db.plan.add({id:uid(),date,slot,recipeId:id,servings:r.servings,cooked:false})}}
  const copyPrev=async()=>{const prev=plan.filter(p=>p.date>=addDays(ws,-7)&&p.date<ws);for(const p of prev)if(!wp.find(x=>x.date===addDays(p.date,7)&&x.slot===p.slot))await db.plan.add({...p,id:uid(),date:addDays(p.date,7),cooked:false})}
  return <><h1>Meal Planner</h1><div className="row"><button className="btn alt sm" onClick={()=>setOff(off-1)}>←</button><b>Week of {ws}</b><button className="btn alt sm" onClick={()=>setOff(off+1)}>→</button>
    <button className="btn sm" onClick={()=>autoPlan(ws)}>Auto-fill empty slots</button><button className="btn alt sm" onClick={copyPrev}>Copy last week</button>
    <button className="btn sm" onClick={async()=>setMsg(`${await generateShopping(ws)} item(s) added to Market list`)}>Generate shopping list</button>
    <button className="btn alt sm" onClick={()=>confirmDo('Clear this week?',()=>Promise.all(wp.map(p=>db.plan.delete(p.id))))}>Clear week</button></div>
    {msg&&<p className="tag">{msg}</p>}
    <p className={est>budget?'tag bad':'muted'}>Estimated cost (from your recorded prices): {naira(est)} {est>budget&&'— over your weekly budget!'} {est===0&&'· add prices in Kitchen or finish a market trip to get estimates'}</p>
    <div className="week">{Array.from({length:7},(_,d)=>{const date=addDays(ws,d);return <div key={date}><b>{new Date(date+'T00:00').toLocaleDateString('en-NG',{weekday:'short',day:'numeric'})}</b>
      {SLOTS.map(s=>{const p=wp.find(x=>x.date===date&&x.slot===s);return <div className="cell" key={s}><div className="muted">{s}</div>
        <select value={p?.recipeId||''} onChange={e=>set(date,s,e.target.value)}><option value="">—</option>{recipes.filter(r=>r.slots?.includes(s)||p?.recipeId===r.id).map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>
        {p&&<div className="row"><input type="number" min="1" style={{width:56}} value={p.servings} onChange={e=>db.plan.update(p.id,{servings:Math.max(1,+e.target.value)})}/><span className="muted">servings</span>
          {p.cooked?<span className="tag">cooked</span>:<button className="btn sm" onClick={()=>cook(p)}>Cooked</button>}</div>}</div>})}</div>})}</div></>
}

function Kitchen(){
  const items=useAll('items'),tx=useAll('tx'),m=stockMap(items,tx),[f,setF]=useState({name:'',unit:'g',qty:'',min:'',price:'',expiry:'',loc:'Pantry'})
  const add=async e=>{e.preventDefault();if(!f.name.trim()||!(+f.qty>=0)||f.qty==='')return alert('Enter a name and quantity.');const id=uid()
    await db.items.add({id,name:f.name.trim().toLowerCase(),unit:f.unit,min:+f.min||0,price:+f.price||0,expiry:f.expiry,loc:f.loc});await addTx(id,+f.qty,'initial');setF({...f,name:'',qty:'',min:'',price:'',expiry:''})}
  const adjust=async(i,kind)=>{const v=+prompt(`${kind==='set'?'Correct quantity to':kind==='spoil'?'Quantity spoiled':'Quantity used'} (${i.unit})`);if(!(v>=0)||isNaN(v))return
    if(kind==='set')await addTx(i.id,v-m[i.id],'correction');else{await addTx(i.id,-Math.min(v,m[i.id]),kind==='spoil'?'spoilage':'consumed');if(kind==='spoil')await db.expenses.add({id:uid(),date:iso(new Date()),desc:'WASTE: '+i.name,amount:0,waste:true,wasteValue:v*(i.price||0)})}}
  const today=iso(new Date())
  return <><h1>My Kitchen</h1><form className="card row" onSubmit={add}><input placeholder="Item" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/>
    <input type="number" placeholder="Qty" style={{width:80}} value={f.qty} onChange={e=>setF({...f,qty:e.target.value})}/>
    <select value={f.unit} onChange={e=>setF({...f,unit:e.target.value})}>{['g','kg','ml','l','pcs'].map(u=><option key={u}>{u}</option>)}</select>
    <input type="number" placeholder="Min stock" style={{width:90}} value={f.min} onChange={e=>setF({...f,min:e.target.value})}/>
    <input type="number" placeholder="₦ per unit" style={{width:90}} value={f.price} onChange={e=>setF({...f,price:e.target.value})}/>
    <input type="date" value={f.expiry} onChange={e=>setF({...f,expiry:e.target.value})}/>
    <select value={f.loc} onChange={e=>setF({...f,loc:e.target.value})}>{['Pantry','Refrigerator','Freezer','Cabinet','Room temperature'].map(u=><option key={u}>{u}</option>)}</select>
    <button className="btn">Add</button></form>
    {items.length===0&&<div className="card">Your kitchen is empty. <button className="btn sm" onClick={async()=>{for(const [n,u,q] of STAPLES){const id=uid();await db.items.add({id,name:n,unit:u,min:Math.round(q/4),price:0,loc:'Pantry'});await addTx(id,0,'initial')}}}>Add common staples (qty 0)</button></div>}
    <div className="card" style={{overflowX:'auto'}}><table><thead><tr><th>Item</th><th>Qty</th><th>Status</th><th>Expiry</th><th></th></tr></thead><tbody>
      {items.sort((a,b)=>a.name.localeCompare(b.name)).map(i=>{const s=status(m[i.id]||0,i.min),ex=i.expiry&&i.expiry<today
        return <tr key={i.id}><td>{i.name}<div className="muted">{i.loc}</div></td><td>{Math.round((m[i.id]||0)*100)/100} {i.unit}</td>
        <td><span className={'tag '+(s==='In Stock'?'':s==='Running Low'?'warn':'bad')}>{s}</span></td><td>{i.expiry&&<span className={'tag '+(ex?'bad':i.expiry<=addDays(today,3)?'warn':'')}>{ex?'Expired ':''}{i.expiry}</span>}</td>
        <td className="row"><button className="btn alt sm" onClick={()=>adjust(i,'use')}>Use</button><button className="btn alt sm" onClick={()=>adjust(i,'spoil')}>Spoiled</button><button className="btn alt sm" onClick={()=>adjust(i,'set')}>Fix</button>
          <button className="btn alt sm" onClick={()=>confirmDo('Delete '+i.name+'?',()=>db.items.delete(i.id))}>×</button></td></tr>})}</tbody></table></div></>
}

function Market(){
  const shop=useAll('shopping'),[f,setF]=useState({name:'',qty:'',unit:'g'}),done=shop.filter(s=>s.done)
  const est=shop.reduce((s,x)=>s+x.estPrice*x.qty,0),act=done.reduce((s,x)=>s+(+x.actual||0),0)
  const add=async e=>{e.preventDefault();if(!f.name.trim()||!(+f.qty>0))return alert('Enter an item and a quantity above 0.');await db.shopping.add({id:uid(),name:f.name.trim().toLowerCase(),unit:f.unit,qty:+f.qty,estPrice:0,actual:0,done:false,why:'Manual'});setF({name:'',qty:'',unit:f.unit})}
  const share=()=>{const t='Market list:\n'+shop.filter(s=>!s.done).map(s=>`- ${s.name} ${s.qty}${s.unit}`).join('\n');navigator.share?navigator.share({text:t}):window.open('https://wa.me/?text='+encodeURIComponent(t))}
  return <><h1>Market</h1><p className="muted">{done.length}/{shop.length} bought · Estimated {naira(est)} · Actual so far {naira(act)}</p>
    <div className="bar"><i style={{width:(shop.length?done.length/shop.length*100:0)+'%'}}/></div>
    <form className="row" onSubmit={add}><input placeholder="Add item" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/><input type="number" style={{width:80}} placeholder="Qty" value={f.qty} onChange={e=>setF({...f,qty:e.target.value})}/>
      <select value={f.unit} onChange={e=>setF({...f,unit:e.target.value})}>{['g','kg','ml','l','pcs'].map(u=><option key={u}>{u}</option>)}</select><button className="btn">Add</button></form>
    {shop.length===0&&<div className="card">Nothing to buy. Generate a list from the Planner, or add items.</div>}
    {shop.map(s=><div className="card row sp" key={s.id} style={{opacity:s.done?.6:1}}><label className="row"><input type="checkbox" checked={s.done} onChange={e=>db.shopping.update(s.id,{done:e.target.checked})}/>
      <span><b>{s.name}</b> {s.qty}{s.unit}<div className="muted">{s.why}</div></span></label>
      <span className="row"><input type="number" style={{width:100}} placeholder="Paid ₦" value={s.actual||''} onChange={e=>db.shopping.update(s.id,{actual:+e.target.value})}/><button className="btn alt sm" onClick={()=>db.shopping.delete(s.id)}>×</button></span></div>)}
    <div className="row"><button className="btn" disabled={!done.length} onClick={async()=>alert('Trip recorded: '+naira(await finishTrip())+'. Inventory and budget updated.')}>Finish trip ({done.length})</button><button className="btn alt" onClick={share}>Share to WhatsApp</button></div></>
}

function Recipes(){
  const recipes=useAll('recipes'),items=useAll('items'),tx=useAll('tx'),m=stockMap(items,tx),prices=priceMap(items),[q,setQ]=useState(''),[open,setOpen]=useState(null),[sv,setSv]=useState({}),[add,setAdd]=useState(false)
  const have=g=>items.filter(i=>i.name===g.name.toLowerCase()&&i.unit===g.unit).reduce((s,i)=>s+(m[i.id]||0),0)
  const list=recipes.filter(r=>(r.name+r.ingredients.map(g=>g.name).join()).toLowerCase().includes(q.toLowerCase()))
  if(open){const r=recipes.find(x=>x.id===open),n=sv[r.id]||r.servings,k=n/r.servings
    return <><button className="btn alt sm" onClick={()=>setOpen(null)}>← Back</button><h1>{r.name}</h1><p className="muted">{r.cat} · {r.time} min · est. {naira(recipeCost(r,prices)*k)||'—'} {recipeCost(r,prices)===0&&'(no prices yet)'}</p>
      <div className="row">Servings <input type="number" min="1" style={{width:70}} value={n} onChange={e=>setSv({...sv,[r.id]:Math.max(1,+e.target.value)})}/>
        <button className="btn alt sm" onClick={()=>db.recipes.update(r.id,{fav:!r.fav})}>{r.fav?'★ Favourite':'☆ Favourite'}</button><button className="btn alt sm" onClick={()=>confirmDo('Delete recipe?',async()=>{await db.recipes.delete(r.id);setOpen(null)})}>Delete</button></div>
      <div className="card"><h2>Ingredients</h2>{r.ingredients.map(g=>{const need=g.qty*k,h=have(g);return <div key={g.name} className="row sp"><span>{Math.round(need*10)/10}{g.unit} {g.name}</span><span className={'tag '+(h>=need?'':h>0?'warn':'bad')}>{h>=need?'have':h>0?'partial':'missing'}</span></div>})}</div>
      <div className="card"><h2>Steps</h2><ol>{r.steps.map((s,i)=><li key={i}><label><input type="checkbox"/> {s}</label></li>)}</ol><p className="muted">{r.note}</p></div></>}
  const ready=r=>r.ingredients.every(g=>have(g)>=g.qty)
  return <><h1>Recipes</h1><div className="row"><input placeholder="Search name or ingredient" value={q} onChange={e=>setQ(e.target.value)}/><button className="btn" onClick={()=>setAdd(!add)}>New recipe</button></div>
    {add&&<NewRecipe done={()=>setAdd(false)}/>}
    <div className="grid">{list.map(r=><div key={r.id} className="card" style={{cursor:'pointer'}} onClick={()=>setOpen(r.id)}><b>{r.fav?'★ ':''}{r.name}</b><div className="muted">{r.cat} · {r.time} min</div>{ready(r)&&<span className="tag">Ready to cook</span>}</div>)}</div></>
}
function NewRecipe({done}){
  const [f,setF]=useState({name:'',cat:'Rice dishes',servings:2,time:30,ing:'',steps:''})
  const save=async e=>{e.preventDefault();const ingredients=f.ing.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const [qty,unit,...n]=l.split(' ');return {qty:+qty,unit,name:n.join(' ').toLowerCase()}})
    if(!f.name.trim()||!ingredients.length||ingredients.some(g=>!(g.qty>0)||!g.unit||!g.name))return alert('Name required. Ingredients: one per line like "500 g rice".')
    await db.recipes.add({id:uid(),name:f.name,cat:f.cat,slots:SLOTS,servings:+f.servings||1,time:+f.time,fav:false,ingredients,steps:f.steps.split('\n').filter(Boolean),note:''});done()}
  return <form className="card" onSubmit={save}><div className="row"><input placeholder="Recipe name" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/><input type="number" style={{width:80}} value={f.servings} onChange={e=>setF({...f,servings:e.target.value})}/><span className="muted">servings</span></div>
    <textarea rows="4" style={{width:'100%'}} placeholder={'Ingredients, one per line:\n500 g rice\n4 pcs eggs'} value={f.ing} onChange={e=>setF({...f,ing:e.target.value})}/>
    <textarea rows="4" style={{width:'100%'}} placeholder="Steps, one per line" value={f.steps} onChange={e=>setF({...f,steps:e.target.value})}/><button className="btn">Save recipe</button></form>
}

function Reports(){
  const exp=useAll('expenses'),spend=exp.filter(e=>!e.waste),waste=exp.filter(e=>e.waste),plan=useAll('plan'),recipes=useAll('recipes'),rec=Object.fromEntries(recipes.map(r=>[r.id,r.name]))
  const byWeek={};spend.forEach(e=>{const w=weekStart(e.date+'T00:00');byWeek[w]=(byWeek[w]||0)+e.amount});const weeks=Object.entries(byWeek).sort().slice(-8),max=Math.max(1,...weeks.map(w=>w[1]))
  const freq={};plan.filter(p=>p.cooked).forEach(p=>freq[rec[p.recipeId]]=(freq[rec[p.recipeId]]||0)+1)
  return <><h1>Reports</h1><div className="card"><h2>Weekly spending</h2>{weeks.length===0&&<p className="muted">No spending recorded yet. Finish a market trip to see data.</p>}
    {weeks.map(([w,v])=><div key={w} className="row"><span style={{width:90}}>{w}</span><div className="bar" style={{flex:1}}><i style={{width:v/max*100+'%'}}/></div><span>{naira(v)}</span></div>)}
    {weeks.length>0&&<p className="muted">Average per week: {naira(weeks.reduce((s,w)=>s+w[1],0)/weeks.length)}</p>}</div>
    <div className="card"><h2>Most cooked</h2>{Object.entries(freq).sort((a,b)=>b[1]-a[1]).map(([n,c])=><div key={n}>{n} × {c}</div>)||null}{!Object.keys(freq).length&&<p className="muted">Mark meals as cooked to build this.</p>}</div>
    <div className="card"><h2>Food waste</h2><p>{waste.length} record(s), estimated value {naira(waste.reduce((s,w)=>s+(w.wasteValue||0),0))}</p></div></>
}

function Settings(){
  const budget=useSet('budget',20000),name=useSet('name','Chef'),put=(key,value)=>db.settings.put({key,value})
  const exportAll=async()=>{const d={};for(const t of ['items','tx','recipes','plan','shopping','expenses','settings'])d[t]=await db[t].toArray();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));a.download='kitchen-backup-'+iso(new Date())+'.json';a.click()}
  const importAll=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!confirm('Replace all current data with this backup?'))return;for(const t of Object.keys(d)){await db[t].clear();await db[t].bulkPut(d[t])}alert('Imported.')}catch{alert('That file is not a valid backup.')}}
  return <><h1>Settings</h1><div className="card"><div className="row">Display name <input defaultValue={name} onBlur={e=>put('name',e.target.value)}/></div><div className="row">Weekly food budget ₦ <input type="number" defaultValue={budget} onBlur={e=>put('budget',Math.max(0,+e.target.value))}/></div></div>
    <div className="card"><h2>Data</h2><div className="row"><button className="btn" onClick={exportAll}>Export backup</button><label className="btn alt">Import backup<input type="file" accept=".json" hidden onChange={importAll}/></label>
    <button className="btn alt" onClick={()=>confirmDo('Delete ALL your data? This cannot be undone.',async()=>{for(const t of ['items','tx','plan','shopping','expenses'])await db[t].clear();location.reload()})}>Reset my data</button></div></div></>
}
