/**
 * S:ARCH regression checks — browser-independent smoke test.
 * Run: node tools/verify-sarch.mjs
 * Does NOT access application storage, credentials or user data.
 */
import {readFileSync, existsSync} from 'node:fs';
import {Script} from 'node:vm';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
let checks=0;
function read(p){const path=join(root,p);if(!existsSync(path))throw new Error('Missing file: '+p);return readFileSync(path,'utf8')}
function ok(yes,msg){checks++;if(!yes)throw new Error('S:ARCH regression: '+msg)}
function onlyOnce(source,word,label){ok(source.includes(word)&&source.indexOf(word)===source.lastIndexOf(word),label+' must occur exactly once')}
function scriptSyntax(js,name){
 try{new Script(js,{filename:name});checks++}
 catch(e){throw new Error('Syntax error in '+name+': '+e.message)}
}
function checkInline(html,name){
 const all=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
 let index=0;
 for(const [,attrs,inner] of all){
  index++;
  if(/\bsrc\s*=/.test(attrs)||!inner.trim())continue;
  if(/\btype\s*=/.test(attrs)&&!/\btype\s*=\s*["'](?:text\/javascript|application\/javascript|module)/i.test(attrs))continue;
  scriptSyntax(inner,name+':inline-'+index);
 }
}
const version=JSON.parse(read('version.json'));
ok(Number.isInteger(version.version)&&version.version>=184,'version.json must preserve the v184 feature baseline or newer');
ok(['survey','drawing','schmidt','tilt'].every(s=>version.modules.includes(s)),'all four modules available');
const moduleChecks=[
 {dir:'survey',bridge:'sarchSurveyFile',exportId:'id="export"',importId:'id="import"',minimum:100000},
 {dir:'drawing',bridge:'sarchDrawingFile',exportId:'onclick="saveJSON()"',importId:'onchange="loadJSON(event)"',minimum:85000},
 {dir:'schmidt',bridge:'sarchEquipmentFile',exportId:'id="export"',importId:'id="import"',minimum:300000},
 {dir:'tilt',bridge:'sarchTiltFile',exportId:'id="backup"',importId:'id="restore"',minimum:500000},
];
for(const m of moduleChecks){
 const html=read(m.dir+'/index.html');
 ok(html.length>m.minimum,m.dir+' application source unexpectedly truncated');
 onlyOnce(html,m.dir==='tilt'?'window.SARCHProjectBridge=function(mode)':'window.SARCHProjectBridge='+m.bridge,m.dir+' native sharing bridge');
 onlyOnce(html,'href="../sarch-workspace-v142.css?v=143"',m.dir+' shared CSS');
 onlyOnce(html,'src="../sarch-workspace-v142.js?v=161"',m.dir+' shared JS');
 ok(html.includes(m.exportId),m.dir+' project export preserved');
 ok(html.includes(m.importId),m.dir+' project import preserved');
 ok(html.includes('sarch-quick-nav-v139.js'),m.dir+' module dock preserved');
 ok(html.includes('sarch-layout-v135.js'),m.dir+' original layout preserved');
 ok(html.includes('SARCHBackupMark'),m.dir+' manual backup record');
 checkInline(html,m.dir+'/index.html');
 const sw=read(m.dir+'/sw.js');
 const moduleCacheVersion=sw.match(new RegExp('smetric-'+m.dir+'-v(\\d+)'));
 ok(!!moduleCacheVersion&&Number(moduleCacheVersion[1])>=177,m.dir+' versioned offline cache preserved');
 if(m.dir==='survey')ok(Number(moduleCacheVersion[1])>=184,'survey cached release includes twelve interior photos and estimate engine');
 ok(sw.includes('sarch-workspace-v142.css?v=143')&&sw.includes('sarch-workspace-v142.js?v=161'),m.dir+' shared files cached offline');
 scriptSyntax(sw,m.dir+'/sw.js');
}
const layout=read('sarch-layout-v135.js');
scriptSyntax(layout,'sarch-layout-v135.js');
ok(!layout.includes("order.remove()"),'reorder control must not be deleted by shared layout');
ok(layout.includes('sarch-floor-more-v135'),'unmatched floor controls remain accessible');
const layoutCss=read('sarch-layout-v135.css');
ok(layoutCss.includes('.sarch-floor-more-v135>.sarch-floor-extras-v135'),'extra floor tools must be visible when expanded');
const home=read('index.html');
ok(home.includes('href="./receive.html"')&&home.includes('받은 현장 추가'),'home links to direct received-site import');
ok(home.includes('sarchInstallShare155')&&home.includes('beforeinstallprompt'),'home PWA install help for Android share target');
checkInline(home,'index.html');
for(const m of moduleChecks)ok(home.includes('href="./'+m.dir+'/'),m.dir+' home link preserved');
ok(!home.includes('sarch-auth-v140')&&!home.includes('sarchAccountButton'),'login is still disabled');
ok(!home.includes('sarch-splash-v141.js')&&!home.includes('sarch-splash-v141.css')&&!home.includes('sarchSplash141'),'startup splash removed from home');
const shared=read('sarch-workspace-v142.js');
scriptSyntax(shared,'sarch-workspace-v142.js');
ok(shared.includes('navigator.canShare')&&shared.includes('navigator.share'),'native file sharing capability');
ok(shared.includes('downloadFile(original)'),'share fallback downloads JSON');
const carrier=read('sarch-transfer-v156.js');
scriptSyntax(carrier,'sarch-transfer-v156.js');
ok(carrier.includes('application/pdf')&&carrier.includes('EmbeddedFile'),'PDF carrier embeds JSON project');
ok(shared.includes('return original;')&&!shared.includes('SARCHTransferV156.pdfFromJson'),'native sharing uses JSON attachment');
ok(shared.includes('JSON 파일을 저장했습니다.')&&!shared.includes('PDF 파일을 저장했습니다.'),'fallback states JSON file');
ok(shared.includes('navigator.share({files:[transfer]})')&&!shared.includes('title:"S:ARCH 현장 프로젝트"'),'share only the file, not an ambiguous text title');
ok(shared.includes('CHROME_ANDROID_MAX_SHARE_BYTES'),'50MB Android share limit handled');
ok(shared.includes('allowReceivedProjectFiles')&&shared.includes('.pdf,application/json'),'received file picker handles PDF carrier');
ok(shared.includes('navigator.userActivation'),'resilient large-project share preparation');
ok(shared.includes('openReceivedProject')&&shared.includes('sarch_received'),'share inbox auto routing to native project import');
ok(shared.includes('previous.retried'),'native share re-try preserves prepared file');
ok(!shared.includes('fetch(')&&!shared.includes('XMLHttpRequest'),'sharing does not upload company data automatically');
const report=read('sarch-defect-status-v157.js');
scriptSyntax(report,'sarch-defect-status-v157.js');
ok(report.includes('SARCHDefectStatusV157')&&report.includes('workbook.xml'),'per-building XLSX report generator');
ok(report.includes('"폭(mm)/\\n가로(m)","길이(m)/\\n세로(m)","개수","손상원인추정","조치 필요사항"]')&&!report.includes('"손상원인추정","사진"'),'nine-column XLSX separates width, length and EA without a photo column');
ok(report.includes('row(3,header,2,34)')&&!report.includes('row(3,["※ 손상원인추정')&&!report.includes('[일반적 추정]'),'header on row 3, no disclaimer/uncertainty suffix');
ok(report.includes('row(i+4,[')&&report.includes('A1:I1')&&report.includes('A2:I2'),'data on row 4, title merges span nine columns');
ok(read("survey/index.html").includes("sm192RenderMarks(ctx,currentDefects(),img,showDefectLabels)")&&read("survey/index.html").includes("g.strokeStyle=annotationColor(d)"),'structural and nonstructural crack color matches defect category on canvas and PNG');
ok(read("survey/index.html").includes('id="sm170RectBtn"')&&read("survey/index.html").includes('id="sm170JoinBtn"'),'region drawing and joining buttons exist');
ok(read("survey/index.html").includes("kind:'region'")&&read("survey/index.html").includes("sm170Rect(drag.start,end)"),'drag creates persisted damage rectangle');
ok(read("survey/index.html").includes("kind:'joint'")&&read("survey/index.html").includes('d.linkJointOffset='),'two-segment annotation connector supports draggable saved joint');
ok(read("survey/index.html").includes('regionGroupId=gid')&&read("survey/index.html").includes('mergeGroupId=gid'),'joined rectangles share one visual label but retain individual defect data');
const reportContext={};
new Script(report,{filename:'sarch-defect-status-v157.js'}).runInNewContext({self:reportContext});
const reportAPI=reportContext.SARCHDefectStatusV157;
const sampleState={project:'QA 현장',pages:[{name:'1동 지상1층'}],defects:[
 {id:11,pageId:0,types:['철근노출'],width:'',length:'',count:1,photos:['photo11']},
 {id:12,pageId:0,mergeGroupId:'A',types:['균열'],width:'0.2',length:'300',count:1,photos:['photo12'],causeEstimate:'대표 원인'},
 {id:13,pageId:0,mergeGroupId:'A',types:['부식'],width:'50',length:'50',count:1,photos:['photo13'],causeEstimate:'다른 원인'},
 {id:14,pageId:0,types:['백태'],width:'100',length:'100',count:1,photos:['photo14']},
 {id:15,pageId:0,mergeGroupId:'A',types:['균열'],width:'0.3',length:'200',count:1,photos:['photo15']},
 {id:16,pageId:0,mergeGroupId:'B',types:['재료분리'],width:'',length:'',count:1,photos:['photo16']}
]};
const originalReportState=JSON.stringify(sampleState);
const groupedRows=reportAPI.groups(sampleState)[0][1];
ok(groupedRows.length===6,'six original defects remain separate XLSX rows regardless of visual grouping');
ok(groupedRows.map(x=>x.d.id).join('|')==='11|12|13|14|15|16','XLSX preserves original defect order and numbers');
ok(groupedRows[1].d.id===12&&groupedRows[2].d.id===13&&groupedRows[2].reportDefect===groupedRows[2].d&&groupedRows[2].cause==='다른 원인','XLSX preserves each grouped original description and source id');
const zipContents={};
reportAPI.build({file:(path,content)=>zipContents[path]=content},sampleState);
const sheetOutput=zipContents['xl/worksheets/sheet1.xml'];
ok(!sheetOutput.includes('>2,3,5</t>')&&sheetOutput.includes('대표 원인')&&sheetOutput.includes('다른 원인'),'XLSX shows individual photo-numbered rows with original causes');
ok(sheetOutput.includes('A1:I1')&&sheetOutput.includes('A2:I2')&&sheetOutput.includes('조치 필요사항')&&!sheetOutput.includes('사진</t>'),'grouped XLSX has nine columns without photo column');
ok(JSON.stringify(sampleState)===originalReportState&&sampleState.defects.length===6&&sampleState.defects[2].photos[0]==='photo13','XLSX grouping never mutates existing defect records or photos');
const mergedExample=[
 {id:29,pageId:0,mergeGroupId:'leak-group',location:'지상4층 천장',types:['비구조체 누수흔적'],width:800,length:3000,count:1,causeEstimate:'대표 누수 원인',photos:['p29']},
 {id:30,pageId:0,mergeGroupId:'leak-group',location:'지상4층',types:['비구조체 누수흔적'],width:'',length:'',count:1,causeEstimate:'개별 30 원인',photos:['p30']},
 {id:31,pageId:0,mergeGroupId:'leak-group',location:'지상4층 벽체',types:['비구조체 누수흔적'],width:500,length:600,count:2,causeEstimate:'개별 31 원인',photos:['p31']},
 {id:32,pageId:0,mergeGroupId:'leak-group',location:'지상4층 기둥',types:['비구조체 누수흔적'],width:300,length:400,count:3,causeEstimate:'개별 32 원인',photos:['p32']}
];
const mergedState={project:'가톨릭관동대 정밀안전점검',pages:[{name:'지상4층'}],
 defects:[...Array.from({length:28},(_,i)=>({id:i+1,pageId:0,types:['비구조체 균열'],location:'지상4층',width:0.1,length:200,count:1,photos:['p'+(i+1)]})),...mergedExample]};
const mergedOriginal=JSON.stringify(mergedState);
const mergedRows=reportAPI.groups(mergedState)[0][1];
ok(mergedRows.slice(-4).map(x=>x.number).join('|')==='29|30|31|32','merged defect numbering 29-32 stays separate and photo-ordered');
ok(mergedRows.slice(-4).every((x,i)=>x.reportDefect===mergedExample[i]&&x.cause===mergedExample[i].causeEstimate),'grouped defect rows retain each original record including cause');
const mergedZip={};reportAPI.build({file:(k,v)=>mergedZip[k]=v},mergedState);
const mergedXml=mergedZip['xl/worksheets/sheet1.xml'];
function mergedCell(column,number){
 const found=mergedXml.match(new RegExp('<c r="'+column+number+'"[^>]*><is><t[^>]*>([^<]*)</t>'));
 return found?.[1]||'';
}
for(let nr=29;nr<=32;nr++){
 const row=nr+3;
 const actual=['B','C','D','E','F','G','H','I'].map(c=>mergedCell(c,row));
 const source=mergedExample[nr-29];
 ok(actual[6]===source.causeEstimate&&actual[2]==='누수흔적','merged Excel '+nr+' retains actual cause and type');
}
ok(JSON.stringify(mergedState)===mergedOriginal,'merged report does not change original individual locations, photos or sizes');
// Same group identifier on a different floor must not inherit any leader from page 0.
const crossFloor={project:'재사용 ID',pages:[{name:'지상4층'},{name:'지상5층'}],defects:[
 {...mergedExample[0],photos:['a']},
 {id:50,pageId:1,mergeGroupId:'leak-group',location:'지상5층 기둥',types:['철근노출'],width:300,length:600,photos:['b']}
]};
const secondPageRow=reportAPI.groups(crossFloor).flatMap(([name,rs])=>rs).find(x=>x.d.id===50);
ok(secondPageRow.reportDefect.id===50,'merged report grouping never shares data across floors');

const surveyReport=read('survey/index.html');
ok(surveyReport.includes('id="causeEstimate"')&&surveyReport.includes('결함 현황표 엑셀'),'cause editor and Excel output');
ok(surveyReport.includes('id="sm156MarkerSizeWrap"')&&surveyReport.includes('hidden=!showDefectLabels'),'marker size slider visible only with labels ON');
const style=read('sarch-workspace-v142.css');
ok(style.includes('body.sarch-v142'),'styles are scoped to modern workspace');
ok((style.match(/{/g)||[]).length===(style.match(/}/g)||[]).length,'CSS braces balance');
const surveyManifest=JSON.parse(read('survey/manifest.webmanifest'));
ok(surveyManifest.share_target?.action==='/SEOB/survey/share-target','standalone survey PWA receives Android shares');
ok(surveyManifest.share_target?.params?.files?.[0]?.accept?.includes('.txt'),'standalone survey PWA accepts Quick Share text files');
const surveyV155=read('survey/index.html');
ok(surveyV155.includes('id="sm155MarkerSize"')&&surveyV155.includes('id="sm155SizeAll"'),'survey marker size slider and clear-selection control');
ok(surveyV155.includes('Math.max(20,width/75)*sm155MarkerFactor(d)')&&surveyV155.includes('Math.max(11,width/115)*sm155MarkerFactor(d)'),'screen and PNG share drawing-coordinate marker and label size');
ok(surveyV155.includes('state.defects.forEach(d=>{d.defectMarkerSize=pct})'),'global slider updates all site defects');
ok(surveyV155.includes('target.defectMarkerSize=pct'),'selected slider modifies one defect');
ok(surveyV155.includes('return size?(n>1?')&&surveyV155.includes('):`${n}EA`'),'default 1EA appears only when no dimensions are present');
ok(surveyV155.includes('id="eaPreset" aria-label="개수 선택"')&&!surveyV155.includes('aria-label="개수 고정" disabled'),'EA dropdown is selectable with no disabled lock');
ok(surveyV155.includes('Array.from({length:30}')&&surveyV155.includes("const countSelected=Number.isInteger(Number(d.count))"),'EA dropdown lists 1..30 and defaults to 1EA');
ok(surveyV155.includes("eaSelect.onchange=()=>")&&surveyV155.includes("setCountEA(Number(eaSelect.value))"),'EA selection updates stored quantity immediately');
ok(surveyV155.includes('id="eaCustom"')&&surveyV155.includes('eaCustom.oninput=()=>'),'EA dropdown also provides direct input like width/length');
ok(!surveyV155.includes('id="manualSpec"'),'separate bottom manual-spec field removed');
ok(['widthCustom','lengthCustom'].every(id=>surveyV155.includes('id="'+id+'"')),'width and length have in-place number input fields');
ok(surveyV155.includes('<option value="__custom__">직접 입력</option>'),'dropdowns end with direct-entry option');
ok(surveyV155.includes("input.focus();input.select();")&&surveyV155.includes("send(value)"),'direct-entry fields are focused and save original fields');
ok(surveyV155.includes("const direct=String(d.manualSpec??'').trim()")&&surveyV155.includes('if(direct)return direct.replace('),'manual dimension overrides generated drawing/photo/repair labels');
ok(surveyV155.includes("normalized.match(")&&surveyV155.includes("if(!m)return null"),'free-form manual dimension does not borrow stale measurements for area calculation');
ok(report.includes('var direct=txt(d.manualSpec)')&&report.includes('explicitEA=d.countEAExplicit===true'),'default 1EA is treated as not supplied unless explicitly selected');
const dimTests=[
 [{types:['콘크리트 손상(박리·박락·파손)'],width:100,length:200,count:1},['0.1','0.2','-']],
 [{types:['균열'],width:0.1,length:1000,count:9},['0.1','1.0','9']],
 [{types:['구조체 균열'],manualSpec:'0.15X2000X3EA'},['0.15','2.0','3']],
 [{types:['마감재 박락'],width:500,length:2000,count:1},['0.5','2.0','-']],
 [{types:['마감재 박락'],width:1000,length:2000,count:1,countEAExplicit:true},['1.0','2.0','1']],
 [{types:['마감재 박락','균열'],width:0.2,length:4000,count:1},['0.0002','4.0','-']],
 [{types:['구조체 균열','마감재 박락'],width:500,length:4000,count:1},['0.5','4.0','-']],
 [{types:['구조체 망상균열'],width:100,length:500,count:1},['0.1','0.5','-']],
 [{types:['비구조체 이질재 균열'],width:200,length:1000,count:1},['0.2','1.0','-']],
 [{types:['비구조체 균열'],width:0.3,length:250,count:1},['0.3','0.25','-']],
 [{types:['균열'],width:'.15',length:1000,count:1},['0.15','1.0','-']],
 [{types:['철근노출'],manualSpec:'3EA'},['-','-','3']]
];
for(const [input,expected] of dimTests){
 const original=JSON.stringify(input),r=reportAPI.dimensions(input),vals=[r.width,r.length,r.count];
 ok(JSON.stringify(vals)===JSON.stringify(expected),'XLSX width/length/EA: '+original+' ⇒ '+vals.join('/'));
 ok(JSON.stringify(input)===original,'XLSX conversion leaves original defect untouched');
}
ok(!surveyV155.includes('id="frontPhotoJump"')&&surveyV155.includes('grid-column:auto;order:0;scroll-margin-top'),'photo workspace no longer occupies a full-width top grid row');
ok(surveyV155.includes('<input type="hidden" id="projectName"><input type="hidden" id="drawingName">')&&surveyV155.indexOf('id="board"')<surveyV155.indexOf('id="frontPhotoWorkspace"'),'duplicate fields removed from visible UI; compatibility inputs retained');
ok(surveyV155.includes('id="sm163MergeToggle"')&&surveyV155.includes('id="sm163MergeRemove"'),'visual group and per-defect release buttons');
ok(surveyV155.includes('sm163Chosen.add(d.id)')&&surveyV155.includes('function sm163Finish()'),'multi-selection and second-click grouping');
ok(surveyV155.includes('mismatchedType')&&surveyV155.includes('mismatchedSize')&&surveyV155.includes('if(!confirm('),'different kinds and sizes receive double confirmation');
ok(surveyV155.includes('function sm163Release()')&&surveyV155.includes('delete d.mergeGroupId'),'single defect release');
ok(surveyV155.includes('sm192RenderMarks(ctx,currentDefects(),img,showDefectLabels)')&&surveyV155.includes('sm192RenderMarks(g,ds,image,labels)')&&surveyV155.includes('sm163Labels(g,ds'),'screen and PNG use one canonical label rendering function');
ok(surveyV155.includes('d.mergeGroupId=id')&&surveyV155.includes('function sm163Groups()'),'group IDs persist inside original defect data');
const defectSpecFn=new Function(surveyV155.match(/function defectSpecText\(d\)\{[\s\S]*?\n\}/)?.[0]+';return defectSpecText')();
ok(defectSpecFn({types:['철근노출'],manualSpec:'120x350'})==='120X350','manual specification accepts lowercase x and normalizes dimension separator');
ok(defectSpecFn({manualSpec:'1ea'})==='1EA','manual EA-only display is preserved');
ok(defectSpecFn({width:'',length:'',count:1})==='1EA','default 1EA appears for defect without dimensions');
ok(defectSpecFn({width:'300',length:'250',count:1})==='300X250','default 1EA is hidden when dimensions exist');
ok(defectSpecFn({width:'300',length:'250',count:2})==='300X250X2EA','old multiple-EA records are preserved');
const measuredSource=surveyV155.split('function measuredQty(d){')[1]?.split('\n')[0];
const measuredFn=new Function('isCrackDefect','function measuredQty(d){'+measuredSource+';return measuredQty')(()=>false);
ok(Math.abs(measuredFn({manualSpec:'300X300X2EA'})-0.18)<0.000001,'manual dimensions calculate quantity when unambiguous');
ok(measuredFn({manualSpec:'2EA',width:300,length:300})===null,'EA-only manual input does not accidentally use stale preset dimensions');

ok(read('survey/sw.js').includes('sarch-defect-status-v157.js?v=306')&&rootSWCacheCheck(),'photo-ordered nine-column XLSX cache updated');
ok(read('survey/sw.js').includes("sarch-share-inbox-v1")&&read('survey/sw.js').includes("req.formData()"),'independently installed survey app stages received files safely');
function rootSWCacheCheck(){return read('seob-sw.js').includes('sarch-defect-status-v157.js?v=306')}
const rootManifest=JSON.parse(read('manifest.webmanifest'));
ok(rootManifest.share_target?.action==='/SEOB/share-target','installed app accepts Android file shares');
ok(rootManifest.share_target?.params?.files?.[0]?.accept?.includes('.json'),'JSON extension registered for share target');
const received=read('receive.html');
checkInline(received,'receive.html');
ok(received.includes('새 현장으로 추가')&&received.includes('sarch_received'),'received file routed for confirmation');
ok(received.includes('id="pickBtn"')&&received.includes('id="filePick"'),'manual received file picker available');
ok(received.includes('jsonFromPdf')&&received.includes('.pdf'),'received PDF project extracts JSON');
ok(received.includes('await inbox.put(')&&received.includes('await run()'),'manually selected project staged for import');
const rootSW=read('seob-sw.js');
const rootCacheVersion=rootSW.match(/smetric-offline-v(\d+)/);
ok(!!rootCacheVersion&&Number(rootCacheVersion[1])>=version.version,'root offline cache must be at least the published release version');
for(const m of ['survey','drawing','schmidt','tilt']){const h=read(m+'/index.html'),s=read(m+'/sw.js');ok(h.includes('./sw.js?v='+version.version)&&s.includes('smetric-'+m+'-v'+version.version+'-'),'all local service workers synchronized: '+m);ok(s.includes('sarch-theme-v214.css?v='+version.version)&&h.includes('sarch-theme-v214.css?v='+version.version),'theme cache synchronized: '+m);}
ok(rootSW.includes('sarch-workspace-v142.js')&&rootSW.includes('sarch-workspace-v142.css'),'new shared assets in root cache');
ok(rootSW.includes('sarch-transfer-v156.js')&&rootSW.includes('sarch-defect-status-v157.js'),'new data-transfer and report modules cached');
ok(rootSW.includes('sarch-share-inbox-v1')&&rootSW.includes('req.formData()'),'service worker intercepts shared project file');
ok(rootSW.includes('"./receive.html"'),'received file confirmation precached offline');
scriptSyntax(rootSW,'seob-sw.js');
ok(rootSW.includes("fetch(req,{cache:'no-cache'})"),'online navigation revalidated before offline fallback');
for(const m of ['survey','drawing','schmidt','tilt']){const s=read(m+'/sw.js');ok(s.includes("SMETRIC_OFFLINE_STATUS")&&s.includes("version:'v"+version.version+"'"),'module cache reports actual version: '+m);}
const strengthHtml=read('schmidt/index.html');ok(strengthHtml.includes("hideRepeatedDesignStrength(files,summary,marks.length)")&&strengthHtml.includes("setLinkedFormula(summary,ref,'$O$2',24)")&&strengthHtml.includes("setAttribute('formatCode',';;;')"),'SH summary one visible design strength, numeric formulas retained');
ok(read('tilt/index.html').includes('id="sarch-tilt-pajama-v252"')&&read('sarch-theme-v214.css').includes('v252: tilt-specific critical palette'),'tilt critical palette embedded and shared stylesheet updated');
ok(read('tilt/index.html').includes('id="sarchTiltApp"')&&read('tilt/index.html').includes('id="sarch-tilt-pajama-v253"')&&read('sarch-theme-v214.css').includes('v253: stronger priority'),'tilt scoped contrast overrides embedded and shared');


// v148 drawing: three tool tabs, conditional eraser controls, right-side export retained.
const tiltHTML=read('tilt/index.html');
ok(tiltHTML.includes('sites:[...state.sites,...incoming]'),'tilt receive must append imported sites');
ok(!tiltHTML.includes('현재 기울기 현장 데이터를 백업 파일로 교체할까요?'),'tilt import must never prompt to overwrite existing sites');
ok(tiltHTML.includes('if(mode==="share")'),'tilt share limited to active site');
const tiltValueRectCode=tiltHTML.match(/function smTiltValueRect\(p\)\{[\s\S]*?\n\}/)?.[0];
const tiltDrawValueCode=tiltHTML.match(/function smTiltDrawValue\(p,i\)\{[\s\S]*?\n\}/)?.[0];
ok(!!tiltValueRectCode&&!!tiltDrawValueCode,'tilt value box functions exist for unavailable label test');
const mockSheet=()=>({smValueDefaultScale:1}), mockCanvas={width:1200,height:780};
const computeTilt=point=>point.distance?{delta:4.2,height:2600}:null;
const rectForTilt=new Function('sheet','canvas','smTiltCalculatedValues',tiltValueRectCode+';return smTiltValueRect')(mockSheet,mockCanvas,computeTilt);
const unavailablePoint={id:'QA',x:100,y:100,tx:200,ty:200,unavailable:true};
const unavailableRect=rectForTilt(unavailablePoint);
ok(!!unavailableRect&&unavailableRect.unavailable===true&&unavailableRect.lines.join('|')==='조사불가','unavailable point gets a visible value-box rectangle labeled 조사불가 even without measurements');
ok(rectForTilt({...unavailablePoint,unavailable:'true'}).lines.join('|')==='조사불가','legacy stored unavailable string is also recognized');
ok(rectForTilt({...unavailablePoint,unavailable:false})===null,'normal point with no measurements remains unlabeled');
const measuredRect=rectForTilt({...unavailablePoint,unavailable:false,distance:'1800'});
ok(!!measuredRect&&measuredRect.lines.length===2&&measuredRect.lines[0].startsWith('δ : ')&&measuredRect.lines[1].startsWith('H : '),'valid measurement display still shows displacement and height');
const painted=[],mockCtx={fillStyle:'',textAlign:'',save(){},restore(){},fillRect(...args){painted.push(['rect',this.fillStyle,...args])},fillText(...args){painted.push(['text',this.textAlign,...args])},strokeRect(){}};
const paintTilt=new Function('smTiltValueRect','ctx','selected','window',tiltDrawValueCode+';return smTiltDrawValue')(rectForTilt,mockCtx,null,{smArchCleanExport:true});
paintTilt(unavailablePoint,0);
ok(painted.some(a=>a[0]==='rect'&&a[1]==='#ffdb00')&&painted.some(a=>a[0]==='text'&&a[1]==='center'&&a[2]==='조사불가'),'unavailable label is centered inside the same yellow canvas box');
ok(tiltHTML.includes("if(window.smTiltValueVisible!==false)sh.points.forEach((p,i)=>smTiltDrawValue(p,i))"),'value toggle applies equally to normal measurements and unavailable points');
const renderSource=tiltHTML.slice(tiltHTML.indexOf('function render(){'),tiltHTML.indexOf('function smTiltAutoDirection('));
ok(renderSource.lastIndexOf('smTiltDrawValue(p,i)')>renderSource.lastIndexOf('ctx.fillRect(r.x,r.y,r.w,r.h)'), 'measurement boxes painted after building rectangle so they cannot be hidden');
ok(tiltHTML.includes('if(p.unavailable&&window.smTiltValueVisible===false)')&&tiltHTML.includes("smTiltSyncValueToggle()}save();renderList();render()"),'marking an unavailable point makes the yellow value box visible immediately');
const pwaVersion=JSON.parse(read('version.json')).version;
ok(tiltHTML.includes('./sw.js?v='+pwaVersion)&&tiltHTML.includes('seob-sw.js?v='+pwaVersion),'PWA service worker script registrations match the current release version');
ok(tiltHTML.includes("'#canvasWrap,#items,#detail,#smValueSizeLabel,#smTiltValueToggle'"),'measurement-toggle pointer event must not clear selected tilt point');
const drawHTML=read('drawing/index.html');
onlyOnce(drawHTML,'href="../sarch-drawing-tools-v144.css?v=248"','drawing v144 stylesheet');
onlyOnce(drawHTML,'src="../sarch-drawing-tools-v144.js?v=248"','drawing v144 controller');
const drawingUI=read('sarch-drawing-tools-v144.js');
scriptSyntax(drawingUI,'sarch-drawing-tools-v144.js');
ok(drawingUI.includes('scaleInput.step="any"')&&!drawingUI.includes('get("sarchPlanScale").step'),'scale input configured directly before DOM attachment');
ok(['outer','wall','member','door','edit'].every(id=>drawingUI.includes('key:"'+id+'"'))&&!drawingUI.includes('key:"export"'),'five field workflow categories without duplicate output');
ok(!drawingUI.includes('cloneNode('),'v144 controls must keep existing event handlers');
ok(drawingUI.includes('sarch-draw-legacy-parked-v148'),'legacy event handlers safely parked offscreen');

ok(!drawingUI.includes('sarchQuickDXF')&&drawHTML.includes('onclick="exportDXF()"')&&drawingUI.includes('side.appendChild(output)'),'CAD export remains available once in right-side output');
ok(drawingUI.includes('side.appendChild(output)'),'export remains inside right-side editing panel');
ok(drawingUI.includes('sarchEraseOptions148'),'eraser options are contextual');
ok(drawingUI.includes('floorMore.remove()'),'drawing-only extra floor accordion is removed');
const drawingUIStyle=read('sarch-drawing-tools-v144.css');
ok(drawingUIStyle.includes('sarch-drawing-v144'),'v144 styles limited to drawing workspace');
ok((drawingUIStyle.match(/{/g)||[]).length===(drawingUIStyle.match(/}/g)||[]).length,'v144 CSS braces balanced');
const drawSW=read('drawing/sw.js');
ok(drawSW.includes('sarch-drawing-tools-v144.css?v=248')&&drawSW.includes('sarch-drawing-tools-v144.js?v=248'),'new drawing tools cached offline');
ok(rootSW.includes('sarch-drawing-tools-v144.js?v=248'),'new drawing JS cached by root PWA');
const wallGeometry=drawHTML.slice(drawHTML.indexOf('function wallOffsets(p)'),drawHTML.indexOf('function wallOptions('));
const loopsFor=new Function('unitScale','distance',wallGeometry+';return wallLoops')(20,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y));
const rectangle=loopsFor({pts:[{x:0,y:0},{x:100,y:0},{x:100,y:80},{x:0,y:80}],closed:true,wallAlign:'left',thickness:200});
ok(rectangle.length===2&&rectangle[0].length===4&&rectangle[1].length===4&&rectangle[0][0].x===10&&rectangle[0][0].y===10&&rectangle[1][0].x===0,'200mm exterior rectangle renders distinct closed inner and outer contours');
const geometry246=new Function('unitScale','distance',wallGeometry+';return {rectResize,axisRectangle,snapInterior,mergedWallEdges}')(20,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y));
let r246=[{x:0,y:0},{x:300,y:0},{x:300,y:200},{x:0,y:200}];for(const [i,n] of [[0,10000],[1,5000],[2,10000],[3,5000]])r246=geometry246.rectResize(r246,i,n,20);
ok(r246.map((a,i)=>20*Math.hypot(a.x-r246[(i+1)%4].x,a.y-r246[(i+1)%4].y)).join()==='10000,5000,10000,5000'&&geometry246.axisRectangle({closed:true,wallRole:'exterior',pts:r246}),'rectangle retains all four real-world dimensions');
const svgPoint248=Object.create({x:99,y:22});const svgSnap248=geometry246.snapInterior(svgPoint248,{x:0,y:20},10,[[{x:100,y:0},{x:100,y:60}]]);ok(svgSnap248.x===100&&svgSnap248.y===20,'SVG prototype coordinates preserved by wall snap');
ok(drawingUI.includes('activePane=panes[key];syncEraser()'),'one live eraser follows every drawing tab');
const snap246=geometry246.snapInterior({x:99,y:22},{x:0,y:20},10,[[{x:100,y:0},{x:100,y:60}]]);
ok(snap246.x===100&&snap246.y===20,'orthogonal wall snap connects to existing wall');
const box246=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const merged246=geometry246.mergedWallEdges([{pi:0,loops:[box246(0,0,100,10)]},{pi:1,loops:[box246(40,5,10,50)]}]);
ok(![...merged246.values()].flat().some(([a,b])=>a.y===10&&b.y===10&&Math.min(a.x,b.x)<45&&Math.max(a.x,b.x)>45),'wall junction removes internal overlap boundaries');
const globalTheme=read('sarch-global-theme-v217.js');
scriptSyntax(globalTheme,'global theme');
const themeLabels=globalTheme.match(/const labels=\{([^}]+)\}/)?.[1]||'';
ok(['catcrew','bearcrew','penguincrew','safety'].every(t=>!themeLabels.includes(t+':'))&&themeLabels.includes('shinchan:'),'retired themes excluded and Shinchan retained');


