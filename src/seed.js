import {db} from './db'
import {uid} from './logic'
const R=(name,cat,slots,servings,time,ing,steps,note='')=>({id:uid(),name,cat,slots,servings,time,fav:false,
  ingredients:ing.map(([name,qty,unit])=>({name,qty,unit})),steps,note:'Starter recipe: adjust quantities to taste. '+note})
export const STARTERS=[
R('Jollof rice','Rice dishes',['Lunch','Dinner'],4,60,[['rice',500,'g'],['tomatoes',400,'g'],['tatashe (red pepper)',150,'g'],['onions',150,'g'],['vegetable oil',100,'ml'],['tomato paste',70,'g'],['seasoning cubes',2,'pcs'],['salt',5,'g']],
 ['Blend tomatoes, pepper and half the onions; boil until the water reduces.','Fry sliced onions and tomato paste in oil for 5-8 minutes.','Add the blended mix and fry until the oil rises.','Add stock/water, cubes and salt. Add washed parboiled rice.','Cover tightly on low heat until the rice is soft.']),
R('Egg sauce','Nigerian sauces',['Breakfast','Dinner'],2,20,[['eggs',4,'pcs'],['tomatoes',200,'g'],['onions',80,'g'],['pepper',30,'g'],['vegetable oil',40,'ml'],['salt',3,'g']],
 ['Chop tomatoes, onions and pepper.','Fry onions in oil, add tomatoes and pepper until soft.','Beat eggs with salt, pour in and stir gently until set.']),
R('White rice and stew','Rice dishes',['Lunch','Dinner'],3,50,[['rice',350,'g'],['tomatoes',400,'g'],['tatashe (red pepper)',100,'g'],['onions',100,'g'],['vegetable oil',100,'ml'],['seasoning cubes',2,'pcs'],['salt',4,'g']],
 ['Boil rice with a little salt until soft, then drain.','Blend and boil tomatoes, pepper and onion until thick.','Fry the paste in hot oil until it darkens, season, and simmer 15 minutes.','Serve over the rice.']),
R('Beans and plantain','Beans dishes',['Lunch','Dinner'],3,90,[['beans',300,'g'],['plantain',3,'pcs'],['palm oil',60,'ml'],['onions',80,'g'],['pepper',30,'g'],['salt',4,'g']],
 ['Pick and wash beans; boil until soft.','Add onions, pepper, salt and palm oil; simmer until thick.','Fry sliced plantain and serve alongside.']),
R('Yam and egg sauce','Yam dishes',['Breakfast'],2,35,[['yam',600,'g'],['eggs',3,'pcs'],['tomatoes',150,'g'],['onions',60,'g'],['vegetable oil',30,'ml'],['salt',4,'g']],
 ['Peel, slice and boil yam with salt until tender.','Make the egg sauce (see Egg sauce).','Serve together.']),
R('Spaghetti stew','Pasta',['Lunch','Dinner'],3,35,[['spaghetti',400,'g'],['tomatoes',300,'g'],['onions',80,'g'],['vegetable oil',60,'ml'],['tomato paste',35,'g'],['seasoning cubes',1,'pcs'],['salt',4,'g']],
 ['Boil spaghetti in salted water until al dente; drain.','Fry onions and paste in oil, add blended tomatoes and cube; cook down.','Toss with the spaghetti.']),
R('Pap and akara','Breakfast',['Breakfast'],2,45,[['pap (ogi)',150,'g'],['beans',200,'g'],['onions',50,'g'],['pepper',20,'g'],['vegetable oil',300,'ml'],['salt',3,'g']],
 ['Soak, peel and blend beans with onion and pepper; whisk until fluffy.','Deep-fry spoonfuls until golden.','Mix pap with cold water, pour in boiling water, stir until it thickens.'],'Frying oil is not fully consumed; reduce if reusing.')
]
export async function seedIfEmpty(){if(await db.recipes.count()===0)await db.recipes.bulkAdd(STARTERS)
  if(!(await db.settings.get('budget')))await db.settings.bulkPut([{key:'budget',value:20000},{key:'name',value:'Chef'}])}
export const STAPLES=[['rice','g',500],['beans','g',300],['tomatoes','g',300],['onions','g',150],['pepper','g',50],['vegetable oil','ml',200],['eggs','pcs',6],['salt','g',50],['seasoning cubes','pcs',4],['yam','g',600],['plantain','pcs',3],['spaghetti','g',400],['tomato paste','g',70],['palm oil','ml',100]]
