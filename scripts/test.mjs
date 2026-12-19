import assert from 'node:assert/strict';
import {test} from 'node:test';
import worker from '../dist/server/index.js';
const request=(path,auth=true)=>new Request('https://ambienthq.test'+path,{headers:auth?{'oai-authenticated-user-id':'test-user'}:{}});
test('serves the application',async()=>{let r=await worker.fetch(request('/'),{});assert.equal(r.status,200);assert.match(await r.text(),/AmbientHQ/);for(let path of ['/app.js','/effects.js','/style.css'])assert.equal((await worker.fetch(request(path),{})).status,200)});
test('private API requires a signed-in visitor',async()=>{assert.equal((await worker.fetch(request('/api/x/status',false),{})).status,401)});
test('rejects private, credential-bearing and invalid feed URLs',async()=>{for(let url of ['http://127.0.0.1/a','https://user:password@example.org/rss','http://metadata.google.internal/feed','https://x.chatgpt.site/rss','file:///etc/passwd','http://[::1]/feed'])assert.equal((await worker.fetch(request('/api/rss?url='+encodeURIComponent(url)),{})).status,502)});
test('retrieves and caches RSS and follows a public redirect',async()=>{let real=globalThis.fetch,calls=0;globalThis.fetch=async url=>{calls++;if(url==='https://example.org/rss')return new Response(null,{status:302,headers:{Location:'https://example.org/rss.xml'}});return new Response('<?xml version="1.0"?><rss version="2.0"><channel><title>Test</title><item><title>Example</title></item></channel></rss>',{headers:{'content-type':'application/rss+xml'}})};try{let a=await worker.fetch(request('/api/rss?url='+encodeURIComponent('https://example.org/rss')),{});assert.equal(a.status,200);assert.match(await a.text(),/<rss/);let b=await worker.fetch(request('/api/rss?url='+encodeURIComponent('https://example.org/rss')),{});assert.equal(b.status,200);assert.equal(calls,2)}finally{globalThis.fetch=real}});
test('requires token for X lookup and never discloses it',async()=>{let r=await worker.fetch(request('/api/x/search?query=Teaneck'),{});assert.equal(r.status,503);assert.match((await r.json()).error,/X_BEARER_TOKEN/);let z=await worker.fetch(request('/api/x/status'),{X_BEARER_TOKEN:'test-token'});assert.deepEqual(await z.json(),{configured:true})});
test('normalizes X public search results with user expansion',async()=>{let real=globalThis.fetch;globalThis.fetch=async (url,opts)=>{assert.match(url,/https:\/\/api\.x\.com\/2\/tweets\/search\/recent/);assert.equal(opts.headers.Authorization,'Bearer test-token');return new Response(JSON.stringify({data:[{id:'111',text:'Test public post',author_id:'22',created_at:'2026-12-18T00:00:00Z'}],includes:{users:[{id:'22',username:'sample',name:'Sample'}]}}))};try{let r=await worker.fetch(request('/api/x/search?query=Test'),{X_BEARER_TOKEN:'test-token'});assert.equal(r.status,200);let j=await r.json();assert.equal(j.posts[0].username,'sample');assert.equal(j.posts[0].url,'https://x.com/sample/status/111');assert.equal(j.posts[0].text,'Test public post')}finally{globalThis.fetch=real}});
import '../web/x-groups.js';
const groupTools=globalThis.XKeywordGroups;
test('recommended presets are enabled, all 13 groups remain editable',()=>{
 const groups=groupTools.defaults();assert.equal(groups.length,13);assert.equal(new Set(groups.map(g=>g.id)).size,13);assert.equal(groups.filter(g=>g.enabled).length,4);assert(groups.every(g=>g.provider==='news'&&groupTools.buildQuery(g).length<=512&&g.query));
});
test('only enabled or explicitly tested groups are queried, no API providers',()=>{
 const groups=groupTools.defaults().map(g=>({...g,enabled:false,provider:'api'}));groups[0].enabled=true;groups[2].enabled=true;
 const specs=groupTools.specs({sourceMode:'groups'},groups);assert.deepEqual([...new Set(specs.map(x=>x.id))],['bergen-security','global-jewish']);assert(specs.every(x=>x.provider==='news'&&x.feedUrl.startsWith('https://')));
 const selected=groupTools.specs({sourceMode:'selected',groupIds:[groups[1].id,groups[2].id]},groups);assert(selected.every(x=>x.id==='global-jewish'));assert(selected.length>1);
 const test=groupTools.specs({sourceMode:'selected',groupIds:[groups[1].id],testGroup:groups[1].id},groups);assert(test.length>1&&test.every(x=>x.id===groups[1].id));
 assert(groupTools.specs({query:'Teaneck'},groups).every(x=>x.query==='Teaneck'));
});
test('combines group and provider results with headline deduplication and timestamps',()=>{
 const groups=groupTools.defaults().slice(0,2).map(g=>({...g,enabled:true})),specs=groupTools.specs({sourceMode:'groups'},groups);
 const a=specs.find(x=>x.id===groups[0].id),b=specs.find(x=>x.id===groups[1].id),data=new Map([[a.key,{items:[{title:'Example local security headline',link:'https://example.org/a',date:'2026-12-17T10:00:00Z'},{title:'New community bulletin',link:'https://example.org/b',date:'2026-12-18T10:00:00Z'}]}],[b.key,{items:[{title:'Example local security headline - Publisher',link:'https://example.net/story',date:'2026-12-17T10:00:00Z'}]}]]);
 const m=groupTools.merge(specs,key=>data.get(key));assert.equal(m.loaded,2);assert.equal(m.posts.length,2);assert.equal(m.posts[0].text,'New community bulletin');assert.equal(m.posts[1].groups.length,2);
});
test('custom public RSS remains supported and identifies X status posts from supplied feeds',()=>{
 const groups=groupTools.defaults().map(g=>({...g,enabled:false}));groups[0].enabled=true;groups[0].provider='rss';groups[0].feedUrl='https://example.org/x.xml';
 const specs=groupTools.specs({sourceMode:'groups'},groups);assert.equal(specs.length,1);assert.equal(specs[0].provider,'rss');assert.equal(specs[0].feedUrl,groups[0].feedUrl);
 const m=groupTools.merge(specs,()=>({items:[{link:'https://x.com/sample/status/111',title:'Alert',summary:'Test alert',date:'2026-12-18T10:00:00Z'}]}));assert.equal(m.posts.length,1);assert.equal(m.posts[0].id,'111');
});
test('normalizes sports scoreboards and news without an API key',async()=>{
 let orig=globalThis.fetch;
 globalThis.fetch=async url=>{
  assert.match(String(url),/^https:\/\/site\.api\.espn\.com\/apis\/site\/v2\/sports\/basketball\/nba\//);
  if(String(url).includes('/scoreboard?'))return Response.json({events:[{id:'500',date:'2026-12-18T20:00:00Z',status:{type:{state:'in',shortDetail:'Q4 4:01',name:'STATUS_IN_PROGRESS'}},competitions:[{competitors:[{homeAway:'home',score:'99',team:{id:'1',displayName:'New York Knicks',abbreviation:'NYK'}},{homeAway:'away',score:'94',team:{id:'2',displayName:'Brooklyn Nets',abbreviation:'BKN'}}]}]}]});
  return Response.json({articles:[{headline:'Example headline',published:'2026-12-18T00:00:00Z',links:{web:{href:'https://www.espn.com/example'}}}]});
 };
 try{
  const scores=await worker.fetch(request('/api/sports/scores?league=nba&date=2026-12-18&days=2'),{});assert.equal(scores.status,200);let game=(await scores.json()).games[0];assert.equal(game.home.abbr,'NYK');assert.equal(game.away.score,'94');assert.equal(game.state,'in');
  const news=await worker.fetch(request('/api/sports/news?league=nba'),{});assert.equal(news.status,200);assert.equal((await news.json()).articles[0].title,'Example headline');
  assert.equal((await worker.fetch(request('/api/sports/scores?league=unknown'),{})).status,400);
  assert.equal((await worker.fetch(request('/api/sports/news?league=nba',false),{})).status,401);
 }finally{globalThis.fetch=orig}
});

test('public search uses Google and Bing RSS and shortens long editable queries',()=>{
 const groups=groupTools.defaults().map(g=>({...g,enabled:g.id==='bergen-security'})),specs=groupTools.specs({sourceMode:'groups'},groups);
 assert.equal(specs.length,4);assert.equal(specs[0].engine,'Google News');assert.equal(specs[1].engine,'Bing News');assert.match(specs[0].feedUrl,/news.google.com/);assert.match(specs[1].feedUrl,/bing.com/);assert.equal(specs[0].query,'Teaneck police');assert(specs.some(x=>x.query===groups[0].query));assert(specs.every(x=>x.provider==='news'));
 const m=groupTools.merge(specs,k=>k===specs[1].key?{items:[{title:'Test story',source:'Test publisher',link:'https://www.bing.com/news/apiclick.aspx?url=https%3A%2F%2Fexample.org%2Fnews',date:'2026-12-18T10:00:00Z'}]}:undefined);
 assert.equal(m.loaded,1);assert.equal(m.posts[0].url,'https://example.org/news');assert.equal(m.posts[0].name,'Test publisher');assert.equal(m.posts[0].engine,'Bing News');
});
test('Bluesky search works without token, normalizes post links and protects private API',async()=>{
 const real=globalThis.fetch;globalThis.fetch=async url=>{assert.match(String(url),/^https:\/\/public\.api\.bsky\.app\/xrpc\/app\.bsky\.feed\.searchPosts\?/);return Response.json({posts:[{uri:'at://did:plc:test/app.bsky.feed.post/abc',record:{text:'Public message',createdAt:'2026-12-18T00:00:00Z'},author:{handle:'sample.bsky.social',displayName:'Sample'}}]})};
 try{let r=await worker.fetch(request('/api/bluesky/search?query=Teaneck'),{});assert.equal(r.status,200);let post=(await r.json()).posts[0];assert.equal(post.url,'https://bsky.app/profile/sample.bsky.social/post/abc');assert.equal(post.sourceKind,'bluesky');assert.equal((await worker.fetch(request('/api/bluesky/search?query=Teaneck',false),{})).status,401)}finally{globalThis.fetch=real}
});

import '../web/rss-groups.js';
const rssGroups=globalThis.RSSGroups;
test('separate local and global sources, respecting explicit categories and enabled/selected state',()=>{
 const feeds=[{id:'a',name:'NorthJersey.com',url:'https://northjersey.com/feed'},{id:'b',name:'BBC World',url:'https://example.org/news'},{id:'c',name:'Teaneck',scope:'global',url:'https://example.org/local'},{id:'d',name:'NJ News',scope:'local',enabled:false,url:'https://example.org/nj'}];
 assert.equal(rssGroups.infer(feeds[0]),'local');assert.equal(rssGroups.infer(feeds[1]),'global');
 assert.deepEqual(rssGroups.select(feeds,{sourceMode:'all'},'local').map(f=>f.id),['a']);
 assert.deepEqual(rssGroups.select(feeds,{sourceMode:'all'},'global').map(f=>f.id),['b','c']);
 assert.deepEqual(rssGroups.select(feeds,{sourceMode:'selected',feedIds:['a','b','d']},'local').map(f=>f.id),['a']);
 assert.deepEqual(rssGroups.select(feeds,{sourceMode:'selected',feedIds:['a','b','d']},'global').map(f=>f.id),['b']);
});
test('legacy widget migration preserves layouts, source settings and explicit scope, and is idempotent',()=>{
 const source={feeds:[{id:'a',name:'NJ.com',url:'https://nj.com/rss'},{id:'b',name:'Global News',url:'https://example.org/news'}],layouts:[{id:'layout',widgets:[{id:'w1',type:'rss',title:'RSS news feed',x:0,y:0,w:6,h:4,config:{sourceMode:'all',limit:50,headlineSize:23}},{id:'w2',type:'rss',title:'My local headlines',config:{sourceMode:'selected',feedIds:['a']}},{id:'w3',type:'rss',title:'RSS news feed',config:{sourceMode:'custom',url:'https://northjersey.com/rss'}}]}]};
 rssGroups.migrate(source);const [a,b,c]=source.layouts[0].widgets;
 assert.equal(a.type,'rss_global');assert.equal(a.title,'Global news');assert.equal(a.id,'w1');assert.equal(a.w,6);assert.equal(a.config.limit,50);assert.equal(a.config.headlineSize,23);
 assert.equal(b.type,'rss_local');assert.equal(b.title,'My local headlines');assert.deepEqual(b.config.feedIds,['a']);assert.equal(c.type,'rss_local');assert.equal(c.config.url,'https://northjersey.com/rss');
 const copy=structuredClone(source);rssGroups.migrate(source);assert.deepEqual(source,copy);
});

import '../web/launch.js';
const launch=globalThis.AmbientLaunch;
test('desktop shortcuts use ordinary safe HTTPS links with encoded display identifiers',()=>{
 const base='https://ambienthq.example/?admin=feeds#details';
 assert.equal(launch.address(base,'launcher'),'https://ambienthq.example/?launch=1');
 assert.equal(launch.address(base,'admin'),'https://ambienthq.example/');
 const out=launch.shortcut(base,'display','main & work','Main / Monitor\n');
 assert.equal(out.filename,'AmbientHQ - Main Monitor.url');
 assert.equal(out.body,'[InternetShortcut]\r\nURL=https://ambienthq.example/?display=main+%26+work\r\n');
 assert.throws(()=>launch.shortcut('file:///tmp/index.html','admin','','Admin'));
});
test('open all counts opened and popup-blocked windows accurately',()=>{
 const displays=[{id:'main'},{id:'secondary'},{id:'corsair'}],seen=[];
 const result=launch.openAll(displays,d=>{seen.push(d.id);return d.id==='main'});
 assert.deepEqual(seen,['main','secondary','corsair']);assert.deepEqual(result,{opened:1,blocked:2});
});