const shellJS=read('sarch-shell-v145.js');
scriptSyntax(shellJS,'sarch-shell-v145.js');
const shellCSS=read('sarch-shell-v145.css');
ok(shellJS.includes('sarch-camera-tab-v145'),'live camera buttons aligned in header');
ok(!shellJS.includes('cloneNode('),'camera buttons must not be duplicated');
ok((shellCSS.match(/{/g)||[]).length===(shellCSS.match(/}/g)||[]).length,'v145 CSS braces balanced');
for(const mod of ['survey','drawing','schmidt','tilt']){
 const page=read(mod+'/index.html');
 onlyOnce(page,'href="../sarch-shell-v145.css?v=147"',mod+' shell stylesheet');
 onlyOnce(page,'src="../sarch-shell-v145.js?v=145"',mod+' shell controller');
 const sw=read(mod+'/sw.js');
 ok(sw.includes('sarch-shell-v145.css?v=147')&&sw.includes('sarch-shell-v145.js?v=145'),mod+' shell cached for offline');
}
ok(rootSW.includes('sarch-shell-v145.js?v=145'),'root PWA caches shell JS');

ok(read('survey/index.html').includes("'표면처리':'표면처리공법'")&&read('survey/index.html').includes("'단면복구':'단면복구공법'"),'repair methods shown with full 공법 suffix');
ok(read('survey/index.html').includes('laborCurrent.concreteRepair')&&read('survey/index.html').includes('laborCurrent.concreteFinish')&&read('survey/index.html').includes('sm183FallbackCost('),'current-year labor and offline fallback estimates apply to concrete repairs');
ok(read('survey/index.html').includes('function setRepair(id,key,value)')&&read('survey/index.html').includes("d.repair.rate=Math.max(0")&&read('survey/index.html').includes('기존 입력단가 유지 + 미입력 항목 자동추정'),'cost rates remain user editable while blank components use indicative estimates');
ok(read('survey/index.html').includes('사진 AI 분석 미연결'),'registered photographs are never represented as AI-inspected');
const canonicalWriter=read('sarch-repair-exceljs-v190.js');
scriptSyntax(canonicalWriter,'sarch-repair-exceljs-v190.js');
ok(canonicalWriter.includes('new ExcelJS.Workbook()')&&canonicalWriter.includes("workbook.addWorksheet('층별_결함별'"),'canonical library creates real detailed worksheet');
ok(canonicalWriter.includes("await workbook.xlsx.writeBuffer()")&&canonicalWriter.includes("await verify.xlsx.load(bytes)"),'ExcelJS output is reloaded from actual generated bytes');
ok(canonicalWriter.includes('actualRowCount')&&canonicalWriter.includes('4+info.count'),'canonical export fails closed if defect rows are missing');
ok(read('survey/index.html').includes('window.SARCHRepairExcelJSV190.download('),'download button uses safe canonical writer rather than legacy handwritten XML');
ok(read('survey/index.html').includes('sarch-repair-exceljs-v190.js?v=255'),'survey loads canonical XLSX writer');
ok(read('survey/sw.js').includes('vendor/exceljs.min.js?v=190')&&read('seob-sw.js').includes('survey/vendor/exceljs.min.js?v=190'),'ExcelJS binary pre-cached in both PWAs for offline export');
ok(read('survey/vendor/exceljs.min.js').length>500000,'bundled local ExcelJS 4.4.0 is included in the repository');
ok(read('survey/vendor/exceljs.LICENSE.md').includes('MIT License'),'vendored XLSX library license retained');
const costXlsx=read('sarch-repair-xlsx-v172.js');
scriptSyntax(costXlsx,'sarch-repair-xlsx-v172.js');
const costRoot={};
new Script(costXlsx).runInNewContext({self:costRoot});
const costCells={};
const costData={site:'QA 현장',overhead:20,rows:[
 {page:'지상1층',number:1,group:'구조체',type:'철근노출',method:'단면복구공법',qty:0.24,rate:95.428,priority:1,photoCount:1,source:'2026 노무비'},
 {page:'지상2층',number:2,group:'비구조체',type:'마감재 열화',method:'마감재 보수·재시공공법',qty:0.15,rate:null,priority:3,photoCount:0,source:'단가 미확인'}]};
