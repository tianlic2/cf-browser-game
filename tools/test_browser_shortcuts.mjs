import assert from 'node:assert/strict';
import {shouldBlockBrowserShortcut,installBrowserShortcutGuard} from '../scripts/browser_shortcuts.js';
const event=(code,more={})=>({code,ctrlKey:true,target:null,...more});
for(const code of ['KeyD','KeyW','KeyS','KeyR','KeyF','KeyB','Digit1']){
 assert(shouldBlockBrowserShortcut(event(code),true));
 assert(!shouldBlockBrowserShortcut(event(code),false));
 assert(!shouldBlockBrowserShortcut(event(code),true,true));
 assert(!shouldBlockBrowserShortcut(event(code,{target:{closest:()=>({})}}),true));
}
assert(!shouldBlockBrowserShortcut(event('KeyD',{ctrlKey:false}),true));
assert(!shouldBlockBrowserShortcut(event('KeyD',{altKey:true}),true),'AltGr/OS modifier remains available');
assert(!shouldBlockBrowserShortcut(event('KeyD',{metaKey:true}),true));
assert(!shouldBlockBrowserShortcut(event('KeyL'),true),'unbound browser escape route remains available');
const listeners=new Map();let prevented=0;
const target={addEventListener:(name,fn,options)=>{if(name==='keydown')assert(options.capture);listeners.set(name,fn);},removeEventListener:name=>listeners.delete(name)};
const guard=installBrowserShortcutGuard(target,()=>true);
listeners.get('keydown')({...event('KeyD'),preventDefault(){prevented++;}});
assert.equal(prevented,1);assert.equal(guard.stats().prevented,1);
let warned=false;const leave={preventDefault(){warned=true;}};
listeners.get('beforeunload')(leave);assert(!warned,'normal navigation does not gain a warning');
listeners.get('keydown')({...event('ControlLeft'),preventDefault(){}});
listeners.get('beforeunload')(leave);assert(warned);assert.equal(leave.returnValue,'');
warned=false;listeners.get('keyup')({code:'ControlLeft'});listeners.get('beforeunload')(leave);assert(!warned);
guard.dispose();assert.equal(listeners.size,0);
console.log('PASS: Ctrl gameplay chords, editing boundaries and scoped accidental-close fallback');
