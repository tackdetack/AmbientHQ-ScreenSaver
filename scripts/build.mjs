import fs from 'node:fs/promises';
import path from 'node:path';
const files={'index.html':'text/html; charset=utf-8','style.css':'text/css; charset=utf-8','app.js':'text/javascript; charset=utf-8','effects.js':'text/javascript; charset=utf-8','x-groups.js':'text/javascript; charset=utf-8','rss-groups.js':'text/javascript; charset=utf-8','launch.js':'text/javascript; charset=utf-8','display-engine.js':'text/javascript; charset=utf-8'};
const assets={};for (const [file,type] of Object.entries(files))assets['/'+file]={type,body:await fs.readFile(path.join('web',file),'utf8')};
const source='const ASSETS='+JSON.stringify(assets)+';\n'+await fs.readFile('worker/handler.js','utf8');
await fs.rm('dist',{recursive:true,force:true});await fs.mkdir('dist/server',{recursive:true});await fs.mkdir('dist/.openai',{recursive:true});await fs.writeFile('dist/server/index.js',source);try{await fs.copyFile('.openai/hosting.json','dist/.openai/hosting.json')}catch(error){if(error.code!=='ENOENT')throw error}console.log('Built server-backed AmbientHQ');