const costSnapshot=JSON.stringify(costData);
const costInfo=costRoot.SARCHRepairXLSXV172.build({file:(path,value)=>costCells[path]=value},costData);
ok(costInfo.count===2&&costInfo.priced===1,'XLSX summary counts only entries with verified quantity and price');
ok(costCells['xl/workbook.xml'].includes('개략공사비_요약')&&costCells['xl/workbook.xml'].includes('층별_결함별'),'two named worksheets are generated');
ok(costCells['xl/worksheets/sheet2.xml'].includes('F5*H5')&&costCells['xl/worksheets/sheet2.xml'].includes('철근노출'),'formula-based costs and per-defect rows appear in detail sheet');
ok(costCells['xl/worksheets/sheet1.xml'].includes('SUMIF')&&costCells['xl/worksheets/sheet1.xml'].includes('COUNTIF'),'summary aggregates floors and methods by formulas');
ok(costCells['xl/styles.xml'].includes('FF12304B')&&costCells['xl/styles.xml'].includes('FFFFF2DB'),'XLSX uses branded navy and editable-rate highlights');
ok(JSON.stringify(costData)===costSnapshot,'XLSX generation never mutates source defect data');
ok(read('survey/index.html').includes('SARCHRepairExcelJSV190.download')&&read('survey/index.html').includes('엑셀(XLSX) 다운로드'),'survey repair export uses canonical XLSX writer rather than CSV or old XML');
ok(read('survey/sw.js').includes('sarch-repair-xlsx-v172.js?v=189')&&read('seob-sw.js').includes('sarch-repair-xlsx-v172.js?v=189'),'fixed XLSX generator included in both offline caches');
ok(read('survey/index.html').includes('function sm173PaintRegionUnion(')&&read('survey/index.html').includes('sm173PaintDefectRegion(g,d,ds,p=>p)'),'joined rectangles produce a single exterior polyline on screen and PNG');
ok(read('survey/index.html').includes('for(const d of targets){delete d.mergeGroupId;delete d.regionGroupId}'),'selected releases clear region grouping as well as label grouping');
ok(layout.includes('const activeExtra=Array.from')&&layout.includes('const compactModule=')&&layout.includes("extra.style.setProperty('display','none','important')"),'hidden rename controls never trigger redundant floor details');
ok(read('survey/index.html').includes("if(mode==='region'){sm170Preview=null;setMode('pin');draw();return}"),'region button supports second-click exit');
ok(read('survey/index.html').includes("drag=null;setMode('pin');draw();return}if(drag.kind==='endpoint'"),'region mode stops after drawing, before endpoint drag processing');
ok(read('survey/index.html').includes("document.addEventListener('pointerdown',e=>{")&&read('survey/index.html').includes("sm170Preview=null;sm170RegionPicks.clear();setMode('pin');draw()"),'outside taps stop region mode');
ok(read('survey/index.html').includes('sm174FmtQty(qty)'),'small quantities remain visible without rounding to 0.0');
const cSheet1=costCells['xl/worksheets/sheet1.xml'],cSheet2=costCells['xl/worksheets/sheet2.xml'];
const cellCache=(xml,cell)=>{
 const pos=xml.indexOf('<c r="'+cell+'"');
 const text=pos<0?'':xml.slice(pos,xml.indexOf('</c>',pos)+4);
 const between=(a,b)=>text.includes(a)?text.split(a)[1].split(b)[0]:'';
 return {formula:between('<f>','</f>'),value:Number(between('<v>','</v>'))};
};
const b7=cellCache(cSheet1,'B7'),f7=cellCache(cSheet1,'F7');
ok(b7.formula.includes('SUM(')&&Math.abs(b7.value-22.90272)<.00001,'cost summary includes cached real subtotal for viewing without recalculation');
ok(f7.formula.includes('B7*(1+D7/100)')&&Math.abs(f7.value-27.483264)<.00001,'indirect cost total has a cached result and live Excel formula');
ok(cSheet2.includes('r="I6" s="6"><f>')&&!cSheet2.includes('<v></v>'),'unpriced formula has no invalid empty cached value; Excel recalculates blank instead of corrupting sheet');
ok(cSheet1.includes('COUNTIF(')&&cSheet1.includes('SUMIF('),'floor and method rollups are formula-backed');
const filterAt=cSheet2.indexOf('<autoFilter '),mergeAt=cSheet2.indexOf('<mergeCells '),dataAt=cSheet2.indexOf('</sheetData>');
ok(filterAt>dataAt&&mergeAt>filterAt,'Open XML worksheet schema requires sheetData then autoFilter then mergeCells (sheet2 repair regression)');
ok(!cSheet1.includes('<autoFilter ')&&cSheet1.indexOf('<mergeCells ')>cSheet1.indexOf('</sheetData>'),'summary without filter keeps valid merge location');

