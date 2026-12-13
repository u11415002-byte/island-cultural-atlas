
/** 中心優先的碰撞排版。DOM 按鈕同時是畫面文字與鍵盤操作目標。 */
import {number} from "./data-service.js";
import {element,table} from "./utils.js";

const INKS=["#344d67","#466153","#a94d40","#765720","#292b29"];
const PAD=12;
const GAP=5;
const SCALES=[1,.94,.88,.82,.76,.70,.64,.58];

function fontSizes(terms,width){
 const min=width<520?14:16;
 const max=width<520?Math.max(min,Math.round(Math.min(54,width*.15))):72;
 const roots=terms.map(row=>Math.sqrt(row.term_frequency));
 const lo=Math.min(...roots),hi=Math.max(...roots);
 return roots.map(root=>hi===lo?(min+max)/2:min+(root-lo)/(hi-lo)*(max-min));
}

function candidateCenters(width,height){
 const points=[];
 const cx=width/2,cy=height/2;
 const xRadius=Math.max(1,Math.min(cx,height*.88));
 const yRadius=Math.max(1,cy);
 const step=width<420?4:5;
 for(let y=0;y<=cy-PAD;y+=step){
  for(let x=0;x<=cx-PAD;x+=step){
   const distance=(x/xRadius)**2+(y/yRadius)**2;
   points.push([cx+x,cy+y,distance]);
   if(y)points.push([cx-x,cy-y,distance]);
   if(x&&y)points.push([cx+x,cy-y,distance]);
   if(x)points.push([cx-x,cy+y,distance]);
  }
 }
 return points.sort((a,b)=>a[2]-b[2]);
}

export function spiralCenters(width,height){
 const cx=width/2,cy=height/2;
 const aspect=Math.max(.72,Math.min(1.45,height/width));
 const maxRadius=Math.hypot(cx,cy/aspect);
 const angle=Math.PI*(3-Math.sqrt(5));
 const points=[];
 for(let i=0;;i++){
  const radius=3*Math.sqrt(i);
  if(radius>maxRadius)break;
  const x=cx+radius*Math.cos(i*angle);
  const y=cy+radius*aspect*Math.sin(i*angle);
  if(x>=PAD&&x<=width-PAD&&y>=PAD&&y<=height-PAD)points.push([x,y]);
 }
 return points;
}
const clashes=(a,b)=>a.x<b.x+b.w+GAP&&a.x+a.w+GAP>b.x&&a.y<b.y+b.h+GAP&&a.y+a.h+GAP>b.y;

function pack(sizes,points,width,height){
 const placed=[];
 for(const size of sizes){
  const {w,h}=size;
  let found=null;
  for(const [cx,cy] of points){
   const x=Math.round(cx-w/2),y=Math.round(cy-h/2);
   if(x<PAD||y<PAD||x+w>width-PAD||y+h>height-PAD)continue;
   const rect={x,y,w,h};
   if(!placed.some(other=>other && clashes(rect,other))){found=rect;break;}
  }
  placed.push(found);
 }
 return placed;
}

function counts(row,n){
 return row.term+" · 詞頻 "+number(row.term_frequency)+" 次 · 文件 "+number(row.document_frequency)+
   "／"+number(n)+" 份 · 文件出現比例 "+number(row.document_prevalence,"percent");
}

