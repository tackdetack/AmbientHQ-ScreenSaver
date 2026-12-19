import test from 'node:test';
import assert from 'node:assert/strict';
import '../web/display-engine.js';
const D=globalThis.AmbientDesign;
let n=0;const uid=()=>`id${++n}`;
const w=(id,x,y,w,h)=>({id,x,y,w,h,config:{text:'hello'}});
test('migrated displays own independent copies of shared template',()=>{
 const s={version:4,displays:[{id:'a',name:'A',layout:'shared',rotate:['shared']},{id:'b',name:'B',layout:'shared',rotate:[]}],layouts:[{id:'shared',name:'Shared',color:'#123456',widgets:[w('w',0,0,6,4)]}]};
 D.migrate(s,uid);assert.equal(s.version,5);assert.equal(s.layouts.length,3);let a=s.layouts.find(l=>l.id===s.displays[0].layout),b=s.layouts.find(l=>l.id===s.displays[1].layout);assert.notEqual(a.id,b.id);assert.equal(a.ownerDisplayId,'a');assert.equal(b.ownerDisplayId,'b');assert.equal(s.displays[0].rotate[0],a.id);a.widgets[0].config.text='changed';assert.equal(b.widgets[0].config.text,'hello');assert.equal(s.layouts[0].widgets[0].config.text,'hello');D.migrate(s,uid);assert.equal(s.layouts.length,3);
});
test('template clone clears ownership and gives new widget ids',()=>{let old={id:'a',ownerDisplayId:'a',name:'A',widgets:[w('old',0,0,1,1)]};let l=D.cloneLayout(old,'b','Template',uid);assert.equal(l.ownerDisplayId,undefined);assert.notEqual(l.widgets[0].id,'old');});
test('swap equal sized widgets, reject overlapping or out of bounds changes',()=>{let l={widgets:[w('a',0,0,6,4),w('b',6,0,6,4),w('c',0,4,6,4)]};assert.deepEqual(D.propose(l,'a',{x:6,y:0,w:6,h:4},true).peer,{...l.widgets[1],x:0,y:0});assert.equal(D.propose(l,'a',{x:3,y:2,w:6,h:4},true).valid,false);assert.equal(D.propose(l,'a',{x:7,y:0,w:6,h:4},true).valid,false);assert.equal(D.propose(l,'a',{x:6,y:0,w:6,h:4},false).valid,false)});
test('placement chooses largest available shape rather than a single square',()=>{let l={widgets:[w('a',0,0,12,6)]};assert.deepEqual(D.placement(l,6,4),{x:0,y:6,w:6,h:2});assert.equal(D.placement({widgets:[w('full',0,0,12,8)]},6,4),null);});
