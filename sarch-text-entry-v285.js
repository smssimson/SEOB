/* S:ARCH v300: native OS/IME handwriting and a validated text-input alternative for numeric fields; no ink or text uploaded. */
(()=>{
"use strict";
const selector='input:not([type]),input[type="text"],input[type="search"],input[type="number"],input[type="tel"],input[type="url"],input[type="email"],textarea,[contenteditable="true"],[contenteditable="plaintext-only"]';
function editable(el){return !!el?.matches?.(selector)&&!el.disabled&&!el.readOnly&&!el.closest('[inert]')}
const style=document.createElement('style');style.id='sarch-handwriting-v285-style';
style.textContent=selector.split(',').map(s=>'html body '+s+':not([readonly]):not([disabled])').join(',')+'{user-select:text!important;-webkit-user-select:text!important;touch-action:auto!important;caret-color:auto!important;}'+
'#sarchTextEntry285{box-sizing:border-box;width:min(480px,calc(100vw - 24px));max-height:85dvh;overflow:auto;padding:18px;border:1px solid #8298ad;border-radius:14px;background:#f4f7fa;color:#21384a;font:16px Dotum,sans-serif;touch-action:auto}#sarchTextEntry285::backdrop{background:#10182099}#sarchTextEntry285 h3{margin:0 0 12px;white-space:pre-wrap;font-size:17px;max-height:32vh;overflow:auto}#sarchTextEntry285 input{display:block;width:100%;min-height:48px;box-sizing:border-box;color:#21384a!important;background:#fff!important;border:1px solid #8298ad;border-radius:8px;padding:10px;font:18px Dotum,sans-serif}#sarchTextEntry285 p{font-size:13px;line-height:1.5;margin:8px 0 14px}#sarchTextEntry285 .actions{display:flex;justify-content:flex-end;gap:8px}#sarchTextEntry285 button{min-height:44px;padding:8px 20px;border-radius:8px;border:1px solid #8298ad;background:#fff;color:#21384a;font:inherit}#sarchTextEntry285 button[type=submit]{background:#24679b;color:white}';
style.textContent+=' #sarchInk231 .inkstage:has(.inktextpanel:not([hidden])){touch-action:auto!important} #sarchInk231 .inktextpanel,#sarchInk231 .inktextinner,#sarchInk231 textarea{touch-action:auto!important}';
style.textContent+=' #sarchTextEntry285 textarea{display:block;width:100%;min-height:110px;box-sizing:border-box;background:#fff!important;color:#21384a!important;border:1px solid #8298ad;border-radius:8px;padding:10px;font:18px Dotum,sans-serif} #sarchPenEntry300{position:fixed;z-index:2147483000;min-height:38px;padding:7px 12px;border:1px solid #356e9f;border-radius:8px;background:#245a85;color:#fff;font:600 14px Dotum,sans-serif;box-shadow:0 2px 8px #0003;touch-action:manipulation} #sarchPenEntry300[hidden]{display:none!important} #sarchTextError300{color:#a52222;font-weight:bold;min-height:1em}';
document.head.append(style);
// Leave actual stylus contact to the browser/IME: forcing focus on pointerdown can interrupt handwriting initiation. Native inputs receive their ordinary default focus and click; no pen event is cancelled.
function enable(root){if(root.nodeType!==1)return;const list=[...(editable(root)?[root]:[]),...root.querySelectorAll(selector)].filter(editable);for(const el of list){if(!el.hasAttribute('inputmode')&&(el.tagName==='TEXTAREA'||el.tagName==='INPUT'&&(!el.getAttribute('type')||el.type==='text'||el.type==='search')))el.setAttribute('inputmode','text')}}
function init(){enable(document.body);new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)enable(n);if(field&&!field.isConnected){field=null;positionButton()}}).observe(document.body,{childList:true,subtree:true});installPenEntry()}

