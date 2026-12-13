
import {basic,advanced,metadata,catColors,green,blue,red,fmt,count,weight,percent,by,labels,choices,countOptions,
 control,select,button,frame,reportPlot,element,tooltip,horizontal,seriesPlot,heatmap,callout,analysisDetails} from "./visuals.js";
import {maps,mapViews,countyView,mapOption} from "./visual-maps.js";
import {archiveLink} from "./archive-state.js";

export async function geography(root){
 const [meta,counties,regions,countyMatrix,regionMatrix,lqs,diversity,overview,findings]=await Promise.all([
  metadata(),basic("county_stats"),basic("region_stats"),basic("county_category_matrix"),basic("region_category_matrix"),
  basic("location_quotient"),advanced("diversity_stats"),basic("overview"),basic("basic_findings")]);
 const cats=meta.datasets, areas=counties.rows.map(r=>r.area), regionNames=regions.rows.map(r=>r.area);
 const county=by(counties.rows,"area"), fingerprints=by(diversity.rows,"area"), catNames=Object.fromEntries(choices(cats));
 const cells=new Map(countyMatrix.rows.map(r=>[r.area+"/"+r.category_code,r]));
 const regionCells=new Map(regionMatrix.rows.map(r=>[r.area+"/"+r.category_code,r]));
 let selected=areas[0], category="all", mode="weighted", heat="weighted_count", stack="count", view="main", geography, mapError;
 const bar=control(root);
 const categoryInput=select(bar,"map-category","地圖及排行類別",[["all","全部類別"],...choices(cats)],category,v=>{category=v;drawMap();});
 const modeInput=select(bar,"map-count","地理計數",countOptions,mode,v=>{mode=v;drawMap();drawRegion();drawLq();});
 const split=element("div",undefined,"map-layout");root.append(split);
 const map=frame(split,"county-map","臺灣 "+count(areas.length)+" 縣市行政區界","縣市界 GeoJSON、county_stats.json、county_category_matrix.json",
  "各視窗獨立定位及縮放。所有視窗共用所選類別及計數口徑的色階，跨類別或口徑會重新計算。",{height:525});
 const viewInput=select(map.controls,"map-view","地圖視窗",mapViews,view,v=>{view=v;drawMap();});
 const countyInput=select(map.controls,"map-county","選取縣市",areas.map(a=>[a,a]),selected,v=>choose(v,true));
 const side=element("div",undefined,"map-side");split.append(side);
 const panel=element("aside",undefined,"county-panel");panel.id="county-detail";panel.setAttribute("aria-live","polite");side.append(panel);
 const rank=frame(side,"county-rank","22 縣市排序","county_stats.json、county_category_matrix.json",
  "選取排行縣市會同步地圖；並列依官方分析的原縣市順序顯示。",{height:625});
 const region=frame(root,"region","五大地區分布","region_stats.json","同區唯一案數、縣市完整計數加總及比例權重分開列示。");
 const composition=frame(root,"region-stack","地區與文化類型交叉組成","region_category_matrix.json",
  "占比使用同地區、同計數口徑的總量。完整計數可重複計入跨縣市個案。");
 select(composition.controls,"region-stack-mode","呈現方式",[["count","數量或權重"],["share","區內占比"]],stack,v=>{stack=v;drawRegion();});
 const advancedPanel=analysisDetails(root,"geography-advanced","進階分析 · 縣市類型熱力圖與區位商數");
 const heatFig=frame(advancedPanel,"county-heat","縣市與類型熱力圖","county_category_matrix.json",
  "地方占比以當地總權重為分母；全臺同類比例以全臺該類唯一案號數為分母。空格代表缺值。",{height:655,wide:true});
 const heatModes=[["full_count","完整計數"],["weighted_count","比例權重"],["within_area_share","占當地全部紀錄比例"],["national_category_share","占全臺同類紀錄比例"]];
 select(heatFig.controls,"heat-mode","熱力圖口徑",heatModes,heat,v=>{heat=v;drawHeat();});
 const lqFig=frame(advancedPanel,"county-lq","區位商數（LQ）","location_quotient.json",
  "LQ 為當地類別占比 ÷ 同口徑全臺類別占比。1 表示與全臺相同，大於 1 表示相對集中，小於 1 表示相對占比較低。色階分段，tooltip 保留實值。低筆數易波動。",{height:650,wide:true});
 const extra=element("details");extra.append(element("summary","兩種計數方式有何不同？"),element("p",
  count(overview.record_count)+" 筆官方個案中有 "+count(overview.multi_county_cases)+" 筆涉及多縣市，共 "+count(overview.county_relationship_count)+
  " 列縣市關係。完整計數合計 "+count(overview.full_count)+"，比例權重合計 "+weight(overview.weighted_count)+"。"),
  element("p","計算示意：同案涉及兩縣市，完整計數各記 1；比例權重各分 0.5。"));root.append(extra);
 callout(root,findings.findings,["leading-counties"],bar);
 callout(root,findings.findings,["region-south","regional-mix"],composition.box);
 root.insertBefore(element("p","以比例權重比較，南部民俗占區內 "+percent(regionCells.get("南部/folk_customs").within_area_share)+"。","notice"),composition.box);
 callout(advancedPanel,findings.findings,["craft-concentration","rare-category"],lqFig.box);
 button(bar,"重設地理檢視",()=>{modeInput.value=mode="weighted";categoryInput.value=category="all";choose(areas[0],true);drawRegion();drawLq();});
 const valueKey=()=>mode+"_count";
 const format=()=>mode==="full"?count:weight;
 const activeLabel=()=>mode==="full"?"完整計數":"比例權重";
 function choose(area,switchView){
  if(!county.has(area))return;
  selected=area;countyInput.value=area;
  if(switchView)viewInput.value=view=countyView(area);
  drawMap();
 }
 function lookup(area){return category==="all"?county.get(area):cells.get(area+"/"+category);}
 function flags(area){
  const d=fingerprints.get(area);
  const low=category==="all"?false:d.categories.find(c=>c.category_code===category)?.low_category_count;
  return [d.low_total_count&&"低總筆數",low&&"該類低筆數"].filter(Boolean).join("、")||"—";
 }
 function panelContent(){
  const row=county.get(selected), d=fingerprints.get(selected)[mode];
  const sorted=Object.entries(row.categories).sort((a,b)=>b[1][valueKey()]-a[1][valueKey()]);
  const top=sorted.filter(pair=>pair[1][valueKey()]===sorted[0][1][valueKey()]).map(([key])=>catNames[key]).join("、");
  panel.replaceChildren(element("p",row.region,"eyebrow"),element("h3",selected),
   element("p","完整計數 "+count(row.full_count)+" · 比例權重 "+weight(row.weighted_count)),
   element("p","主要類型 "+top+" · 涵蓋 "+count(d.richness)+" 類"),
   element("p","Shannon H "+fmt(d.shannon)+" · Pielou "+fmt(d.pielou)));
  if(flags(selected)!=="—")panel.append(element("p",flags(selected),"notice"));
  for(const cat of cats){
   const key=mode==="full"?"within_area_full_share":"within_area_share";
   const item=element("div",undefined,"mini-bar");
   const value=row.categories[cat.code];
   const meter=element("meter");meter.min=0;meter.max=1;meter.value=value[key]??0;meter.setAttribute("aria-label",cat.name);
   item.append(element("span",cat.name),meter,element("span",format()(value[valueKey()])+" · "+percent(value[key])));panel.append(item);
  }
  const conditions={counties:[selected],weighted:mode==="weighted"};
  const links=element("div",undefined,"archive-chart-links");
  links.append(archiveLink("探索"+selected,"geography",conditions));
  if(category!=="all")links.append(archiveLink("探索"+selected+" · "+catNames[category],"geography",{...conditions,categories:[category]}));
  panel.append(links);
 }
 function drawMap(){
  const ordered=[...areas].sort((a,b)=>(lookup(b)?.[valueKey()]??-1)-(lookup(a)?.[valueKey()]??-1));
  const categoryLabel=catNames[category]||"全部類別";
  const topic=category==="all"?"全臺全部案號":"全臺同類案號";
  const values=areas.map(name=>({name,value:lookup(name)?.[valueKey()]??null}));
  const max=Math.max(...values.map(r=>r.value??0)), formatValue=format();
  const share=r=>r?.national_category_share??r?.national_weighted_share;
  const tip=area=>{const r=lookup(area);return [area,categoryLabel,"完整計數 "+count(r?.full_count),"比例權重 "+weight(r?.weighted_count),
   "占"+topic+" "+percent(share(r)),flags(area)].join("\n");};
  const marker=catColors[cats.findIndex(c=>c.code===category)]||green;
  reportPlot(map,{option:geography?()=>mapOption(geography,view,values,{max,colors:["#eee6d7",marker],format:formatValue,selected,tip:p=>tip(p.name)}):null,
   empty:mapError?"圖資無法載入，請使用縣市選擇器或數值表。":"載入官方界線中…",
   headers:["縣市","完整計數","比例權重","占"+topic,"品質"],rows:ordered.map(a=>{const r=lookup(a);return [a,count(r?.full_count),weight(r?.weighted_count),percent(share(r)),flags(a)];}),
   legend:[[categoryLabel+" · "+activeLabel(),marker],["缺值（0 為有效值）","#bfb8ac"]],
   summary:categoryLabel+" · 色階 0–"+formatValue(max)+" · "+mapViews.find(entry=>entry[0]===view)[1]+" · 已選 "+selected,
   bind:p=>choose(p.name,false)});
  reportPlot(rank,{option:horizontal(ordered,ordered.map(a=>lookup(a)?.[valueKey()]??null),{format:formatValue,selected,tip:p=>tip(p.name)}),
   headers:["名次","縣市",activeLabel()],rows:ordered.map((a,i)=>[i+1,a,formatValue(lookup(a)?.[valueKey()])]),
   legend:[[activeLabel(),blue]],summary:categoryLabel+" · 已選 "+selected,bind:p=>choose(p.name,true)});
  panelContent();
 }
 function drawRegion(){
  reportPlot(region,{option:horizontal(regionNames,regions.rows.map(r=>r[valueKey()]),{format:format(),colors:regionNames.map(()=>green),
   tip:p=>{const r=regions.rows[p.dataIndex];return [r.area,"唯一案數 "+count(r.unique_cases),"完整計數 "+count(r.full_count),"比例權重 "+weight(r.weighted_count)].join("\n");}}),
   headers:["地區","區內唯一案數","縣市完整計數加總","比例權重"],rows:regions.rows.map(r=>[r.area,count(r.unique_cases),count(r.full_count),weight(r.weighted_count)]),
   legend:[[activeLabel(),green]],summary:activeLabel()+(mode==="full"?" · 跨縣市可重複計入":" · 每案跨 n 縣市各分 1/n")});
  const fmt=stack==="share"?percent:format(), shareKey=mode==="full"?"within_area_full_share":"within_area_share";
  const series=cats.map((cat,i)=>({name:cat.name,color:catColors[i],values:regionNames.map(a=>regionCells.get(a+"/"+cat.code)[stack==="share"?shareKey:valueKey()])}));
  reportPlot(composition,{option:seriesPlot(regionNames,series,{stack:true,format:fmt,tip:ps=>{
    const a=ps[0].name;return [a+" · 分母 "+format()(regions.rows.find(r=>r.area===a)[valueKey()]),
      ...cats.map(c=>{const r=regionCells.get(a+"/"+c.code);return c.name+" "+format()(r[valueKey()])+"（"+percent(r[shareKey])+"）";})].join("\n");}}),
   headers:["地區",...labels(cats)],rows:regionNames.map((a,i)=>[a,...series.map(s=>fmt(s.values[i]))]),
   legend:series.map(s=>[s.name,s.color]),summary:activeLabel()+" · "+(stack==="share"?"區內占比":"區內數量")});
 }
 function drawHeat(){
  const label=heatModes.find(x=>x[0]===heat)[1], format=heat==="full_count"?count:heat==="weighted_count"?weight:percent;
  heatFig.box.querySelector(".exhibit-subtitle").textContent="縣市與類型熱力圖 · "+label;
  const data=countyMatrix.rows.map(r=>({value:[cats.findIndex(c=>c.code===r.category_code),areas.indexOf(r.area),r[heat]],row:r}));
  reportPlot(heatFig,{option:heatmap(cats,areas,data,{format,tip:p=>p.data.row.area+" · "+catNames[p.data.row.category_code]+"\n"+label+" "+format(p.value[2])}),
   headers:["縣市",...labels(cats)],rows:areas.map(a=>[a,...cats.map(c=>format(cells.get(a+"/"+c.code)?.[heat]))]),
   legend:[[label,blue]],summary:label,bind:p=>cellEntry(heatFig,p.data.row)});
 }
 function drawLq(){
  const key=mode==="full"?"full_count_lq":"lq";
  const data=lqs.rows.map(r=>({value:[cats.findIndex(c=>c.code===r.category_code),areas.indexOf(r.area),r[key]],row:r}));
  const lqTip=r=>[r.area+" · "+catNames[r.category_code],activeLabel()+" "+format()(r[valueKey()])+" / "+format()(r["area_"+valueKey()]),
   "當地 "+percent(mode==="full"?r.within_area_full_share:r.within_area_share)+" · 全臺 "+percent(mode==="full"?r.national_full_share:r.national_share),
   "LQ "+fmt(r[key]),r.low_total_count||r.low_category_count?"低筆數，請審慎解讀":"—"].join("\n");
  const pieces=[{lt:1,label:"低於 1",color:"#a7bac3"},{gte:1,lte:1,label:"等於 1",color:"#eee3ce"},
    {gt:1,lte:2,label:"1–2，高於 1",color:"#d9ad94"},{gt:2,label:"高於 2",color:red}];
  reportPlot(lqFig,{option:heatmap(cats,areas,data,{tip:p=>lqTip(p.data.row),
   visual:{type:"piecewise",orient:"horizontal",bottom:0,left:"center",pieces,selectedMode:false}}),
   headers:["縣市","類別","LQ","資料品質"],rows:lqs.rows.map(r=>[r.area,catNames[r.category_code],fmt(r[key]),r.low_total_count||r.low_category_count?"低筆數":"—"]),
   legend:pieces.map(p=>[p.label,p.color]),summary:activeLabel()+" · 低筆數在工具提示與資料表標示。",
   bind:p=>cellEntry(lqFig,p.data.row)});
 }
 function cellEntry(frame,row){
  frame.controls.querySelector(".archive-entry")?.remove();
  frame.controls.append(archiveLink("探索"+row.area+" · "+catNames[row.category_code],"geography",
    {counties:[row.area],categories:[row.category_code],weighted:mode==="weighted"}));
 }
 drawMap();drawRegion();drawHeat();drawLq();
 maps().then(result=>{geography=result;drawMap();}).catch(error=>{mapError=error;drawMap();});
}