ok(costXlsx.includes("const xmlSafe=v=>Array.from(String(v??''))"),'forbidden XML control characters removed from exported text');
ok(costXlsx.includes("parser.parseFromString(source,'application/xml')"),'XLSX download validates XML before producing a file');
const unsafeChars=String.fromCharCode(0,1,3,8,11,12,14,31,0xD800,0xFFFE);
const adversarialCost={site:'가톨릭관동대'+unsafeChars+' 정밀안전점검',overhead:60,rows:Array.from({length:41},(_,i)=>({
 page:['지상4층','지하1층','지상2층'][i%3]+(i===27?unsafeChars:''),
 number:i+1,group:i%2?'비구조체':'구조체',type:i%3?'구조체 균열':'누수흔적',
 method:'누수 보수 후 마감재 재시공',qty:(i+.3)/1000,rate:i%7===0?null:84.387,
 priority:i%3+1,source:'노무비·보수재·장비/기타비 추정 '+('상세 추정 근거 & < > " '+unsafeChars).repeat(8)
}))};
const costSourceBefore=JSON.stringify(adversarialCost);
const hostileParts={};costRoot.SARCHRepairXLSXV172.build({file:(k,v)=>hostileParts[k]=v},adversarialCost);
const hostileDetail=hostileParts['xl/worksheets/sheet2.xml'];
ok(hostileDetail.includes('r="L45"')&&!hostileDetail.includes(unsafeChars),'41 complex defect rows stay intact while invalid XML controls are stripped');
ok(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/u.test(hostileDetail),'generated worksheet contains no forbidden XML 1.0 codepoints');
ok(JSON.stringify(adversarialCost)===costSourceBefore,'XML cleansing does not alter saved source records');

