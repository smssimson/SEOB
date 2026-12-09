/* S:ARCH v285 standard OS/IME handwriting; no ink or text uploaded. */
(()=>{
"use strict";
const selector='input:not([type]),input[type="text"],input[type="search"],input[type="number"],input[type="tel"],input[type="url"],input[type="email"],textarea,[contenteditable="true"],[contenteditable="plaintext-only"]';
function editable(el){return !!el?.matches?.(selector)&&!el.disabled&&!el.readOnly&&!el.closest('[inert]')}
const style=document.createElement('style');style.id='sarch-handwriting-v285-style';
style.textContent=selector.split(',').map(s=>'html body '+s+':not([readonly]):not([disabled])').join(',')+'{user-select:text!important;-webkit-user-select:text!important;touch-action:auto!important;caret-color:auto!important;}'+
'#sarchTextEntry285{box-sizing:border-box;width:min(480px,calc(100vw - 24px));max-height:85dvh;overflow:auto;padding:18px;border:1px solid #8298ad;border-radius:14px;background:#f4f7fa;color:#21384a;font:16px Dotum,sans-serif;touch-action:auto}#sarchTextEntry285::backdrop{background:#10182099}#sarchTextEntry285 h3{margin:0 0 12px;white-space:pre-wrap;font-size:17px;max-height:32vh;overflow:auto}#sarchTextEntry285 input{display:block;width:100%;min-height:48px;box-sizing:border-box;color:#21384a!important;background:#fff!important;border:1px solid #8298ad;border-radius:8px;padding:10px;font:18px Dotum,sans-serif}#sarchTextEntry285 p{font-size:13px;line-height:1.5;margin:8px 0 14px}#sarchTextEntry285 .actions{display:flex;justify-content:flex-end;gap:8px}#sarchTextEntry285 button{min-height:44px;padding:8px 20px;border-radius:8px;border:1px solid #8298ad;background:#fff;color:#21384a;font:inherit}#sarchTextEntry285 button[type=submit]{background:#24679b;color:white}';
style.textContent+=' #sarchInk231 .inkstage:has(.inktextpanel:not([hidden])){touch-action:auto!important} #sarchInk231 .inktextpanel,#sarchInk231 .inktextinner,#sarchInk231 textarea{touch-action:auto!important}';
document.head.append(style);
// Focus on the actual pen contact, without cancelling OS handwriting or IME events.
document.addEventListener('pointerdown',event=>{const el=event.target.closest?.(selector);if(event.pointerType==='pen'&&editable(el)&&document.activeElement!==el){try{el.focus({preventScroll:true})}catch(_){el.focus()}}},true);
function enable(root){if(root.nodeType!==1)return;const list=[...(editable(root)?[root]:[]),...root.querySelectorAll(selector)].filter(editable);for(const el of list){if(!el.hasAttribute('inputmode')&&(el.tagName==='TEXTAREA'||el.tagName==='INPUT'&&(!el.getAttribute('type')||el.type==='text'||el.type==='search')))el.setAttribute('inputmode','text')}}
function init(){enable(document.body);new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)enable(n)}).observe(document.body,{childList:true,subtree:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
let active=null;
function ask(message,initial='',mode='text'){
 if(active)return Promise.resolve(null);
 if(typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return Promise.resolve(window.prompt(message,initial));
 return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.id='sarchTextEntry285';dialog.setAttribute('aria-labelledby','sarchTextEntryTitle285');
 const form=document.createElement('form'),title=document.createElement('h3'),input=document.createElement('input'),help=document.createElement('p'),actions=document.createElement('div'),cancel=document.createElement('button'),ok=document.createElement('button');
 title.id='sarchTextEntryTitle285';title.textContent=String(message);input.type='text';input.inputMode=mode;input.value=String(initial??'');input.setAttribute('aria-label','직접 입력');input.autofocus=true;
 help.textContent='기기가 지원하는 경우 펜으로 직접 쓰거나 필기 키보드로 입력할 수 있습니다.';
 actions.className='actions';cancel.type='button';cancel.textContent='취소';ok.type='submit';ok.textContent='적용';actions.append(cancel,ok);form.append(title,input,help,actions);dialog.append(form);
 let composing=false,done=false;const previous=document.activeElement;
 function finish(value){if(done)return;done=true;active=null;dialog.close();dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});resolve(value)}
 input.addEventListener('compositionstart',()=>composing=true);input.addEventListener('compositionend',()=>composing=false);
 form.addEventListener('submit',e=>{e.preventDefault();if(!composing)finish(input.value)});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.isComposing||composing||e.keyCode===229))e.preventDefault()});
 cancel.addEventListener('click',()=>finish(null));dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null)});
 active=dialog;document.body.append(dialog);dialog.showModal();input.focus({preventScroll:true});
 });
}
window.SARCHText285={ask,editable};
})();