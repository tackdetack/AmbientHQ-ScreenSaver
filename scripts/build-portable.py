import pathlib,sys,json,re,os
config=json.loads(sys.stdin.read()) if '--config-stdin' in sys.argv else {}
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/'web'
out=Path(config.get('output',(root/'docs'/'index.html' if '--pages' in sys.argv else root/'dist-portable'/'AmbientHQ.html')))
app=(src/'app.js').read_text()
launch=(src/'launch.js').read_text()
# Use hash routes in one exact file, so all windows retain the same file URL.
launch=launch.replace("if(kind==='display')u.searchParams.set('display',String(id));\n  else if(kind==='launcher')u.searchParams.set('launch','1');","const params=new URLSearchParams();if(kind==='display')params.set('display',String(id));\n  else if(kind==='launcher')params.set('launch','1');u.hash=params.toString();")
launch=launch.replace("if(!/^https?:\\/\\//i.test(url))throw new Error('A web address is required.');","if(!/^(https?:\\/\\/|file:\\/\\/)/i.test(url))throw new Error('A file or web address is required.');")
app=app.replace("const KEY='ambienthq.config.v1', CACHE='ambienthq.data.v1'","const KEY='ambienthq.portable.config.v1', CACHE='ambienthq.portable.data.v1'")
app=app.replace("let route=new URLSearchParams(location.search)","let route=new URLSearchParams(location.hash.slice(1)||location.search)")
# Hash route changes need reload to construct the chosen display rather than only jump anchors.
app=app.replace("case'open-launcher':location.href=launcherUrl();break","case'open-launcher':location.href=launcherUrl();break")
app=app.replace("function previewUrl(id,shabbos=false){const u=new URL(location.href);u.search='';if(id)u.searchParams.set('layout',id);if(shabbos)u.searchParams.set('shabbos','1');return u.href}","function previewUrl(id,shabbos=false){const u=new URL(location.href),q=new URLSearchParams();u.search='';if(id)q.set('layout',id);if(shabbos)q.set('shabbos','1');u.hash=q.toString();return u.href}")
app=app.replace("function effectUrl(name){const u=new URL(location.href);u.search='';u.searchParams.set('effect',name);return u.href}","function effectUrl(name){const u=new URL(location.href),q=new URLSearchParams({effect:name});u.search='';u.hash=q.toString();return u.href}")
# A hard nav from launcher to admin via a hash can be fragment-only; intercept real hash changes.
app=app.replace("window.addEventListener('storage',e=>", "window.addEventListener('hashchange',()=>location.reload());\nwindow.addEventListener('storage',e=>")
# Only explicitly routed API data goes to the hosted relay, never local settings or credentials.
transport=r'''
const PORTABLE_RELAY=Object.freeze(__CONFIG__);
const RELAY_STORAGE='ambienthq.portable.relay.v1';
let relayConfig={...PORTABLE_RELAY};
try{const saved=JSON.parse(localStorage.getItem(RELAY_STORAGE));if(saved&&typeof saved.url==='string'&&typeof saved.key==='string')relayConfig=saved}catch{}
function updateRelay(field,value){
 if(field==='url'){value=String(value).trim().replace(/\/$/,'');if(value){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error();value=u.origin}catch{toast('Enter an HTTPS relay origin, without a path.');return}}}
 if(field==='key')value=String(value).trim();
 relayConfig[field]=value;try{localStorage.setItem(RELAY_STORAGE,JSON.stringify(relayConfig))}catch{}relayStatus='Not checked';renderAdmin();
}
async function portableFetch(url,options={}){
 if(!String(url).startsWith('/api/'))return fetch(url,options);
 if(!relayConfig.url||!relayConfig.key)throw new Error('A remote relay is required for this feed. Weather, clocks and effects work independently.');
 if(!/^\/api\/(?:rss\?|sports\/(?:scores|news)\?|health$)/.test(url))throw new Error('This endpoint is not supported in the portable edition.');
 try{
  const result=await fetch(relayConfig.url+url,{...options,mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'X-Ambient-Key':relayConfig.key}});
  if(result.ok||!url.startsWith('/api/rss?'))return result;
  // Direct fetching is a fallback only when the provider permits browser CORS.
  try{const raw=new URL(url,'https://portable.invalid').searchParams.get('url');if(safeFeedUrl(raw)){const direct=await fetch(raw,{...options,mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});if(direct.ok)return direct}}catch{}
  return result
 }catch(error){
  if(url.startsWith('/api/rss?')){try{const raw=new URL(url,'https://portable.invalid').searchParams.get('url');if(safeFeedUrl(raw)){const r=await fetch(raw,{...options,mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});if(r.ok)return r}}catch{}}
  throw new Error('Live data relay unavailable. Check the connection in Settings.')
 }
}
let relayStatus='Not checked';
async function testRelay(){const status=document.getElementById('relay-status');if(status)status.textContent='Checking relay…';try{const r=await portableFetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error('Relay returned HTTP '+r.status);const result=await r.json();if(!result.ok)throw new Error('Unexpected response');relayStatus='Connected. Live news and sports can refresh.'}catch(err){relayStatus=err.message||'Relay unavailable';}if(status)status.textContent=relayStatus;toast(relayStatus)}
'''.replace('__CONFIG__',json.dumps({'url':config.get('relay','').rstrip('/'),'key':config.get('key','')},separators=(',',':')))
app=app.replace("function fetchData(k,url,parser",transport+"\nfunction fetchData(k,url,parser")
app=app.replace("return fetch(url,{cache:'no-store',signal:AbortSignal.timeout(18000)})","return portableFetch(url,{cache:'no-store',signal:AbortSignal.timeout(18000)})")
app=app.replace("if(k==='layout.select')","if(k.startsWith('relay.')){updateRelay(k.slice(6),v);return} if(k==='layout.select')",1)
app=app.replace("case'check-x':checkX();break;","case'check-x':toast('Direct X API is not used in the portable edition. Use public news RSS.');break;case'test-relay':testRelay();break;")
# Convenient default sources and separate news layout. Custom sources remain fully editable.
app=app.replace("version:4,feeds:[]","version:4,feeds:[{id:'starter-global',name:'BBC World News',url:'https://feeds.bbci.co.uk/news/world/rss.xml',scope:'global',enabled:true},{id:'starter-local',name:'Teaneck (Bing News)',url:'https://www.bing.com/news/search?q=Teaneck&format=rss&setmkt=en-US',scope:'local',enabled:true},{id:'starter-bergen',name:'Bergen County (Bing News)',url:'https://www.bing.com/news/search?q=Bergen+County&format=rss&setmkt=en-US',scope:'local',enabled:true}]")
app=app.replace("{id:'ambient',name:'Ambient Clock'", "{id:'news',name:'News & Sports',color:'#131c28',widgets:[widget('rss_global',0,0,6,4),widget('rss_local',6,0,6,4),widget('sports',0,4,6,4),widget('xsearch',6,4,6,4)]},\n {id:'ambient',name:'Ambient Clock'")
app=app.replace("id:'secondary',name:'Secondary Monitor',layout:'ambient'","id:'secondary',name:'Secondary Monitor',layout:'news'")
app=app.replace("Ambient dashboard v2.0","Portable edition v2.0")
app=app.replace("Download launcher shortcut","Download launcher shortcut")
app=app.replace("No software to install. Save a desktop shortcut for each monitor, or open the launcher to start your displays from one page.","This is a standalone file. Start each display from the launcher or save a shortcut to this same HTML file.")
app=app.replace("Save the shortcut to your Windows desktop. Double-click it with Chrome set as your default browser, drag it to the intended monitor, and press F11 or select Fullscreen. Your settings sync across windows in the same Chrome profile. Internet access is only needed for the site and live data.","Keep this HTML file in a permanent folder and double-click it to open in Chrome. Open each monitor from the launcher, then move it and use F11. Windows opened from the same file share saved settings where Chrome permits local storage. Export a backup in Settings before moving or replacing the file.")
app=app.replace("Display configuration stays in this Chrome profile. No local server or installation is required.","Portable HTML · No local server or installation required. Internet is needed only for live feeds and external media.")
app=app.replace("Your layouts are stored locally in this browser profile. Open windows share the configuration. Other browsers and devices require importing the configuration. Weather and Hebcal are requested from their providers. Public RSS requests use this Site’s server relay.","Your settings are saved in Chrome’s local storage for this HTML file. Moving or renaming the file may change that storage. Export a backup before moving or updating it. Weather and Hebcal are fetched directly; news and sports use the dedicated relay. No hosted dashboard account is needed.")
# Exact settings paragraph may differ by earlier version; replace explicitly below too.
app=app.replace("Set your location, data preferences, and manage your dashboard configuration.","Set your location, display preferences and backup your portable dashboard.")
app=app.replace("<h2>Keyword monitoring</h2>","<h2>Live data connection</h2><p class=\"muted\">Set a compatible HTTPS relay and access key for public news and sports. Keys are stored separately from configuration exports. Do not publish an HTML file containing an embedded private key.</p>'+field('Relay origin','relay.url',relayConfig.url,'url')+field('Relay access key','relay.key',relayConfig.key,'password','autocomplete=off')+'<p class=\"caption\" id=\"relay-status\">'+esc(relayStatus)+'</p>'+btn('Test live data connection','test-relay','small')+'<div class=\"line\"></div><h2>Keyword monitoring</h2>")
app=app.replace("The application", "The portable application")
# Sharing fallback: Chrome typically has per-file storage. Polling supplements storage events for same-file windows.
app=app.replace("try{if(!localStorage.getItem(KEY))save()}catch{}","try{if(!localStorage.getItem(KEY))save()}catch{}\nlet observedConfig='';try{observedConfig=localStorage.getItem(KEY)||''}catch{}\nsetInterval(()=>{try{let raw=localStorage.getItem(KEY)||'';if(!raw||raw===observedConfig)return;observedConfig=raw;if(raw===JSON.stringify(state))return;let next=JSON.parse(raw);if(!validConfig(next))return;state=read();history.clear();if(!state.layouts.some(l=>l.id===selectedLayout)){selectedLayout=state.layouts[0].id;selectedWidget=null}if(isDisplay)renderDisplay();else if(isLauncher)renderLauncher();else if(dialog.hidden)renderAdmin()}catch{}},2000);")
# Use bounded latest fetched results, and allow direct CORS-enabled RSS if a feed is accessible.
app=app.replace("if(!relayConfig.url||!relayConfig.key)throw new Error('A remote relay is required for this feed. Weather, clocks and effects work independently.');","if(!relayConfig.url||!relayConfig.key){if(String(url).startsWith('/api/rss?')){const raw=new URL(url,'https://portable.invalid').searchParams.get('url');if(safeFeedUrl(raw))return fetch(raw,{...options,mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'})}throw new Error('The remote data relay is not configured. Weather, clocks and effects work independently.');}")
# Add a clear health and import affordance on landing.
app=app.replace("btn('Admin shortcut','download-admin-shortcut','small')+'</div></div><div class=\"display-list\">'","btn('Admin shortcut','download-admin-shortcut','small')+btn('Test live data','test-relay','small')+'</div></div><div class=\"display-list\">'")
# Limit cached storage to protect configuration from browser quota. More data stays in-memory.
app=app.replace("try{localStorage.setItem(CACHE,JSON.stringify(external))}catch{}","try{let ordered=Object.entries(external).sort((a,b)=>(b[1].at||0)-(a[1].at||0));let retained={},bytes=0;for(let [key,value] of ordered){let size=JSON.stringify(value).length;if(bytes+size>1800000)continue;retained[key]=value;bytes+=size}localStorage.setItem(CACHE,JSON.stringify(retained))}catch{}")
# Prevent duplicate script closing sequences in embedded JavaScript source.
def script(s):
    return '<script>\n'+re.sub(r'</script',r'<\\/script',s,flags=re.I)+'\n</script>'
def css(s):
    return '<style>\n'+s.replace('</style','<\\/style')+'\n</style>'
html='<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#10131a"><title>AmbientHQ Portable</title>'+css((src/'style.css').read_text())+'</head><body><div id="app"></div><div id="toast" role="status"></div><div id="dialog" hidden></div>'+''.join(script(s) for s in [(src/'effects.js').read_text(),(src/'x-groups.js').read_text(),(src/'rss-groups.js').read_text(),launch,(src/'display-engine.js').read_text(),app])+'</body></html>'
out.parent.mkdir(parents=True,exist_ok=True)
os.umask(0o077)
out.write_text(html)
# Validate JS without printing credential or source.
import tempfile,subprocess
with tempfile.TemporaryDirectory() as directory:
    for name,code in [('app.js',app),('launch.js',launch)]:
        file=Path(directory)/name
        file.write_text(code)
        subprocess.run(['node','--check',str(file)],check=True,capture_output=True)
print('Portable HTML generated:',out.name, len(html.encode('utf-8')),'bytes')