const photoOrderState={project:'테스트',pages:[{name:'외부'},{name:'지상2층'}],defects:[
 {id:20,pageId:1,types:['구조체 균열'],location:'복도 벽체',photos:['photo-4']},
 {id:11,pageId:0,types:['비구조체 손상'],location:'정면 벽체',photos:[]},
 {id:12,pageId:0,types:['비구조체 균열'],location:'정면 벽체',photos:['photo-1','photo-2']},
 {id:13,pageId:0,types:['비구조체 균열'],location:'외부 측면 기둥',photos:['photo-3']},
 {id:21,pageId:1,types:['박락'],location:'벽체',photos:[]}
]};
const sourceSnapshot=JSON.stringify(photoOrderState);
const photoRows=reportAPI.groups(photoOrderState)[0][1];
ok(photoRows.map(x=>x.d.id).join(',')==='12,12,13,20,11,21','XLSX rows match HWPX photo sequence, then append defects without photos');
ok(photoRows.slice(0,4).map(x=>x.number).join(',')==='1,2,3,4','photo-based Excel numbering exactly matches HWPX across pages and multi-photo defects');
ok(photoRows[4].number.startsWith('미촬영')&&photoRows[5].number.startsWith('미촬영'),'defects without photos remain in Excel but never displace photo numbers');
const otherXml={};reportAPI.build({file:(k,c)=>otherXml[k]=c},photoOrderState);
const otherSheet=otherXml['xl/worksheets/sheet1.xml'];
ok(otherSheet.includes('외부 정면')&&otherSheet.includes('외부 측면')&&otherSheet.includes('지상2층 복도'),'detailed location retains front/side/floor and selected member is kept in the next column');
ok(!otherSheet.includes('외부 외부')&&otherSheet.includes('벽체')&&otherSheet.includes('기둥'),'location and member split without duplicate exterior prefix');
ok(JSON.stringify(photoOrderState)===sourceSnapshot,'photo-aligned defect register does not reorder or alter original source records');
ok(read('survey/index.html').includes("let defects=sm69OrderedDefects().map((d,i)=>")&&read('survey/index.html').includes("const defects=sm69OrderedDefects().map((d,i)=>"),'printed and HWPX photo albums share the same page-first ordering');
const anchors=read('survey/index.html');
ok(anchors.includes("const SM177_SIDES=['top','right','bottom','left']"),'connector ends have four fixed cardinal positions');
ok(anchors.includes('function sm177TextAnchors(r)')&&anchors.includes('function sm177CircleAnchors(p,r)'),'text and circle positions use exact midpoints');
ok(anchors.includes('link.d.linkCircleSide')&&anchors.includes('link.d.linkLabelSide'),'circle and label endpoints persist independently on each original defect');
ok(anchors.includes("kind:'endpoint'")&&anchors.includes('sm180CancelHold(drag)')&&anchors.includes('sm177UpdateAnchor(drag,p);')&&anchors.includes('persist();drag=null;draw();return}'),'endpoint dragging snaps and saves selection and cancels hold safely');
ok(anchors.includes('g!==ctx||selected!==source.id||sm163MergeMode'),'green edit nodes hidden when not selected or on exported PNG');
ok(anchors.includes('sm177LineHit(p)')&&anchors.includes("e.key==='Escape'"),'connector line selection and escape-to-hide handles');
// Build only the pure endpoint selection function to exercise separate member edits.
const anchorFunction=anchors.slice(anchors.indexOf('function sm177UpdateAnchor(action,p){'),anchors.indexOf('function sm177LineHit(p){'));
const connectorRecords=mergedExample.map(d=>({id:d.id,mergeGroupId:d.mergeGroupId}));
const positions={left:{x:0,y:0},top:{x:100,y:100},right:{x:200,y:200},bottom:{x:300,y:300}};
const connectorHandles=connectorRecords.flatMap(d=>Object.entries(positions).map(([side,p])=>({sourceId:d.id,target:'label',side,x:p.x,y:p.y})));
let connectorDraws=0;
const changeEndpoint=new Function('state','sm177Handles','draw',anchorFunction+'return sm177UpdateAnchor')(
 {defects:connectorRecords},connectorHandles,()=>connectorDraws++);
['left','left','bottom','right'].forEach((side,i)=>changeEndpoint(
 {sourceId:connectorRecords[i].id,ownerId:connectorRecords[0].id,target:'label'},positions[side]));
ok(connectorRecords.map(d=>d.linkLabelSide).join('|')==='left|left|bottom|right'&&connectorDraws===4,'grouped label connection side is independently saved per marker 29-32');

const photoApp=read('survey/index.html');
ok(photoApp.includes('id="frontInsideCount">0 / 12장')&&photoApp.includes('내부 최대 12장'),'internal front-photo slots expanded to 12');
ok(photoApp.includes('const ALBUM_IN=[')&&photoApp.includes("'지하주차장 전경'")&&photoApp.includes('front-photo-grid'),'internal front-photo upload UI has six additional slots');
ok(photoApp.includes("insidePages.push(albumPage('시설물의 부위별 사진 (추가)'")&&photoApp.includes("extraInteriorImages.push({pic,src:"),'six additional interior photos included in printable and HWPX exports');
ok(photoApp.includes("const pics=originalAlbumPics")&&photoApp.includes("zip.file('BinData/'+key+'.jpg'"),'HWPX export preserves existing image ordering');
ok(photoApp.includes('sm183Proxy(d,r,labor.rate)')&&photoApp.includes('function sm183FallbackCost('),'estimate inputs recover when external price module is absent');
ok(read('survey/sw.js').includes('estimate-rates-v182.js?v=182')&&rootSW.includes('./survey/estimate-rates-v182.js?v=182'),'estimate engine cached by both service workers');
const cost185=read('survey/index.html');
ok(cost185.includes('function sm185CompleteCost(d,rule)')&&cost185.includes('rule:sm185CompleteCost(d,repairFor(d))'),'all cost rows pass through final indicative rate completion');
ok(cost185.includes('placeholder="자동추정 단가"')&&cost185.includes("r.automaticProxy?' (추정)':' (입력)'"),'indicative rate inputs visibly identify auto-filled prices');
ok(!cost185.includes('res.materialRate=0;res.otherRate=0;'),'legacy manually entered labor must not silently zero material/equipment estimates');
ok(cost185.includes('sm183FallbackCost(d,r,null)')&&cost185.includes('materialRate:round(material*materialMultiplier)'),'fallback estimates provide all three expense categories');
ok(read('survey/index.html').includes('crack?Array.from({length:20},(_,i)=>Number(((i+1)/10).toFixed(1)))'),'crack width presets advance by 0.1 mm with no 0.05 steps');
ok(read('survey/index.html').includes('d.countEAExplicit=true'),'one EA explicitly selected is saved as explicit');
ok(report.includes('row(i+4,[it.number,areaLabel(d,it.page),member(d),types(d),size.width,size.length,size.count,cause,remedy(d)]'),'exported nine-column rows separate dimensions');
const survey192=read('survey/index.html');
ok(survey192.includes('id="sm192GroupBar" hidden')&&survey192.includes('function sm192BindHold(')&&survey192.includes('sm192StartSelect(d)'),'contextual multi-selection from long press on defect list');
ok(survey192.includes("const first=choices.find(d=>d.id===sm298FirstId)||choices[0]")&&survey192.includes('for(const d of targets){delete d.mergeGroupId'),'merge chooses first long-pressed record and releases selected records only');
ok(survey192.includes('function sm83LegendPos(){return {x:.025,y:.025}}')&&survey192.includes("g.fillStyle='#fff';g.fillRect(bx,by,w,h);g.strokeStyle='#000'"),'legend anchored to normalized drawing position with opaque white box and border');
ok(survey192.includes('id="sm192LocationPreset"')&&survey192.includes("'계단실','기계실','전기실','창고','복도','공실','화장실','주차장','로비','옥상'"),'ten common building location choices and custom entry');
ok(survey192.includes('function sm192OpenLength()')&&survey192.includes("menu.scrollIntoView({block:'nearest',behavior:'smooth'})"),'width selection opens length options and scrolls');
ok(survey192.includes('new File([f],basename()')&&survey192.includes('navigator.share({files:originals})'),'capture originals downloadable and shareable without recompression');
ok(survey192.includes('id="sm192AllPng"')&&survey192.includes('zip.file(String(index+1).padStart')&&survey192.includes("prefix+'_전체층_외관조사망도.zip'"),'all floor PNG archive with numbered filenames');
ok(canonicalWriter.includes("const VERSION='255'")&&canonicalWriter.includes('summaryWidths=[21,9,13,16,24,8,20,9,13,16,24,3]')&&canonicalWriter.includes("size:line===1?18:10,align:'center'"),'compact summary width and centered title');
const survey193=read('survey/index.html');
ok(survey193.includes("for(const id of ['sm79Order','typeSelect','sm192LocationPreset','locationMember','widthPreset','lengthPreset','eaPreset'])")&&survey193.includes('function sm193InstallFields()'),'all seven defect editor dropdowns use button grid');
ok(survey193.includes("sm193OpenMenu('lengthPreset',true)")&&survey193.includes('trigger.onclick=()=>{if(menu.hidden)sm193OpenMenu(id)'),'both automatic and manual choices use the same grid');
const capture193=survey193.slice(survey193.indexOf('async function addPhotos(e)'),survey193.indexOf('const originals=sm192Originals.get(d)||[]'));
ok(capture193.includes('images.push(await compressed(data,1500))')&&capture193.includes('d.photos.push(images[i])')&&!capture193.includes('download(f,f.name)'),'camera capture registers photo without automatic download');
ok(survey193.includes('navigator.share({files:originals})')&&survey193.includes('for(const f of originals)download(f,f.name)'),'explicit user-triggered original save remains available');

