'use strict';
(function(root){
 function address(base,kind='admin',id=''){
  const u=new URL(base);u.search='';u.hash='';
  if(kind==='display')u.searchParams.set('display',String(id));
  else if(kind==='launcher')u.searchParams.set('launch','1');
  return u.href
 }
 function shortcut(base,kind,id,name){
  const url=address(base,kind,id);if(!/^https?:\/\//i.test(url))throw new Error('A web address is required.');
  const stem=String(name||'AmbientHQ').replace(/[<>:"/\\|?*\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').slice(0,90)||'AmbientHQ';
  return {filename:'AmbientHQ - '+stem+'.url',body:'[InternetShortcut]\r\nURL='+url+'\r\n',url};
 }
 function openAll(displays,open){let opened=0,blocked=0;for(let d of displays){try{if(open(d))opened++;else blocked++}catch{blocked++}}return {opened,blocked}}
 root.AmbientLaunch={address,shortcut,openAll};
})(globalThis);
