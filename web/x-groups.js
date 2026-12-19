'use strict';
/* Personal RSS news monitoring. No API credentials required. */
(function(root){
const PRESETS=[
 {id:'bergen-security',name:'Bergen County security',area:'Local',priority:'Highest',query:'(Teaneck OR Bergenfield OR Englewood OR "New Milford" OR Tenafly OR "Fair Lawn" OR "Bergen County") ("police activity" OR threat OR lockdown OR evacuation OR "suspicious activity" OR "bomb threat" OR assault OR "hate crime" OR "shelter in place")'},
 {id:'ny-nj-jewish',name:'NY/NJ Jewish community security',area:'Regional',priority:'High',query:'("New Jersey" OR NJ OR NYC OR Brooklyn OR Queens OR Manhattan OR Monsey OR "Rockland County" OR Riverdale) (Jewish OR Jews OR synagogue OR yeshiva OR shul OR Chabad OR kosher) (threat OR attack OR assault OR vandalism OR harassment OR antisemitism OR lockdown)'},
 {id:'global-jewish',name:'Global Jewish security',area:'Global',priority:'Medium',query:'(Jewish OR Jews OR synagogue OR Chabad OR yeshiva OR "Jewish school" OR "Jewish community" OR "Jewish cemetery" OR "Jewish museum") (threat OR attack OR assault OR terrorism OR arson OR vandalism OR evacuation OR swatting OR lockdown)'},
 {id:'hate-crime',name:'Antisemitism and hate crimes',area:'Global',priority:'Medium',query:'(antisemitism OR antisemitic OR "anti-Semitism" OR "anti-Semitic" OR "anti-Jewish" OR "Jew hatred") ("hate crime" OR threat OR arrest OR assault OR investigation OR harassment OR vandalism OR security)'},
 {id:'civil-unrest',name:'Protests and civil unrest',area:'Regional',priority:'High',query:'(Teaneck OR "Bergen County" OR NYC OR Manhattan OR Brooklyn OR "New Jersey") (protest OR rally OR demonstration OR march OR blockade OR disruption OR "street closure") (Jewish OR Israel OR Israeli OR synagogue OR campus OR college)'},
 {id:'institution-threats',name:'Threats against Jewish institutions',area:'Global',priority:'High',query:'(synagogue OR shul OR temple OR yeshiva OR Chabad OR JCC OR "Jewish school" OR "Jewish center" OR mikvah OR "kosher restaurant") ("bomb threat" OR "credible threat" OR "security alert" OR swatting OR "suspicious package" OR evacuation OR lockdown)'},
 {id:'extremism',name:'Extremism and counterterrorism',area:'Global',priority:'Medium',query:'(Jewish OR Jews OR Israeli OR synagogue OR antisemitism) (extremism OR radicalization OR terrorism OR "terror plot" OR "credible threat" OR "violent extremism" OR "threat assessment" OR "security advisory")'},
 {id:'israeli-interests',name:'Israeli interests abroad',area:'Global',priority:'Medium',query:'("Israeli embassy" OR "Israeli consulate" OR "Israeli tourists" OR "Israeli nationals" OR "Israeli delegation" OR "Israeli interests") (threat OR security OR attack OR evacuation OR terrorism OR protest OR advisory)'},
 {id:'official-advisories',name:'Community preparedness and official advisories',area:'National',priority:'High',query:'("Jewish security" OR "Jewish community" OR antisemitism OR synagogue) (FBI OR DHS OR NYPD OR NJOHSP OR "Secure Community Network" OR "Community Security Service" OR "Community Security Trust") (alert OR advisory OR bulletin OR security OR warning)'},
 {id:'international',name:'International language monitoring',area:'Global',priority:'Medium',query:'(antisemitismo OR antisémitisme OR Antisemitismus OR אנטישמיות OR sinagoga OR synagogue OR Synagoge OR "בית כנסת") (amenaza OR menace OR Bedrohung OR איום OR attaque OR Angriff)'},
 {id:'digital-threats',name:'Digital threats and targeted harassment',area:'Global',priority:'High',query:'(Jewish OR Jews OR synagogue OR yeshiva OR Chabad OR antisemitism) (doxxing OR doxing OR swatting OR cyberattack OR "online threats" OR "targeted harassment" OR intimidation)'},
 {id:'physical-security',name:'Physical security and suspicious activity',area:'Regional',priority:'High',query:'(Teaneck OR Bergenfield OR Englewood OR "Bergen County" OR "New Jersey" OR NYC OR "Rockland County") (synagogue OR shul OR yeshiva OR Jewish OR Chabad OR JCC) ("suspicious package" OR "suspicious activity" OR trespassing OR "forced entry" OR "security breach" OR intimidation OR "emergency response")'},
 {id:'community-disruption',name:'Local public safety and community disruption',area:'Regional',priority:'High',query:'(Teaneck OR Bergenfield OR Englewood OR "New Milford" OR Tenafly OR "Fair Lawn" OR "Bergen County") (lockdown OR evacuation OR "shelter in place" OR blockade OR "road closure" OR "street closure" OR "emergency response" OR "security bulletin")'}
];
const languages=[['','Any language'],['en','English'],['he','Hebrew'],['es','Spanish'],['fr','French'],['de','German']];
const recommended=new Set(['bergen-security','ny-nj-jewish','global-jewish','hate-crime']);
function defaults(){return PRESETS.map(g=>({...g,enabled:recommended.has(g.id),language:'',noRetweets:true,preset:true,provider:'news',feedUrl:''}))}
function buildQuery(c){let q=String(c?.query||'').trim();if(!q)return '';const filters=[];if(c.noRetweets!==false)filters.push('-is:retweet');if(c.language)filters.push('lang:'+c.language);return filters.length?'('+q+') '+filters.join(' '):q}
function mode(c){return c.sourceMode||(c.query?'custom':'groups')}
const priorityOrder={Highest:0,High:1,Medium:2,Low:3};
function googleFeed(query,language=''){const lang=language||'en',region=lang==='he'?'IL':lang==='fr'?'FR':lang==='de'?'DE':'US';return 'https://news.google.com/rss/search?'+new URLSearchParams({q:query,hl:lang+'-'+region,gl:region,ceid:region+':'+lang})}
function bingFeed(query,language=''){const markets={en:'en-US',he:'he-IL',es:'es-US',fr:'fr-FR',de:'de-DE'};return 'https://www.bing.com/news/search?'+new URLSearchParams({q:query,format:'rss',setmkt:markets[language]||'en-US'})}
function queryVariants(raw){
 const query=String(raw||'').trim().replace(/(?:^|\s)(?:-?is:|lang:|-filter:|from:)\S+/gi,' ').trim();if(!query)return [];
 const clauses=[...query.matchAll(/\(([^()]*)\)/g)].map(m=>m[1].split(/\s+OR\s+/i).map(v=>v.trim()).filter(Boolean));
 const rest=query.replace(/\([^()]*\)/g,'').replace(/\bAND\b/g,'').trim();
 if(clauses.length>=2&&!rest&&clauses.every(a=>a.length)){
  const primary=clauses.map(a=>a[0].replace(/^"|"$/g,'').replace(/^police activity$/i,'police')).join(' ');
  const secondary=clauses.map((a,i)=>a[i===0?a.length-1:Math.min(1,a.length-1)].replace(/^"|"$/g,'')).join(' ');
  return [...new Set([primary,secondary,query])];
 }
 return [query]
}
function specs(c,groups){const selected=mode(c), sourceGroups=selected==='custom'?[{...c,id:'custom',name:'Custom search',enabled:true,provider:c.provider||'news'}]:(groups||[]).filter(g=>(g.enabled||c.testGroup===g.id)&&(selected==='groups'||(c.groupIds||[]).includes(g.id)));
 return sourceGroups.flatMap(g=>{
  const feedUrl=String(g.feedUrl||'').trim(),base={id:g.id,name:g.name,priority:g.priority,language:g.language||''};
  if(g.provider==='rss'&&feedUrl)return [{...base,provider:'rss',feedUrl,key:'rssv2:'+feedUrl}];
  const queries=queryVariants(g.query);if(!queries.length)return [];
  const feeds=[['Google News',googleFeed(queries[0],g.language),queries[0]],['Bing News',bingFeed(queries[0],g.language),queries[0]]];
  if(queries.length>1)feeds.push(['Google News',googleFeed(queries.at(-1),g.language),queries.at(-1)],['Bing News',bingFeed(queries[1],g.language),queries[1]]);
  return feeds.map(([engine,url,query],rank)=>({...base,provider:'news',engine,feedUrl:url,query,rank,key:'newsrss15:'+url}));
 }).sort((a,b)=>(a.rank||0)-(b.rank||0)||(priorityOrder[a.priority]??2)-(priorityOrder[b.priority]??2))
}
function normalizeFeedItem(item,spec){
 let link=String(item.link||''),id='',username='';try{let u=new URL(link);if(u.hostname.endsWith('bing.com')&&u.pathname.includes('/news/apiclick')){let dest=u.searchParams.get('url');if(dest&&/^https?:\/\//i.test(dest)){link=dest;u=new URL(dest)}}if(['x.com','www.x.com','twitter.com','www.twitter.com','mobile.twitter.com'].includes(u.hostname)){let m=u.pathname.match(/\/status\/(\d+)/);if(m){id=m[1];let first=u.pathname.split('/')[1];if(first&&first!=='i')username=first}}}catch{}
 if(!id)id='rss:'+String(item.id||link||item.title);
 const author=String(item.author||'').trim(),kind=spec.provider,headline=String(item.title||'').trim();
 if(!username&&kind==='rss'&&/^@?[A-Za-z0-9_]{1,15}$/.test(author))username=author.replace(/^@/,'');
 return {id,url:link,username,text:String(kind==='news'?headline:item.summary||headline).slice(0,1200),createdAt:item.date||'',sourceKind:kind,name:item.source||author||spec.engine||'RSS',engine:spec.engine||'',headline}
}
function merge(specList,read){const found=new Map(),headlineIds=new Map();let loaded=0;
 for(const spec of specList){const value=read(spec.key);if(!value)continue;loaded++;for(const item of value.items||[]){const post=normalizeFeedItem(item,spec);if(!post.text||!post.id)continue;
  let headline=post.headline.toLowerCase().replace(/\s+-\s+[^-]+$/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim(),key=post.id;
  if(headline.length>20&&headlineIds.has(headline))key=headlineIds.get(headline);
  let old=found.get(key);if(old){if(!old.groups.includes(spec.name))old.groups.push(spec.name);if(post.engine&&!old.engines.includes(post.engine))old.engines.push(post.engine)}else {found.set(key,{...post,groups:[spec.name],engines:post.engine?[post.engine]:[]});if(headline.length>20)headlineIds.set(headline,key)}
 }}
 return {loaded,posts:[...found.values()].sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0))};
}
root.XKeywordGroups={PRESETS,recommended,languages,defaults,buildQuery,mode,specs,merge,googleFeed,bingFeed,queryVariants}
})(globalThis);
