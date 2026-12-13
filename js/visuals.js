
import {get,metadata,number} from "./data-service.js";
import {$,element,table,failure} from "./utils.js";
import {mount} from "./charts.js";
export {get,metadata,number,$,element,table};
export const catColors=["#a94d40","#b89a62","#344d67","#587567","#8d829f"];
export const groupsColors=["#236878","#995d3b","#515d31","#775786","#97535e"];
export const blue="#344d67", green="#587567", red="#a94d40", gold="#9b752c";
export const basic=name=>get("basic/"+name+".json");
export const advanced=name=>get("advanced/"+name+".json");
export const sum=values=>values.reduce((x,y)=>x+y,0);
export const fmt=(x,unit="index")=>number(x,unit);
export const percent=x=>fmt(x,"percent");
export const count=x=>fmt(x,"count");
export const weight=x=>fmt(x,"weight");
export const tooltip=formatter=>({trigger:"item",renderMode:"richText",confine:true,formatter});
export const by=(rows,key)=>new Map(rows.map(row=>[row[key],row]));
export const labels=cats=>cats.map(c=>c.name);
export const choices=cats=>cats.map(c=>[c.code,c.name]);
export const countOptions=[["weighted","比例權重"],["full","完整計數"]];
export const notes=(node,text)=>{node.textContent=text;};
export function select(parent,id,label,choices,value,onChange){
 const wrapper=element("label",label), field=element("select");field.id=id;
 for(const [key,text] of choices){const option=element("option",text);option.value=key;field.append(option);}
 field.value=value;field.addEventListener("change",()=>onChange(field.value));
 wrapper.append(field);parent.append(wrapper);return field;
}
export function button(parent,label,onClick){
 const node=element("button",label);node.type="button";node.addEventListener("click",onClick);parent.append(node);return node;
}
export function control(root){const node=element("div",undefined,"filters visual-controls");root.append(node);return node;}
export function callout(root,findings,ids,before=null){
 const node=element("aside",undefined,"visual-reading");node.append(element("h3","圖表觀察"));
 for(const id of ids){const f=findings.find(row=>row.id===id);if(f)node.append(element("p",f.data_summary+" "+f.interpretation));}
 root.insertBefore(node,before);
 return node;
}
export function analysisDetails(root,id,label){
 const panel=element("details",undefined,"diagnostic exhibit-details");
 panel.id=id;
 panel.append(element("summary",label));root.append(panel);
 return panel;
}
const exhibitTitles={
 "category-level":"文化資產在哪一級登錄？",
 "county-map":"沿著地圖尋找地方文化",
 "county-rank":"哪些縣市的紀錄較多？",
 "region":"紀錄分布在哪些地區？",
 "region-stack":"各地區記錄了哪些文化類型？",
 "county-heat":"逐一比較縣市與文化類型",
 "county-lq":"各地特別集中的文化類型",
 "annual":"不同年代留下多少文化紀錄？",
 "date-quality":"有多少日期已確認？",
 "annual-trends":"五類文化在各年代的紀錄",
 "annual-cumulative":"紀錄如何隨分析年份累計？",
 "annual-median":"五種類型的紀錄集中在哪些年代？",
 "county-radar":"探索我的縣市",
 "shannon":"哪些地方的文化紀錄更多元？",
 "richness":"文化種類多，也分布得平均嗎？",
 "diversity-scatter":"紀錄越多，類型就越多元嗎？",
 "cluster-map":"哪些縣市擁有相似的文化指紋？",
 "group-radar":"看見同群縣市的共同特色",
 "pca":"地方文化組成的相似與差異",
 "inertia":"分幾群能讓同群縣市更接近？",
 "silhouette":"分幾群能讓各群更容易區分？",
 "word-frequency":"哪些詞出現最多次？",
 "word-prevalence":"哪些詞出現在最多文件中？",
 "tfidf":"哪些詞最能區分文化類別？",
 "word-network":"哪些文化詞彙經常一起出現？"
};
export function frame(root,id,title,source,basis,{height=340,wide=false}={}){
 const box=element("figure",undefined,"chart-box visual-box");box.dataset.chart=id;
 box.id=id;
 const heading=element("h3",exhibitTitles[id]??title), caption=element("figcaption","來源："+source+"。"+basis);
 const state=element("p","載入或等待捲動至圖表…","state");state.setAttribute("role","status");
 const viewport=element("div",undefined,"plot-scroll"), host=element("div",undefined,"chart");
 host.style.setProperty("--plot-height",height+"px");if(wide)host.classList.add("wide-plot");
 host.setAttribute("role","img");host.setAttribute("aria-label",title+"，下方有數值表");
 viewport.append(host);
 const legend=element("div",undefined,"chart-legend"), controls=element("div",undefined,"filters");
 const details=element("details",undefined,"dataview"), backup=element("div",undefined,"table-wrap");
 details.append(element("summary","查看數值表"),backup);
 box.append(heading);
 if(exhibitTitles[id])box.append(element("p",title,"exhibit-subtitle"));
 box.append(controls,state,viewport,legend,details,caption);root.append(box);
 const data={box,heading,caption,controls,state,host,legend,details,backup,visible:false,plot:null};
 const observer=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){data.visible=true;observer.disconnect();if(data.draw)data.draw();}
 },{rootMargin:"180px"});
 observer.observe(box);
 const size=new ResizeObserver(()=>{
   if(data.visible&&box.clientWidth&&data.needsDraw)data.draw?.();
 });
 size.observe(box);
 addEventListener("pagehide",event=>{if(!event.persisted){observer.disconnect();size.disconnect();}},{once:true});
 return data;
}
export function reportPlot(f,{headers=[],rows=[],option,legend=[],bind,empty,summary=""}){
 f.backup.replaceChildren(table(headers,rows));f.legend.replaceChildren(...legend.map(([name,color])=>{
  const item=element("span",undefined,"legend-item"),swatch=element("span",undefined,"swatch");
  swatch.style.setProperty("--accent",color);swatch.setAttribute("aria-hidden","true");
  item.append(swatch,element("span",name));return item;
 }));
 f.needsDraw=true;
 f.draw=()=>{
  if(!f.box.clientWidth)return;
  f.needsDraw=false;
  if(!rows.length||!option){
   f.host.hidden=true;delete f.box.dataset.ready;
   f.state.textContent=empty||"目前沒有符合範圍的資料。";
   if(rows.length)f.details.open=true;
   return;
  }
  f.host.hidden=false;
  try {
   const options=typeof option==="function"?option():option;
   const chart=mount(f.host,options);
   if(chart){
    f.plot=chart;chart.off("click");if(bind)chart.on("click",bind);
    f.box.dataset.ready="true";f.state.textContent=summary;return;
   }
  } catch(error){console.warn("圖表使用數值表備援",f.box.dataset.chart,error);}
  f.host.hidden=true;delete f.box.dataset.ready;f.details.open=true;
  f.state.textContent="圖表目前無法顯示，可閱讀下方數值表。"+(summary?" "+summary:"");
 };
 if(f.visible)f.draw();
}
export function chapter(id,initialize){
 const root=document.querySelector("#"+id+" .visualization");
 if(!root)return;
 const inner={
  geography:["geography-advanced","county-heat","county-lq"],
  timeline:["timeline-advanced","annual-cumulative","annual-median"],
  fingerprints:["model-diagnostic","richness","diversity-scatter","pca","inertia","silhouette"],
  words:["words-advanced","word-frequency","word-prevalence","tfidf","keyword-comparison"]
 }[id]??[];
 let pending;
 const start=()=>{
  if(!pending){
   observer.disconnect();
   pending=initialize(root).catch(error=>failure(root,error));
  }
  return pending;
 };
 const reveal=async()=>{
  const hash=location.hash;
  const key=hash.slice(1);
  if(!inner.includes(key)&&key!==id)return;
  await start();
  if(location.hash!==hash||key===id)return;
  const target=document.getElementById(key);
  if(target?.matches("details"))target.open=true;
  for(let parent=target?.parentElement;parent&&parent!==root;parent=parent.parentElement){
   if(parent.matches("details"))parent.open=true;
  }
  requestAnimationFrame(()=>target?.scrollIntoView({behavior:"instant"}));
 };
 const observer=new IntersectionObserver(entries=>{
  if(entries.some(item=>item.isIntersecting))start();
 },{rootMargin:"180px"});
 observer.observe(root);
 addEventListener("hashchange",reveal);
 reveal();
}
export function axisTooltip(formatter){return {...tooltip(formatter),trigger:"axis"};}
export function horizontal(names,values,{colors,format=fmt,max,tip,selected,axisName=""}={}){
 return {
  grid:{left:8,right:38,top:8,bottom:32,containLabel:true},
  xAxis:{type:"value",min:0,max,name:axisName,axisLabel:{formatter:value=>format(value)},splitLine:{lineStyle:{type:"dotted",color:"#c6bcaa"}}},
  yAxis:{type:"category",inverse:true,data:names,axisLabel:{interval:0,fontSize:11,width:110,overflow:"truncate"},axisTick:{show:false}},
  tooltip:tooltip(tip||((p)=>p.name+"\n"+format(p.value))),
  series:[{type:"bar",barMaxWidth:24,data:values.map((value,i)=>({value,itemStyle:{color:colors?.[i]||blue,
      borderColor:"#292b29",borderWidth:selected===names[i]?2:0}})),
      label:{show:names.length<=12,position:"right",fontSize:10,formatter:p=>format(p.value)}}],
 };
}
export function seriesPlot(names,sets,{format=fmt,tip,markYear,min=0,stack=false,horizontalLabels=false}={}){
 return {
  grid:{left:horizontalLabels?76:55,right:23,top:22,bottom:horizontalLabels?86:51,containLabel:false},
  xAxis:{type:"category",data:names,axisLabel:{rotate:names.length>15?45:15,fontSize:10}},
  yAxis:{type:"value",min,axisLabel:{formatter:value=>format(value)},splitLine:{lineStyle:{type:"dotted",color:"#c6bcaa"}}},
  tooltip:axisTooltip(tip||((items)=>[items[0]?.name,...items.map(p=>p.seriesName+" "+format(p.value))].join("\n"))),
  series:sets.map((set,i)=>({name:set.name,type:set.type||"bar",stack:stack?"total":undefined,data:set.values,
   color:set.color,showSymbol:names.length<=8,connectNulls:false,symbolSize:8,barMaxWidth:35,
   markLine:i===0&&markYear?{symbol:"none",label:{formatter:markYear.label,fontSize:10},data:[{xAxis:markYear.year}]}:undefined})),
 };
}
export function scatter(data,{x,y,tip}){
 return {grid:{left:62,right:25,top:23,bottom:62},tooltip:tooltip(tip),
  xAxis:{type:"value",scale:true,name:x,nameLocation:"middle",nameGap:34},
  yAxis:{type:"value",scale:true,name:y,nameLocation:"middle",nameGap:43},
  series:[{type:"scatter",symbolSize:11,data}]};
}
export function radar(cats,entries){
 return {tooltip:tooltip(p=>[p.name,...cats.map((c,i)=>c.name+" "+percent(p.value[i]))].join("\n")),
  radar:{indicator:cats.map(c=>({name:c.name,max:1})),radius:"53%",axisName:{color:"#292b29",fontSize:10,
    formatter:name=>name==="傳統知識與實踐"?"傳統知識\n與實踐":name},
    splitArea:{show:false},splitNumber:5},
  series:[{type:"radar",data:entries.map((r,i)=>({name:r.name,value:r.values,lineStyle:{color:r.color||[blue,red][i],type:i?"dashed":"solid"},
    itemStyle:{color:r.color||[blue,red][i]},symbol:i?"diamond":"circle"}))}]};
}
export function heatmap(cats,areas,cells,{format=fmt,tip,visual,colors}={}){
 const valid=cells.filter(c=>Number.isFinite(c.value[2]));
 return {grid:{top:8,left:69,right:18,bottom:58},tooltip:tooltip(tip),
  xAxis:{type:"category",data:labels(cats),axisLabel:{interval:0,fontSize:10,rotate:16}},
  yAxis:{type:"category",inverse:true,data:areas,axisLabel:{interval:0,fontSize:10}},
  visualMap:visual||{min:0,max:Math.max(0.001,...valid.map(c=>c.value[2])),calculable:false,orient:"horizontal",left:"center",bottom:0,
    formatter:value=>format(value),inRange:{color:colors||["#eee9dd","#718c9b","#344d67"]}},
  series:[{type:"heatmap",data:valid,itemStyle:{borderColor:"#fcf9f2",borderWidth:1},emphasis:{itemStyle:{borderColor:"#292b29",borderWidth:2}}}]};
}