const survey194=read('survey/index.html');
ok(survey194.includes("window.showDirectoryPicker({id:'sarch-album',mode:'readwrite',startIn:'pictures'})")&&survey194.includes("sm194FolderDB('put',folder)"),'album folder requires explicit selection and retains handle');
const albumWriter194=survey194.slice(survey194.indexOf('async function sm194WriteOriginals(files)'),survey194.indexOf('// v193: Native select'));
ok(albumWriter194.includes("folder.queryPermission({mode:'readwrite'})")&&albumWriter194.includes('handle.createWritable()')&&albumWriter194.includes('await writer.write(f)')&&!albumWriter194.includes('download('),'album writes original through authorized folder, not downloads');
ok(survey194.includes('if(captured)await sm194WriteOriginals(captureOriginals)'),'direct album saving only for camera capture after app registration');
ok(read('survey/index.html').includes('id="smFingerDraw" checked')&&read('survey/index.html').includes("preferred!=='off'"),'finger marking defaults on and respects explicit pen-only preference');
for(const theme of ['catcrew','bearcrew','penguincrew']){
 ok(globalTheme.includes(theme+':"dark"'),'retired theme migrates to default: '+theme);
 for(const sw of ['seob-sw.js','survey/sw.js','drawing/sw.js','schmidt/sw.js','tilt/sw.js'])ok(!read(sw).includes('sarch-v243-'+theme),'retired image not cached: '+sw+' '+theme);
}
console.log('S:ARCH v'+version.version+' OK — '+checks+' checks passed (static syntax, source integrity, navigation, export/share, offline cache).');

// v254: check m/mm conversion without rewriting original survey state.
const unitSource=read('survey/index.html');
const unitFns=new Function(unitSource.slice(unitSource.indexOf('function sm254OrdinaryCrack('),unitSource.indexOf('function hasAreaDefect('))+';return {isCrackDefect,sm254UnitText,sm254StoredMm,sm254PrimaryType}')();
ok(unitFns.isCrackDefect({types:['구조체 균열']})&&unitFns.isCrackDefect({types:['비구조체 균열']})&&!unitFns.isCrackDefect({types:['구조체 망상균열']})&&!unitFns.isCrackDefect({types:['비구조체 이질재 균열']})&&!unitFns.isCrackDefect({types:['구조체 균열','마감재 박락']}),'only ordinary cracks use millimetres');
ok(unitFns.sm254UnitText('500','m')==='0.5'&&unitFns.sm254StoredMm('0.123','m')==='123'&&unitFns.sm254StoredMm('0.15','mm')==='0.15','metre editor round-trips millimetre storage');
ok(unitFns.sm254PrimaryType({types:['균열','마감재 박락']})==='마감재 박락','mixed dimensions use non-crack type regardless of selection order');

// v255: all canonical summary tables share full quantities, subtotal and overhead-inclusive totals.
ok(!read('survey/index.html').includes('id="sm185CostBuild"'),'unnecessary cost build label removed');
ok(canonicalWriter.includes("totalRow('A','BCDE'.split(''),11,r)")&&canonicalWriter.includes("totalRow('G','HIJK'.split(''),11,dr)")&&canonicalWriter.includes("totalRow('A','BCDE'.split(''),methodFirst,r)"),'floor damage and method totals added');
ok(canonicalWriter.includes("const criteria=exactCriteria(floor)")&&canonicalWriter.includes("const criterion=exactCriteria(method)"),'all rollups match literal keys, including wildcard characters');
ok(canonicalWriter.includes('합계 불일치')&&canonicalWriter.includes('info.totalsRows'),'reopened workbook validates cached totals before download');

ok(read('survey/index.html').includes("flag:'customLength',unit:'m'")&&report.includes('length:formatted(length,true)'),'all defect lengths use metres without storage migration');

// v257 interior photo order is a stable export-only view shared by both writers.
const front257=read('survey/index.html');
ok(front257.includes('inside=sm257InteriorExport();')&&front257.includes('const inside=sm257InteriorExport();')&&front257.includes('src:inside[i+6].image'),'both album exports share sorted photo and caption pairs');
const rank257=new Function(front257.slice(front257.indexOf('function sm257InteriorFloorRank('),front257.indexOf('function sm257InteriorExport('))+';return sm257InteriorFloorRank')();
ok(rank257('옥탑층')>rank257('옥상')&&rank257('옥상')>rank257('지상10층')&&rank257('지상10층')>rank257('지상1층')&&rank257('지상1층')>rank257('지하2층')&&rank257('지하2층')>rank257('지하10층')&&rank257('미분류')===-Infinity,'top-to-bottom numeric floor order including roof and unknown');

// v258 SH: preserve date compatibility, direct elapsed days, and new floor-form links.
const sh258=read('schmidt/index.html');
ok(sh258.includes('id="shAgeMode"')&&sh258.includes('id="shAgeDays"')&&sh258.includes('site.shCompletionDate')&&sh258.includes('<option value="date">년월일</option><option value="days">일수</option>'),'SH short age selector labels retain existing stored date');
ok(sh258.includes('sh258AppendFloorSheets(files,marks,all,age,a,site,day)')&&sh258.includes('TRUNC('),'SH floor sheets link integer rebound values');

const sh259=read('schmidt/index.html');
ok(sh259.includes('view="pageBreakPreview"')&&sh259.includes('let marks=sh259SortedMarks(site)')&&sh259.includes("values['Q'+b]=sh259Direction(ang)"),'SH floor preview and stable descending export order');

const sh260=read('schmidt/index.html');
ok(sh260.includes('실측 시험성과로 사용할 수 없습니다.')&&sh260.includes("merge.push('R7:X10')")&&sh260.includes('sh261SummaryWarning(summary,marks)')&&sh260.includes('`${floor} / ${member} / ${loc}`'),'SH clean summary location and simulated hit side note with print warning');

const sh263=read('schmidt/index.html');
ok(sh263.includes("N3:site.shAgeMode==='days'?F('N2-Q2',serial(day)-age):serial(site.shCompletionDate)")&&sh263.includes('age=sh258Age(site,day)'), 'SH inferred casting date from inspection date and age, original date mode preserved');

const sh264=read('schmidt/index.html');
ok(sh264.includes('id="sketchNew">✏️ 스케치')&&!sh264.includes('id="sketchEdit"')&&sh264.includes('snapshot();page().image=src;sketchTarget=null')&&sh264.includes('page()?.id!==sketchTarget.pageId'), 'SH unified sketch edits selected floor without adding pages');

const home265=read('index.html');
ok(home265.includes('id="sarchWorkChooser"')&&home265.includes('id="sarchFieldView"')&&home265.includes('id="sarchReportView"')&&home265.includes('["facility-survey","실태조사","facility",0]')&&home265.includes('["shoring","높이 5m 이상 거푸집 및 동바리","regular",2]')&&home265.includes('["regular","정기안전점검","regular",3]')&&home265.includes('sarch-report-drafts-v265'),'separate field and report entry points with round-specific isolated drafts');

const camera266=read('schmidt/index.html');
ok(camera266.includes('id="cameraRetry"')&&camera266.includes('v.playsInline=true')&&camera266.includes('function cameraLive()')&&camera266.includes('cameraSession===session')&&!camera266.includes("await $('cameraVideo').play().catch(()=>{})"),'equipment camera playback errors recover without losing the selected survey');

ok(!read('seob-sw.js').includes('sarch-splash-v141'),'unused splash removed from offline preload');

const mybox268=read('index.html');
ok(mybox268.includes('id="rpMyboxFacility"')&&mybox268.includes('id="rpMyboxConstruction"')&&mybox268.includes('https://sarch-mybox.smssimson.workers.dev/?law=construction')&&!mybox268.includes('mbx_pat_'),'MYBOX central entries and no embedded credential');

const home269=read('index.html');
ok(home269.includes('id="rpLegacyCatalog" hidden')&&home269.includes('id="rpLegacyEntry" hidden')&&!home269.includes('법령 → 지역 → 현장명 순으로 실제 MYBOX')&&!home269.includes('아래 용역별 메뉴는 기존 기기 내부 초안 전용입니다.'),'folder-first report landing and protected legacy draft access');

const home270=read('index.html');
ok(home270.includes('sarch-report-dashboard-v270')&&home270.includes('rpDashRecent')&&home270.includes('rp-dash-quick-grid')&&home270.includes('#new-region')&&home270.includes('#new-site'),'responsive report dashboard with actual open history and companion quick routes');

const home271=read("index.html");
ok(home271.includes('id="sarchHomeNav"')&&home271.includes('id="sarchManualUpdate"')&&home271.includes("수동 업데이트 확인")&&!home271.includes('id="smetric-v66-auto-update"')&&read("seob-sw.js").includes("Home is release-coherent cache-first"),"persistent home menu, manual update and single deferred update flow");

const home272=read("index.html"),native272=read("tools/native-web-bundle.py");
ok(home272.includes("sarch-home-navigation-v282")&&home272.includes("event.preventDefault();if(location.hash!==hash)location.hash=hash")&&home272.includes("display:flex!important;visibility:visible!important")&&native272.includes("window.SARCHNativeBundle=true")&&native272.includes('"sarch-home-update-v282"'),"home navigation survives native base URL and uses one updater");

const nativeCompat273=read("index.html");
ok(nativeCompat273.includes('if(window.SARCHNativeBundle&&!location.hash){history.replaceState(null,"",location.pathname+location.search+"#field")')&&nativeCompat273.includes('href="#choose" id="sarchHomeLink"'),"legacy Android startup opens visible field cards, explicit chooser stays accessible");

const mybox275=read("index.html");
ok(mybox275.includes("https://sarch-mybox.smssimson.workers.dev/?law=facility")&&mybox275.includes("https://sarch-mybox.smssimson.workers.dev/?law=construction")&&!/rpConnectionPanel|rpConnectionToggle|rpCompanionRoute|127\.0\.0\.1:8767|\.ts\.net/.test(mybox275)&&!mybox275.includes("mbx_pat_"),"fixed central MYBOX routes without device setup, loopback or credentials");