export function createWordCloud(host,status,focusInfo,details,backup,onSelect,options={}){
 let buttons=[],rows=[],n=0,requested=0,active="",raf=0,lastWidth=0,lastHeight=0;
 const measure=document.createElement("canvas").getContext("2d");
 function select(term){
  active=term;
  for(const button of host.querySelectorAll("button"))button.setAttribute("aria-pressed",String(button.textContent===term));
  for(const button of backup.querySelectorAll("button"))button.setAttribute("aria-pressed",String(button.textContent===term));
  const row=rows.find(r=>r.term===term);
  focusInfo.textContent=row?counts(row,n):"選取詞彙可固定顯示數值。";
 }
 function makeWord(row,forTable=false){
  const node=element("button",row.term);node.type="button";
  const info=counts(row,n);
  node.title=info;node.setAttribute("aria-label",info);
  node.addEventListener("click",()=>{onSelect(row.term);select(row.term);});
  if(!forTable){
   const preview=()=>{focusInfo.textContent=info;};
   const endPreview=()=>{if(document.activeElement!==node&&!node.matches(":hover"))select(active);};
   node.addEventListener("focus",preview);
   node.addEventListener("pointerenter",preview);
   node.addEventListener("blur",endPreview);
   node.addEventListener("pointerleave",endPreview);
  }
  return node;
 }
 function message(shown){
  status.textContent="已呈現 "+number(shown)+"／"+number(rows.length)+" 詞 · 有效文件 "+number(n)+" 份"+
    (rows.length<requested?" · 此範圍只有 "+number(rows.length)+" 個可用詞。":"。")+
    (shown<rows.length?"空間不足，完整詞彙及數值可在下方表格查閱。":"");
  host.dataset.shown=String(shown);
  if(shown<rows.length)details.open=true;
 }
 function layout(){
  const width=host.clientWidth,height=host.clientHeight;
  if(!width||!height)return;
  lastWidth=width;lastHeight=height;
  host.dataset.layoutWidth=String(width);
  host.dataset.layoutHeight=String(height);
  if(!rows.length){message(0);return;}
  const bases=(options.fontSizes??fontSizes)(rows,width);
  const points=(options.centers??candidateCenters)(width,height);
  const {fontFamily,fontWeight}=getComputedStyle(buttons[0]);
  let best=[],scaled=1,most=0;
  for(const scale of options.scales??SCALES){
   if(Math.min(...bases)*scale<11)break;
   if(options.centers)buttons.forEach((button,i)=>{
    button.style.fontSize=(bases[i]*scale)+"px";
    button.style.inlineSize="";
    button.style.blockSize="";
   });
   const sizes=rows.map((row,i)=>{
    const px=bases[i]*scale;
    if(options.centers){
     const button=buttons[i];
     return {w:Math.max(button.offsetWidth,button.scrollWidth)+9,
      h:Math.max(button.offsetHeight,button.scrollHeight)+10};
    }
    measure.font=fontWeight+" "+px+"px "+fontFamily;
    const metrics=measure.measureText(row.term);
    return {w:Math.ceil(Math.max(metrics.width,metrics.actualBoundingBoxLeft+metrics.actualBoundingBoxRight)+14),
      h:Math.max(24,Math.ceil(Math.max(px*1.44,metrics.fontBoundingBoxAscent+metrics.fontBoundingBoxDescent)+8))};
   });
   const placed=pack(sizes,points,width,height),shown=placed.filter(Boolean).length;
   if(shown>most){best=placed;scaled=scale;most=shown;}
   if(shown===rows.length)break;
  }
  buttons.forEach((button,i)=>{
   const rect=best[i];
   button.style.fontSize=(bases[i]*scaled)+"px";
   if(options.centers&&rect){
    button.style.inlineSize=(rect.w-2)+"px";
    button.style.blockSize=(rect.h-2)+"px";
   }
   button.style.left=(rect?.x??0)+"px";button.style.top=(rect?.y??0)+"px";
   button.style.visibility=rect?"visible":"hidden";
  });
  host.dataset.scale=String(scaled);
  message(most);
 }
 function draw(){
  try{layout();}
  catch{
   buttons.forEach(button=>{button.style.visibility="hidden";});
   host.dataset.shown="0";
   status.textContent="文字雲排版暫不可用，可繼續查看詞頻圖及下方完整數值表。";
   details.open=true;
  }
 }
 const observer=new ResizeObserver(()=>{
  if(host.clientWidth===lastWidth&&host.clientHeight===lastHeight)return;
  cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);
 });
 observer.observe(host);
 document.fonts?.ready.then(draw);
 addEventListener("pagehide",event=>{if(!event.persisted){observer.disconnect();cancelAnimationFrame(raf);}});
 return {
  select,
  render(data,documentCount,limit,selected){
   rows=data;n=documentCount;requested=limit;
   buttons=rows.map((row,i)=>{
    const node=makeWord(row);node.className="cloud-word";
    node.style.setProperty("--word-ink",INKS[i%INKS.length]);
    node.style.visibility="hidden";
    return node;
   });
   host.replaceChildren(...buttons);
   host.style.setProperty("--cloud-mobile-height",rows.length>30?"590px":rows.length>20?"440px":"360px");
   const values=table(["詞彙","詞頻","包含文件","有效文件","文件比例"],rows.map(row=>
    [row.term,number(row.term_frequency),number(row.document_frequency),number(n),number(row.document_prevalence,"percent")]));
   values.querySelectorAll("tbody td:first-child").forEach((cell,i)=>cell.replaceChildren(makeWord(rows[i],true)));
   backup.replaceChildren(values);
   select(selected);
   draw();
  },
 };
}
