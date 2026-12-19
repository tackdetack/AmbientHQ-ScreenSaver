// Same-origin services: public RSS retrieval and authenticated X recent search.
const rssCache = new Map(), xCache = new Map(), sportsCache=new Map(), blueskyCache=new Map(), inflight = new Map();
const SPORTS={nfl:['football','nfl','NFL'],nba:['basketball','nba','NBA'],mlb:['baseball','mlb','MLB'],nhl:['hockey','nhl','NHL'],wnba:['basketball','wnba','WNBA'],ncaaf:['football','college-football','NCAA Football'],ncaam:['basketball','mens-college-basketball','NCAA Men’s Basketball'],ncaaw:['basketball','womens-college-basketball','NCAA Women’s Basketball'],mls:['soccer','usa.1','MLS'],epl:['soccer','eng.1','Premier League'],ucl:['soccer','uefa.champions','Champions League']};
const reply = (value, status=200) => new Response(JSON.stringify(value), {status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
function remember(cache,key,value,ms){if(cache.size>=64)cache.delete(cache.keys().next().value);cache.set(key,{value,until:Date.now()+ms})}
function readCache(cache,key){const hit=cache.get(key);if(!hit)return null;if(hit.until<Date.now()){cache.delete(key);return null}return hit.value}
async function once(key,fn){if(inflight.has(key))return inflight.get(key);const p=Promise.resolve().then(fn).finally(()=>inflight.delete(key));inflight.set(key,p);return p}
function publicFeedUrl(raw){
 if(!raw||String(raw).length>2048)throw Error('Enter a public RSS feed URL.');
 let u;try{u=new URL(raw)}catch{throw Error('Invalid feed URL.')}
 let h=u.hostname.toLowerCase().replace(/\.$/,'');
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||!h.includes('.')||/^\d+(?:\.\d+)*$/.test(h)||h.includes(':')||h.includes('[')||/(^|\.)(localhost|local|internal|lan|home|intranet|test|invalid|onion)$/.test(h)||/(^|\.)(chatgpt\.site|chatgpt-team\.site|oaiusercontent\.com)$/.test(h))throw Error('Only public web feed URLs are supported.');
 u.hash='';return u;
}
async function boundedText(response,max=1600000){let length=+response.headers.get('content-length');if(length>max)throw Error('The feed is too large (limit 1.6 MB).');if(!response.body)return '';let reader=response.body.getReader(),decoder=new TextDecoder(),result='',size=0;try{while(true){let {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('The feed is too large (limit 1.6 MB).')}result+=decoder.decode(value,{stream:true})}return result+decoder.decode()}finally{reader.releaseLock()}}
async function retrieveRss(raw){
 let u=publicFeedUrl(raw),key=u.href,cache=readCache(rssCache,key);if(cache)return cache;
 return once('rss:'+key,async()=>{
 let response;
 for(let n=0;n<5;n++){response=await fetch(u.href,{redirect:'manual',headers:{'Accept':'application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, application/json, */*;q=0.5','User-Agent':'AmbientHQ/1.2 RSS Reader'},signal:AbortSignal.timeout(12000)});
 if([301,302,303,307,308].includes(response.status)){let location=response.headers.get('location');if(!location||n===4)throw Error('Too many feed redirects.');await response.body?.cancel();u=publicFeedUrl(new URL(location,u).href);continue}break}
 if(!response||!response.ok)throw Error('Feed provider returned HTTP '+(response?.status||'error')+'.');
 const text=await boundedText(response),trim=text.trim();let kind='xml';
 if(trim.startsWith('{')){let j;try{j=JSON.parse(trim)}catch{throw Error('The provider did not return a valid feed.')}if(!Array.isArray(j.items)||!String(j.version||'').includes('jsonfeed'))throw Error('The provider did not return a valid JSON Feed.');kind='json'}
 else if(!/<(?:rss|feed|rdf:RDF)\b/i.test(trim.slice(0,12000)))throw Error('The URL returned a webpage or an unsupported feed format.');
 const result={text,kind};remember(rssCache,key,result,300000);return result;
 });
}
async function xSearch(query,env){
 if(!env.X_BEARER_TOKEN)return reply({error:'X API is not configured. Set the Site secret X_BEARER_TOKEN.'},503);
 query=query.trim();if(!query||query.length>512)return reply({error:'Enter an X search query of 1 to 512 characters.'},400);
 let hit=readCache(xCache,query);if(hit)return reply(hit);
 const result=await once('x:'+query,async()=>{
 const params=new URLSearchParams({query,max_results:'10','tweet.fields':'created_at,author_id','expansions':'author_id','user.fields':'username,name'});
 const response=await fetch('https://api.x.com/2/tweets/search/recent?'+params,{headers:{Authorization:'Bearer '+env.X_BEARER_TOKEN,Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 if(!response.ok){let msg=response.status===401?'X API rejected the bearer token.':response.status===403?'X API access does not permit recent-post search.':response.status===429?'X API rate limit reached. Try again later.':response.status===402?'X API access or usage credits are required.':'X API search returned HTTP '+response.status+'.';return {payload:{error:msg},status:response.status>=400&&response.status<600?response.status:502}}
 const data=await response.json(),users=new Map((data.includes?.users||[]).map(u=>[u.id,u]));
 let posts=(data.data||[]).slice(0,10).map(t=>{let u=users.get(t.author_id),username=u?.username||'';return{id:t.id,text:String(t.text||'').slice(0,1200),username,name:u?.name||'',createdAt:t.created_at||'',url:'https://x.com/'+(username||'i/web')+'/status/'+t.id}});
 let value={posts,checkedAt:new Date().toISOString()};remember(xCache,query,value,900000);return {payload:value,status:200};
 });return reply(result.payload,result.status);
}
async function blueskySearch(query,language){query=String(query||'').trim();if(!query||query.length>512)return reply({error:'Enter a search query of 1 to 512 characters.'},400);let params=new URLSearchParams({q:query,sort:'latest',limit:'25'});if(/^[a-z]{2,3}$/.test(language||''))params.set('lang',language);let key=params.toString(),hit=readCache(blueskyCache,key);if(hit)return reply(hit);let value=await once('bsky:'+key,async()=>{let r=await fetch('https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?'+params,{headers:{accept:'application/json'},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Bluesky search returned HTTP '+r.status+'.');let j=JSON.parse(await boundedText(r)),posts=(j.posts||[]).slice(0,25).map(x=>({id:x.uri,username:x.author?.handle||'',name:x.author?.displayName||'',text:String(x.record?.text||'').slice(0,1200),createdAt:x.record?.createdAt||x.indexedAt||'',url:'https://bsky.app/profile/'+encodeURIComponent(x.author?.handle||x.author?.did||'')+'/post/'+encodeURIComponent(String(x.uri||'').split('/').pop()),sourceKind:'bluesky'})).filter(x=>x.id&&x.text);let v={posts,provider:'Bluesky',checkedAt:new Date().toISOString()};remember(blueskyCache,key,v,900000);return v});return reply(value)}
function dayString(d){return d.toISOString().slice(0,10).replaceAll('-','')}
function team(c){let t=c?.team||{};return {id:String(t.id||''),name:String(t.displayName||t.name||''),abbr:String(t.abbreviation||t.shortDisplayName||t.name||''),score:c?.score==null?'':String(c.score),logo:t.logo||t.logos?.[0]?.href||'',winner:!!c?.winner}}
function eventRow(ev,league){let comp=ev.competitions?.[0],cs=comp?.competitors||[],away=cs.find(x=>x.homeAway==='away')||cs[0],home=cs.find(x=>x.homeAway==='home')||cs[1];if(!away||!home)return null;let st=ev.status?.type||comp?.status?.type||{},period=ev.status?.displayClock;return {id:league+':'+String(ev.id),league,date:String(ev.date||''),state:st.state||'pre',status:String(st.shortDetail||st.detail||st.description||''),statusName:String(st.name||''),away:team(away),home:team(home),venue:comp?.venue?.fullName||'',link:ev.links?.find(x=>x.rel?.includes('summary'))?.href||ev.links?.[0]?.href||''}}
async function sportsScores(url){let league=url.searchParams.get('league'),config=SPORTS[league];if(!Object.hasOwn(SPORTS,league))return reply({error:'Unknown sports league.'},400);let raw=url.searchParams.get('date')||new Date().toISOString().slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))return reply({error:'Invalid date.'},400);let start=new Date(raw+'T12:00:00Z'),end=new Date(start);if(!Number.isFinite(+start))return reply({error:'Invalid date.'},400);let days=clamp(Math.round(+url.searchParams.get('days')||3),1,7);start.setUTCDate(start.getUTCDate()-1);end.setUTCDate(end.getUTCDate()+days);let range=dayString(start)+'-'+dayString(end),key='scores:'+league+':'+range,hit=readCache(sportsCache,key);if(hit)return reply(hit);let value=await once('sports:'+key,async()=>{let base='https://site.api.espn.com/apis/site/v2/sports/'+config[0]+'/'+config[1]+'/scoreboard',opts=()=>({headers:{accept:'application/json'},signal:AbortSignal.timeout(12000)});let r=await fetch(base+'?dates='+range+'&limit=150',opts()),fallback=false;if(!r.ok){r=await fetch(base+'?dates='+raw.replaceAll('-',''),opts());fallback=true}if(!r.ok){r=await fetch(base,opts());fallback=true}if(!r.ok)throw Error(config[2]+' scoreboard returned HTTP '+r.status+'.');let j=await r.json(),games=(j.events||[]).map(e=>eventRow(e,league)).filter(Boolean);let v={league,label:config[2],games,limitedRange:fallback,checkedAt:new Date().toISOString(),provider:'ESPN'};remember(sportsCache,key,v,45000);return v});return reply(value)}
async function sportsNews(url){let league=url.searchParams.get('league');if(!Object.hasOwn(SPORTS,league))return reply({error:'Unknown sports league.'},400);let config=SPORTS[league],key='news:'+league,hit=readCache(sportsCache,key);if(hit)return reply(hit);let value=await once('sports:'+key,async()=>{let r=await fetch('https://site.api.espn.com/apis/site/v2/sports/'+config[0]+'/'+config[1]+'/news?limit=15',{headers:{accept:'application/json'},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(config[2]+' news returned HTTP '+r.status+'.');let data=await r.json(),articles=(data.articles||[]).slice(0,15).map(x=>({league,title:String(x.headline||x.title||'Untitled'),published:x.published||x.lastModified||'',url:x.links?.web?.href||x.links?.mobile?.href||'',description:String(x.description||'').slice(0,300)}));let v={league,label:config[2],articles,provider:'ESPN',checkedAt:new Date().toISOString()};remember(sportsCache,key,v,300000);return v});return reply(value)}
export default {
 async fetch(request,env={}){
  const url=new URL(request.url),path=url.pathname;
  if(path.startsWith('/api/')){
   if(request.method!=='GET')return reply({error:'Method not allowed.'},405);
   // The private Site gateway supplies this ID after access is checked.
   if(!request.headers.get('oai-authenticated-user-id'))return reply({error:'Sign in to AmbientHQ to use data services.'},401);
   if(path==='/api/x/status')return reply({configured:!!env.X_BEARER_TOKEN});
   try{
    if(path==='/api/rss'){let f=await retrieveRss(url.searchParams.get('url'));return new Response(f.text,{headers:{'content-type':f.kind==='json'?'application/feed+json; charset=utf-8':'application/xml; charset=utf-8','cache-control':'private, max-age=60','x-content-type-options':'nosniff'}})}
    if(path==='/api/bluesky/search')return await blueskySearch(url.searchParams.get('query'),url.searchParams.get('lang'));
    if(path==='/api/x/search')return await xSearch(url.searchParams.get('query')||'',env);
    if(path==='/api/sports/scores')return await sportsScores(url);
    if(path==='/api/sports/news')return await sportsNews(url);
    return reply({error:'Unknown data endpoint.'},404);
   }catch(e){let msg=e?.name==='TimeoutError'?'The data provider timed out.':e?.message||'Data provider is unavailable.';return reply({error:msg},502)}
  }
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
  const asset=ASSETS[path==='/'?'/index.html':path];if(!asset)return new Response('Not found',{status:404});
  return new Response(request.method==='HEAD'?null:asset.body,{headers:{'content-type':asset.type,'cache-control':'no-cache','x-content-type-options':'nosniff'}});
 }
};