const inApp276=read("index.html");
ok(inApp276.includes("sarch-mybox-inapp-v282")&&inApp276.includes('cap.isPluginAvailable("Browser")')&&inApp276.includes("cap.Plugins.Browser.open({url,toolbarColor")&&inApp276.includes("u.origin!==origin"),"native registered browser routing with unchanged authenticated origin and safe fallback");

const apkDownload278=read("index.html");
ok(apkDownload278.includes('공유 앱 설치</button><a id="sarchDownloadApk" href="https://github.com/smssimson/SEOB/releases/download/sarch-v229-android-test/SARCH-v229.apk"')&&read("tools/native-web-bundle.py").includes('id="sarchDownloadApk"'),"adjacent PWA and existing Android APK download controls; removed from native bundle");

const nested281=read("index.html");
ok(nested281.includes("if(!supportsNative())return;")&&nested281.includes("bridge.list({law:next.law,path:next.path})")&&nested281.includes("res.protocol!==2")&&nested281.includes("path.slice(0,-1)"),"native workspace full folder path and guarded legacy fallback");

// v286: immutable exterior sorting and viewport-preserving CAD ink.
const survey286=read('survey/index.html'),drawing286=read('drawing/index.html'),ink286=read('sarch-ink-v233.js');
ok(survey286.includes('let outside=sm286ExteriorExport()')&&survey286.includes('out=sm286ExteriorExport()')&&survey286.includes('src:out[i].image'),'both album output paths share sorted exterior snapshot');
ok(drawing286.includes('svg.getScreenCTM()')&&drawing286.includes('unbounded:true')&&ink286.includes('limit&&!opt.unbounded'),'CAD ink covers viewport and does not clamp strokes to old drawing bounds');

// v287: strict touch exclusion is local to CAD free drawing; shared field sketch remains configurable.
ok(read('drawing/index.html').includes('unbounded:true,stylusOnly:true')&&read('sarch-ink-v233.js').split('if(opt.stylusOnly&&e.pointerType==="touch")').length===4,'CAD free drawing routes all touches away from ink editing');

// v288: marker hold shares shape geometry while retaining marker rendering; native inline space input.
ok(read('sarch-ink-v233.js').includes('function recognizeStyled(s)')&&read('sarch-ink-v233.js').includes('if(auto||isMarker(draft))')&&read('sarch-ink-v233.js').includes('if(isMarker(s)){ctx.globalAlpha'),'marker hold shape, opacity and straight-line support');
ok(read('survey/index.html').includes('input.inputMode=\'text\'')&&read('survey/index.html').includes('compositionstart')&&!read('sarch-text-entry-v285.js').includes("document.addEventListener('pointerdown'"),'native pen text field and composition without forced pointer focus');

// v289: one number per group, original data preserved in cross-drawing copy.
const survey289=read('survey/index.html');ok(survey289.includes('function sm289Logical(ds)')&&survey289.includes('function sm289Clones(')&&survey289.includes('structuredClone(clip.records)')&&survey289.includes('sm289Number(d)'),'logical grouping and deep copy preserve source records');

// v290 exact native gallery links: no filename-based deletion, no copied ownership.
const survey290=read('survey/index.html');
ok(survey290.includes('function sm290DeleteLinked(')&&survey290.includes('r.owner===owner')&&survey290.includes('window.SARCHNative.deleteGalleryPhoto(token)')&&survey290.includes('!await flushSave()'),'gallery deletion uses exact same-site token only after saving');
ok(survey290.includes('delete d.galleryRefs;')&&survey290.includes('galleryRef:sm290Ref(capture?token:null,ownerSite)')&&survey290.includes("galleryRef:null"),'clones do not inherit gallery ownership and front photos track captures');

// v306: only CAD opt-in allows touch navigation while keeping stylus-only editing.
ok(read('drawing/index.html').includes('stylusOnly:true,touchNavigation:!sm297WetMode')&&read('drawing/index.html').includes("if(sm297WetMode||e.pointerType!=='touch'||interaction)return;")&&read('sarch-ink-v233.js').includes('if(!opt.touchNavigation)return;')&&read('sarch-ink-v233.js').includes('if(activePen!==null||drag||draft||!textpanel.hidden)return;')&&read('sarch-ink-v233.js').includes('zoomAt(next.d/prev.d,next.c)'),'two-finger CAD zoom is isolated from ink and active pen');

// v306: separate photo-only album and shared photo viewer without changing source photos.
ok(read('survey/index.html').includes('id="frontNonstructural"')&&read('survey/index.html').includes('state.albumPhotos.nonstructural.push(...added)'),'nonstructural photo collection stored in site album');
for(const m of ['survey','schmidt','tilt'])ok(read(m+'/index.html').includes('id="sarchPhotoViewer292"')&&read(m+'/index.html').includes('dialog.showModal()'),m+' full size photo viewer');

 // v306 DXF structure and exact model coordinates, including escaped Korean annotations.
 {
 const dxfSource=read('drawing/index.html'),i=dxfSource.indexOf('function sarchDxfDocument293('),j=dxfSource.indexOf('function sarchExportStamp147()',i);
 const make=new Function(dxfSource.slice(i,j)+';return sarchDxfDocument293')();
 const lines=[{layer:'EXTERIOR_WALL',x1:12000,y1:-9000,x2:22000,y2:-4000},{layer:'STRUCTURE',x1:14000,y1:-6000,x2:14450,y2:-6000}];
 const texts=[{x:15000,y:-7000,height:100,text:'치수 10,000'}],before=JSON.stringify({lines,texts});
 const raw=make(lines,texts),body=raw.split('0\nSECTION\n2\nENTITIES\n')[1].split('0\nENDSEC\n')[0];
 ok(raw.includes('$ACADVER\n1\nAC1015\n')&&raw.includes('$INSUNITS\n70\n4\n')&&raw.includes('2\nTABLES\n')&&raw.includes('2\nBLOCKS\n')&&raw.includes('2\nOBJECTS\n'),'DXF includes compatible document sections and millimetre units');
 ok(raw.includes('2\n*Active\n')&&raw.includes('12\n17000\n22\n-6500\n')&&raw.includes('2\nEXTERIOR_WALL\n')&&raw.includes('2\nSTRUCTURE\n'),'DXF viewport centers on actual drawing and layers are declared');
 ok(body.includes('10\n12000\n20\n-9000\n30\n0\n11\n22000\n21\n-4000\n')&&body.includes('11\n14450\n')&&body.includes('\\U+CE58\\U+C218 10,000')&&before===JSON.stringify({lines,texts}),'DXF line dimensions and annotations are preserved without changing source');
 }

 // v306: copying a survey drawing never copies defects or shares editable sketch data.
 {
 const html=read('survey/index.html'),start=html.indexOf('function sm294CopyPage('),end=html.indexOf("$('sm294CopyPage').onclick",start);
 const copy=new Function(html.slice(start,end)+';return sm294CopyPage')();
 const data={pages:[{name:'지상1층',image:'img',rotation:90,sketch:{strokes:[{x:1}]}},{name:'지상2층',image:'img2'}],defects:[{id:1,pageId:0,photos:['photo']},{id:2,pageId:1,photos:[]}],nextId:3};
 const result=copy(data,0,'외부');
 ok(result===1&&data.pages.map(p=>p.name).join('|')==='지상1층|외부|지상2층'&&data.pages[1].image==='img'&&data.pages[1].rotation===90,'copy inserts a new independent drawing after the current page');
 data.pages[1].sketch.strokes[0].x=9;
 ok(data.pages[0].sketch.strokes[0].x===1&&data.defects.length===2&&data.defects[0].pageId===0&&data.defects[0].photos[0]==='photo'&&data.defects[1].pageId===2&&data.nextId===3,'copy preserves original defect photos and shifts following page indices safely');
 ok(copy({pages:[{name:'빈 도면',image:null}],defects:[]},0,'복사')===-1,'empty background cannot be copied');
 ok(read('sarch-layout-v135.js').includes("[nameLabel,del,get('#sm294CopyPage'),upload,add]"),'copy button placed between delete and add');
 }

 // v306: preserve all editable CAD geometry while separating equipment measurement data.
 {
 const draw=read('drawing/index.html'),equip=read('schmidt/index.html');
 const i=draw.indexOf('function sm295CloneSheet('),j=draw.indexOf('async function duplicateSheet()',i);
 const clone=new Function('deep',draw.slice(i,j)+';return sm295CloneSheet')(x=>JSON.parse(JSON.stringify(x)));
 const source={id:'a',name:'지상1층',paths:[{pts:[{x:10,y:20}]}],members:[{w:400,h:500}],doors:[{width:900}],unitScale:20,measured:true,rotation:90,background:'data:image/png;base64,AA'};
 const copy=clone(source,'b','외부');copy.paths[0].pts[0].x=30;
 ok(source.paths[0].pts[0].x===10&&copy.id==='b'&&copy.members[0].w===400&&copy.doors[0].width===900&&copy.unitScale===20&&copy.background===source.background&&copy.rotation===90,'CAD copy preserves editable elements and original data');
 const a=equip.indexOf('function sm295CloneEquipmentPage('),b=equip.indexOf("$('sm294CopyPage').onclick",a);
 const cloneEquip=new Function(equip.slice(a,b)+';return sm295CloneEquipmentPage')();
 const e=cloneEquip({id:'a',image:'img',rotation:90,marks:[1],photos:[2]},'b','외부');
 ok(e.id==='b'&&e.image==='img'&&e.rotation===90&&!('marks' in e)&&!('photos' in e),'equipment copy creates independent background without measurements');
 ok(draw.includes('SARCH_Drawing_')&&draw.includes("type:'application/octet-stream'"),'DXF export uses ASCII filename and generic binary download');
 }

 // v306: rectangle resizing keeps the opposite corner fixed, clamps coordinates and retains metadata.
 {
 const html=read('survey/index.html'),a=html.indexOf('function sm296ResizeRect('),b=html.indexOf('function sm296RegionTarget()',a);
 const resize=new Function(html.slice(a,b)+';return sm296ResizeRect')(),r={x:30,y:40,w:120,h:60,custom:'keep'};
 const enlarged=resize(r,'br',{x:190,y:160},300,200,8),shrunken=resize(r,'tl',{x:130,y:90},300,200,8),limited=resize(r,'br',{x:900,y:900},300,200,8),inverted=resize(r,'br',{x:0,y:0},300,200,8);
 ok(enlarged.x===30&&enlarged.y===40&&enlarged.w===160&&enlarged.h===120&&enlarged.custom==='keep'&&r.w===120,'region resize expands from fixed opposite corner without mutating source');
 ok(shrunken.x+shrunken.w===150&&shrunken.y+shrunken.h===100&&limited.x+limited.w===300&&limited.y+limited.h===200&&inverted.w===8&&inverted.h===8,'region resize clamps to drawing and prevents inverted rectangles');
 ok(html.includes("drag.kind==='regionHold'")&&html.includes("drag.kind==='regionResize'")&&html.includes('snapshot();e.defect.regions[e.index]=next;'),'region long press and undoable resize are wired to pointer events');
 }

 // v306: bounded plan correction leaves structural dimensions, ink and original data untouched.
 {
 const html=read('drawing/index.html'),i=html.indexOf('function sm297CorrectPlan('),j=html.indexOf('function sm297PlanDimensions()',i);
 const correct=new Function('deep',html.slice(i,j)+';return sm297CorrectPlan')(x=>JSON.parse(JSON.stringify(x)));
 const original={paths:[{kind:'wall',wallRole:'exterior',closed:true,thickness:200,pts:[{x:0,y:0},{x:501.1,y:.4},{x:501.1,y:300.8},{x:.3,y:300.8}]},{kind:'annotation',pts:[{x:90,y:60}],inkText:'실측 10,023'},{kind:'wall',wallRole:'beam',thickness:350,pts:[{x:100,y:90},{x:400,y:90}]}],members:[{x:200,y:100,w:450,h:625}],doors:[],unitScale:20,measured:true};
 const before=JSON.stringify(original),r=correct(original,20),p=r.data.paths[0].pts;
 ok(r.changed>0&&p[1].x===500&&p[1].y===0&&p[2].y===300&&p[3].x===0,'near-orthogonal walls use bounded 50mm reference coordinate correction');
 ok(before===JSON.stringify(original)&&JSON.stringify(r.data.members)===JSON.stringify(original.members)&&JSON.stringify(r.data.paths.slice(1))===JSON.stringify(original.paths.slice(1))&&r.data.paths[0].thickness===200,'original, wall thickness, members, beam and handwriting remain unchanged');
 const protectedPlan=JSON.parse(before);protectedPlan.doors=[{hinge:{x:100,y:0},other:{x:145,y:0},width:900}];
 ok(correct(protectedPlan,20).changed===0,'walls adjoining a door opening are protected');
 ok(html.includes("sarch297Source:source.id")&&html.includes("switchSheet(sh.sarch297Source)")&&html.includes("add('DIMENSION',d.a,d.b)"),'correction creates a separate sheet and exports dimension lines');
 }

