// S:ARCH central MYBOX workspace. No user secrets or report data in this repository.
const API="https://open-api.mybox.naver.com/v1", LAWS={facility:"1.시특법",construction:"2.건진법"};
const LIMIT=5*1024*1024;
class Fault extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(s,m)=>{throw new Fault(s,m)};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
function b64(s){return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0))}
const dec=s=>JSON.parse(new TextDecoder().decode(b64(s)));
const ident=s=>typeof s==="string"&&s.length>0&&s.length<=512&&!/[\u0000-\u001f]/.test(s);
export async function authenticate(req,env,fetcher=fetch){
 const issuer=env.ACCESS_TEAM_DOMAIN,aud=env.ACCESS_AUD,token=req.headers.get("Cf-Access-Jwt-Assertion");
 if(!issuer||!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!aud||!env.ALLOWED_EMAILS)fail(503,"관리자 인증 설정 필요");
 if(!token||token.length>16000)fail(401,"직원 인증이 필요합니다.");
 let h,p,parts;try{parts=token.split(".");if(parts.length!==3)throw Error();h=dec(parts[0]);p=dec(parts[1])}catch{fail(401,"잘못된 인증")}
 const now=Math.floor(Date.now()/1000);
 if(h.alg!=="RS256"||typeof h.kid!=="string"||p.iss!==issuer||!(Array.isArray(p.aud)?p.aud:[p.aud]).includes(aud)||!Number.isFinite(p.exp)||p.exp<=now||(p.nbf!==undefined&&(!Number.isFinite(p.nbf)||p.nbf>now+30))||typeof p.email!=="string")fail(401,"인증 만료 또는 대상 불일치");
 let verified=false;try{
 const r=await fetcher(issuer+"/cdn-cgi/access/certs",{redirect:"error"});if(!r.ok)throw Error();
 const {keys}=await r.json();const jwk=keys.find(k=>k.kid===h.kid&&k.kty==="RSA");if(!jwk)throw Error();
 const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 verified=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,b64(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]));
 }catch{}
 if(!verified)fail(401,"인증 서명 검증 실패");
 const email=p.email.trim().toLowerCase();if(!env.ALLOWED_EMAILS.split(/[\n,;]/).map(s=>s.trim().toLowerCase()).filter(Boolean).includes(email))fail(403,"업무 접근 권한 없음");
 return email;
}
export function createService(env,fetcher=fetch){
 async function api(path,method="GET",data){
  if(!env.MYBOX_PAT)fail(503,"MYBOX 서버 설정 필요");
  const r=await fetcher(API+path,{method,redirect:"error",headers:{Authorization:"Bearer "+env.MYBOX_PAT,...(data?{"Content-Type":"application/json"}:{})},...(data?{body:JSON.stringify(data)}:{})});
  if(!r.ok)fail(r.status===409?409:r.status===429?429:502,"MYBOX 요청 실패 ("+r.status+")");
  return r.json();
 }
 function root(law){const id=law==="facility"?env.FACILITY_ROOT_ID:law==="construction"?env.CONSTRUCTION_ROOT_ID:null;if(!id||!ident(id)||env.FACILITY_ROOT_ID===env.CONSTRUCTION_ROOT_ID)fail(503,"업무 폴더 설정 확인 필요");return id}
 async function meta(id){if(!ident(id))fail(400,"잘못된 폴더 ID");return api("/drive/resources/"+encodeURIComponent(id))}
 async function scope(law,ids){
  let id=root(law),r=await meta(id);if(r.type!=="folder"||r.resourceId!==id||r.name!==LAWS[law])fail(403,"설정한 업무 폴더 불일치");
  for(const child of ids){const m=await meta(child);if(m.resourceId!==child||m.parentId!==id||m.type!=="folder")fail(403,"승인된 폴더 범위 밖");id=child}
  return id;
 }
 async function list(id){
  const resources=[];let cursor="",seen=new Set();
  do{const q=new URLSearchParams({count:"100",sort:"name,asc"});if(cursor)q.set("cursor",cursor);
   const d=await api("/drive/folders/"+encodeURIComponent(id)+"/resources?"+q);if(!Array.isArray(d.resources))fail(502,"MYBOX 응답 형식 확인 필요");
   resources.push(...d.resources.filter(x=>x.parentId===id&&ident(x.resourceId)).map(x=>({id:x.resourceId,name:x.name,type:x.type,modifiedAt:x.modifiedAt,size:x.size})));
   cursor=d.responseMetaData?.nextCursor||"";if(cursor&&(seen.has(cursor)||seen.size>=49))fail(503,"목록 조회 한도 초과");seen.add(cursor);
  }while(cursor);return resources;
 }
 function write(){if(env.ENABLE_WRITES!=="true")fail(403,"현재 읽기 전용 검증 모드입니다. 관리자 승인 후 저장 가능");}
 function name(v){const n=String(v??"").trim().normalize("NFC");if(!n||n.length>100||/[\\/:*?"<>|\u0000-\u001f]/.test(n)||n==="."||n==="..")fail(400,"이름을 확인하세요.");return n}
 async function makeFolder(law,ids,value){write();if(ids.length>1)fail(400,"지역 또는 현장만 생성 가능");const parentId=await scope(law,ids),folderName=name(value);
  if((await list(parentId)).some(x=>x.name.normalize("NFC")===folderName))fail(409,"동일한 이름이 이미 존재합니다.");return api("/drive/folders","POST",{parentId,folderName});
 }
 async function saveDraft(law,ids,data,email){
  write();if(ids.length!==2)fail(400,"현장을 선택하세요.");
  const parentId=await scope(law,ids),title=name(data.title),notes=String(data.notes??"");
  if(!notes.trim()||notes.length>200000)fail(400,"보고서 내용을 확인하세요.");
  // Each save is a new immutable version, never replacing an existing MYBOX file.
  const stamp=new Date().toISOString().replace(/[:.]/g,"-"),id=crypto.randomUUID(),fileName="SARCH_"+stamp+"_"+id+".json";
  const body=new Blob([JSON.stringify({schema:"sarch-central-draft-v1",id,title,notes,author:email,savedAt:new Date().toISOString()})],{type:"application/json"});
  if(body.size>LIMIT)fail(413,"파일 용량 초과");
  const ticket=await api("/drive/files","POST",{parentId,fileName,fileSize:body.size,isOverwrite:false,resume:false});
  let target;try{target=new URL(ticket.uploadUrl)}catch{fail(502,"업로드 주소 오류")}
  if(target.protocol!=="https:"||target.username||target.password)fail(502,"업로드 주소 오류");
  const form=new FormData();form.append("Filedata",body,fileName);
  const r=await fetcher(target,{method:"POST",body:form,redirect:"error"});if(!r.ok)fail(502,"MYBOX 저장 실패");
  // Only acknowledge after MYBOX confirms the new unique file is listed.
  const found=(await list(parentId)).find(x=>x.type==="file"&&x.name===fileName);
  if(!found)fail(503,"저장 응답은 받았지만 목록 확인 전입니다. 다시 조회해 주세요.");
  return found;
 }
 async function download(law,ids,fileId){if(ids.length!==2)fail(400,"현장 선택 필요");const parent=await scope(law,ids),m=await meta(fileId);if(m.type!=="file"||m.resourceId!==fileId||m.parentId!==parent)fail(403,"승인된 현장 파일 아님");
  const d=await api("/drive/files/"+encodeURIComponent(fileId)+"/download");const url=new URL(d.downloadUrl);if(url.protocol!=="https:"||url.username||url.password)fail(502,"다운로드 주소 오류");
  const r=await fetcher(url,{redirect:"error"});if(!r.ok)fail(502,"파일 조회 실패");
  return new Response(r.body,{headers:{"Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(String(m.name)).replace(/['()]/g,c=>"%"+c.charCodeAt(0).toString(16)),"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 return {scope,list,makeFolder,saveDraft,download};
}
function link(law,region="",site=""){const q=new URLSearchParams({law});if(region)q.set("region",region);if(site)q.set("site",site);return "/?"+q}
function page(title,body){
 return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>S:ARCH MYBOX</title><style>body{background:#20252b;color:#eee9df;font:16px Dotum,Arial,sans-serif;margin:0;padding:24px}main{max-width:980px;margin:auto}h1{font-size:30px}section,li{background:#30353c;border:1px solid #81745e;border-radius:12px;padding:16px;margin:12px 0}ul{list-style:none;padding:0}a,button{color:#eee9df;border:1px solid #a89a81;border-radius:8px;padding:10px;text-decoration:none;display:inline-block;background:#30353c;margin:4px;cursor:pointer}input,textarea{display:block;box-sizing:border-box;width:100%;padding:12px;margin:10px 0;background:#1b2026;color:#fff;border:1px solid #9c9077;border-radius:8px;font:inherit}small{color:#bcbab6}textarea{min-height:200px}</style><main><h1>S:ARCH · MYBOX</h1><h2>'+esc(title)+'</h2>'+body+'</main></html>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'","Referrer-Policy":"no-referrer"}});
}
export async function handle(req,env,fetcher=fetch){
 try{
  const email=await authenticate(req,env,fetcher),u=new URL(req.url),law=u.searchParams.get("law")||"",region=u.searchParams.get("region")||"",site=u.searchParams.get("site")||"",ids=[region,site].filter(Boolean);
  if(site&&!region)fail(400,"지역 선택 필요");
  if(req.method!=="GET"&&req.method!=="POST")fail(405,"지원하지 않는 요청");
  if(req.method==="POST"&&req.headers.get("Origin")!==u.origin)fail(403,"다른 사이트에서 보낸 요청 차단");
  const service=createService(env,fetcher);
  if(u.pathname==="/api/status"&&req.method==="GET"){await service.scope("facility",[]);await service.scope("construction",[]);return json({connected:true,writes:env.ENABLE_WRITES==="true"})}
  if(u.pathname!=="/")fail(404,"없는 화면");
  if(!law&&req.method==="GET")return page("보고서업무",'<small>'+esc(email)+' · '+(env.ENABLE_WRITES==="true"?"쓰기 허용":"읽기 전용 검증")+'</small><p><a href="/?law=facility">1.시특법</a><a href="/?law=construction">2.건진법</a></p>');
  if(!Object.hasOwn(LAWS,law))fail(400,"업무 분류 선택 필요");
  const parent=await service.scope(law,ids),back=ids.length===2?link(law,region):ids.length===1?link(law):"/";
  if(req.method==="GET"&&u.searchParams.has("file"))return service.download(law,ids,u.searchParams.get("file"));
  if(req.method==="POST"){
   const len=Number(req.headers.get("Content-Length")||0);if(len>LIMIT)fail(413,"요청 크기 초과");
   const type=req.headers.get("Content-Type")||"";if(!type.startsWith("application/x-www-form-urlencoded"))fail(400,"지원하지 않는 입력");
   const raw=await req.text();if(raw.length>LIMIT)fail(413,"요청 크기 초과");const data=Object.fromEntries(new URLSearchParams(raw));
   if(data.action==="folder")await service.makeFolder(law,ids,data.name);else if(data.action==="draft")await service.saveDraft(law,ids,data,email);else fail(400,"지원하지 않는 작업");
   return Response.redirect(u.origin+link(law,region,site),303);
  }
  const items=await service.list(parent),write=env.ENABLE_WRITES==="true",href=link(law,region,site);
  let content='<a href="'+esc(back)+'">← 이전</a><small>'+esc(email)+' · '+(write?"공동 작업":"읽기 전용 검증")+'</small><ul>';
  for(const x of items){if(ids.length<2&&x.type==="folder")content+='<li><a href="'+esc(ids.length===0?link(law,x.id):link(law,region,x.id))+'">'+esc(x.name)+'</a></li>';else if(ids.length===2&&x.type==="file")content+='<li><a href="'+esc(href+"&file="+encodeURIComponent(x.id))+'">'+esc(x.name)+'</a> <small>'+esc(x.modifiedAt)+'</small></li>'}
  content+='</ul>';
  if(write&&ids.length<2)content+='<section><form method="post" action="'+esc(href)+'"><input type="hidden" name="action" value="folder"><label>'+(!region?"새 지역":"새 현장")+'<input name="name" required maxlength="100"></label><button>생성</button></form></section>';
  if(write&&ids.length===2)content+='<section><form method="post" action="'+esc(href)+'"><input type="hidden" name="action" value="draft"><label>보고서 제목<input name="title" required maxlength="100"></label><label>보고서 내용<textarea name="notes" required maxlength="200000"></textarea></label><small>새 버전으로 저장하며 기존 파일을 덮어쓰지 않습니다.</small><br><button>새 초안 저장</button></form></section>';
  return page(LAWS[law]+" · "+(site?"현장 자료":region?"현장 선택":"지역 선택"),content);
 }catch(e){return json({error:e instanceof Fault?e.message:"연결 또는 서버 처리 실패"},e instanceof Fault?e.status:502)}
}
export default {fetch:(req,env)=>handle(req,env)};
