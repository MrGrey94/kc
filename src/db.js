import Dexie from 'dexie'
export const db = new Dexie('kitchen-companion')
// Every row has a client UUID id + updatedAt, so sync to Supabase can be added without reshaping data.
db.version(1).stores({
  items:'id,name', tx:'id,itemId,at', recipes:'id,name,fav', plan:'id,date,slot',
  shopping:'id,name,done', expenses:'id,date', settings:'key'
})