ok(read('drawing/index.html').includes('id="sm297Wet"')&&read('drawing/index.html').includes("sarch-drawing-wet-lock"),'wet touch lock is available and persists');

 // v306: master selection remains stable when records are reordered and legacy groups fall back safely.
 {
 const html=read('survey/index.html'),i=html.indexOf('function sm298Representative('),j=html.indexOf('function sm163Groups()',i);
 const master=new Function(html.slice(i,j)+';return sm298Representative')();
 const group=[{id:1,mergeMasterId:3,memo:'first record'},{id:2,mergeMasterId:3,memo:'second record'},{id:3,mergeMasterId:3,memo:'selected first'}];
 const before=JSON.stringify(group);
 ok(master(group).id===3&&master([...group].reverse()).id===3&&master(group.slice(0,2)).id===1&&JSON.stringify(group)===before,'merged representative follows explicit first selection rather than record order');
 ok(html.includes('d.id===sm298FirstId')&&html.includes('d.mergeMasterId=first.id')&&html.includes('const text=defectLabel(d);')&&html.includes('if(labels&&sm298Secondary(d,ds)'),'group labels show only the first selected defect and secondary circles are hidden when labels are on');
 ok(html.includes('ids.get(d.mergeMasterId)')&&html.includes('delete d.mergeMasterId'),'group copy and release preserve valid representative metadata');
 }

 // v306: additive equipment marks preserve original records and shared geometry.
 {
 const html=read('schmidt/index.html'),start=html.indexOf('function sm299NewMark('),end=html.indexOf('function sm299AddTypes(',start);
 const create=new Function(html.slice(start,end)+';return sm299NewMark')();
 const original={id:'s',groupId:'g',pageId:'p',type:'SH',x:100,y:120,boxW:80,boxH:60,member:'보',photos:['a'],reboundMean:42,arrowBend:{x:1,y:2}};
 const before=JSON.stringify(original),added=create(original,'MB','new',0);
 ok(added.id==='new'&&added.groupId==='g'&&added.pageId==='p'&&added.type==='MB'&&added.x===100&&added.boxW===80&&!added.photos.length&&JSON.stringify(original)===before,'new equipment type retains group geometry without overwriting or copying measured data');
 added.arrowBend.x=9;ok(original.arrowBend.x===1,'new mark does not share editable arrow objects');
 const i=html.indexOf('function sm299Geometry('),j=html.indexOf('function sm299PaintEdit()',i),geometry=new Function(html.slice(i,j)+';return sm299Geometry')();
 const r={x:20,y:30,w:80,h:60},moved=geometry(r,'move',{x:1000,y:1000},{x:20,y:30},{w:300,h:200}),expanded=geometry(r,'br',{x:150,y:140},{x:100,y:90},{w:300,h:200});
 ok(moved.x===220&&moved.y===140&&expanded.w===130&&expanded.h===110&&r.w===80,'equipment group move and resize keep geometry inside drawing');
 ok(html.includes('id="sm299GalleryInput" accept="image/*" multiple hidden')&&html.includes('site===target.site')&&html.includes('page()?.id===target.page'),'gallery upload supports multiple files and checks original site and page');
 ok(html.includes('수직근 간격')&&html.includes('수평근 간격')&&html.includes('복배근 개수')&&html.includes('스터럽 간격')&&html.includes('미장두께')&&html.includes('슬래브 미포함'),'member-specific rebar, carbonation and beam measurement basis fields');
 }

const entry300=read('sarch-text-entry-v285.js');
ok(entry300.includes('function editField(el)')&&entry300.includes("el.type==='number'")&&entry300.includes("ask(fieldTitle(el),initial,'text'")&&entry300.includes('probe.checkValidity()'),'pen numeric editor retains numeric range, step and text IME');
ok(entry300.includes("el.dispatchEvent(new Event('input',{bubbles:true}))")&&entry300.includes("el.dispatchEvent(new Event('change',{bubbles:true}))")&&entry300.includes('!el.isConnected'),'pen entry dispatches original save events only to still active input');

// v306: beam FS exposes only counts, stirrup spacing and cover; MB retains dimensions.
{
 const html=read('schmidt/index.html'),a=html.indexOf('const SM299_FS='),b=html.indexOf('const SM299_PH=',a);
 const fields=new Function(html.slice(a,b)+';return SM299_FS')();
 ok(fields['보'].map(x=>x[0]).join(',')==='mainCount,doubleCount,stirrupSpacing,cover'&&!html.includes('sm299FsBeamBasis')&&html.includes('sm299BeamBasis'),'beam FS removes size, all diameters and basis without removing MB basis');
 ok(fields['벽체'].map(x=>x[0]).join(',')==='thk,verticalSpacing,horizontalSpacing'&&fields['슬래브'].some(x=>x[0]==='xDia')&&fields['기둥'].some(x=>x[0]==='mainDia')&&!html.includes('values.beamBasis?'),'wall FS has only thickness and spacings; slab/column diameters retained; retired beam basis excluded from CSV');
}

// v306: legacy counts are not reinterpreted.
ok(read('schmidt/index.html').includes('기존 상부·하부 주근 개수는 보존되어 있습니다.'),'legacy beam counts remain separate from new fields');

// v306: exact outline union, not a bounding box or a filled interior.
{
 const html=read('survey/index.html'),a=html.indexOf('function sm304RegionMembers('),b=html.indexOf('function sm304PaintRegionUnion(',a);
 const groupSource=html.slice(html.indexOf('function sm298GroupMembers('),html.indexOf('function sm298Secondary('));
 const {members,edges}=new Function(groupSource+html.slice(a,b)+';return {members:sm304RegionMembers,edges:sm304RegionEdges}')();
 const rects=[{x:0,y:0,w:100,h:10},{x:90,y:0,w:10,h:80},{x:0,y:70,w:100,h:10},{x:0,y:0,w:10,h:80}];
 const ds=rects.map((r,i)=>({id:i+1,pageId:0,mergeGroupId:'ring',mergeMasterId:1,regions:[r]}));
 const before=JSON.stringify(ds),key=arr=>arr.map(e=>e.join(',')).sort().join('|');
 const expected=[[0,0,100,0],[0,80,100,80],[0,0,0,80],[100,0,100,80],[10,10,90,10],[10,70,90,70],[10,10,10,70],[90,10,90,70]];
 ok(members(ds[0],ds).length===4&&key(edges(ds))===key(expected)&&before===JSON.stringify(ds),'four merged rectangle bands retain one clean outer and inner outline and unchanged source');
 const touching=[{regions:[{x:0,y:0,w:10,h:10}]},{regions:[{x:10,y:0,w:10,h:10}]}];
 ok(key(edges(touching))===key([[0,0,20,0],[0,10,20,10],[0,0,0,10],[20,0,20,10]]),'touching rectangle seam removed and straight edges consolidated');
 const gap=[touching[0],{regions:[{x:12,y:0,w:10,h:10}]}];
 ok(edges(gap).length===8&&members(ds[0],[...ds.slice(0,3),{...ds[3],regions:[]}])===null&&members(ds[0],[...ds.slice(0,3),{...ds[3],line:[{x:1,y:1}]}])===null,'unmarked gaps not bridged and mixed pin or line groups use legacy display');
 ok(html.includes('sm304PaintRegionUnion(g,merged,toScreen)')&&html.includes('!sm304RegionMembers(d,defs)?grp.map')&&html.includes('if(!labels&&sm304RegionMembers(d,ds)'),'screen and PNG share clean region boundaries with one marker and one label link');
}

// v306: CAD free drawing persists committed changes while the editor remains open.
{
 const drawing=read('drawing/index.html'),ink=read('sarch-ink-v233.js');
 ok(drawing.includes('onAutoSave:commitInk,onSave:commitInk')&&drawing.includes('if(!autosave()){paths=old;stashSheet();return false}')&&drawing.includes('expectedPaths=JSON.stringify(paths)'),'CAD auto-save guards the current sheet and restores model on storage failure');
 ok(ink.includes('draft=null;drag=null;eraserPoint=null;flushAuto();draw()')&&ink.includes('if(!closed){flushAuto();draw()}')&&ink.includes('original=current')&&ink.includes('window.addEventListener("pagehide",flushAuto)'),'ink edits and undo/redo persist on completion and page exit');
 ok(ink.includes('typeof opt.onAutoSave!=="function"')&&!read('survey/index.html').includes('onAutoSave:commitInk'),'auto-save is opt-in, other shared sketch editors retain manual save');
}

// v306: keep authenticated native file transport on main and retry failed previews safely.
{
 const worker=read('cloud-server/worker.mjs'),files=read('sarch-mybox-files-v282.js');
 ok(worker.includes('u.pathname==="/api/file"')&&worker.includes('service.download(law,path,file,true)')&&worker.includes('m.parentId!==parent'),'native PDF endpoint retains exact parent scope validation');
 ok(files.includes('retry=btn("다시 불러오기"')&&files.includes('value||!ticket||!ready')&&files.includes('!ticket||!ready||'),'failed preview remains retryable and cannot import an invalid page');
}
