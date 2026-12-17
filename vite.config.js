import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {VitePWA} from 'vite-plugin-pwa'
export default defineConfig({plugins:[react(),VitePWA({registerType:'autoUpdate',manifest:{name:'Kitchen Companion',short_name:'Kitchen',description:'Plan Better. Eat Better. Waste Less.',theme_color:'#234B3A',background_color:'#F8F6F0',display:'standalone',icons:[{src:'icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]},includeAssets:['icon.svg']})]})
