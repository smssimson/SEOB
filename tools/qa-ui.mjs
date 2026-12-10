/* S:ARCH visual + functional browser smoke: no real user data. */
import { chromium } from "playwright";
import { mkdirSync,writeFileSync } from "node:fs";
const root="http://127.0.0.1:8765/",folder="test-results/browser";
mkdirSync(folder,{recursive:true});
const modules=["survey","drawing","schmidt","tilt"],results=[];
const browser=await chromium.launch({headless:true,executablePath:process.env.SARCH_CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
function report(mod,test,ok,detail=""){
 results.push({mod,test,ok,detail});
 console.log((ok?"PASS":"FAIL")+" "+mod+" "+test+" "+detail);
}
async function check(mod,width,height){
 const id=mod+"-"+width+"x"+height;
 const context=await browser.newContext({viewport:{width,height},serviceWorkers:"block",acceptDownloads:true});
 const page=await context.newPage();
 const errors=[];
 page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
 await page.addInitScript(()=>{
  window.__sharedFile=null;
  Object.defineProperty(navigator,"canShare",{configurable:true,value:({files})=>Boolean(files?.length)});
  Object.defineProperty(navigator,"share",{configurable:true,value:async ({files})=>{
    const f=files?.[0],obj=JSON.parse(await f.text());
    window.__sharedFile={name:f.name,size:f.size,keys:Object.keys(obj)};
  }});
 });
 try{
  const res=await page.goto(root+mod+"/",{waitUntil:"domcontentloaded",timeout:45000});
  await page.waitForSelector("body.sarch-v142",{timeout:10000});
  await page.waitForTimeout(950);
  report(id,"loaded",res.ok());
  if(width===1280){
    const handwriting=await page.evaluate(async(mod)=>{
      const key={survey:'pageLabel',drawing:'sm46SheetName',schmidt:'floor',tilt:'sm46SheetName'}[mod];
      const el=document.getElementById(key),api=window.SARCHText285;
      if(!api||!el)return {editor:false};
      const editor=api.editable(el)&&getComputedStyle(el).userSelect==='text'&&getComputedStyle(el).touchAction==='auto';
      const later=document.createElement('input');document.body.append(later);await new Promise(r=>setTimeout(r,20));
      const dynamic=api.editable(later)&&later.inputMode==='text';later.remove();
      const pending=api.ask('QA 필기','기존 이름');const dlg=document.getElementById('sarchTextEntry285'),input=dlg.querySelector('input');
      input.value='지상2층';input.dispatchEvent(new CompositionEvent('compositionstart',{data:'지'}));
      dlg.querySelector('button[type=submit]').click();const composing=dlg.open;
      input.dispatchEvent(new CompositionEvent('compositionend',{data:'지상2층'}));dlg.querySelector('button[type=submit]').click();
      const committed=await pending==='지상2층';
      const cancelled=api.ask('QA 취소','기존');document.querySelector('#sarchTextEntry285 button[type=button]').click();
      const cancelOk=await cancelled===null;
      const num=document.createElement('input');num.type='number';num.min='0';num.max='100';num.step='0.01';num.value='42';document.body.append(num);num.focus();
      const button=!!document.getElementById('sarchPenEntry300')&&!document.getElementById('sarchPenEntry300').hidden;
      let changes=0;num.addEventListener('change',()=>changes++);
      const editing=api.editField(num),nd=document.getElementById('sarchTextEntry285'),ni=nd.querySelector('input');
      const textMode=ni.type==='text'&&ni.inputMode==='text';ni.value='120';nd.querySelector('button[type=submit]').click();const invalid=nd.open&&num.value==='42'&&!!nd.querySelector('#sarchTextError300').textContent;
      ni.value='４２．５';nd.querySelector('button[type=submit]').click();const numeric=await editing&&num.value==='42.5'&&num.type==='number'&&changes===1;
      num.remove();const memo=document.createElement('textarea');memo.value='old';document.body.append(memo);const editMemo=api.editField(memo),md=document.getElementById('sarchTextEntry285'),mt=md.querySelector('textarea');mt.value='새 기록\n둘째 줄';md.querySelector('button[type=submit]').click();const multiline=await editMemo&&memo.value==='새 기록\n둘째 줄';memo.remove();
      return {editor,dynamic,composing,committed,cancelled:cancelOk,button,textMode,invalid,numeric,multiline};
    },mod);
    report(id,"editable text fields, dynamic fields, IME composition and cancel",Object.values(handwriting).every(Boolean),JSON.stringify(handwriting));
    if(mod==="survey"){
      const space=await page.evaluate(()=>{const card=document.querySelector("#frontInside .front-photo-card");if(!card)return {card:false};const sel=card.querySelectorAll(".front-description-fields select")[1];sel.value="__custom__";sel.dispatchEvent(new Event("change",{bubbles:true}));const input=card.querySelector("input[placeholder='위치 직접 입력']");if(!input)return {input:false};const visible=input.getBoundingClientRect().width>100&&input.getBoundingClientRect().height>=40;const before=card.querySelector(".front-caption-preview").textContent;input.dispatchEvent(new CompositionEvent("compositionstart",{data:"기"}));input.value="기";input.dispatchEvent(new InputEvent("input",{data:"기",isComposing:true,bubbles:true}));const uncommitted=card.querySelector(".front-caption-preview").textContent===before;input.value="기계설비실";input.dispatchEvent(new CompositionEvent("compositionend",{data:"기계설비실",bubbles:true}));const committed=card.querySelector(".front-caption-preview").textContent.includes("기계설비실");return {visible,uncommitted,committed,native:input.type==="text"&&input.inputMode==="text"};});
      report(id,"front space native inline input and Korean composition",Object.values(space).every(Boolean),JSON.stringify(space));
    }
    if(mod==="drawing"||mod==="schmidt"){
    const copyOrder=await page.evaluate(()=>{const copy=document.getElementById('sm294CopyPage'),del=document.getElementById('deleteSheet')||document.getElementById('deletePage'),add=document.getElementById('addSheet')||document.getElementById('sm46AddBlank');return !!(copy&&del&&add&&copy.parentElement===del.parentElement&&copy.parentElement===add.parentElement&&(del.compareDocumentPosition(copy)&Node.DOCUMENT_POSITION_FOLLOWING)&&(copy.compareDocumentPosition(add)&Node.DOCUMENT_POSITION_FOLLOWING))});
    report(id,"drawing copy button between delete and new drawing",copyOrder);
  }
  if(mod==="drawing"){
      const pencil=await page.evaluate(async()=>{
        let saved=null;
        if(!window.SARCHInk231?.open({title:"QA 펜슬",stylusOnly:true,touchNavigation:true,unbounded:true,onSave:s=>{saved=s;return true}}))return {opened:false};
        const root=document.getElementById("sarchInk231"),canvas=root.querySelector("canvas"),r=canvas.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        const fire=(kind,type,id,dx=0,dy=0)=>canvas.dispatchEvent(new PointerEvent(kind,{pointerType:type,pointerId:id,clientX:x+dx,clientY:y+dy,bubbles:true,cancelable:true,button:0,buttons:kind==="pointerup"?0:1}));
        const stroke=(type,id,dy=0)=>{fire("pointerdown",type,id,0,dy);fire("pointermove",type,id,30,dy+10);fire("pointerup",type,id,50,dy+20)};
        const penButton=root.querySelector('[data-ink="penOnly"]');penButton.click();
        const locked=penButton.getAttribute("aria-pressed")==="true";
        stroke("touch",11);
        const touchIgnored=root.querySelector('[data-ink="undo"]').disabled&&root.querySelector("[data-zoom]").textContent==="100%";
        const zoom=()=>parseInt(root.querySelector("[data-zoom]").textContent,10);
        const pinch=()=>{fire("pointerdown","touch",21,-40);fire("pointerdown","touch",22,40);fire("pointermove","touch",22,100);};
        pinch();const pinchIn=zoom()>100;fire("pointermove","touch",22,0);const pinchOut=zoom()<100;fire("pointerup","touch",21);fire("pointermove","touch",22,50);fire("pointerup","touch",22);
        const noInkAfterPinch=root.querySelector('[data-ink="undo"]').disabled;
        root.querySelector('[data-ink="reset"]').click();
        root.querySelector('[data-ink="lock"]').click();pinch();const lockRespected=zoom()===100;fire("pointercancel","touch",21);fire("pointerup","touch",22);root.querySelector('[data-ink="lock"]').click();
        fire("pointerdown","pen",23,0,10);pinch();const penProtected=zoom()===100;fire("pointerup","touch",21);fire("pointerup","touch",22);fire("pointercancel","pen",23);
        fire("pointerdown","pen",12);fire("pointerdown","touch",13,3,3);fire("pointermove","touch",13,25,40);fire("pointermove","pen",12,30,10);fire("pointerup","touch",13);fire("pointerup","pen",12,50,20);
        root.querySelector('[data-ink="erase"]').click();stroke("touch",14);
        root.querySelector('[data-ink="pen"]').click();stroke("mouse",15,60);
        root.querySelector('[data-ink="zoomIn"]').click();const zoomed=root.querySelector("[data-zoom]").textContent!=="100%";
        root.querySelector('[data-ink="save"]').click();
        await new Promise(resolve=>setTimeout(resolve,30));
        return {locked,touchIgnored,pinchIn,pinchOut,noInkAfterPinch,lockRespected,penProtected,zoomed,penAndMouseOnly:saved?.length===2,closed:!document.getElementById("sarchInk231")};
      });
      report(id,"free drawing pinch zoom, no touch ink, lock and pen/mouse protection",Object.values(pencil).every(Boolean),JSON.stringify(pencil));
      const cadAuto305=await page.evaluate(()=>{
        const old={paths,history:history.slice(),selected,tool},storageKey=smDrawSiteId?DRAW_SITE_PREFIX+smDrawSiteId:'smetric-drawing-autosave-v5';
        const savedInk=()=>{const data=JSON.parse(localStorage.getItem(storageKey));return data.sheets.find(s=>s.id===sheetId).paths.filter(p=>p.sarchInk)};
        let root;
        try{
          paths=paths.filter(p=>!p.sarchInk);const before=JSON.stringify(paths);autosave();document.getElementById('modeFree').click();
          root=document.getElementById('sarchInk231');if(!root)return {opened:false};
          const c=root.querySelector('canvas'),r=c.getBoundingClientRect(),x=r.left+r.width/2-50,y=r.top+r.height/2-40;
          const fire=(type,id,dx,dy)=>c.dispatchEvent(new PointerEvent(type,{pointerType:'pen',pointerId:id,clientX:x+dx,clientY:y+dy,bubbles:true,cancelable:true,button:0,buttons:type==='pointerup'?0:1}));
          const stroke=(id,dy)=>{fire('pointerdown',id,0,dy);fire('pointermove',id,40,dy);fire('pointerup',id,70,dy)};
          stroke(61,0);const first=savedInk().length===1&&!!document.getElementById('sarchInk231');
          stroke(62,65);const second=savedInk().length===2;
          root.querySelector('[data-ink="erase"]').click();fire('pointerdown',63,20,0);fire('pointerup',63,20,0);const erased=savedInk().length===1;
          root.querySelector('[data-ink="undo"]').click();const undoSaved=savedInk().length===2;
          root.querySelector('[data-ink="redo"]').click();const redoSaved=savedInk().length===1;
          root.querySelector('[data-ink="close"]').click();const closed=!document.getElementById('sarchInk231')&&savedInk().length===1;
          return {first,second,erased,undoSaved,redoSaved,closed,baseIntact:JSON.stringify(paths.filter(p=>!p.sarchInk))===before};
        }finally{document.querySelector('#sarchInk231 [data-ink="close"]')?.click();paths=old.paths;history=old.history;selected=old.selected;mode(old.tool);autosave();render()}
      });
      report(id,"CAD free drawing automatically saves strokes, erasures, undo and redo before manual save",Object.values(cadAuto305).every(Boolean),JSON.stringify(cadAuto305));
      const markerHold=await page.evaluate(async()=>{
        let saved=null;window.SARCHInk231.open({title:"QA 형광펜",stylusOnly:true,unbounded:true,onSave:s=>{saved=s;return true}});
        const root=document.getElementById("sarchInk231"),c=root.querySelector("canvas"),r=c.getBoundingClientRect(),x=r.left+r.width/2-60,y=r.top+r.height/2-60;
        root.querySelector('[data-ink="marker"]').click();
        const fire=(type,id,dx,dy)=>c.dispatchEvent(new PointerEvent(type,{pointerType:"pen",pointerId:id,clientX:x+dx,clientY:y+dy,bubbles:true,cancelable:true,button:0,buttons:type==="pointerup"?0:1}));
        fire("pointerdown",31,0,0);for(const [a,b] of [[50,0],[100,0],[100,50],[100,100],[50,100],[0,100],[0,50],[0,0]])fire("pointermove",31,a,b);
        await new Promise(r=>setTimeout(r,740));fire("pointerup",31,0,0);
        fire("pointerdown",32,0,150);fire("pointermove",32,50,151);fire("pointermove",32,100,152);await new Promise(r=>setTimeout(r,740));fire("pointerup",32,100,152);
        root.querySelector('[data-ink="save"]').click();await new Promise(r=>setTimeout(r,30));
        return {rectangle:saved?.[0]?.tool==="rect"&&saved[0].markerStyle===true,straight:saved?.[1]?.tool==="marker"&&saved[1].straight===true,opacity:saved?.length===2&&saved.every(s=>s.opacity===.34),width:saved?.every(s=>s.width===3)};
      });
      report(id,"marker hold rectangle and straight line retain opacity and width",Object.values(markerHold).every(Boolean),JSON.stringify(markerHold));
    }
  }

  await page.waitForSelector("body.sarch-shell-v145",{timeout:10000});
  const cameraAligned=await page.evaluate(mod=>{
    const cam=document.getElementById(mod==="survey"?"cameraBtn":"sm52FixedCamera");
    const expected=mod==="drawing"?"sarchDrawTabs144":mod==="survey"?"":""; 
    const host=mod==="drawing"?document.getElementById("sarchDrawTabs144"):
      document.querySelector(mod==="survey"?".sm-survey-tools .sm-mode-tabs":".sm43-tool-panel .sm43-tabs");
    return !!cam&&!!host&&cam.parentElement===host;
  },mod);
  report(id,"camera aligned with tool tabs",cameraAligned);
  if(width===800){
    const header=await page.evaluate(()=>{
      const root=document.querySelector("header.smetric-app-header");
      const group=root?.querySelector(".smetric-head-controls");
      const box=root?.getBoundingClientRect();
      const candidates=[
        root?.querySelector(".smetric-brand"),root?.querySelector("#smSaveIndicator"),
        ...(group?[...group.children]:[])
      ].filter(Boolean);
      const rects=candidates.map(el=>({name:el.className||el.id||el.tagName,r:el.getBoundingClientRect()}))
        .filter(x=>x.r.width>1&&x.r.height>1);
      const bound=rects.every(x=>x.r.left>=-1&&x.r.right<=innerWidth+1);
      const overlapping=[];
      for(let a=0;a<rects.length;a++)for(let b=a+1;b<rects.length;b++){
        const x=rects[a].r,y=rects[b].r;
        if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>3&&
           Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>3)
          overlapping.push(String(rects[a].name)+" / "+String(rects[b].name));
      }
      return {height:Math.round(box.height),bounds:bound,overlapping,parts:rects.map(x=>({name:String(x.name),left:Math.round(x.r.left),right:Math.round(x.r.right),top:Math.round(x.r.top)}))};
    });
    report(id,"tablet header no overlap",header.height>0&&header.height<=115&&header.bounds&&header.overlapping.length===0,JSON.stringify(header));
  }

  await page.screenshot({path:folder+"/"+id+"-initial.png",animations:"disabled"});
  const dom=await page.evaluate(()=>{
   const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}};
   const site=document.querySelector(".sarch-site-v135"),sel=site?.querySelector("select"),btn=site?.querySelector("button");
   return {
    site:rect(site),floor:rect(document.querySelector("#sarchFloor135")),tools:rect(document.querySelector(".sm43-tool-panel,.sm-survey-tools.sarch-top-tools-v135")),
    share:!!document.querySelector("#sarchShare142"),bridge:typeof window.SARCHProjectBridge==="function",
    siteSelect:rect(sel),siteButton:rect(btn),
    tabs:document.querySelectorAll(".sm43-tool-panel .sm43-tab,.sm-survey-tools .sm-mode-tabs button").length,
    labels:[...document.querySelectorAll(".sm43-tool-panel .sm43-tab,.sm-survey-tools .sm-mode-tabs button")].map(e=>e.textContent.trim())
   };
  });
  report(id,"core workspace",!!dom.site&&!!dom.floor&&!!dom.tools,JSON.stringify({site:dom.site?.h,floor:dom.floor?.h,tools:dom.tools?.h}));
  if(mod==="survey"||mod==="schmidt"){
   const floorExtras=await page.evaluate(mod=>{
    const box=document.querySelector("#sarchFloor135"),hidden=document.getElementById(mod==="survey"?"renamePage":"rename");
    return {extra:box?.querySelectorAll(".sarch-floor-more-v135").length||0,
      preserved:!!hidden&&box.contains(hidden),headerText:!!box?.textContent.includes("기타 도면 도구")};
   },mod);
   report(id,"no redundant floor details, hidden rename kept",floorExtras.extra===0&&floorExtras.preserved&&!floorExtras.headerText,JSON.stringify(floorExtras));
  }
  report(id,"project export/share",dom.share&&dom.bridge&&dom.tabs>=2,JSON.stringify({share:dom.share,bridge:dom.bridge,tabs:dom.tabs}));
  const datedName=await page.evaluate(()=>{
    const f=window.SARCHProjectBridge?.();
    return f?.name||"";
  });
  report(id,"dated unique backup filename",/_\d{8}_\d{6}\.json$/.test(datedName),datedName);

  if(mod==="drawing"){
    await page.waitForSelector("body.sarch-drawing-v148",{timeout:10000});
    const correction=await page.evaluate(()=>{
      const saved={sheets,sheetId,paths,members,doors,unitScale,measured,selected,history,autosave,confirm:window.confirm};
      try{
       autosave=()=>{};window.confirm=()=>true;
       paths=[{kind:'wall',wallRole:'exterior',closed:true,thickness:200,wallAlign:'center',pts:[{x:0,y:0},{x:501.1,y:.4},{x:501.1,y:300.8},{x:.3,y:300.8}]}];members=[{kind:'column',x:200,y:100,w:450,h:625}];doors=[];unitScale=20;measured=true;
       sheetId='qa-correct-source';sheets=[{id:sheetId,name:'원본',...state()}];selected=null;refreshSheets();render();
       const raw=JSON.stringify(sheets[0]);sm297AutoCorrect();
       const copy=sheets[1];
       const preserved=JSON.stringify(sheets[0])===raw&&copy.paths[0].pts[1].x===500&&copy.members[0].w===450;
       const architecture=sm297PlanDimensions().some(d=>d.type==='text'&&d.text==='10,200');
       sm297SetMode('structure');const structure=sm297PlanDimensions().some(d=>d.text==='C1 450X625');
       const correctSource=sheetId===copy.id&&copy.sarch297Source==='qa-correct-source';
       sm297Original();return {separate:sheets.length===2&&correctSource,preserved,architecture,structure,returned:sheetId==='qa-correct-source'};
      }finally{sheets=saved.sheets;sheetId=saved.sheetId;paths=saved.paths;members=saved.members;doors=saved.doors;unitScale=saved.unitScale;measured=saved.measured;selected=saved.selected;history=saved.history;autosave=saved.autosave;window.confirm=saved.confirm;refreshSheets();render()}
    });
    report(id,"automatic plan correction preserves source and shows architectural and structural dimensions",Object.values(correction).every(Boolean),JSON.stringify(correction));
    const scaleReady=await page.evaluate(()=>{const el=document.getElementById("sarchPlanScale");return !!el&&el.step==="any"&&!!el.closest("#side .sm-drawing-output")&&document.querySelectorAll("#sarchPlanScale").length===1&&!!document.querySelector("#sarchDrawPanel144-outer:not([hidden])")});
    report(id,"drawing scale input mounted and toolbar initialized",scaleReady&&errors.length===0,JSON.stringify(errors));
    const eraserTabs=await page.evaluate(()=>{const keys=["outer","wall","member","door","edit"],out=[];for(const k of keys){document.getElementById("sarchDrawTab144-"+k).click();const b=document.getElementById("modeErase"),pane=document.getElementById("sarchDrawPanel144-"+k);out.push(!!b&&pane.contains(b)&&b.getBoundingClientRect().width>0&&document.querySelectorAll("#modeErase").length===1)}document.getElementById("sarchDrawTab144-outer").click();return out});
    report(id,"same live eraser available in all five tabs",eraserTabs.every(Boolean),JSON.stringify(eraserTabs));
    const nav=page.locator("#sarchDrawTabs144 [role=tab]");
    const labels=await nav.allTextContents();
    const initCount=await nav.count();
    const counts=await page.evaluate(()=>({
      select:document.querySelectorAll("#modeSelect").length,
      free:document.querySelectorAll("#modeFree").length,
      column:document.querySelectorAll("#modeColumn").length,
      export:document.querySelectorAll(".sm-drawing-output").length
    }));
    await page.locator("#sarchDrawTab144-member").click();
    const structural=await page.locator("#modeColumn").isVisible();
    await page.locator("#sarchDrawTab144-edit").click();
    const eraser=await page.locator("#modeErase").isVisible();
    await page.locator("#modeSelect").click();
    const initialHidden=!(await page.locator("#sarchEraseOptions148").isVisible());
    await page.locator("#modeErase").click();
    const eraserOptionsVisible=await page.locator("#sarchEraseOptions148").isVisible()&&
      await page.locator("#eraseSize").isVisible()&&await page.locator("#eraseMode").isVisible();
    const eraserClickedState=await page.evaluate(()=>{
      const b=document.getElementById("modeErase"),o=document.getElementById("sarchEraseOptions148"),p=document.getElementById("eraseSize");
      return {active:b?.className,optionHidden:o?.hidden,optionDisplay:o?getComputedStyle(o).display:null,
        sliderVisible:p?getComputedStyle(p).display:null,sliderRect:p?.getBoundingClientRect()?.toJSON(),
        mode:document.getElementById("eraseMode")?.value,buttonParent:b?.parentElement?.className};
    });
    const buttonGrouped=await page.locator("#modeErase").evaluate(el=>el.parentElement?.classList.contains("sarch-eraser-unit-v148"));
    await page.locator("#modeSelect").click();
    const hiddenAfter=!(await page.locator("#sarchEraseOptions148").isVisible());
    const eraserDebug=await page.evaluate(()=>{
      const button=document.getElementById("modeErase"),el=document.getElementById("sarchEraseOptions148"),wrapper=document.querySelector(".sarch-eraser-unit-v148");
      return {buttonParent:button?.parentElement?.className,buttonClasses:button?.className,
        optionParent:el?.parentElement?.className,optionsHidden:el?.hidden,optionsChildren:[...el?.children||[]].map(x=>x.id||x.outerHTML.slice(0,100)),
        wrapper:!!wrapper,wrapperChildren:[...wrapper?.children||[]].map(x=>x.id)};
    });

    const output=await page.locator("#side > .sm-drawing-output").isVisible()&&await page.locator("#sarchShare142").isVisible();
    const compact=await page.locator("#side .sarch-draw-export-grid-v144>button").count()===7;
    const cameraDocked=await page.locator("#sarchDrawTabs144 #sm52FixedCamera").count()===1;
    const helpCollapsed=await page.locator(".sarch-draw-output-help-v144").evaluateAll(els=>els.length===2&&els.every(el=>!el.open));
    const noExtras=await page.locator("#sarchFloor135 .sarch-floor-more-v135").count()===0;
    const noLegacy=await page.locator("#sarchDrawSurface144 .sarch-draw-legacy-v144,#sarchDrawSurface144 .sarch-draw-more-v144").count()===0;
    await page.locator("#sarchDrawTab144-edit").click();
    const freeVisible=await page.locator("#modeFree").isVisible();
    await page.locator("#sarchDrawTab144-outer").click();
    const drawing=freeVisible&&await page.locator("#modeRect").isVisible()&&await page.locator("#sarchOuterThickness").isVisible();
    if(width===1280){
      await page.locator("#sarchOuterThickness").fill("200");
      await page.locator("#modeRect").click();
      const countBefore=await page.evaluate(()=>paths.length);
      const canvas=page.locator("#drawing"),b=await canvas.boundingBox();
      await page.mouse.move(b.x+b.width*.25,b.y+b.height*.25);
      await page.mouse.down();await page.mouse.move(b.x+b.width*.65,b.y+b.height*.65,{steps:12});await page.mouse.up();
      const result=await page.evaluate(()=>{const p=paths.at(-1);return {kind:p?.kind,closed:p?.closed,loops:p?wallLoops(p):[],thickness:p?.thickness,count:paths.length,outline:document.querySelectorAll("[data-wall-outline]").length,preview:document.querySelectorAll("[data-wall-preview]").length}});
      report(id,"rectangle creates two wall contours",result.count===countBefore+1&&result.outline===1&&result.preview===0&&result.kind==="wall"&&result.closed&&result.thickness===200&&result.loops.length===2&&JSON.stringify(result.loops[0])!==JSON.stringify(result.loops[1]),JSON.stringify(result));
      const dims=await page.evaluate(()=>{const pi=paths.length-1;const p=paths[pi];for(const [i,n] of [[0,10000],[1,5000],[2,10000],[3,5000]]){selected={type:'edge',pi,i};document.getElementById('edgeLength').value=n;applyEdge()}return {lengths:p.pts.map((_,i)=>Math.round(segLen(p,i))),rectangle:axisRectangle(p),snap:snapInterior({x:99,y:22},{x:0,y:20},10,[[{x:100,y:0},{x:100,y:60}]])}});
      report(id,"rectangle measured opposite sides and 90-degree wall snap",dims.rectangle&&dims.lengths.join()==="10000,5000,10000,5000"&&dims.snap.x===100&&dims.snap.y===20,JSON.stringify(dims));
      const dxf=await page.evaluate(async()=>{const saved={paths,members,doors,unitScale,download};let output=null;try{paths=[{kind:"wall",wallRole:"exterior",closed:true,wallAlign:"left",thickness:200,pts:[{x:0,y:0},{x:500,y:0},{x:500,y:250},{x:0,y:250}]}];members=[];doors=[];unitScale=20;download=(blob)=>{output=blob};exportDXF();const raw=(await output.text()).replace(/\r\n/g,'\n'),a=raw.split("0\nSECTION\n2\nENTITIES\n")[1].split("0\nENDSEC\n")[0].trim().split("\n"),xs=[],ys=[];for(let i=0;i+1<a.length;i+=2){if(a[i]==="10"||a[i]==="11")xs.push(Number(a[i+1]));if(a[i]==="20"||a[i]==="21")ys.push(Number(a[i+1]));}return {mm:raw.includes("$INSUNITS\n70\n4\n"),format:raw.includes("$ACADVER\n1\nAC1015\n")&&raw.includes("2\nTABLES\n")&&raw.includes("2\nBLOCKS\n")&&raw.includes("2\nVPORT\n")&&raw.includes("2\nEXTERIOR_WALL\n"),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys),finite:[...xs,...ys].every(Number.isFinite)}}finally{paths=saved.paths;members=saved.members;doors=saved.doors;unitScale=saved.unitScale;download=saved.download}});
      report(id,"CAD DXF actual millimetre dimensions",dxf.mm&&dxf.format&&dxf.finite&&Math.abs(dxf.width-10000)<.01&&Math.abs(dxf.height-5000)<.01,JSON.stringify(dxf));
      await page.locator("#modeRect").click();
      await page.mouse.click(b.x+b.width*.4,b.y+b.height*.4);
      report(id,"rectangle tap does not create phantom box",await page.evaluate(()=>paths.length)===countBefore+1);
      await page.locator("#sarchDrawTab144-wall").click();
      await page.locator("#modeWall").click();
      const wallBefore=await page.evaluate(()=>paths.length);
      await page.mouse.move(b.x+b.width*.36,b.y+b.height*.32);await page.mouse.down();await page.mouse.move(b.x+b.width*.36,b.y+b.height*.55,{steps:12});await page.mouse.up();
      const wallResult=await page.evaluate(()=>{const p=paths.at(-1);return {count:paths.length,role:p?.wallRole,finite:p?.pts.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)),outline:!!document.querySelector('[data-wall-outline="'+(paths.length-1)+'"]'),mode:tool}});
      report(id,"interior wall real pointer drag renders and remains active",wallResult.count===wallBefore+1&&wallResult.role==="interior"&&wallResult.finite&&wallResult.outline&&wallResult.mode==="wall",JSON.stringify(wallResult));
      await page.locator("#sarchDrawTab144-edit").click();
      await page.locator("#modeSelect").click();
    }
    report(id,"drawing concise edit and right-side output",
      initCount===5&&!(await page.locator('#sarchDrawTab144-export').count())&&!(await page.locator('.sarch-plan-quick').count())&&labels.join("").includes("편집")&&structural&&eraser&&initialHidden&&
      eraserOptionsVisible&&buttonGrouped&&hiddenAfter&&output&&compact&&cameraDocked&&
      helpCollapsed&&noExtras&&noLegacy&&drawing&&Object.values(counts).every(n=>n===1),
      JSON.stringify({labels,counts,structural,eraser,initialHidden,eraserOptionsVisible,buttonGrouped,
      hiddenAfter,output,compact,cameraDocked,helpCollapsed,noExtras,noLegacy,drawing,eraserClickedState,eraserDebug}));
  }
  if(mod==="survey"){
    await page.locator("#smUtilityTab").click();
    const opened=await page.locator("#smUtilityGroup").isVisible();
    await page.locator("#smFieldTab").click();
    const returned=await page.locator("#smFieldGroup").isVisible();
    report(id,"survey tool tab switches",opened&&returned);
    if(width===1280){
      const crackWidths=await page.evaluate(()=>{
        const old=state,oldSelection=selected;
        let result={};
        try{
          const temp={id:886600,pageId:state.activePage,types:['구조체 균열'],point:{x:60,y:80},
            width:'0.15',length:'1000',count:1,photos:[]};
          state={...state,defects:[...state.defects,temp]};
          selected=temp.id;refresh();
          const select=document.getElementById('widthPreset');
          const back=document.getElementById('widthCustomBack');
          const read=()=>[...select.options].map(o=>o.value).filter(v=>v&&v!=='__custom__');
          const before=read();
          back?.click();
          const after=read();
          result={before,after,oldValueSaved:temp.width==='0.15',
            valid:!before.includes('0.05')&&!before.includes('0.15')&&!before.includes('0.25')&&
              !after.includes('0.05')&&!after.includes('0.15')&&!after.includes('0.25')&&
              ['0.1','0.2','0.3','0.5'].every(x=>after.includes(x))};
        }catch(error){result={error:String(error)}}finally{state=old;selected=oldSelection;refresh();draw()}
        return result;
      });
      report(id,"crack width preset is 0.1 mm only; historical 0.15 stays editable but not in list",
        !!crackWidths.valid&&crackWidths.oldValueSaved,
        JSON.stringify(crackWidths).slice(0,580));
      const unitEditor=await page.evaluate(()=>{
        const old=state,oldSelection=selected;
        try{
          const d={id:886601,pageId:state.activePage,types:['구조체 균열'],point:{x:60,y:80},width:'0.15',length:'1000',count:1,photos:[]};
          state={...state,defects:[...state.defects,d]};selected=d.id;refresh();
          const el=id=>document.getElementById(id),labels=id=>[...el(id).options].map(o=>o.textContent);
          const ordinary=labels('widthPreset').includes('0.1mm')&&labels('lengthPreset').includes('1m')&&!labels('lengthPreset').some(v=>v.endsWith('mm'))&&el('widthCustom').value==='0.15';
          el('lengthPreset').value='__custom__';el('lengthPreset').dispatchEvent(new Event('change',{bubbles:true}));
          el('lengthCustom').value='1.234';el('lengthCustom').dispatchEvent(new Event('input',{bubbles:true}));
          const crackLengthCustom=d.length==='1234'&&Math.abs(measuredQty(d)-.15*1234/1000000)<1e-10;
          el('lengthCustomBack').click();el('lengthPreset').value='1000';el('lengthPreset').dispatchEvent(new Event('change',{bubbles:true}));
          const select=el('typeSelect');select.value='마감재 열화';select.dispatchEvent(new Event('change',{bubbles:true}));
          const mixed=labels('widthPreset').includes('0.5m')&&labels('lengthPreset').includes('1m')&&d.width==='0.15'&&d.length==='1000';
          el('widthCustomBack').click();el('widthPreset').value='500';el('widthPreset').dispatchEvent(new Event('change',{bubbles:true}));
          el('lengthPreset').value='2000';el('lengthPreset').dispatchEvent(new Event('change',{bubbles:true}));
          const preset=d.width==='500'&&d.length==='2000'&&Math.abs(measuredQty(d)-1)<1e-9;
          el('widthPreset').value='__custom__';el('widthPreset').dispatchEvent(new Event('change',{bubbles:true}));el('widthCustom').value='0.123';el('widthCustom').dispatchEvent(new Event('input',{bubbles:true}));
          const custom=d.width==='123'&&Math.abs(measuredQty(d)-.246)<1e-9;
          d.types=['구조체 망상균열'];refresh();const network=labels('widthPreset').includes('0.1m');
          d.types=['비구조체 이질재 균열'];refresh();const joint=labels('widthPreset').includes('0.1m')&&defectGroup(d)==='비구조체';
          const order=[...el('typeSelect').querySelectorAll('optgroup')][1];const names=[...order.querySelectorAll('option')].map(o=>o.textContent);
          return {ordinary,crackLengthCustom,mixed,preset,custom,network,joint,order:names.slice(0,4).join('|')==='균열|이질재 균열|마감재 열화|누수흔적'};
        }catch(e){return {error:String(e)}}finally{state=old;selected=oldSelection;refresh();draw()}
      });
      report(id,"ordinary crack width mm, all lengths m, mixed and map/joint crack m",Object.values(unitEditor).every(x=>x===true),JSON.stringify(unitEditor));
      const nineColumnReport=await page.evaluate(async()=>{
        const samples={project:'QA 임시 현장',pages:[{name:'지상1층'}],defects:[
          {id:601,pageId:0,location:'정면 기둥',types:['콘크리트 손상(박리·박락·파손)'],width:100,length:200,count:1,photos:[]},
          {id:602,pageId:0,location:'좌측면 벽체',types:['구조체 균열'],width:.1,length:1000,count:9,photos:[]},
          {id:603,pageId:0,location:'좌측면 벽체',types:['마감재 손상','균열'],width:.2,length:4000,count:1,photos:[]},
          {id:604,pageId:0,location:'배면 벽체',types:['마감재 손상'],width:1000,length:2000,count:1,photos:[]},
          {id:605,pageId:0,location:'우측면 기둥',types:['철근노출'],width:100,length:300,count:1,countEAExplicit:true,photos:[]}
        ]};
        const original=JSON.stringify(samples);
        try{
          const zip=new JSZip(),api=window.SARCHDefectStatusV157;
          api.build(zip,samples);
          const binary=await zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
          const reopened=await JSZip.loadAsync(binary);
          const xml=await reopened.file('xl/worksheets/sheet1.xml').async('string');
          const doc=new DOMParser().parseFromString(xml,'application/xml');
          const byAddress=ref=>{
            const cell=[...doc.getElementsByTagName('c')].find(x=>x.getAttribute('r')===ref);
            return cell?.getElementsByTagName('t')[0]?.textContent||'';
          };
          const expected=[['0.1','0.2','-'],['0.1','1.0','9'],['0.0002','4.0','-'],['1.0','2.0','-'],['0.1','0.3','1']];
          const actual=expected.map((_,i)=>['E','F','G'].map(c=>byAddress(c+(i+4))));
          const preset=Array.from({length:20},(_,i)=>Number(((i+1)/10).toFixed(1)));
          return {valid:!doc.querySelector('parsererror'),nineCols:xml.includes('A1:I1')&&xml.includes('A2:I2')&&
            byAddress('E3')==='폭(mm)/\n가로(m)'&&byAddress('F3')==='길이(m)/\n세로(m)'&&byAddress('G3')==='개수',
            cellValues:JSON.stringify(actual)===JSON.stringify(expected),dataUnchanged:JSON.stringify(samples)===original,
            byteLength:binary.length,actual,presetExpected:!preset.includes(.15)&&preset.includes(.1)&&preset.includes(.2)};
        }catch(error){return {error:String(error)}}
      });
      report(id,"defect register exports width, length, optional EA in valid nine-column XLSX",
        nineColumnReport.valid&&nineColumnReport.nineCols&&nineColumnReport.cellValues&&nineColumnReport.dataUnchanged&&
        nineColumnReport.byteLength>2000&&nineColumnReport.presetExpected,
        JSON.stringify(nineColumnReport).slice(0,800));
    }
    if(width===1280){
      const allRates=await page.evaluate(()=>{
        const original=structuredClone(state),samples=[
          {id:901,types:['구조체 누수흔적'],repair:{rate:'',materialRate:null,otherRate:null}},
          {id:902,types:['구조체 균열'],width:.2,length:900,repair:{}},
          {id:903,types:['비구조체 균열'],width:.2,length:300,repair:{rate:null,materialRate:'',otherRate:''}},
          {id:904,types:['마감재 손상(박리·박락·들뜸·탈락)'],repair:{rate:95.428}},
          {id:905,types:['철근노출'],repair:{rate:null,materialRate:'NaN',otherRate:'undefined'}},
          {id:906,types:['구조체 박락'],repair:{}},
          {id:907,types:[],repair:{}}
        ].map(d=>({...d,pageId:0,point:{x:40,y:50},count:1,photos:[]}));
        let result={};
        try{
          state.pages=[{name:'QA 가상 현장',image:''}];
          state.defects=samples;state.nextId=908;
          const before=JSON.stringify(state.defects);
          renderRepair();
          const keys=['rate','materialRate','otherRate'];
          const rows=[...document.querySelectorAll('#repairCostRows tr')].map(tr=>{
            const values=keys.map(k=>tr.querySelector('input[data-key="'+k+'"]')?.value??'');
            return {values,numeric:values.every(v=>v!==''&&Number.isFinite(Number(v))&&Number(v)>0)};
          });
          const xls=repairRows().map(({d,rule})=>{
            const parts=sm180RateBreakdown(rule),q=sm182CostQty(d);
            return {ready:parts.complete&&Number.isFinite(parts.unitRate)&&parts.unitRate>0&&Number.isFinite(q.qty)};
          });
          result={count:rows.length,allFilled:rows.every(r=>r.numeric),xlsxReady:xls.every(x=>x.ready),
            preservesSaved:before===JSON.stringify(state.defects),
            manualRatePreserved:rows[3]?.values[0]==='95.428',rates:rows.map(x=>x.values)};
        }catch(err){result={error:String(err)}}finally{state=original;renderRepair()}
        return result;
      });
      report(id,"all three indicative repair prices auto-populated for current and legacy defects",
        allRates.count===7&&allRates.allFilled&&allRates.xlsxReady&&allRates.preservesSaved&&allRates.manualRatePreserved,
        JSON.stringify(allRates).slice(0,850));
    }
    if(width===1280){
      const photoUnderMap=await page.evaluate(()=>{
        const section=document.getElementById("frontPhotoWorkspace"),board=document.getElementById("board");
        const area=board?.closest("section.panel"),photo=section?.getBoundingClientRect(),drawing=board?.getBoundingClientRect();
        const inMapPanel=!!section&&section.parentElement===area;
        const afterDrawing=!!photo&&!!drawing&&photo.top>drawing.bottom;
        const sameColumn=!!photo&&!!drawing&&Math.abs(photo.left-drawing.left)<28&&photo.right<=drawing.right+28;
        const fields=['projectName','drawingName'].map(id=>document.getElementById(id));
        const hiddenFields=fields.every(e=>e?.type==='hidden'&&e.getClientRects().length===0);
        const upperControls=['renameSite','pageLabel'].every(id=>document.getElementById(id)?.getClientRects().length>0);
        return {inMapPanel,afterDrawing,sameColumn,hiddenFields,upperControls};
      });
      report(id,"front photos follow drawing without duplicate visible site or drawing fields",
        Object.values(photoUnderMap).every(Boolean),JSON.stringify(photoUnderMap));
      const frontCapture=await page.evaluate(async()=>{
        const original=state,originalSite=siteId,originalPersist=persist,originalAlert=window.alert;
        const alerts=[];let saves=0;
        try{
          persist=()=>{saves++};window.alert=m=>alerts.push(String(m));
          const c=document.createElement('canvas');c.width=10;c.height=10;
          const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
          function choose(input){const dt=new DataTransfer();dt.items.add(new File([blob],'qa.png',{type:'image/png'}));input.files=dt.files;input.dispatchEvent(new Event('change'));}
          state=structuredClone(original);state.albumPhotos={inside:[],outside:[]};renderFrontPhotoWorkspace();
          const same=document.querySelector('#frontInside input[type=file]');
          state=structuredClone(state);state.albumPhotos.inside[0]={label:'지상2층 복도 전경',floor:'지상2층',space:'복도',image:''};
          choose(same);
          for(let i=0;i<100&&!state.albumPhotos.inside[0].image&&!alerts.length;i++)await new Promise(r=>setTimeout(r,30));
          const sameSite=!!state.albumPhotos.inside[0].image&&state.albumPhotos.inside[0].label==='지상2층 복도 전경'&&saves===1&&alerts.length===0;
          const other=document.querySelectorAll('#frontInside input[type=file]')[2];
          siteId=originalSite+'-qa-other';state=structuredClone(state);state.albumPhotos={inside:[],outside:[]};choose(other);
          for(let i=0;i<100&&!alerts.length;i++)await new Promise(r=>setTimeout(r,30));
          return {sameSite,otherSiteBlocked:state.albumPhotos.inside.length===0&&saves===1&&alerts.length===1};
        }finally{state=original;siteId=originalSite;persist=originalPersist;window.alert=originalAlert;renderFrontPhotoWorkspace()}
      });
      report(id,"front camera survives same-site state replacement and blocks cross-site registration",frontCapture.sameSite&&frontCapture.otherSiteBlocked,JSON.stringify(frontCapture));
      const pageCopy=await page.evaluate(async()=>{
        const original=state,originalPersist=persist,originalAsk=SARCHText285.ask,originalUndo=undoStack.slice(),originalSelected=selected;
        try{
          persist=()=>{};
          const data=structuredClone(state);state=data;
          const canvas=document.createElement('canvas');canvas.width=50;canvas.height=30;
          const image=canvas.toDataURL();
          state.pages=[{name:'지상1층',image,rotation:90,sketch:{strokes:[],width:50,height:30}},{name:'지상2층',image}];
          state.activePage=0;state.defects=[];selected=null;refreshPages();
          const btn=document.getElementById('sm294CopyPage'),del=document.getElementById('removePage'),add=document.getElementById('sm46AddBlank');
          const order=del.parentElement===btn.parentElement&&btn.parentElement===add.parentElement&&!!(del.compareDocumentPosition(btn)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(btn.compareDocumentPosition(add)&Node.DOCUMENT_POSITION_FOLLOWING);
          SARCHText285.ask=async()=> '외부';
          await btn.onclick();
          const copied=state.activePage===1&&state.pages.length===3&&state.pages[1].name==='외부'&&state.pages[1].image===image&&state.pages[1].rotation===90&&state.pages[1].sketch!==state.pages[0].sketch&&state.defects.length===0;
          document.getElementById('undo').click();
          const undone=state.pages.length===2&&state.activePage===0;
          return {order,copied,undone};
        }finally{state=original;persist=originalPersist;SARCHText285.ask=originalAsk;undoStack.splice(0,undoStack.length,...originalUndo);selected=originalSelected;refreshPages();loadImage(state.pages[state.activePage]?.image||null);refresh();updateUndo()}
      });
      report(id,"survey drawing copy placement, independent background and undo",Object.values(pageCopy).every(Boolean),JSON.stringify(pageCopy));
      const nonstructural=await page.evaluate(async()=>{
        const previous=state,owner=siteId,originalPersist=persist,originalAlert=window.alert;let saves=0,alerts=[];
        try{
          persist=()=>{saves++};window.alert=m=>alerts.push(String(m));
          state=structuredClone(previous);state.albumPhotos={inside:[],outside:[]};renderFrontPhotoWorkspace();
          const input=document.getElementById('frontNonstructuralGallery'),c=document.createElement('canvas');c.width=20;c.height=15;
          const blob=await new Promise(r=>c.toBlob(r,'image/png'));
          const dt=new DataTransfer();dt.items.add(new File([blob],'qa.png',{type:'image/png'}));input.files=dt.files;input.dispatchEvent(new Event('change'));
          for(let i=0;i<100&&!state.albumPhotos.nonstructural.length&&!alerts.length;i++)await new Promise(r=>setTimeout(r,30));
          const saved=state.albumPhotos.nonstructural.length===1&&state.albumPhotos.inside.length===0&&saves===1;
          const image=document.querySelector('#frontNonstructural img');image?.click();
          const viewer=document.getElementById('sarchPhotoViewer292'),opened=viewer.open&&viewer.querySelector('img').src===image?.src;
          document.getElementById('sarchPhotoClose292').click();
          const closed=!viewer.open;
          const noCaption=!document.querySelector('#frontNonstructural select,#frontNonstructural textarea,#frontNonstructural input');
          return {saved,opened,closed,noCaption};
        }finally{state=previous;siteId=owner;persist=originalPersist;window.alert=originalAlert;renderFrontPhotoWorkspace()}
      });
      report(id,"photo-only nonstructural album saves separately and opens full-size viewer",Object.values(nonstructural).every(Boolean),JSON.stringify(nonstructural));
      const internalPhotos=await page.evaluate(async()=>{
        const previous=structuredClone(state.albumPhotos||{outside:[],inside:[]});
        const originalDownload=window.download,originalAlert=window.alert;
        const alerts=[];
        let result={slots:0,labelSaved:false,photoCounter:'',hwpVerified:false};
        try{
          const testCanvas=document.createElement('canvas');
          testCanvas.width=30;testCanvas.height=20;
          const g=testCanvas.getContext('2d');g.fillStyle='#8acde0';g.fillRect(0,0,30,20);
          const floors=['지상1층','지상1층','지상1층','지하2층','지상1층','옥상','옥탑층','지상10층','지하10층','미분류'];
          const colors=floors.map((_,i)=>[20+i*20,80,150]);
          state.albumPhotos.inside=floors.map((floor,i)=>{
            g.fillStyle='rgb('+colors[i].join(',')+')';g.fillRect(0,0,30,20);
            return {floor,space:'QA '+(i+1),label:floor+' QA '+(i+1)+' 내부 전경',image:testCanvas.toDataURL('image/jpeg',.95)};
          });
          state.albumPhotos.inside.splice(9,0,{label:'옥탑층 미등록',image:''});
          // Include a legacy caption without explicit floor metadata.
          delete state.albumPhotos.inside[4].floor;delete state.albumPhotos.inside[4].space;
          const before=JSON.stringify(state.albumPhotos);
          const order=[6,5,7,0,1,2,4,3,8,9];
          const expected=order.map(i=>floors[i]+' QA '+(i+1)+' 내부 전경');
          const sorted=sm257InteriorExport();
          result.sorted=sorted.slice(0,10).map(x=>x.label).join('|')===expected.join('|')&&sorted.slice(10).every(x=>!x.image);
          result.sourceIntact=JSON.stringify(state.albumPhotos)===before;
          const savedOpen=window.open;let html='';
          try{window.open=()=>({document:{open(){},write(x){html+=x},close(){}}});document.getElementById('albumPrint').onclick();}
          finally{window.open=savedOpen}
          const printDoc=new DOMParser().parseFromString(html,'text/html');
          const printCards=[...printDoc.querySelectorAll('.albumPage')].filter(e=>e.querySelector('h2')?.textContent.startsWith('시설물의 부위별 사진')).flatMap(e=>[...e.querySelectorAll('.photoCard')]);
          result.printSorted=printCards.slice(0,10).every((card,i)=>card.querySelector('.photoDesc')?.textContent===expected[i]&&card.querySelector('img')?.getAttribute('src')===sorted[i].image)&&printCards.length===12;
          renderFrontPhotoWorkspace();
          result.slots=document.querySelectorAll('#frontInside .front-photo-card').length;
          result.photoCounter=document.querySelector('#frontInsideCount')?.textContent||'';
          result.labelSaved=albumSlot('inside',6).label==='옥탑층 QA 7 내부 전경';
          let capture=null;
          window.download=(blob,name)=>{capture={blob,name}};
          window.alert=m=>alerts.push(String(m));
          await exportAlbumHwpx();
          if(capture){
            const zip=await JSZip.loadAsync(capture.blob);
            const section=await zip.file('Contents/section0.xml').async('string');
            const manifest=await zip.file('Contents/content.hpf').async('string');
            const xml=new DOMParser().parseFromString(section,'application/xml');
            const hpf=new DOMParser().parseFromString(manifest,'application/xml');
            const ns='http://www.hancom.co.kr/hwpml/2011/paragraph';
            const texts=[...xml.getElementsByTagNameNS(ns,'t')].map(x=>x.textContent);
            const actual=texts.filter(t=>expected.includes(t));
            const colorMatches=[];
            for(let i=0;i<order.length;i++){
              const file=zip.file('BinData/'+(i<6?'albumPhoto'+(i+4):'albumInteriorExtra'+(i+1))+'.jpg');
              if(!file){colorMatches.push(false);continue;}
              const bm=await createImageBitmap(new Blob([await file.async('uint8array')],{type:'image/jpeg'}));
              g.drawImage(bm,0,0,30,20);bm.close();
              const pix=g.getImageData(15,10,1,1).data;
              colorMatches.push(colors[order[i]].every((v,k)=>Math.abs(v-pix[k])<9));
            }
            result.hwpVerified=!!zip.file('BinData/albumInteriorExtra7.jpg')&&
              actual.join('|')===expected.join('|')&&colorMatches.every(Boolean)&&JSON.stringify(state.albumPhotos)===before&&
              manifest.includes('albumInteriorExtra7')&&
              !xml.querySelector('parsererror')&&!hpf.querySelector('parsererror');
            result.hwpSize=capture.blob.size;
          }
          result.alerts=alerts;
        }catch(err){result.error=String(err)}
        finally{
          state.albumPhotos=previous;
          renderFrontPhotoWorkspace();
          window.download=originalDownload;
          window.alert=originalAlert;
        }
        return result;
      });
      report(id,"12 interior slots, top-down floor sorting and matched images in print/HWPX",
        internalPhotos.slots===12&&internalPhotos.labelSaved&&internalPhotos.photoCounter.includes('/ 12장')&&internalPhotos.hwpVerified&&internalPhotos.sorted&&internalPhotos.sourceIntact&&internalPhotos.printSorted,
        JSON.stringify(internalPhotos).slice(0,500));
      await page.evaluate(()=>{
        window.__qaSurveyBeforeMerge=structuredClone(state);
        const picture=document.createElement("canvas");picture.width=640;picture.height=400;
        picture.getContext("2d").fillStyle="white";
        picture.getContext("2d").fillRect(0,0,640,400);
        state.pages=[{name:"QA 1층",image:picture.toDataURL("image/png")}];
        state.activePage=0;
        state.defects=[
          {id:801,pageId:0,point:{x:70,y:80},types:["철근노출"],width:"",length:"",count:1,photos:[]},
          {id:802,pageId:0,point:{x:210,y:180},types:["철근노출"],width:"",length:"",count:1,photos:[]},
          {id:803,pageId:0,point:{x:450,y:260},types:["철근노출"],width:"",length:"",count:1,photos:[]}
        ];
        state.nextId=804;selected=null;loadImage(state.pages[0].image);refresh();
      });
      await page.waitForFunction(()=>typeof img!=="undefined"&&img?.width===640);
      await page.evaluate(()=>{
        window.__qaRegionRestore={defects:structuredClone(state.defects),nextId:state.nextId};
        document.getElementById("autoCamera").checked=false;
      });
      await page.locator("#sm170RectBtn").click();
      const firstOn=await page.evaluate(()=>mode==="region"&&document.getElementById("sm170RectBtn").classList.contains("active"));
      await page.locator("#sm170RectBtn").click();
      const secondOff=await page.evaluate(()=>mode==="pin"&&!document.getElementById("sm170RectBtn").classList.contains("active"));
      await page.locator("#sm170RectBtn").click();
      await page.locator("#smUtilityTab").click();
      const tabCancel=await page.evaluate(()=>mode==="pin");
      await page.locator("#smFieldTab").click();
      await page.locator("#sm170RectBtn").click();
      await page.locator("#canvas").scrollIntoViewIfNeeded();
      const box=await page.locator("#canvas").boundingBox();
      const coords=await page.evaluate(()=>({
        a:screen({x:290,y:110}),b:screen({x:385,y:165})
      }));
      await page.mouse.move(box.x+coords.a.x,box.y+coords.a.y);
      await page.mouse.down();
      await page.mouse.move(box.x+coords.b.x,box.y+coords.b.y,{steps:7});
      await page.mouse.up();
      const dragCheck=await page.evaluate(()=>({
        mode,
        regionCount:currentDefects().filter(d=>Array.isArray(d.regions)&&d.regions.length).length,
        total:currentDefects().length,
        selectedRegion:!!state.defects.find(d=>d.id===selected)?.regions?.length
      }));
      report(id,"region tool toggle, outside cancel, and drag auto-exit",
        firstOn&&secondOff&&tabCancel&&dragCheck.mode==="pin"&&dragCheck.regionCount===1&&dragCheck.total===4&&dragCheck.selectedRegion,
        JSON.stringify({firstOn,secondOff,tabCancel,...dragCheck}));
      await page.evaluate(()=>{
        const orig=window.__qaRegionRestore;
        state.defects=orig.defects;state.nextId=orig.nextId;delete window.__qaRegionRestore;
        selected=null;sm170RegionPicks.clear();sm170Preview=null;setMode("pin");persist();refresh();draw();
      });
      // Select one real defect to reveal label and circle cardinal handles.
      await page.evaluate(()=>{
        selected=currentDefects()[0].id;
        if(!showDefectLabels)document.getElementById('labelToggle').click();
        refresh();draw();
      });
      const options=await page.evaluate(()=>{
        const all=sm177Handles.filter(h=>h.sourceId===currentDefects()[0].id);
        return {all:all.length,circle:all.find(h=>h.target==='circle'&&h.side==='bottom'),
          label:all.find(h=>h.target==='label'&&h.side==='top')};
      });
      const cb=await page.locator("#canvas").boundingBox();
      const tap=async pos=>{
        await page.mouse.move(cb.x+pos.x,cb.y+pos.y);
        await page.mouse.down();await page.mouse.up();
      };
      if(options.all===8){await tap(options.circle);await tap(options.label)}
      const snapped=await page.evaluate(()=>{
        const d=currentDefects()[0];
        return {circle:d.linkCircleSide,label:d.linkLabelSide,handles:sm177Handles.length,
         segments:sm177Segments.filter(s=>s.id===d.id).length};
      });
      report(id,"connector label and defect-circle endpoints independently snap to four sides",
        options.all===8&&snapped.circle==='bottom'&&snapped.label==='top'&&snapped.segments===2,
        JSON.stringify(snapped));
      await page.evaluate(()=>{selected=null;refresh();draw()});
      const unselected=await page.evaluate(()=>sm177Handles.length===0&&sm177Segments.length>=6);
      report(id,"unselected connector shows line without green edit handles",unselected);
      await page.evaluate(()=>{
        selected=currentDefects()[0].id;refresh();draw();
      });
      const retained=await page.evaluate(()=>{
        const d=currentDefects()[0];return d.linkCircleSide==='bottom'&&d.linkLabelSide==='top';
      });
      report(id,"connector endpoint choices persist after redraw",retained);
      await page.evaluate(()=>{selected=null;refresh();draw()});
      const firstRow=page.locator("#list .sm75-defect-main").first();
      await firstRow.scrollIntoViewIfNeeded();
      const firstBox=await firstRow.boundingBox();
      await page.mouse.move(firstBox.x+firstBox.width/2,firstBox.y+firstBox.height/2);
      await page.mouse.down();await page.waitForTimeout(600);await page.mouse.up();
      const held=await page.evaluate(()=>sm163MergeMode&&sm163Chosen.size===1&&!document.getElementById('sm192GroupBar').hidden);
      await page.locator("#list .sm75-defect-main").nth(1).click();
      await page.locator("#list .sm75-defect-main").nth(2).click();
      const picked=held&&await page.evaluate(()=>sm163MergeMode&&sm163Chosen.size===3);
      await page.locator("#sm163MergeToggle").click();
      const grouped=await page.evaluate(()=>{
        const ds=currentDefects();
        return !sm163MergeMode&&new Set(ds.map(d=>d.mergeGroupId)).size===1&&
          ds.every(d=>!!d.mergeGroupId)&&annotationRects.length===1;
      });
      report(id,"defect group selection and single label",picked&&grouped);
      const representative=await page.evaluate(()=>{
        const ds=currentDefects(),saved=ds.map(d=>d.mergeMasterId),old=selected;
        try{
          ds.forEach(d=>d.mergeMasterId=ds.at(-1).id);selected=null;draw();
          const on=annotationRects.length===1&&annotationRects[0].id===ds.at(-1).id;
          const text=[],circles=[],g={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},stroke(){},fill(){},arc(x,y){circles.push([x,y])},strokeRect(){},measureText(t){return {width:t.length*8}},fillText(t){text.push(String(t))}};
          sm192RenderMarks(g,ds,img,true);
          return {on,onlyMasterCircle:circles.length===1,masterText:text.includes(defectLabel(ds.at(-1))),firstMetadata:ds.every(d=>d.mergeMasterId===ds.at(-1).id)};
        }finally{ds.forEach((d,i)=>{if(saved[i]===undefined)delete d.mergeMasterId;else d.mergeMasterId=saved[i]});selected=old;draw()}
      });
      report(id,"merged representative remains sole label and other locations are arrow-only",Object.values(representative).every(Boolean),JSON.stringify(representative));
      const logicalCopy=await page.evaluate(()=>{const ds=currentDefects(),before=JSON.stringify(ds),clip={width:img.width,height:img.height,records:structuredClone(ds)};const next=sm289Clones(clip,1,img.width*2,img.height*2,10000);return {oneNumber:ds.every(d=>pageNumber(d)===pageNumber(ds[0])),oneRow:document.querySelectorAll("#list .sm75-defect-main").length===1,copy:next.ds.length===ds.length&&next.ds.every((d,i)=>d.id!==ds[i].id&&d.pageId===1&&d.point.x===ds[i].point.x*2&&JSON.stringify(d.photos)===JSON.stringify(ds[i].photos)&&d.memo===ds[i].memo),group:next.ds.every(d=>d.mergeGroupId===next.ds[0].mergeGroupId&&d.mergeGroupId!==ds[0].mergeGroupId),unchanged:before===JSON.stringify(ds)};});
      report(id,"logical merge number and full cross drawing clone",Object.values(logicalCopy).every(Boolean),JSON.stringify(logicalCopy));
      const individualGroupedSides=await page.evaluate(()=>{
        const ds=currentDefects(),directions=['left','bottom','right'];
        let allHandles=true;
        try{
          ds.forEach((d,i)=>{
            selected=d.id;refresh();draw();
            const h=sm177Handles.find(h=>h.sourceId===d.id&&h.target==='label'&&h.side===directions[i]);
            if(!h){allHandles=false;return}
            sm177UpdateAnchor({sourceId:d.id,ownerId:ds[0].id,target:'label'},{x:h.x,y:h.y});
          });
          selected=null;refresh();draw();
          return {allHandles,sides:ds.map(d=>d.linkLabelSide),oneLabel:annotationRects.length===1,
            perDefectSegments:ds.map(d=>sm177Segments.filter(s=>s.id===d.id).length),
            sourceDataIntact:ds.every(d=>!!d.mergeGroupId)};
        }catch(error){return {error:String(error)}}
      });
      report(id,"merged markers have independent left, bottom, right annotation endpoints",
        individualGroupedSides.allHandles&&individualGroupedSides.oneLabel&&
        individualGroupedSides.sides.join('|')==='left|bottom|right'&&
        individualGroupedSides.perDefectSegments.every(n=>n===2)&&individualGroupedSides.sourceDataIntact,
        JSON.stringify(individualGroupedSides).slice(0,480));
      const mergedXlsx=await page.evaluate(async()=>{
        const ds=[{id:29,pageId:0,mergeGroupId:'merged',location:'지상4층 천장',types:['비구조체 누수흔적'],width:800,length:3000,count:1,photos:['p29'],causeEstimate:'대표원인'},
          ...[30,31,32].map((n,i)=>({id:n,pageId:0,mergeGroupId:'merged',location:'지상4층 벽체',types:['구조체 균열'],width:120+i,length:250+i,count:2+i,photos:['p'+n],causeEstimate:'다른원인'}))];
        const payload={project:'QA 층',pages:[{name:'지상4층'}],defects:ds},before=JSON.stringify(payload);
        try{
          const zip=new JSZip();
          const rows=window.SARCHDefectStatusV157.groups(payload)[0][1];
          window.SARCHDefectStatusV157.build(zip,payload);
          const actual=await JSZip.loadAsync(await zip.generateAsync({type:'uint8array'}));
          const xml=await actual.file('xl/worksheets/sheet1.xml').async('string');
          const doc=new DOMParser().parseFromString(xml,'application/xml');
          const get=addr=>[...doc.getElementsByTagName('c')].find(c=>c.getAttribute('r')===addr)?.getElementsByTagName('t')[0]?.textContent||'';
          const values=Array.from({length:4},(_,i)=>['C','D','E','F','G','H','I'].map(col=>get(col+(i+4))));
          return {numbers:rows.map(r=>r.d.id),master:rows.map(r=>r.reportDefect.id),values,
            sameValues:values.every(a=>JSON.stringify(a)===JSON.stringify(values[0])),
            dimensionsMatch:values[0]?.slice(0,5).join('|')==='천장|누수흔적|0.8|3.0|-',
            unchanged:before===JSON.stringify(payload),xmlValid:!doc.querySelector('parsererror')};
        }catch(error){return {error:String(error)}}
      });
      report(id,"merged defects export original member, dimensions, cause and remedy for every photo number",
        mergedXlsx.numbers?.join('|')==='29|30|31|32'&&mergedXlsx.master?.join('|')==='29|30|31|32'&&
        !mergedXlsx.sameValues&&mergedXlsx.dimensionsMatch&&mergedXlsx.unchanged&&mergedXlsx.xmlValid,
        JSON.stringify(mergedXlsx).slice(0,720));
      await page.evaluate(()=>sm192StartSelect(currentDefects()[1]));
      await page.locator("#sm163MergeRemove").click();
      const released=await page.evaluate(()=>{
        const ds=currentDefects();
        return !ds[1].mergeGroupId&&ds[0].mergeGroupId===ds[2].mergeGroupId&&
          annotationRects.length===2;
      });
      report(id,"release only selected group member",released);
      await page.evaluate(()=>sm192StartSelect(currentDefects()[0]));
      await page.locator("#sm163MergeRemove").click();
      const cleared=await page.evaluate(()=>currentDefects().every(d=>!d.mergeGroupId)&&annotationRects.length===3);
      report(id,"singleton group automatically dissolves",cleared);
      const regionFeature=await page.evaluate(()=>{
        const ds=currentDefects(),before=JSON.stringify(ds.map(d=>({id:d.id,photos:d.photos,types:d.types})));
        ds[0].regions=[{x:20,y:20,w:120,h:60}];
        ds[1].regions=[{x:90,y:45,w:65,h:120}];
        sm170RegionPicks.add(ds[0].id);sm170RegionPicks.add(ds[1].id);
        sm170CompleteRegionJoin();
        const joined=ds[0].regionGroupId&&ds[0].regionGroupId===ds[1].regionGroupId&&ds[0].mergeGroupId===ds[1].mergeGroupId;
        const after=JSON.stringify(ds.map(d=>({id:d.id,photos:d.photos,types:d.types})));
        const segments=[];
        const capture={save(){},restore(){},beginPath(){},moveTo(x,y){this.a=[x,y]},lineTo(x,y){segments.push([this.a,[x,y]])},stroke(){}};
        sm173PaintRegionUnion(capture,[ds[0],ds[1]],p=>p);
        return {joined,sourceIntact:before===after,segments:segments.length,oneLabel:annotationRects.length===2};
      });
      report(id,"joined rectangle regions draw L-shaped exterior without deleting source defects",
        regionFeature.joined&&regionFeature.sourceIntact&&regionFeature.segments>=6&&regionFeature.oneLabel,
        JSON.stringify(regionFeature));
      const regionRing304=await page.evaluate(()=>{
        const bands=[{x:20,y:20,w:160,h:20},{x:160,y:20,w:20,h:120},{x:20,y:120,w:160,h:20},{x:20,y:20,w:20,h:120}];
        const ds=bands.map((r,i)=>({id:8000+i,pageId:state.activePage,mergeGroupId:'qa-ring',mergeMasterId:8001,point:{x:r.x+r.w/2,y:r.y+r.h/2},regions:[r],types:['비구조체 누수흔적'],photos:['p'+i]}));
        const before=JSON.stringify(ds),make=()=>{const result={circles:[],text:[],lines:[],strokes:0};return {result,save(){},restore(){},beginPath(){},moveTo(x,y){this.a=[x,y]},lineTo(x,y){result.lines.push([...this.a,x,y]);this.a=[x,y]},closePath(){},stroke(){result.strokes++},fill(){},arc(x,y){result.circles.push([x,y])},strokeRect(){},measureText(t){return {width:t.length*8}},fillText(t){result.text.push(String(t))}}};
        const off=make();sm192RenderMarks(off,ds,img,false);
        const on=make(),labels=sm192RenderMarks(on,ds,img,true);
        const mixed=ds.map((d,i)=>i===3?{...d,regions:[]}:d),legacy=make();sm192RenderMarks(legacy,mixed,img,false);
        return {ring:sm304RegionEdges(ds).length===8,oneMarkerOff:off.result.circles.length===1&&off.result.lines.length===8,oneMarkerOn:on.result.circles.length===1&&labels.length===1&&labels[0].id===8001&&on.result.lines.length===10,mixedUnchanged:legacy.result.circles.length===4,sourceIntact:before===JSON.stringify(ds)};
      });
      report(id,"merged rectangle ring keeps inner hole, removes seams, and shows one representative in both label modes",Object.values(regionRing304).every(Boolean),JSON.stringify(regionRing304));
      const regionResize=await page.evaluate(()=>{
        const old=state,oldSelection=selected,oldEdit=sm296RegionEdit,oldMode=mode,oldUndo=undoStack.slice(),oldPersist=persist;
        try{
          if(!img)return {ready:false};
          persist=()=>{};
          state=structuredClone(state);
          const d=currentDefects()[0],r={x:20,y:20,w:120,h:60};if(!d)return {ready:false};
          d.regions=[r];d.point={x:140,y:80};selected=d.id;setMode('pin');
          const metadata=JSON.stringify({id:d.id,photos:d.photos,types:d.types,regionGroupId:d.regionGroupId});
          const edit=sm296RegionHit(screen({x:30,y:30}));if(!edit||edit.defect!==d)return {ready:false};
          sm296RegionEdit=edit;draw();
          const handle=sm296Handle(screen({x:140,y:80}));
          const result=sm296CommitRegion({edit,original:{...r},corner:'br',moved:true},screen({x:170,y:100}));
          return {ready:!!handle&&handle.key==='br',resized:result&&Math.abs(d.regions[0].w-150)<1e-6&&Math.abs(d.regions[0].h-80)<1e-6,marker:Math.abs(d.point.x-170)<1e-6&&Math.abs(d.point.y-100)<1e-6,protected:metadata===JSON.stringify({id:d.id,photos:d.photos,types:d.types,regionGroupId:d.regionGroupId}),undo:undoStack.length>=oldUndo.length};
        }finally{state=old;selected=oldSelection;mode=oldMode;sm296RegionEdit=oldEdit;persist=oldPersist;undoStack.splice(0,undoStack.length,...oldUndo);updateUndo();refresh();draw()}
      });
      report(id,"region rectangle resize handles preserve defect metadata and attached marker",Object.values(regionResize).every(Boolean),JSON.stringify(regionResize));
      const newSurveyFeatures=await page.evaluate(async()=>{
        const previous=structuredClone(state),originalZoom=zoom,originalPan={...pan},oldSelected=selected;
        try{
          const d=currentDefects()[0];
          selected=d.id;refresh();draw();
          const select=document.getElementById('sm192LocationPreset');
          const presetOptions=[...select.options].map(o=>o.value);
          const gridIds=['sm79Order','typeSelect','sm192LocationPreset','locationMember','widthPreset','lengthPreset','eaPreset'];
          const grids=gridIds.every(id=>!!document.getElementById(id+'GridTrigger'));
          const widthTrigger=document.getElementById('widthPresetGridTrigger'),widthMenu=document.getElementById('widthPresetGridMenu');
          if(widthTrigger.closest('.sm193-select-wrap').hidden)document.getElementById('widthCustomBack').click();
          sm193Fields.get('widthPreset').sync();
          widthTrigger.click();
          const manualGrid=!widthMenu.hidden&&widthMenu.querySelectorAll('button').length>5&&widthTrigger.getAttribute('aria-expanded')==='true';
          widthMenu.querySelector('button').click();
          const chainedGrid=!document.getElementById('sm192LengthMenu').hidden&&widthMenu.hidden;
          document.getElementById('lengthPresetGridTrigger').click();
          document.getElementById('eaPresetGridTrigger').click();
          const eaMenu=document.getElementById('eaPresetGridMenu');
          const countGrid=!eaMenu.hidden&&eaMenu.querySelectorAll('button').length===31;
          sm193CloseMenus();
          select.value='복도';select.dispatchEvent(new Event('change',{bubbles:true}));
          const member=document.getElementById('locationMember');member.value='벽체';member.dispatchEvent(new Event('change',{bubbles:true}));
          const locationOkay=d.location==='복도 벽체';
          const width=document.getElementById('widthPreset');
          width.style.display='';width.value=[...width.options].find(o=>o.value&&o.value!=='__custom__').value;
          width.dispatchEvent(new Event('change',{bubbles:true}));
          const menu=document.getElementById('sm192LengthMenu'),autoOpen=!menu.hidden&&menu.children.length>5;
          menu.querySelector('button').click();
          const lengthOkay=menu.hidden&&Number(d.length)>0;
          const canonical=()=>annotationRects.map(r=>({id:r.id,x:(r.x-pan.x)/zoom,y:(r.y-pan.y)/zoom,w:r.w/zoom,h:r.h/zoom}));
          selected=null;draw();const a=canonical();
          zoom=originalZoom*1.7;pan={x:originalPan.x-35,y:originalPan.y+22};draw();const b=canonical();
          const stable=a.length===b.length&&a.every((v,i)=>v.id===b[i].id&&['x','y','w','h'].every(k=>Math.abs(v[k]-b[i][k])<1e-7));
          const canvas=sm192PngCanvas(img,state.pages[state.activePage],state.activePage,true);
          const png=await sm192PngBlob(canvas),signature=new Uint8Array(await png.slice(0,8).arrayBuffer());
          const zipped=new JSZip();zipped.file('01.png',png);zipped.file('02.png',png);const bytes=await zipped.generateAsync({type:'uint8array'});
          const restored=await JSZip.loadAsync(bytes);
          return {grids,manualGrid,chainedGrid,countGrid,locationOkay,presetOptions,autoOpen,lengthOkay,stable,png:signature.join(',')==='137,80,78,71,13,10,26,10',zipFiles:Object.keys(restored.files).length};
        }catch(error){return {error:String(error)}}finally{state=previous;zoom=originalZoom;pan=originalPan;selected=oldSelected;refresh();draw()}
      });
      report(id,"location presets, automatic length list, zoom-invariant labels and PNG bytes",
        newSurveyFeatures.grids&&newSurveyFeatures.manualGrid&&newSurveyFeatures.chainedGrid&&newSurveyFeatures.countGrid&&newSurveyFeatures.locationOkay&&newSurveyFeatures.presetOptions?.length===12&&newSurveyFeatures.autoOpen&&newSurveyFeatures.lengthOkay&&newSurveyFeatures.stable&&newSurveyFeatures.png&&newSurveyFeatures.zipFiles===2,
        JSON.stringify(newSurveyFeatures).slice(0,600));
      const captureWithoutDownload=await page.evaluate(async()=>{
        const saved=structuredClone(state),oldSelected=selected,originalDownload=download;
        let downloads=0;
        try{
          selected=currentDefects()[0].id;refresh();
          const d=currentDefects()[0],before=(d.photos||[]).length;
          const c=document.createElement('canvas');c.width=16;c.height=16;
          c.getContext('2d').fillRect(0,0,16,16);
          const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
          const file=new File([blob],'camera.png',{type:'image/png'});
          const dt=new DataTransfer();dt.items.add(file);
          const input=document.getElementById('photoFile');input.files=dt.files;
          download=()=>{downloads++};
          await input.onchange({target:input});
          return {downloads,added:d.photos.length===before+1,original:sm192Originals.get(d)?.some(f=>f.size===file.size),manual:!document.getElementById('sm192OriginalPhoto').hidden};
        }catch(error){return {error:String(error)}}finally{download=originalDownload;state=saved;selected=oldSelected;refresh();draw()}
      });
      report(id,"camera adds photo and retains manual original without automatic download",
        captureWithoutDownload.downloads===0&&captureWithoutDownload.added&&captureWithoutDownload.original&&captureWithoutDownload.manual,
        JSON.stringify(captureWithoutDownload));
      const canonicalExcel=await page.evaluate(async()=>{
        const unsafe=String.fromCharCode(0,2,11,31,0xD800);
        const payload={site:'춘천 엠백화점 - 수정'+unsafe,overhead:60,
          rows:Array.from({length:41},(_,i)=>({
            page:['지상1층','지상2층','지상4층','지하1층'][i%4],
            number:i+1,group:i%2?'비구조체':'구조체',
            type:['구조체 균열','비구조체 균열','구조체 누수흔적','비구조체 누수흔적','비구조체 표면손상·파손','구조체 균열/구조체 누수흔적'][i%6],
            method:i%2?'누수 보수 후 마감재 재시공':'표면처리공법',
            qty:.01+i/200,rate:i%7===0?null:84.387,
            priority:i%3+1,photoCount:1,
            source:('공식노임 + 가정 보수재비 · 특수문자 &<>'+unsafe).repeat(5)
          }))};
        const untouched=JSON.stringify(payload),result={};
        try{
          const api=window.SARCHRepairExcelJSV190;
          const built=await api.build(payload);
          const raw=await built.workbook.xlsx.writeBuffer();
          const imported=new ExcelJS.Workbook();
          await imported.xlsx.load(raw);
          const detail=imported.getWorksheet('층별_결함별');
          const summary=imported.getWorksheet('개략공사비_요약');
          const zipped=await JSZip.loadAsync(raw),sheet=await zipped.file('xl/worksheets/sheet2.xml').async('string');
          const xml=new DOMParser().parseFromString(sheet,'application/xml');
          const numberCells=Array.from({length:41},(_,i)=>detail.getRow(i+5).getCell(2).value).sort((a,b)=>a-b);
          const allNumbers=numberCells.join(',')===Array.from({length:41},(_,i)=>i+1).join(',');
          const c=detail.getRow(45).getCell(12).value;
          const totals={count:0,qty:0,cost:0,full:0},names=[];
          for(let r=11;summary.getCell('G'+r).value&&summary.getCell('G'+r).value!=='합계';r++){
            names.push(summary.getCell('G'+r).value);
            for(const [col,key] of [['H','count'],['I','qty'],['J','cost'],['K','full']])totals[key]+=summary.getCell(col+r).value.result;
          }
          const cost=payload.rows.reduce((sum,row)=>sum+(row.rate===null?0:row.qty*row.rate),0);
          const quantity=payload.rows.reduce((sum,row)=>sum+row.qty,0);
          const damageSummary=summary.getCell('G9').value==='결함별 참고금액'&&summary.getCell('K10').value==='제경비 포함 참고액(천원)'&&
            names.length===4&&names.includes('균열')&&names.includes('누수흔적')&&names.includes('표면손상·파손')&&names.some(v=>v.includes(' / '))&&
            totals.count===41&&Math.abs(totals.qty-quantity)<1e-8&&Math.abs(totals.cost-cost)<1e-8&&Math.abs(totals.full-cost*1.6)<1e-8&&
            summary.getCell('H11').numFmt==='0'&&summary.getCell('H11').value.formula.includes('COUNTIF(')&&summary.getCell('J11').value.formula.includes('SUMIF(');

          const actualTotals=built.info.totalsRows.map(({row,columns})=>columns.map(col=>summary.getCell(col+row).value));
          const expectedTotals=[41,quantity,cost,cost*1.6];
          const consistent=actualTotals.length===3&&actualTotals.every(row=>row.every((v,i)=>typeof v.formula==='string'&&v.formula.startsWith('SUM(')&&Math.abs(v.result-expectedTotals[i])<1e-8));
          const methodRow=built.info.totalsRows[2].row;
          let methodHeader=0;for(let r=11;r<methodRow;r++)if(summary.getCell('A'+r).value==='적용공법')methodHeader=r;
          const allMethodColumns=methodHeader>0&&summary.getCell('E'+methodHeader).value==='제경비 포함 참고액(천원)'&&summary.getCell('C'+methodHeader).value==='보수물량(㎡)';
          const noBuildLabel=!document.getElementById('sm185CostBuild');
          Object.assign(result,{
            consistent,allMethodColumns,noBuildLabel,actualTotals:actualTotals.map(row=>row.map(v=>v.result)),
            compact:summary.getCell('A1').alignment.horizontal==='center'&&summary.getColumn(11).width<=24&&detail.getColumn(12).width===44,
            damageSummary,damageNames:names,damageTotals:totals,
            sourceIntact:untouched===JSON.stringify(payload),
            size:raw.byteLength||raw.length,
            writer:api.version,
            detailRows:detail.actualRowCount,
            summaryRows:summary.actualRowCount,
            allNumbers,numbers:numberCells.slice(0,3).concat(numberCells.slice(-3)),
            lastSourceSanitized:typeof c==='string'&&!c.includes(unsafe),
            xmlParsed:!xml.getElementsByTagName('parsererror').length,
            detailRow45:!!xml.querySelector('row[r="45"]'),
            zipBad:!(await zipped.file('xl/workbook.xml')?.async('string'))
          });
        }catch(error){result.error=String(error)}
        return result;
      });
      report(id,"canonical ExcelJS workbook reopens 41 original rows with no missing detail sheet",
        canonicalExcel.writer==='255'&&canonicalExcel.detailRows===45&&canonicalExcel.allNumbers&&canonicalExcel.damageSummary&&canonicalExcel.compact&&canonicalExcel.consistent&&canonicalExcel.allMethodColumns&&canonicalExcel.noBuildLabel&&
        canonicalExcel.sourceIntact&&canonicalExcel.xmlParsed&&canonicalExcel.lastSourceSanitized&&
        canonicalExcel.detailRow45&&!canonicalExcel.zipBad&&canonicalExcel.size>5000,
        JSON.stringify(canonicalExcel).slice(0,750));
      const costWorkbook=await page.evaluate(async()=>{
        const zip=new JSZip(),payload={site:'QA 현장',overhead:30,rows:[
          {page:'지상1층',number:1,group:'구조체',type:'철근노출',method:'단면복구공법',qty:.2,rate:95.428,priority:1,source:'노무비 근거'},
          {page:'지상2층',number:2,group:'비구조체',type:'마감재 열화',method:'마감재 보수공법',qty:.4,rate:null,priority:3,source:'단가 미확인'}
        ]};
        const summary=window.SARCHRepairXLSXV172.build(zip,payload);
        const bytes=await zip.generateAsync({type:'uint8array'}),opened=await JSZip.loadAsync(bytes);
        const workbook=await opened.file('xl/workbook.xml').async('string');
        const detail=await opened.file('xl/worksheets/sheet2.xml').async('string');
        const styles=await opened.file('xl/styles.xml').async('string');
        const sum=await opened.file('xl/worksheets/sheet1.xml').async('string');
        const parser=new DOMParser(),summaryXml=parser.parseFromString(sum,'text/xml'),detailXml=parser.parseFromString(detail,'text/xml');
        const parseOkay=!summaryXml.querySelector('parsererror')&&!detailXml.querySelector('parsererror');
        const cell=(doc,ref)=>Array.from(doc.getElementsByTagName('c')).find(c=>c.getAttribute('r')===ref);
        const subTotal=Number(cell(summaryXml,'B7')?.getElementsByTagName('v')[0]?.textContent);
        const full=Number(cell(summaryXml,'F7')?.getElementsByTagName('v')[0]?.textContent);
        const blank=!!cell(detailXml,'I6')?.getElementsByTagName('f')[0]&&!cell(detailXml,'I6')?.getElementsByTagName('v')[0];
        const direct=[...detailXml.documentElement.children].map(x=>x.localName),orderCorrect=direct.indexOf('autoFilter')>direct.indexOf('sheetData')&&direct.indexOf('autoFilter')<direct.indexOf('mergeCells');
        return {count:summary.count,priced:summary.priced,twoSheets:workbook.includes('개략공사비_요약')&&workbook.includes('층별_결함별'),
          hasFormula:detail.includes('F5*H5'),navy:styles.includes('FF12304B'),bytes:bytes.length,
          parseOkay,subTotal,full,blank,orderCorrect};
      });
      report(id,"branded two-sheet XLSX zips and reopens in installed JSZip",
        costWorkbook.count===2&&costWorkbook.priced===1&&costWorkbook.twoSheets&&costWorkbook.hasFormula&&costWorkbook.navy&&costWorkbook.bytes>3000&&costWorkbook.parseOkay&&Math.abs(costWorkbook.subTotal-19.0856)<.001&&Math.abs(costWorkbook.full-24.81128)<.001&&costWorkbook.blank&&costWorkbook.orderCorrect,
        JSON.stringify(costWorkbook));
      const realisticCostWorkbook=await page.evaluate(async()=>{
        const bad=String.fromCharCode(0,1,3,8,11,12,14,31,0xD800,0xFFFE);
        const input={
          site:'가톨릭관동대 '+bad+' 정밀안전점검',
          overhead:60,
          rows:Array.from({length:41},(_,i)=>({
            page:['지상4층','지하1층','지상2층'][i%3]+(i===27?bad:''),
            number:i+1,group:i%2?'구조체':'비구조체',
            type:i%3?'마감재 손상(박리·박락·들뜸·탈락)':'누수흔적',
            method:'누수 보수 후 마감재 재시공',
            qty:(i+1)/1000,rate:i%7===0?null:84.387,
            priority:i%3+1,photoCount:1,
            source:('2026 노무비, 보수재 추정 / '+bad+' | 현장 <실측> & "메모" ').repeat(7)
          }))
        };
        const before=JSON.stringify(input),zip=new JSZip();
        let result={};
        try{
          const counts=window.SARCHRepairXLSXV172.build(zip,input);
          const buffer=await zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
          const again=await JSZip.loadAsync(buffer);
          const parser=new DOMParser(),results=[];
          for(const file of ['[Content_Types].xml','xl/workbook.xml','xl/styles.xml','xl/worksheets/sheet1.xml','xl/worksheets/sheet2.xml']){
            const xml=await again.file(file)?.async('string');
            const document=parser.parseFromString(xml||'','application/xml');
            results.push({file,ok:!!xml&&!document.getElementsByTagName('parsererror').length});
          }
          const detail=await again.file('xl/worksheets/sheet2.xml').async('string');
          const doc=parser.parseFromString(detail,'application/xml');
          const rows=[...doc.getElementsByTagName('row')].filter(r=>Number(r.getAttribute('r'))>=5);
          const direct=[...doc.documentElement.children].map(x=>x.localName);
          const schemaOrder=direct.indexOf('sheetData')<direct.indexOf('autoFilter')&&direct.indexOf('autoFilter')<direct.indexOf('mergeCells');
          const invalid=/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/u.test(detail);
          result={count:counts.count,rows:rows.length,xml:results,invalid,
            hasLastRow:detail.includes('r="L45"'),schemaOrder,bytes:buffer.length,
            sourceUnchanged:JSON.stringify(input)===before};
        }catch(error){result={error:String(error)}}
        return result;
      });
      report(id,"41-defect cost workbook contains valid XML after unsafe user text sanitization",
        realisticCostWorkbook.count===41&&realisticCostWorkbook.rows===41&&
        realisticCostWorkbook.xml?.every(r=>r.ok)&&!realisticCostWorkbook.invalid&&
        realisticCostWorkbook.hasLastRow&&realisticCostWorkbook.schemaOrder&&realisticCostWorkbook.bytes>4000&&
        realisticCostWorkbook.sourceUnchanged,
        JSON.stringify(realisticCostWorkbook).slice(0,730));
      await page.evaluate(()=>{
        state=window.__qaSurveyBeforeMerge;delete window.__qaSurveyBeforeMerge;
        selected=null;sm163MergeMode=false;sm163Chosen.clear();
        refreshPages();loadImage(state.pages[state.activePage]?.image||null);refresh();
      });
      await page.locator("#smFieldTab").click();
    }
  }

  if(mod==="schmidt"&&width===1280){
    const equipmentEdit299=await page.evaluate(async()=>{
      const old={site,sites,selected,expandedGroup,save,undoStack:undoStack.slice(),img,mode,sm299Edit};
      try{
        save=()=>{};site={id:'qa299',name:'QA',active:0,pages:[{id:'p',name:'지상1층',image:null}],marks:[]};sites=[site];img=null;
        const sh={id:'sh',groupId:'g',pageId:'p',type:'SH',x:400,y:400,boxW:100,boxH:80,member:'벽체',angle:0,memo:'기존',photos:['data:image/png;base64,AA=='],reboundMean:42};
        const fs={...sh,id:'fs',type:'FS',photos:[],memo:''};site.marks=[sh,fs];selected=fs.id;expandedGroup='g';syncUI();draw();
        const before=JSON.stringify(sh);const add=sm299AddTypes(fs,['MB','FS']);
        const kept=add.length===1&&add[0].type==='MB'&&site.marks.length===3&&JSON.stringify(sh)===before;
        const group=groupAt(fs),moved=sm299ApplyGeometry(group,{x:300,y:320,w:120,h:90})&&group.every(m=>m.x===360&&m.y===365&&m.boxW===120);
        fs.rebarByMember={'벽체':{thk:200,verticalDia:16,horizontalDia:13,verticalCover:30,horizontalCover:25}};
        selected=fs.id;refresh();const v=document.querySelector('[data-sm299-field="verticalSpacing"]');v.value='150';v.dispatchEvent(new Event('change'));
        const h=document.querySelector('[data-sm299-field="horizontalSpacing"]');h.value='180';h.dispatchEvent(new Event('change'));
        const wall=Array.from(document.querySelectorAll('#sm299Measurements [data-sm299-field]')).map(e=>e.dataset.sm299Field).join(',')==='thk,verticalSpacing,horizontalSpacing'&&document.querySelector('[data-sm299-field="thk"]').value==='200'&&fs.rebarByMember['벽체'].verticalSpacing===150&&fs.rebarByMember['벽체'].horizontalSpacing===180&&fs.rebarByMember['벽체'].verticalDia===16&&fs.rebarByMember['벽체'].horizontalDia===13&&fs.rebarByMember['벽체'].verticalCover===30&&fs.rebarByMember['벽체'].horizontalCover===25;
        document.getElementById('editMember').value='보';document.getElementById('editMember').dispatchEvent(new Event('change'));
        fs.rebarByMember['보']={width:300,depth:600,topDia:22,bottomDia:22,stirrupDia:10,beamBasis:'included',topCount:4};
        const legacyBeam=JSON.stringify(fs.rebarByMember['보']);refresh();
        const main=document.querySelector('[data-sm299-field="mainCount"]'),double=document.querySelector('[data-sm299-field="doubleCount"]');
        const beamFields=Array.from(document.querySelectorAll('#sm299Measurements [data-sm299-field]')).map(e=>e.dataset.sm299Field).join(',')==='mainCount,doubleCount,stirrupSpacing,cover'&&!document.getElementById('sm299FsBeamBasis')&&fs.rebarByMember['벽체'].verticalSpacing===150&&JSON.stringify(fs.rebarByMember['보'])===legacyBeam&&main.value===''&&double.value==='';
        main.value='5';main.dispatchEvent(new Event('change'));double.value='2';double.dispatchEvent(new Event('change'));refresh();
        const beam=beamFields&&fs.rebarByMember['보'].mainCount===5&&fs.rebarByMember['보'].doubleCount===2&&fs.rebarByMember['보'].topCount===4&&document.querySelector('[data-sm299-field="mainCount"]').value==='5'&&document.querySelector('[data-sm299-field="doubleCount"]').value==='2';
        const ph=sm299AddTypes(fs,['PH'])[0];const plaster=document.querySelector('[data-sm299-field="plaster"]');plaster.value='12';plaster.dispatchEvent(new Event('change'));
        const depth=document.querySelector('[data-sm299-field="depth"]');depth.value='5';depth.dispatchEvent(new Event('change'));
        const carbon=ph.carbonation.plaster===12&&ph.carbonation.depth===5;
        const c=document.createElement('canvas');c.width=20;c.height=20;const blob=await new Promise(r=>c.toBlob(r,'image/png'));
        const gallery=await sm299ImportGallery([new File([blob],'qa.png',{type:'image/png'})],{site,page:'p',id:ph.id,session:null});
        return {kept,moved,wall,beam,carbon,gallery:gallery&&ph.photos.length===1&&sh.photos.length===1};
      }finally{site=old.site;sites=old.sites;selected=old.selected;expandedGroup=old.expandedGroup;save=old.save;img=old.img;mode=old.mode;sm299Edit=old.sm299Edit;undoStack.splice(0,undoStack.length,...old.undoStack);syncUI();draw()}
    });
    report(id,"equipment additive types, group geometry, member measurements and gallery import",Object.values(equipmentEdit299).every(Boolean),JSON.stringify(equipmentEdit299));

    const cameraResult=await page.evaluate(async()=>{
      const previous={marks:site.marks,selected,expandedGroup,undo:undoStack.slice(),auto:document.getElementById("autoCamera").checked,checks:["SH","PH","FS","MB"].map(t=>document.getElementById("ck"+t).checked)};
      const md=navigator.mediaDevices,oldGet=md.getUserMedia,video=document.getElementById("cameraVideo"),oldPlay=video.play;
      const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async f=>{for(let i=0;i<100;i++){if(f())return true;await wait(50)}return false};
      let stream,interval,requests=0,fail=true;
      try{
        const c=document.createElement("canvas");c.width=320;c.height=240;const ctx=c.getContext("2d");ctx.fillStyle="#336699";ctx.fillRect(0,0,320,240);stream=c.captureStream(10);interval=setInterval(()=>{ctx.fillRect(0,0,320,240);ctx.fillStyle=ctx.fillStyle==="#336699"?"#994433":"#336699"},100);
        md.getUserMedia=async()=>{requests++;return stream};video.play=function(){if(fail){fail=false;return Promise.reject(new DOMException("QA autoplay blocked","NotAllowedError"))}return oldPlay.call(this)};
        site.marks=[];selected=null;expandedGroup=null;
        ["SH","PH","FS","MB"].forEach(t=>document.getElementById("ck"+t).checked=t!=="FS");
        document.getElementById("autoCamera").checked=true;addMarks({x:100,y:100},{w:40,h:40});
        const blocked=await until(()=>!document.getElementById("cameraRetry").hidden&&document.getElementById("cameraTake").disabled);
        document.getElementById("cameraRetry").click();
        const ready=await until(()=>cameraLive()&&!document.getElementById("cameraTake").disabled);
        const order=[];for(let i=0;i<3&&ready;i++){order.push(site.marks.find(m=>m.id===photoTarget)?.type);document.getElementById("cameraTake").click();await until(()=>!cameraBusy)}
        const saved=site.marks.map(m=>m.photos.length);
        const closed=!cameraActive&&stream.getTracks().every(t=>t.readyState==="ended");
        return {blocked,ready,order:order.join(",")==="SH,PH,MB",saved:saved.join(",")==="1,1,1",closed,reused:requests===1};
      }finally{clearInterval(interval);cameraEnd();stream?.getTracks().forEach(t=>t.stop());md.getUserMedia=oldGet;video.play=oldPlay;site.marks=previous.marks;selected=previous.selected;expandedGroup=previous.expandedGroup;undoStack=previous.undo;document.getElementById("undo").disabled=!undoStack.length;document.getElementById("autoCamera").checked=previous.auto;["SH","PH","FS","MB"].forEach((t,i)=>document.getElementById("ck"+t).checked=previous.checks[i]);refresh();draw();save()}
    });
    report(id,"equipment camera blocked playback recovery and SH PH MB sequence",Object.values(cameraResult).every(Boolean),JSON.stringify(cameraResult));
    const sketchResult=await page.evaluate(async()=>{
      const previous={pages:site.pages,marks:site.marks,active:site.active,selected,undo:undoStack.slice(),expandedGroup};
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      try{
        const first={id:"qa-sketch-1",name:"지상2층",image:null},third={id:"qa-sketch-3",name:"지상3층",image:null};
        site.pages=[first,third];site.active=1;
        site.marks=[{id:"qa-sketch-mark",groupId:"qa-sketch-group",pageId:third.id,type:"SH",member:"보",x:100,y:200,photos:[],reboundMean:35}];selected=null;expandedGroup=null;
        syncUI();loadPage();
        const marksBefore=JSON.stringify(site.marks),open=()=>document.getElementById("sketchNew").click(),saveSketch=()=>document.getElementById("sketchSave").click();
        const modal=document.getElementById("sketchModal");
        open();const blankOpen=modal.classList.contains("open")&&sc.width===1600&&sc.height===1100;
        strokes.push({tool:"pen",color:"#000000",width:12,pts:[{x:50,y:50},{x:300,y:50}]});sketchDraw();saveSketch();
        const firstSave=site.pages.length===2&&site.active===1&&third.name==="지상3층"&&third.image?.startsWith("data:image/jpeg")&&first.image===null&&JSON.stringify(site.marks)===marksBefore;
        const previousImage=third.image;
        open();for(let i=0;i<80&&!modal.classList.contains("open");i++)await wait(25);
        const reopen=modal.classList.contains("open")&&!!sketchBase&&sc.width===1600&&sc.height===1100;
        strokes.push({tool:"pen",color:"#000000",width:12,pts:[{x:50,y:100},{x:300,y:100}]});sketchDraw();saveSketch();
        const editSave=site.pages.length===2&&site.active===1&&third.image!==previousImage&&first.image===null&&JSON.stringify(site.marks)===marksBefore;
        const single=!document.getElementById("sketchEdit")&&document.getElementById("sketchNew").textContent.includes("스케치");
        return {blankOpen,firstSave,reopen,editSave,single};
      }finally{document.getElementById("sketchClose").click();site.pages=previous.pages;site.marks=previous.marks;site.active=previous.active;selected=previous.selected;expandedGroup=previous.expandedGroup;undoStack=previous.undo;document.getElementById("undo").disabled=!undoStack.length;syncUI();loadPage();save();}
    });
    report(id,"SH single sketch creates and edits only the selected floor",Object.values(sketchResult).every(Boolean),JSON.stringify(sketchResult));
    const result=await page.evaluate(async()=>{
      const oldMarks=site.marks,oldPages=site.pages,oldDate=site.shCompletionDate,oldMode=site.shAgeMode,oldDays=site.shAgeDays,oldAlert=window.alert,oldURL=URL.createObjectURL,oldClick=HTMLAnchorElement.prototype.click;
      let output=null;const alerts=[];
      try{
       site.shCompletionDate="2020-01-01";site.shAgeMode="days";site.shAgeDays="2300";
       site.pages=[{id:"qa-sh-floor1",name:"지상1층"},{id:"qa-sh-floor2",name:"지상2층"}];
       site.marks=[{type:"SH",member:"기둥",pageId:"qa-sh-floor1",reboundMean:32,angle:0,reboundHits:Array.from({length:20},(_,i)=>30.95+i*.1)},{type:"SH",member:"보",pageId:"qa-sh-floor2",reboundMean:35,angle:-90,reboundHits:Array(20).fill(null)},{type:"SH",member:"벽체",pageId:"qa-sh-floor1",reboundMean:36,angle:45}];
       const before=JSON.stringify(site.marks);
       window.alert=m=>alerts.push(String(m));URL.createObjectURL=function(blob){if(blob?.type?.includes("spreadsheetml"))output=blob;return oldURL.call(this,blob)};HTMLAnchorElement.prototype.click=function(){if(!this.download?.endsWith(".xlsx"))return oldClick.call(this)};
       document.getElementById("shExcel").click();for(let i=0;i<160&&!output;i++)await new Promise(r=>setTimeout(r,100));if(!output)return {error:"no XLSX generated",alerts};
       const z=await JSZip.loadAsync(await output.arrayBuffer()),ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main",rn="http://schemas.openxmlformats.org/officeDocument/2006/relationships",parse=s=>new DOMParser().parseFromString(s,"application/xml"),read=async p=>parse(await z.file(p).async("string"));
       const sheet=await read("xl/worksheets/sheet4.xml"),styles=await read("xl/styles.xml"),raw=await read("xl/worksheets/sheet3.xml"),wb=await read("xl/workbook.xml"),rels=await read("xl/_rels/workbook.xml.rels");
       const cell=(doc,r)=>[...doc.getElementsByTagNameNS(ns,"c")].find(c=>c.getAttribute("r")===r),val=(doc,r)=>cell(doc,r)?.getElementsByTagNameNS(ns,"v")[0]?.textContent,formula=(doc,r)=>cell(doc,r)?.getElementsByTagNameNS(ns,"f")[0]?.textContent;
       const c2=cell(sheet,"O2"),c3=cell(sheet,"O3"),xfs=styles.getElementsByTagNameNS(ns,"cellXfs")[0],fmtOf=c=>xfs.children[Number(c.getAttribute("s")||0)].getAttribute("numFmtId"),fmt=[...styles.getElementsByTagNameNS(ns,"numFmt")].find(x=>x.getAttribute("numFmtId")===fmtOf(c3));
       const floorSheet=async name=>{const e=[...wb.getElementsByTagNameNS(ns,"sheet")].find(s=>s.getAttribute("name")===name),rel=[...rels.documentElement.children].find(x=>x.getAttribute("Id")===e.getAttributeNS(rn,"id"));return read("xl/"+rel.getAttribute("Target"))};
       const a=await floorSheet("지상1층"),b=await floorSheet("지상2층");
       const textCell=(doc,r)=>cell(doc,r)?.textContent;
       const truncated=val(raw,"B11")==="30"&&formula(raw,"B11")==="TRUNC(30.95,0)"&&val(a,"C7")==="30"&&formula(a,"C7")==="TRUNC('조사값'!B11,0)";
       const age=val(a,"Q2")==="2300"&&val(a,"L7")==="0.64"&&val(a,"L11")==="0.64"&&val(b,"L7")==="0.64"&&[a,b].every(d=>formula(d,"N3")==="N2-Q2"&&Number(val(d,"N3"))===Number(val(d,"N2"))-2300&&Number(val(d,"N3"))>0&&fmtOf(cell(d,"N3"))==="14");
       const grouped=textCell(a,"B7").includes("SH-2")&&textCell(a,"B11").includes("SH-3")&&textCell(b,"B7").includes("SH-1")&&[...wb.getElementsByTagNameNS(ns,"sheet")].slice(-2).map(e=>e.getAttribute("name")).join("|")==="지상2층|지상1층";
       const safe=textCell(b,"Q7")==="수직타격"&&textCell(a,"Q7")==="수평타격"&&textCell(a,"Q11")==="대각타격"&&textCell(raw,"A6").includes("비교용 가상")&&textCell(b,"P7")==="-"&&textCell(b,"B15")==="F : 추정강도 (Fc × an)"&&textCell(a,"B19")==="F : 추정강도 (Fc × an)"&&textCell(b,"R7").includes("SH-1의 타격값은 모의값(실측값 아님)")&&textCell(a,"R7").includes("SH-3의 타격값은 모의값(실측값 아님)")&&!textCell(a,"R7").includes("SH-2,")&&textCell(sheet,"B2")==="지상2층 / 보 / 중앙부"&&textCell(sheet,"B3")==="지상1층 / 기둥 / 단부"&&textCell(sheet,"B4")==="지상1층 / 벽체 / 중앙부"&&[...sheet.getElementsByTagNameNS(ns,"c")].some(c=>c.textContent.includes("SH-1, SH-3의 타격값은 모의값"))&&[a,b].every(d=>[...d.getElementsByTagNameNS(ns,"mergeCell")].some(c=>c.getAttribute("ref")==="R7:X10")&&d.getElementsByTagNameNS(ns,"oddFooter")[0]?.textContent.includes("실측 시험성과로 사용할 수 없습니다."))&&[...wb.getElementsByTagNameNS(ns,"definedName")].filter(n=>n.getAttribute("name")==="_xlnm.Print_Area").slice(-2).every(n=>n.textContent.includes("$B$2:$Q$"))&&JSON.stringify(site.marks)===before&&[a,b].every(d=>d.getElementsByTagNameNS(ns,"sheetView")[0].getAttribute("view")==="pageBreakPreview");
       const styleValid=[a,b].every(d=>[...d.getElementsByTagNameNS(ns,"c")].every(c=>Number(c.getAttribute("s"))<xfs.children.length));
       return {first:val(sheet,"O2"),second:val(sheet,"O3"),formula:formula(sheet,"O3"),hidden:fmt?.getAttribute("formatCode"),different:fmtOf(c2)!==fmtOf(c3),truncated,age,grouped,safe,styleValid};
      }catch(e){return {error:String(e),alerts}}finally{site.marks=oldMarks;site.pages=oldPages;site.shCompletionDate=oldDate;site.shAgeMode=oldMode;site.shAgeDays=oldDays;window.alert=oldAlert;URL.createObjectURL=oldURL;HTMLAnchorElement.prototype.click=oldClick;}
    });
    report(id,"SH XLSX age days, integer hits, floor forms, and one editable design strength",result.first==="24"&&result.second==="24"&&result.formula==="$O$2"&&result.hidden===";;;"&&result.different&&result.truncated&&result.age&&result.grouped&&result.safe&&result.styleValid,JSON.stringify(result));
  }
  if(mod==="tilt"&&width===1280){
    const tiltc=page.locator("#canvas");
    await tiltc.scrollIntoViewIfNeeded();
    const rect=await tiltc.boundingBox();
    await page.locator("#arrowMode").click();
    await tiltc.scrollIntoViewIfNeeded();
    const box=await tiltc.boundingBox();
    await page.mouse.move(box.x+box.width*.3,box.y+box.height*.35);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.42,box.y+box.height*.42,{steps:6});
    await page.mouse.up();
    const pointCreated=await page.locator("#items .item").count()>0;
    if((await page.locator("#smTiltValueToggle").innerText()).includes("OFF"))await page.locator("#smTiltValueToggle").click();
    const yellowPixels=()=>page.evaluate(()=>{
      const cv=document.querySelector("#canvas"),ctx=cv.getContext("2d"),image=ctx.getImageData(0,0,cv.width,cv.height).data;
      let n=0;for(let i=0;i<image.length;i+=4)if(image[i]===255&&image[i+1]===219&&image[i+2]===0)n++;return n;
    });
    const noValue=await yellowPixels();
    // Turn labels OFF *before* marking a fresh point as unavailable. This checks
    // the actual user path and avoids selection toggles from double-clicking.
    await page.locator("#smTiltValueToggle").click();
    const beforeMark=(await page.locator("#smTiltValueToggle").innerText()).includes("OFF");
    if(pointCreated)await page.locator("#tiltUnavailable").click();
    const marked=await yellowPixels();
    const enabledAfterMark=(await page.locator("#smTiltValueToggle").innerText()).includes("ON");
    await page.locator("#smTiltValueToggle").click();
    const off=await yellowPixels();
    report(id,"unavailable survey yellow label respects measurement display toggle",
      pointCreated&&noValue===0&&marked>200&&off===0,
      JSON.stringify({pointCreated,noValue,marked,off}));
    report(id,"marking unavailable auto-enables previously OFF measurement labels",
      beforeMark&&enabledAfterMark&&marked>200,
      JSON.stringify({beforeMark,enabledAfterMark,marked}));
    // Building-name panel is painted first; value boxes are painted above it.
  }
  const verifyExists=await page.locator("#sarchVerify142").count()===1;
  report(id,"data protection preflight available",verifyExists);
  if(verifyExists){
    const json=await page.evaluate(async()=>{
      const file=window.SARCHProjectBridge?.();
      return file?await file.text():"";
    });
    if(json){
      await page.locator("#sarchProtectMenu input[type=file]").setInputFiles({
        name:"SARCH_QA_BACKUP.json",mimeType:"application/json",buffer:Buffer.from(json,"utf8")
      });
      await page.waitForFunction(()=>document.querySelector(".sarch-verify-result-142")?.textContent.includes("✓ 백업 구조 확인"));
      const text=await page.locator(".sarch-verify-result-142").innerText();
      report(id,"backup preflight read-only",text.includes("✓ 백업 구조 확인"),text.slice(0,130));
    }else report(id,"backup preflight read-only",false,"No sample export available");
  }
  if(verifyExists){
    const before=await page.evaluate(async()=>await window.SARCHProjectBridge().text());
    await page.locator("#sarchProtectMenu input[type=file]").setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from('{"unrelated":true}')});
    await page.waitForFunction(()=>document.querySelector(".sarch-verify-result-142")?.textContent.includes("확인 실패"));
    const message=await page.locator(".sarch-verify-result-142").innerText();
    const after=await page.evaluate(async()=>await window.SARCHProjectBridge().text());
    // Exports may contain timestamps; compare the actual data, excluding metadata.
    const data=x=>{const o=JSON.parse(x);for(const k of ["exportedAt","savedAt","timestamp"])delete o[k];return JSON.stringify(o)};
    report(id,"invalid backup rejected without mutation",message.includes("확인 실패")&&data(before)===data(after));
  }
  if(width>1100)report(id,"worksite aligned",!!dom.siteSelect&&!!dom.siteButton&&Math.abs(dom.siteSelect.y-dom.siteButton.y)<18,JSON.stringify({s:dom.siteSelect?.y,b:dom.siteButton?.y}));
  await page.locator("#sarchQuickDock .sarch-dock-toggle").click();
  await page.waitForTimeout(240);
  const dock=await page.evaluate(()=>{const el=document.querySelector("#sarchQuickDock .sarch-dock-panel");return{height:el.getBoundingClientRect().height,icons:[...el.querySelectorAll("a svg")].map(e=>e.getBoundingClientRect().height)}});
  report(id,"dock compact",dock.height>10&&dock.height<170&&dock.icons.length===5&&dock.icons.every(h=>h<35),JSON.stringify(dock));
  await page.locator("#sarchQuickDock .sarch-dock-toggle").click();
  if(width>1100){

   await page.locator("#sarchShare142").click({timeout:10000});
   await page.waitForTimeout(600);
   const shared=await page.evaluate(()=>window.__sharedFile);
   const required={survey:"defects",drawing:"sheets",schmidt:"site",tilt:"sites"}[mod];
   report(id,"native JSON share",!!shared&&shared.name.endsWith(".json")&&shared.size>10&&shared.keys.includes(required),JSON.stringify(shared));
  }
  if(mod==="drawing"&&width>1100){
   const baseline=await page.evaluate(()=>{
    const info=JSON.parse(localStorage.getItem("smetric-drawing-sites-index-v40"));
    return {count:info.sites.length,active:info.active,content:localStorage.getItem("smetric-drawing-site-v40-"+info.active)};
   });
   const exported=await page.evaluate(async()=>await window.SARCHProjectBridge().text());
   page.once("dialog",dialog=>dialog.accept());
   await page.locator("input#file").setInputFiles({
    name:"QA_새현장_프로젝트.json",mimeType:"application/json",buffer:Buffer.from(exported,"utf8")
   });
   await page.waitForTimeout(550);
   const after=await page.evaluate(()=>{
    const info=JSON.parse(localStorage.getItem("smetric-drawing-sites-index-v40"));
    return {count:info.sites.length,active:info.active};
   });
   const oldNow=await page.evaluate(oldId=>localStorage.getItem("smetric-drawing-site-v40-"+oldId),baseline.active);
   const newNow=await page.evaluate(()=>localStorage.getItem("smetric-drawing-site-v40-"+JSON.parse(localStorage.getItem("smetric-drawing-sites-index-v40")).active));
   report(id,"drawing import creates a separate site",after.count===baseline.count+1&&after.active!==baseline.active&&Boolean(newNow)&&baseline.content===oldNow,JSON.stringify({before:baseline.count,after:after.count,oldSaved:Boolean(oldNow),newSaved:Boolean(newNow)}));
  }
  if(width===390){
   let downloads=0;page.on("download",()=>downloads++);
   await page.evaluate(()=>Object.defineProperty(navigator,"share",{configurable:true,value:async()=>{throw new DOMException("Cancelled","AbortError")}}));

   await page.locator("#sarchShare142").click();
   await page.waitForTimeout(150);
   report(id,"share cancellation has no download",downloads===0&&await page.locator("#sarchShare142").isEnabled());
   await page.evaluate(()=>Object.defineProperty(navigator,"canShare",{configurable:true,value:()=>false}));
   const download=page.waitForEvent("download");
   await page.locator("#sarchShare142").click();
   report(id,"unsupported sharing downloads JSON",(await download).suggestedFilename().endsWith(".json"));
  }
  report(id,"uncaught JS errors",errors.length===0,errors.join(" | ").slice(0,250));
  await page.screenshot({path:folder+"/"+id+".png"});
 }catch(e){
  report(id,"test runner",false,String(e).slice(0,300));
  try{await page.screenshot({path:folder+"/"+id+"-error.png"})}catch(_){}
 }finally{await context.close()}
}
async function checkRetiredThemes(){
 const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:"block"});
 const page=await context.newPage(),retired=["catcrew","bearcrew","penguincrew"];
 try{
  await page.goto(root,{waitUntil:"load"});
  for(const theme of retired){
   await page.evaluate(t=>localStorage.setItem("sarch-global-theme-v199",t),theme);
   await page.reload({waitUntil:"load"});
   await page.waitForFunction(()=>document.getElementById("sarchGlobalTheme")?.value==="dark");
   const migrated=await page.evaluate(()=>localStorage.getItem("sarch-global-theme-v199")==="dark"&&document.body.dataset.theme==="dark");
   report("theme-home",theme+" migrated to default",migrated);
  }
  for(const mod of ["",...modules]){
   await page.goto(root+(mod?mod+"/":""),{waitUntil:"load"});
   const values=await page.locator("#sarchGlobalTheme option").evaluateAll(opts=>opts.map(o=>o.value));
   report("theme-"+(mod||"home"),"retired themes absent; Shinchan and standard themes retained",retired.every(t=>!values.includes(t))&&["dark","light","navy","forest","ocean","paper","lavender","terminal","terracotta","shinchan"].every(t=>values.includes(t))&&values.length===10,JSON.stringify(values));
  }
 }catch(e){report("themes","retirement migration",false,String(e).slice(0,300))}finally{await context.close()}
}
async function checkThemes(width,height){
 const context=await browser.newContext({viewport:{width,height},serviceWorkers:"block"});
 const page=await context.newPage(),themes=["shinchan"];
 try{
 await page.goto(root,{waitUntil:"load"});
 await page.locator("#sarchGlobalTheme").waitFor({state:"attached"});
 const chooser=await page.locator("#sarchWorkChooser").isVisible();
 report("home-"+width,"PWA install and Android APK download are separate controls",await page.locator("#sarchInstallShare155").count()===1&&await page.locator("#sarchDownloadApk").getAttribute("href")==="https://github.com/smssimson/SEOB/releases/download/sarch-v229-android-test/SARCH-v229.apk"&&await page.locator("#sarchInstallShare155 + #sarchDownloadApk").count()===1);
 report("home-"+width,"persistent work navigation and manual update on tablet",await page.locator("#sarchHomeNav").isVisible()&&await page.locator("#sarchManualUpdate").isVisible()&&await page.locator("#sarchHomeVersion").textContent()==="v306");
 report("home-"+width,"startup chooser visible without splash",chooser&&await page.locator("#sarchSplash141").count()===0);
 await page.locator("#sarchGoReport").click();
 await page.locator("#rpMyboxFacility").waitFor({state:"visible"});
 const dash=await page.evaluate(()=>{const d=document.getElementById("rpMyboxEntry"),cards=[...d.querySelectorAll(".rp-dash-law")],r=cards.map(x=>x.getBoundingClientRect());return {cards:cards.length,quick:d.querySelectorAll(".rp-dash-quick-grid a").length,fit:r.every(x=>x.left>=0&&x.right<=innerWidth+1),stacked:Math.abs(r[0].top-r[1].top)>10,empty:document.getElementById("rpDashRecent").textContent.includes("없습니다")}});
 report("home-"+width,"responsive report dashboard cards, quick actions and honest empty history",dash.cards===2&&dash.quick===4&&dash.fit&&dash.stacked===(width<=620)&&dash.empty,JSON.stringify(dash));
 await page.evaluate(()=>{document.getElementById("rpMyboxConstruction").addEventListener("click",e=>e.preventDefault(),{once:true});document.getElementById("rpMyboxConstruction").click()});
 report("home-"+width,"report recent law records actual open request",await page.locator("#rpDashRecent").textContent().then(x=>x.includes("2.건진법")&&x.includes("열기 요청")));
 await page.screenshot({path:folder+"/report-dashboard-"+width+".png"});
 report("home-"+width,"MYBOX folder-first report landing without local service cards or explanatory paragraphs",await page.locator("#rpMyboxFacility").isVisible()&&await page.locator("#rpMyboxConstruction").getAttribute("href")==="https://sarch-mybox.smssimson.workers.dev/?law=construction"&&!(await page.locator("#rpLegacyCatalog").isVisible())&&!(await page.locator("#rpLegacyEntry").isVisible())&&await page.locator("#rpMyboxEntry > p").count()===0);
 await page.evaluate(()=>{localStorage.setItem("sarch-report-drafts-v265",JSON.stringify([{id:"qa-legacy",service:"shoring",round:2,site:"QA 이전 초안",date:"",notes:"보존 확인"}]));location.hash="#report/local"});
 await page.locator("#rpLegacyCatalog").waitFor({state:"visible"});
 await page.locator('[data-report-service="shoring"]').click();
 const rounds=await page.locator("#rpRounds a").allTextContents();
 await page.locator("#rpRounds a").last().click();
 await page.locator("#rpEditorTitle").waitFor({state:"visible"});
 const roundTitle=await page.locator("#rpEditorTitle").textContent();
 await page.locator("#rpSite").fill("QA 테스트 현장");
 await page.locator("#rpForm button[type=submit]").click();
 const saved=await page.locator("#rpDrafts button").last().textContent();
 const legacyPreserved=await page.evaluate(()=>JSON.parse(localStorage.getItem("sarch-report-drafts-v265")).some(d=>d.id==="qa-legacy"&&d.notes==="보존 확인"));
 await page.locator('#sarchReportEditor a[href="#report/local"]').click();
 await page.locator('[data-report-service="drill"]').click();
 await page.waitForFunction(()=>document.getElementById("rpEditorTitle").textContent==="천공기 보고서 작성"&&!document.getElementById("sarchReportEditor").hidden);
 const drillTitle=await page.locator("#rpEditorTitle").textContent();
 const noRounds=!(await page.locator("#rpRoundDialog").isVisible());
 await page.locator('#sarchReportEditor a[href="#report/local"]').click();
 const counts=await page.evaluate(()=>({facility:document.querySelectorAll("#rpFacility button").length,initial:document.querySelectorAll("#rpInitial button").length,regular:document.querySelectorAll("#rpRegular button").length}));
 await page.locator('#rpLegacyCatalog a[href="#report"]').click();
 await page.locator("#rpLegacyEntry").waitFor({state:"visible"});
 report("home-"+width,"existing device drafts remain reachable only through legacy entry",legacyPreserved&&!(await page.locator("#rpLegacyCatalog").isVisible()));
 await page.locator('#sarchReportView a[href="#"]').click();
 await page.locator("#sarchGoField").click();
 await page.locator("#sarchFieldView").waitFor({state:"visible"});
 report("home-"+width,"field/report chooser, complete catalog, round and draft routing",chooser&&rounds.join("|")==="1차|2차"&&roundTitle.includes("2차")&&saved.includes("QA 테스트 현장")&&drillTitle==="천공기 보고서 작성"&&noRounds&&counts.facility===5&&counts.initial===2&&counts.regular===10,JSON.stringify({rounds,roundTitle,saved,drillTitle,counts}));
 for(const theme of themes){
  await page.locator("#sarchGlobalTheme").selectOption(theme);
  await page.waitForFunction(t=>[...document.querySelectorAll(".modules .module")].length===4&&
   [...document.querySelectorAll(".modules .module")].every(c=>
    c.dataset.sarchSceneVersion===t+"-281"&&
    c.querySelectorAll(".sarch-v214-scene").length===1&&
    c.querySelector(".sarch-v214-scene canvas")?.width===600),theme,{timeout:30000});
  const outcome=await page.evaluate(async t=>{
   const cards=[...document.querySelectorAll(".modules .module")];
   const canvases=cards.map(c=>c.querySelector(".sarch-v214-scene canvas"));
   const actors=cards.flatMap(c=>[...c.querySelectorAll(".sarch-v214-actor")]);
   const actorOK=(await Promise.all(actors.map(async x=>{try{await x.decode()}catch(_){}return x.naturalWidth>0}))).every(Boolean);
   const expectedActors=0;
   const count=cards.every(c=>c.querySelectorAll("h2").length===1&&c.querySelectorAll("p").length===1&&
    c.querySelectorAll(".sarch-v214-scene").length===1);
   const noDuplicate=cards.every(c=>[...c.querySelectorAll(".sarch-v206-scene,.sarch-v203-scene")]
     .every(e=>getComputedStyle(e).display==="none"));
   const layerOK=cards.every(c=>{
    const canvas=c.querySelector(".sarch-v214-scene"),title=c.querySelector("h2");
    const r=c.getBoundingClientRect(),q=title.getBoundingClientRect();
    return canvas&&Number(getComputedStyle(title).zIndex)>=Number(getComputedStyle(canvas).zIndex)&&
     q.left>=r.left-2&&q.right<=r.right+2&&q.top>=r.top&&q.bottom<=r.bottom;
   });
   const nonEmpty=canvases.every(cv=>{
    const a=cv.getContext("2d").getImageData(0,0,cv.width,cv.height).data;
    let visible=0;for(let k=3;k<a.length;k+=4*89)if(a[k]>12)visible++;
    return visible>10;
   });
   const iconsOK=cards.every((card,i)=>{const el=card.querySelector(".module-icon"),svg=el.querySelector("svg"),st=getComputedStyle(el);return i<2?getComputedStyle(svg).visibility==="visible":st.backgroundImage.includes("%23286c58")||st.backgroundImage.includes("286c58")});
   const rectangular=canvases.every(cv=>{const ctx=cv.getContext("2d"),alpha=(x,y)=>ctx.getImageData(x,y,1,1).data[3];return cv.height===411&&alpha(2,200)<15&&alpha(550,70)>245&&alpha(590,400)>245&&alpha(220,70)>245&&alpha(400,6)<80});
   const style=cards.map(c=>getComputedStyle(c).backgroundImage);
   let atlasOK=true;
   if(t==="pokemon"){
    const img=new Image();img.src="./sarch-v214-pokemon-background.webp";
    try{await img.decode();atlasOK=img.naturalWidth===960&&img.naturalHeight===640}
    catch(_){atlasOK=false}
   }
   const positions=cards.map(c=>{const el=c.querySelector(".sarch-v214-scene"),r=el.getBoundingClientRect();return {width:r.width,height:r.height,display:getComputedStyle(el).display}});
   const visible=positions.every(p=>p.width>120&&p.height>100&&p.display!=="none");
   return {count,noDuplicate,layerOK,nonEmpty,atlasOK,iconsOK,rectangular,actors:actors.length,
    actorOK,expectedActors,visible,uniform:style.every(x=>x===style[0]&&x.includes("gradient")),positions};
  },theme);
  report("home-"+width,theme+" single-scene artwork and card layout",
   outcome.count&&outcome.noDuplicate&&outcome.layerOK&&outcome.nonEmpty&&outcome.atlasOK&&outcome.iconsOK&&outcome.rectangular&&
   outcome.actors===outcome.expectedActors&&outcome.actorOK&&outcome.visible&&outcome.uniform,
   JSON.stringify(outcome));
  await page.screenshot({path:folder+"/theme-"+theme+"-"+width+".png"});
 }
 for(const mod of modules){
  await page.evaluate(()=>localStorage.setItem("sarch-global-theme-v199","dark"));
  await page.goto(root+mod+"/",{waitUntil:"load"});await page.waitForSelector("body.sarch-shell-v145");await page.waitForTimeout(350);
  const rects=()=>page.evaluate(()=>[...document.querySelectorAll(".smetric-app-header .smetric-head-controls>button,.smetric-app-header .smetric-head-controls>a,.smetric-app-header .sarch-protect-toggle")].map(el=>{const r=el.getBoundingClientRect();return {id:el.id||el.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height}}).filter(x=>x.w>1&&x.h>1));
  const before=await rects();
  for(const theme of themes){
   await page.evaluate(t=>{localStorage.setItem("sarch-global-theme-v199",t);window.dispatchEvent(new Event("pageshow"))},theme);
   await page.waitForTimeout(100);
   const after=await rects();
   const stable=before.length===after.length&&before.every((x,i)=>["x","y","w","h"].every(k=>Math.abs(x[k]-after[i][k])<=2));
   const overlay=await page.evaluate(()=>{const a=document.querySelector(".sarch-theme-header-character");return !!a&&a.parentElement.classList.contains("sm43-header-audit")||!!a&&["smSurveyQualityButton","smDrawingQualityButton","qualityCheck","audit"].includes(a.parentElement.id)});
   report(mod+"-"+width,theme+" header layout preserved",stable&&overlay,JSON.stringify({before,after,overlay}));
   if(mod==="tilt"&&theme==="shinchan"){const palette=await page.evaluate(()=>{const css=sel=>{const e=document.querySelector(sel);if(!e)return null;const s=getComputedStyle(e);return {bg:s.backgroundColor,ink:s.color,pattern:s.backgroundImage.includes("174")}};return {body:css("body"),header:css("header.smetric-app-header"),site:css(".sarch-site-v135"),floor:css("#sarchFloor135"),stage:css(".stage-card"),panel:css(".side"),picker:css("#sarchGlobalTheme"),blue:css('#smBlueSizeToggle[aria-pressed="false"]'),red:css('#smRedSizeToggle[aria-pressed="false"]')}});const colors=palette.body?.bg==="rgb(212, 237, 225)"&&palette.body.pattern&&palette.header?.bg==="rgb(186, 223, 206)"&&palette.site?.bg==="rgb(230, 245, 237)"&&palette.floor?.bg==="rgb(230, 245, 237)"&&palette.stage?.bg==="rgb(238, 249, 242)"&&palette.panel?.bg==="rgb(238, 249, 242)"&&palette.picker?.ink==="rgb(37, 72, 62)";report(mod+"-"+width,theme+" mint pajama workspace including header site and floor",colors,JSON.stringify(palette));report(mod+"-"+width,theme+" blue red controls readable when off",palette.blue?.ink==="rgb(21, 91, 153)"&&palette.red?.ink==="rgb(158, 52, 70)",JSON.stringify({blue:palette.blue,red:palette.red}));await page.screenshot({path:folder+"/tilt-shinchan-"+width+".png"});}
   const camera=await page.evaluate(()=>{const c=document.querySelector("#cameraBtn.sarch-camera-tab-v145,#sm52FixedCamera.sarch-camera-tab-v145");return c?{bg:getComputedStyle(c).backgroundImage,w:c.getBoundingClientRect().width,h:c.getBoundingClientRect().height,disabled:c.disabled}:null});
   if(mod!=="drawing"||camera)report(mod+"-"+width,theme+" camera style",!!camera&&camera.bg.includes("data:image/svg+xml")&&camera.w>40&&camera.h>=30,JSON.stringify(camera));
  }
 }
 }catch(e){report("themes-"+width,"theme smoke",false,String(e).slice(0,300))}finally{await context.close()}
}