let active=null;
function ask(message,initial='',mode='text',options={}){
 if(active)return Promise.resolve(null);
 if(typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return Promise.resolve(window.prompt(message,initial));
 return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.id='sarchTextEntry285';dialog.setAttribute('aria-labelledby','sarchTextEntryTitle285');
 const form=document.createElement('form'),title=document.createElement('h3'),input=document.createElement(options.multiline?'textarea':'input'),help=document.createElement('p'),actions=document.createElement('div'),cancel=document.createElement('button'),ok=document.createElement('button');
 title.id='sarchTextEntryTitle285';title.textContent=String(message);if(!options.multiline)input.type='text';input.inputMode=mode;input.value=String(initial??'');input.setAttribute('aria-label','직접 입력');input.autofocus=true;
 help.textContent='펜으로 직접 쓰거나 기기의 필기 키보드를 사용하세요. 필기 인식은 기기와 키보드의 지원이 필요합니다.';const error=document.createElement('p');error.id='sarchTextError300';error.setAttribute('role','alert');
 actions.className='actions';cancel.type='button';cancel.textContent='취소';ok.type='submit';ok.textContent='적용';actions.append(cancel,ok);form.append(title,input,help,error,actions);dialog.append(form);
 let composing=false,done=false;const previous=document.activeElement;
 function finish(value){if(done)return;done=true;active=null;dialog.close();dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});resolve(value)}
 input.addEventListener('compositionstart',()=>composing=true);input.addEventListener('compositionend',()=>composing=false);
 form.addEventListener('submit',e=>{e.preventDefault();if(composing)return;const result=options.validate?options.validate(input.value):{value:input.value};if(result.error){error.textContent=result.error;input.focus();return}finish(result.value)});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.isComposing||composing||e.keyCode===229))e.preventDefault()});
 cancel.addEventListener('click',()=>finish(null));dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null)});
 active=dialog;document.body.append(dialog);dialog.showModal();input.focus({preventScroll:true});
 });
}
// Preserve original input type, min/max/step, native events, and data bindings.
let field=null,penButton=null;
function numericValue(el,raw){
 const value=String(raw).trim().replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296)).replace(/−/g,'-').replace(/．/g,'.');
 if(value!==''&&!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value))return {error:'숫자를 입력해 주세요.'};
 const probe=el.cloneNode(false);probe.value=value;
 if(value!==''&&probe.value==='')return {error:'유효한 숫자를 입력해 주세요.'};
 if(!probe.checkValidity())return {error:probe.validationMessage||'입력 범위 또는 단위를 확인해 주세요.'};
 return {value:probe.value};
}
function fieldTitle(el){return el.getAttribute('aria-label')||el.labels?.[0]?.textContent?.trim().slice(0,100)||el.placeholder||'필기 입력'}
function positionButton(){
 if(!penButton)return;
 if(!field||!field.isConnected||!editable(field)||field.closest('#sarchTextEntry285')||active){penButton.hidden=true;return}
 const r=field.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
 if(!r.width||!r.height||r.bottom<0||r.top>h||r.right<0||r.left>w){penButton.hidden=true;return}
 penButton.hidden=false;const width=penButton.offsetWidth||100;
 penButton.style.left=Math.max(4,Math.min(w-width-4,r.right-width))+'px';
 penButton.style.top=Math.max(4,Math.min(h-penButton.offsetHeight-4,r.top-penButton.offsetHeight-5))+'px';
}
async function editField(el){
 if(active||!editable(el)||el.closest('#sarchTextEntry285'))return false;
 const numeric=el.tagName==='INPUT'&&el.type==='number',multiline=el.tagName==='TEXTAREA'||el.isContentEditable,initial=el.isContentEditable?el.textContent:el.value;
 const owner=el.closest('form'),oldValue=initial;
 const value=await ask(fieldTitle(el),initial,'text',{multiline,validate:numeric?raw=>numericValue(el,raw):undefined});
 if(value===null||!el.isConnected||!editable(el)||el.closest('form')!==owner||(el.isContentEditable?el.textContent:el.value)!==oldValue)return false;
 if(value===oldValue)return true;
 if(el.isContentEditable)el.textContent=value;else el.value=value;
 el.dispatchEvent(new Event('input',{bubbles:true}));if(el.isConnected)el.dispatchEvent(new Event('change',{bubbles:true}));return true;
}
function installPenEntry(){
 if(penButton)return;penButton=document.createElement('button');penButton.id='sarchPenEntry300';penButton.type='button';penButton.textContent='✎ 펜슬 입력';penButton.hidden=true;penButton.setAttribute('aria-label','현재 입력칸 펜슬 입력');document.body.append(penButton);
 document.addEventListener('focusin',e=>{if(editable(e.target)&&!e.target.closest('#sarchTextEntry285'))field=e.target;else if(e.target!==penButton)field=null;positionButton()});
 document.addEventListener('focusout',()=>setTimeout(()=>{if(document.activeElement!==penButton&&document.activeElement!==field){field=null;positionButton()}},0));
 penButton.addEventListener('pointerdown',e=>e.preventDefault());
 penButton.onclick=()=>{if(field)void editField(field)};
 // Only intercept a deliberate pen click on a numeric field. Native text fields retain OS scribble.
 document.addEventListener('click',e=>{const el=e.target;if(e.pointerType==='pen'&&editable(el)&&el.type==='number'&&!el.closest('#sarchTextEntry285')){e.preventDefault();e.stopPropagation();void editField(el)}},true);
 window.addEventListener('resize',positionButton);window.addEventListener('scroll',positionButton,true);window.visualViewport?.addEventListener('resize',positionButton);window.visualViewport?.addEventListener('scroll',positionButton);
}
window.SARCHText285={ask,editable,editField,numericValue};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();