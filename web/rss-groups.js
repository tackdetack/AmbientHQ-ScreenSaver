'use strict';
(function(root){
const titles={local:'Local news',global:'Global news'};
const isRSS=type=>['rss','rss_global','rss_local'].includes(type);
function infer(feed={}){
 let name=String(feed.name||''),url=String(feed.url||''),host='',path='';
 try{let u=new URL(url);host=u.hostname.toLowerCase();path=decodeURIComponent(u.pathname+' '+u.search)}catch{}
 const localName=/\b(?:teaneck|bergen(?:field| county)?|englewood|new milford|tenafly|fair lawn|north jersey|new jersey|nj news|nj.com|new york local|nyc local|long island|rockland county|hudson county|passaic county|westchester|gothamist|news\s*12|ny1)\b/i;
 if(localName.test(name)||localName.test(path.replace(/[+_-]/g,' ')))return 'local';
 if(/(^|\.)(?:northjersey\.com|nj\.com|nj1015\.com|njspotlightnews\.org|gothamist\.com|pix11\.com|ny1\.com|news12\.com|dailyvoice\.com|tapinto\.net|newjerseyhills\.com)$/.test(host))return 'local';
 return 'global';
}
function scope(feed){return ['local','global'].includes(feed?.scope)?feed.scope:infer(feed)}
function widgetScope(type){return type==='rss_local'?'local':type==='rss_global'?'global':null}
function mode(c={}){return c.sourceMode||(c.url?'custom':'all')}
function select(feeds,c={},category=null){return (feeds||[]).filter(f=>f.enabled!==false&&(!category||scope(f)===category)&&(mode(c)==='all'||(c.feedIds||[]).includes(f.id)))}
function migrate(state){
 if(!Array.isArray(state.feeds))state.feeds=[];
 for(const f of state.feeds)if(!['local','global'].includes(f.scope))f.scope=infer(f);
 for(const layout of state.layouts||[])for(const w of layout.widgets||[]){
  if(w.type!=='rss')continue;
  const c=w.config||{},m=mode(c),sources=m==='selected'?state.feeds.filter(f=>(c.feedIds||[]).includes(f.id)):state.feeds;
  const category=m==='custom'?infer({url:c.url,name:w.title}):sources.length&&sources.every(f=>scope(f)==='local')?'local':'global';
  w.type='rss_'+category;
  if(!w.title||w.title==='RSS news feed')w.title=titles[category];
 }
 return state
}
root.RSSGroups={titles,isRSS,infer,scope,widgetScope,mode,select,migrate};
})(globalThis);
