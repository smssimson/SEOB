/* Read-only MYBOX preview and explicit local drawing transfer. No source writes. */
(()=>{
"use strict";
const key="sarch-mybox-selected-page-v282", modules={survey:"현장조사",drawing:"도면작성",schmidt:"장비조사",tilt:"기울기"};
const plugin=()=>window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.isPluginAvailable?.("SarchMybox")?window.Capacitor.Plugins.SarchMybox:null;
const element=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const btn=(name,fn)=>{const e=element("button",name);e.type="button";e.onclick=fn;return e};
const imageOK=s=>typeof s==="string"&&s.length<=2800000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const fileName=(name,page,pages)=>String(name||"도면").replace(/[\\/\u0000-\u001f]/g,"_").slice(0,160)+(pages>1?" · "+page+"페이지":"");
function explain(e){const code=String(e?.code||"");if(code==="FILE_HTTP_404")return "파일 조회 경로가 없거나 파일이 이동되었습니다. MYBOX 서버의 PDF 조회 기능을 확인해 주세요 (404).";if(code==="FILE_HTTP_413"||code==="FILE_LIMIT")return "50MB 이하 PDF·이미지 파일을 선택해 주세요.";if(code==="FILE_HTTP_415"||code==="FILE_TYPE")return "PDF, JPG, PNG 파일만 지원합니다.";if(code==="FILE_EXPIRED")return "미리보기 시간이 만료되었습니다. MYBOX에서 다시 열어 주세요.";if(code==="AUTH_REQUIRED"||code==="AUTH_PENDING"||code==="FILE_HTTP_401")return "회사 계정 인증을 다시 진행해 주세요.";if(code==="UNIMPLEMENTED"||code==="UNAVAILABLE")return "새 정식 APK 업데이트가 필요합니다.";return "파일을 열 수 없습니다. 서버 연결 또는 파일 형식을 확인해 주세요."+( /^[A-Z_0-9]+$/.test(code)?" ("+code+")":"");}
function closeTicket(ticket){if(ticket)plugin()?.closeFile({ticket}).catch(()=>{});}
function makeDialog(){const d=element("dialog");d.style.cssText="width:min(96vw,980px);max-width:96vw;max-height:94dvh;padding:14px;border:1px solid var(--sa-line,#77828d);border-radius:12px;color:var(--sa-text,#edf5ff);background:var(--sa-panel,#253039);box-sizing:border-box";document.body.append(d);return d;}
let active=null;
async function open(scope,item){
 if(active)return;
 const p=plugin();if(!p){alert("Android 정식 앱에서 파일을 열어 주세요.");return;}
 const d=makeDialog(),heading=element("h3",item.name),status=element("p","파일 확인 중…"),tools=element("div"),view=element("div"),pic=element("img"),actions=element("div");
 heading.style.overflowWrap="anywhere";status.setAttribute("role","status");
 for(const row of [tools,actions])row.style.cssText="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0";
 view.style.cssText="max-height:58dvh;overflow:auto;background:#dce0e4;border-radius:6px";pic.style.cssText="display:block;width:100%;height:auto;object-fit:contain;max-width:none";pic.alt="MYBOX 파일 미리보기";view.append(pic);
 let ticket="",pages=0,page=1,busy=false,leaving=false,closed=false,ready=false,requested=1;
 const pageText=element("span",""),pageInput=element("input");pageInput.type="number";pageInput.min="1";pageInput.value="1";pageInput.style.width="76px";
 const controls=[],transfers=[];
 function lock(value){busy=value;for(const b of controls)b.disabled=value||!ticket;for(const b of transfers)b.disabled=value||!ticket||!ready;retry.disabled=value;}
 function finish(){if(closed)return;closed=true;active=null;if(!leaving)closeTicket(ticket);d.close();d.remove();}
 async function render(n){if(closed||busy||!ticket)return;n=Math.max(1,Math.min(pages,Math.trunc(Number(n)||1)));requested=n;ready=false;retry.hidden=true;pic.removeAttribute("src");lock(true);status.textContent="페이지 불러오는 중…";
  try{const r=await p.renderFile({ticket,page:n});if(closed)return;if(r.page!==n||!imageOK(r.image))throw Error("invalid preview");page=n;pic.src=r.image;ready=true;pageInput.value=String(n);pageText.textContent=n+" / "+pages+" 페이지";status.textContent="MYBOX 원본은 읽기 전용 · 선택 페이지를 새 도면으로 추가할 수 있습니다.";}
  catch(e){if(!closed){status.textContent=explain(e);pic.removeAttribute("src");retry.hidden=false;}}finally{if(!closed)lock(false);}
 }
 const prev=btn("◀ 이전",()=>render(page-1)),next=btn("다음 ▶",()=>render(page+1)),go=btn("이동",()=>render(pageInput.value)),zoom=element("input");zoom.type="range";zoom.min="100";zoom.max="250";zoom.value="100";zoom.setAttribute("aria-label","미리보기 확대");zoom.oninput=()=>pic.style.width=zoom.value+"%";controls.push(prev,next,go,pageInput);
 tools.append(prev,pageInput,go,next,pageText,element("span","확대"),zoom);
 for(const [module,label] of Object.entries(modules)){const b=btn(label+"에 추가",()=>{if(!ticket||!ready||!pic.getAttribute("src")||busy)return;try{sessionStorage.setItem(key,JSON.stringify({ticket,page,pages,name:item.name,module}));leaving=true;finish();location.href="./"+module+"/index.html";}catch(e){leaving=false;status.textContent="가져오기 정보를 저장하지 못했습니다.";}});actions.append(b);transfers.push(b);}
 const close=btn("닫기",finish),retry=btn("다시 불러오기",()=>{if(!busy)void start(requested)});retry.hidden=true;
 async function start(n=1){if(closed||busy)return;ready=false;retry.hidden=true;pic.removeAttribute("src");lock(true);status.textContent="파일 확인 중…";
 try{if(ticket){closeTicket(ticket);ticket="";}const cap=await p.fileCapabilities();if(cap?.version!==1)throw {code:"UNIMPLEMENTED"};const r=await p.openFile({law:scope.law,path:scope.path,fileId:item.id});if(closed){closeTicket(r?.ticket);return;}if(typeof r.ticket!=="string"||!Number.isInteger(r.pages)||r.pages<1)throw Error("invalid file");ticket=r.ticket;pages=r.pages;pageInput.max=String(pages);lock(false);await render(n);}
 catch(e){if(!closed){status.textContent=explain(e);retry.hidden=false;lock(false);}}}
 d.addEventListener("cancel",e=>{e.preventDefault();finish()});d.append(heading,close,status,retry,tools,view,actions);active=d;d.showModal();await start();
}
function pending(){try{return JSON.parse(sessionStorage.getItem(key)||"null")}catch{return null}}
function initImport(){
 const mod=document.documentElement.dataset.module,q=pending();if(!Object.hasOwn(modules,mod)||q?.module!==mod||!plugin())return;
 const panel=element("section"),title=element("strong","MYBOX 도면 가져오기"),desc=element("div",fileName(q.name,q.page,q.pages)),dest=element("div","현재 현장을 선택한 후 추가하세요."),msg=element("div","기존 도면은 변경되지 않습니다.");
 panel.style.cssText="position:fixed;z-index:2147482000;right:12px;bottom:12px;width:min(420px,calc(100vw - 24px));padding:12px;box-sizing:border-box;border:1px solid var(--sa-line,#77828d);border-radius:12px;background:var(--sa-panel,#253039);color:var(--sa-text,#edf5ff);box-shadow:0 8px 30px #0006;display:grid;gap:8px;overflow-wrap:anywhere";
 const update=()=>{const t=window.SARCHMyboxTarget?.();dest.textContent=t?"추가 대상: "+t.name:"현장 자료를 불러오는 중…";return t};
 const cancel=btn("취소",()=>{sessionStorage.removeItem(key);closeTicket(q.ticket);clearInterval(timer);panel.remove()});
 const add=btn("현재 현장에 새 도면 추가",async()=>{const t=update();if(!t||typeof window.SARCHMyboxAddPage!=="function"){msg.textContent="현장을 선택한 후 다시 시도하세요.";return;}if(!confirm("「"+t.name+"」 현장에 새 도면을 추가할까요? 기존 도면은 그대로 유지합니다."))return;add.disabled=cancel.disabled=true;msg.textContent="도면 불러오는 중…";
  try{const r=await plugin().renderFile({ticket:q.ticket,page:q.page});if(r.page!==q.page||!imageOK(r.image))throw Error("invalid preview");if(window.SARCHMyboxTarget()?.id!==t.id){msg.textContent="현장이 변경되었습니다. 다시 선택해 주세요.";return;}await window.SARCHMyboxAddPage({name:fileName(q.name,q.page,q.pages),source:q.name,image:r.image},t.id);sessionStorage.removeItem(key);closeTicket(q.ticket);clearInterval(timer);panel.remove();alert("새 도면이 추가되었습니다. 기존 자동저장 상태를 확인해 주세요.");}
  catch(e){msg.textContent=e?.name==="QuotaExceededError"?"저장 공간이 부족합니다. 기존 도면은 그대로 유지됩니다.":explain(e);}finally{add.disabled=cancel.disabled=false;}
 });
 panel.append(title,desc,dest,msg,add,cancel);document.body.append(panel);const timer=setInterval(update,800);update();
}
window.SARCHMyboxFiles={open};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initImport,{once:true});else initImport();
})();