async function checkNativeHome(width,height,path){
 const id="native-home-"+width+"x"+height+"-"+(path.includes("SEOB")?"module":"root");
 const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:"block"});
 const page=await context.newPage();
 await page.addInitScript(()=>{window.__nativeChecks=[];window.Capacitor={isNativePlatform:()=>true,Plugins:{SarchUpdate:{ready:async({version})=>{window.__nativeChecks.push(["ready",version])},check:async({version})=>{window.__nativeChecks.push(["check",version]);return {status:"current"}}}}}});
 try{
  await page.goto("http://127.0.0.1:8766"+path,{waitUntil:"load"});
  const nav=page.locator("#sarchHomeNav");
  await nav.waitFor({state:"visible"});
  const legacyReady=await page.evaluate(()=>document.readyState!=="loading"&&document.querySelectorAll(".module").length===4&&document.querySelector(".module").getBoundingClientRect().width>0);
  report(id,"installed v229 APK startup probe accepts initial home",legacyReady&&await page.locator("#sarchFieldView").isVisible()&&new URL(page.url()).hash==="#field");
  await nav.getByText("업무 선택",{exact:true}).tap();
  await page.locator("#sarchWorkChooser").waitFor({state:"visible"});
  const visible=await nav.locator("a").evaluateAll(els=>els.length===3&&els.every(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>=40&&r.left>=0&&r.right<=innerWidth&&s.visibility==="visible"}));
  report(id,"APK and PWA install controls excluded from native bundle",await page.locator("#sarchInstallShare155,#sarchDownloadApk").count()===0);
  report(id,"three visible touch navigation buttons",visible&&await page.locator("#sarchHomeVersion").textContent()==="v306");
  await nav.getByText("현장업무",{exact:true}).tap();
  await page.locator("#sarchFieldView").waitFor({state:"visible"});
  report(id,"field four modules on same native entry",new URL(page.url()).pathname===path&&await page.locator("#sarchFieldView .module").count()===4);
  await nav.getByText("보고서업무",{exact:true}).tap();
  await page.locator("#sarchReportView").waitFor({state:"visible"});
  report(id,"report on same native entry",new URL(page.url()).pathname===path&&await page.locator("#rpMyboxEntry").isVisible());
  const links=page.locator("#rpMyboxEntry a[href^='https://']");
  report(id,"fixed company MYBOX endpoint and no per-device settings",await page.locator("#rpConnectionPanel,#rpConnectionToggle").count()===0&&await page.locator("#rpMyboxFacility").getAttribute("href")==="https://sarch-mybox.smssimson.workers.dev/?law=facility"&&await page.locator("#rpMyboxConstruction").getAttribute("href")==="https://sarch-mybox.smssimson.workers.dev/?law=construction"&&await links.count()>=10&&await links.evaluateAll(els=>els.every(a=>new URL(a.href).origin==="https://sarch-mybox.smssimson.workers.dev"&&a.target==="_blank"&&a.rel.includes("noopener"))));
  await context.route("https://sarch-mybox.smssimson.workers.dev/**",route=>route.fulfill({status:200,contentType:"text/html",body:"<h1>Mock authenticated central workspace</h1>"}));
  const popupPromise=page.waitForEvent("popup");
  await page.locator("#rpMyboxConstruction").tap();
  const popup=await popupPromise;await popup.waitForLoadState("domcontentloaded");
  report(id,"report opens external top-level browser context without losing native home",popup.url()==="https://sarch-mybox.smssimson.workers.dev/?law=construction"&&new URL(page.url()).pathname===path&&await page.locator("#rpMyboxEntry").isVisible());
  await popup.close();
  await page.evaluate(()=>{window.__myboxInApp=[];window.Capacitor.isPluginAvailable=n=>n==="Browser";window.Capacitor.Plugins.Browser={open:async opts=>{window.__myboxInApp.push(opts)}}});
  await page.locator("#rpMyboxConstruction").tap();
  await page.waitForFunction(()=>window.__myboxInApp.length===1);
  report(id,"native Browser plugin receives authenticated fixed MYBOX URL without leaving app home",await page.evaluate(()=>window.__myboxInApp[0].url==="https://sarch-mybox.smssimson.workers.dev/?law=construction")&&new URL(page.url()).pathname===path&&await page.locator("#rpMyboxEntry").isVisible());
  await page.evaluate(()=>{window.Capacitor.Plugins.Browser.open=async()=>{throw Error("native browser unavailable")}});
  await page.locator("#rpMyboxConstruction").tap();
  await page.locator("#rpMyboxOpenStatus").waitFor({state:"visible"});
  const retryPopup=page.waitForEvent("popup");await page.locator("#rpMyboxConstruction").tap();const fallback=await retryPopup;await fallback.waitForLoadState("domcontentloaded");
  report(id,"failed native browser permits user-initiated secure external fallback",fallback.url()==="https://sarch-mybox.smssimson.workers.dev/?law=construction");await fallback.close();
  await page.reload({waitUntil:"load"});await page.locator("#rpMyboxFacility").waitFor({state:"visible"});
  report(id,"fixed endpoint persists on restart and recent link uses central origin",await page.locator("#rpMyboxFacility").getAttribute("href")==="https://sarch-mybox.smssimson.workers.dev/?law=facility"&&await page.locator("#rpDashRecent a").getAttribute("href")==="https://sarch-mybox.smssimson.workers.dev/?law=construction");
  await page.evaluate(()=>{window.__myboxPaths=[];window.Capacitor.isPluginAvailable=n=>n==="SarchMybox";window.Capacitor.Plugins.SarchMybox={list:async({law,path})=>{window.__myboxPaths.push(path);const levels=[[{id:"r",name:"지역",type:"folder"}],[{id:"s",name:"현장",type:"folder"}],[{id:"n",name:"하위 폴더",type:"folder"},{id:"f",name:"보고서.pdf",type:"file"}],[{id:"p",name:"사진.jpg",type:"file"}]];return {protocol:2,law,path,readOnly:true,items:levels[path.length]||[]}}}});
  await page.locator("#rpMyboxFacility").tap();
  const ws=page.locator("#rpNativeWorkspace");
  await ws.getByRole("button",{name:"📁 지역",exact:true}).tap();
  await ws.getByRole("button",{name:"📁 현장",exact:true}).tap();
  await ws.getByText("📄 보고서.pdf",{exact:true}).waitFor({state:"visible"});
  await ws.getByRole("button",{name:"📁 하위 폴더",exact:true}).tap();
  await ws.getByText("📄 사진.jpg",{exact:true}).waitFor({state:"visible"});
  await ws.getByRole("button",{name:"← 이전",exact:true}).tap();
  await ws.getByText("📄 보고서.pdf",{exact:true}).waitFor({state:"visible"});
  report(id,"native MYBOX mixed files and nested folders with back navigation",await page.evaluate(()=>JSON.stringify(window.__myboxPaths).includes('["r","s","n"]'))&&new URL(page.url()).pathname===path);
  const filePreview306=await page.evaluate(async()=>{
    const p=window.Capacitor.Plugins.SarchMybox;let tries=0;
    p.fileCapabilities=async()=>({version:1});p.openFile=async()=>{if(++tries===1)throw {code:"FILE_HTTP_404"};return {ticket:"qa-file",pages:2}};
    p.closeFile=async()=>({});p.renderFile=async({page})=>({page,image:"data:image/jpeg;base64,/9j/2Q=="});
    const open=window.SARCHMyboxFiles.open({law:"facility",path:["r","s"]},{id:"f",name:"보고서.pdf"});await open;
    const d=document.querySelector("dialog[open]"),buttons=[...d.querySelectorAll("button")],retry=buttons.find(b=>b.textContent==="다시 불러오기"),add=buttons.find(b=>b.textContent==="현장조사에 추가"),draw=buttons.find(b=>b.textContent==="도면작성에 추가");
    const failed=!retry.hidden&&!retry.disabled&&add.disabled&&draw.disabled;
    retry.click();for(let i=0;i<30&&add.disabled;i++)await new Promise(r=>setTimeout(r,20));
    const recovered=!add.disabled&&!draw.disabled&&retry.hidden&&!!d.querySelector("img").getAttribute("src");
    buttons.find(b=>b.textContent==="닫기").click();return {failed,recovered,closed:!document.querySelector("dialog[open]")};
  });
  report(id,"MYBOX PDF load errors permit retry and only validated preview enables drawing imports",Object.values(filePreview306).every(Boolean),JSON.stringify(filePreview306));
  await nav.getByText("업무 선택",{exact:true}).tap();
  await page.locator("#sarchWorkChooser").waitFor({state:"visible"});
  await page.locator("#sarchManualUpdate").tap();
  await page.waitForFunction(()=>window.__nativeChecks.some(x=>x[0]==="check"&&x[1]===306));
  report(id,"native update only, status node preserved",await page.evaluate(()=>!!document.getElementById("sarchUpdateStatus")&&!document.getElementById("sarch-home-update-v282")&&window.SARCHNativeBundle===true));
  await page.screenshot({path:folder+"/"+id+".png"});
 }catch(e){report(id,"native home smoke",false,String(e).slice(0,400))}finally{await context.close()}
}

try{
 await checkNativeHome(800,1280,"/index.html");
 await checkNativeHome(1280,800,"/index.html");
 await checkNativeHome(800,1280,"/SEOB/index.html");
 await checkRetiredThemes();
 for(const [w,h] of [[390,844],[1280,800],[800,1280],[1440,900]]){
  for(const mod of modules)await check(mod,w,h);
  if(w===390||w===1280||w===800)await checkThemes(w,h);
 }
}finally{await browser.close()}
const failures=results.filter(x=>!x.ok);
writeFileSync(folder+"/results.json",JSON.stringify({tests:results.length,failures:failures.length,results},null,2));
console.log("S:ARCH Chromium QA: "+(results.length-failures.length)+"/"+results.length+" checks passed.");
if(failures.length)process.exitCode=1;
