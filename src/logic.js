import {db} from './db'
export const uid=()=>crypto.randomUUID()
export const naira=n=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0}).format(n||0)
export const iso=d=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`}
export const addDays=(s,n)=>{const d=new Date(s+'T00:00');d.setDate(d.getDate()+n);return iso(d)}
export const weekStart=(d=new Date())=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return iso(x)}
export const SLOTS=['Breakfast','Lunch','Dinner']
const key=(n,u)=>n.trim().toLowerCase()+'|'+u
export const stockMap=(items,tx)=>{const m={};items.forEach(i=>m[i.id]=0);tx.forEach(t=>{m[t.itemId]=(m[t.itemId]||0)+t.delta});return m}
export const status=(q,min)=>q<=0?'Out of Stock':q<=min*0.5?'Restock Required':q<=min?'Running Low':'In Stock'
export const addTx=(itemId,delta,reason)=>db.tx.add({id:uid(),itemId,delta,reason,at:Date.now()})
const scale=(r,servings)=>r.ingredients.map(g=>({...g,qty:g.qty*servings/r.servings}))
// Stock by ingredient name+unit
async function stockByKey(){const items=await db.items.toArray(),tx=await db.tx.toArray(),m=stockMap(items,tx),o={};items.forEach(i=>o[key(i.name,i.unit)]=(o[key(i.name,i.unit)]||0)+m[i.id]);return {o,items,m}}
// Needs for uncooked planned meals in a week, minus stock. Stock is shared across meals so nothing is double-counted.
export async function shortages(ws){
  const plans=(await db.plan.toArray()).filter(p=>p.date>=ws&&p.date<addDays(ws,7)&&!p.cooked)
  const recipes=Object.fromEntries((await db.recipes.toArray()).map(r=>[r.id,r]))
  const need={};plans.forEach(p=>{const r=recipes[p.recipeId];if(r)scale(r,p.servings||r.servings).forEach(g=>{const k=key(g.name,g.unit);need[k]=need[k]||{name:g.name,unit:g.unit,qty:0};need[k].qty+=g.qty})})
  const {o,items,m}=await stockByKey();const out=[]
  Object.entries(need).forEach(([k,n])=>{const miss=n.qty-(o[k]||0);if(miss>0)out.push({name:n.name,unit:n.unit,qty:Math.ceil(miss),why:'Meal plan'})})
  items.forEach(i=>{if(m[i.id]<=i.min&&i.min>0&&!out.find(x=>key(x.name,x.unit)===key(i.name,i.unit)))out.push({name:i.name,unit:i.unit,qty:Math.ceil(i.min*2-m[i.id]),why:'Low stock'})})
  return out
}
export async function generateShopping(ws){
  const list=await shortages(ws),cur=await db.shopping.toArray(),price=Object.fromEntries((await db.items.toArray()).map(i=>[key(i.name,i.unit),i.price||0]));let added=0
  for(const s of list){const ex=cur.find(c=>!c.done&&key(c.name,c.unit)===key(s.name,s.unit))
    if(ex)await db.shopping.update(ex.id,{qty:s.qty});else{await db.shopping.add({id:uid(),...s,estPrice:price[key(s.name,s.unit)]||0,actual:0,done:false});added++}}
  return added
}
export async function cook(p){
  const r=await db.recipes.get(p.recipeId);const items=await db.items.toArray(),tx=await db.tx.toArray(),m=stockMap(items,tx)
  for(const g of scale(r,p.servings||r.servings)){const it=items.find(i=>key(i.name,i.unit)===key(g.name,g.unit));if(it){const use=Math.min(g.qty,Math.max(m[it.id],0));if(use>0)await addTx(it.id,-use,'cooked: '+r.name)}}
  await db.plan.update(p.id,{cooked:true})
}
export async function finishTrip(){
  const done=(await db.shopping.toArray()).filter(s=>s.done);if(!done.length)return 0
  const items=await db.items.toArray();let total=0
  for(const s of done){let it=items.find(i=>key(i.name,i.unit)===key(s.name,s.unit))
    if(!it){it={id:uid(),name:s.name,unit:s.unit,min:0,price:0};await db.items.add(it);items.push(it)}
    await addTx(it.id,s.qty,'purchase');if(s.actual)await db.items.update(it.id,{price:s.actual/s.qty});total+=Number(s.actual)||0;await db.shopping.delete(s.id)}
  await db.expenses.add({id:uid(),date:iso(new Date()),desc:`Market trip (${done.length} items)`,amount:total});return total
}
export const recipeCost=(r,prices)=>r.ingredients.reduce((s,g)=>s+(prices[key(g.name,g.unit)]||0)*g.qty,0)
export const priceMap=items=>Object.fromEntries(items.map(i=>[key(i.name,i.unit),i.price||0]))
// Auto planner: score recipes by stock coverage, penalise repeats; fills empty slots only.
export async function autoPlan(ws){
  const recipes=await db.recipes.toArray();if(!recipes.length)return
  const {o}=await stockByKey();const plans=await db.plan.toArray();const used={}
  plans.filter(p=>p.date>=ws&&p.date<addDays(ws,7)).forEach(p=>used[p.recipeId]=(used[p.recipeId]||0)+1)
  const cover=r=>r.ingredients.filter(g=>(o[key(g.name,g.unit)]||0)>=g.qty).length/r.ingredients.length
  for(let d=0;d<7;d++)for(const slot of SLOTS){const date=addDays(ws,d)
    if(plans.find(p=>p.date===date&&p.slot===slot))continue
    const pool=recipes.filter(r=>(r.slots||SLOTS).includes(slot));if(!pool.length)continue
    const best=pool.map(r=>({r,s:cover(r)*2-(used[r.id]||0)*1.5+(r.fav?0.5:0)+Math.random()*0.3})).sort((a,b)=>b.s-a.s)[0].r
    used[best.id]=(used[best.id]||0)+1;await db.plan.add({id:uid(),date,slot,recipeId:best.id,servings:best.servings,cooked:false})}
}
