/* S:ARCH v283: viewport pointer -> actual painted canvas content, no stored coordinate migration. */
(function(root){
"use strict";
function rectFor(box,style,layoutW,layoutH,bitmapW,bitmapH){
 const sx=box.width/(layoutW||box.width||1),sy=box.height/(layoutH||box.height||1);
 const num=k=>parseFloat(style[k])||0;
 const l=(num("borderLeftWidth")+num("paddingLeft"))*sx,r=(num("borderRightWidth")+num("paddingRight"))*sx,t=(num("borderTopWidth")+num("paddingTop"))*sy,b=(num("borderBottomWidth")+num("paddingBottom"))*sy;
 let width=Math.max(.001,box.width-l-r),height=Math.max(.001,box.height-t-b),left=box.left+l,top=box.top+t;
 const fit=style.objectFit||"fill";
 if(fit!=="fill"&&bitmapW>0&&bitmapH>0){
  const cw=width/sx,ch=height/sy;
  let factor=fit==="cover"?Math.max(cw/bitmapW,ch/bitmapH):fit==="none"?1:Math.min(cw/bitmapW,ch/bitmapH);
  if(fit==="scale-down")factor=Math.min(1,factor);
  const w=bitmapW*factor*sx,h=bitmapH*factor*sy;
  const parts=String(style.objectPosition||"50% 50%").trim().split(/\s+/);
  const shift=(v,delta,scale)=>v==="left"||v==="top"?0:v==="right"||v==="bottom"?delta:v==="center"?delta/2:/%$/.test(v)?delta*parseFloat(v)/100:/px$/.test(v)?parseFloat(v)*scale:delta/2;
  left+=shift(parts[0]||"50%",width-w,sx);top+=shift(parts[1]||"50%",height-h,sy);width=w;height=h;
 }
 return {left,top,width,height};
}
function map(event,box,w,h){return{x:(event.clientX-box.left)*w/Math.max(.001,box.width),y:(event.clientY-box.top)*h/Math.max(.001,box.height)}}
function rect(canvas){return rectFor(canvas.getBoundingClientRect(),getComputedStyle(canvas),canvas.offsetWidth,canvas.offsetHeight,canvas.width,canvas.height)}
function point(canvas,e,w=canvas.width,h=canvas.height){return map(e,rect(canvas),w,h)}
function svgPoint(svg,e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(svg.getScreenCTM().inverse())}
root.SARCHPen283={rectFor,map,rect,point,svgPoint};
})(typeof window!=="undefined"?window:globalThis);