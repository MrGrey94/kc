# Kitchen Companion
Plan Better. Eat Better. Waste Less. React + Vite + Dexie (IndexedDB), installable PWA, Naira-first.
## Run
    npm install
    npm run dev        # http://localhost:5173
    npm run build      # outputs dist/
## Deploy (Netlify)
Push to GitHub, then Netlify > Add new site > Import from Git. Build command `npm run build`, publish directory `dist`. Deploy, open the URL on your phone, "Add to Home screen".
## How it works
All data lives in your browser's IndexedDB and works offline. Stock is derived from a transaction log. Back up via Settings > Export.
## Not implemented yet
Supabase login/sync (schema ready in supabase/migrations/001_init.sql), drag-and-drop, Cooking Academy, nutrition, water tracker, charts library, photos, local units (derica/congo).
