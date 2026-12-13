
import {basic,metadata,catColors,blue,gold,red,count,fmt,percent,sum,choices,control,select,frame,reportPlot,
 horizontal,seriesPlot,scatter,callout,analysisDetails,element} from "./visuals.js";
import {external} from "./utils.js";
import {archiveLink} from "./archive-state.js";

export async function timeline(root){
 const [meta,annual,matrix,quality,cumulative,policy,findings]=await Promise.all([metadata(),basic("yearly_stats"),
  basic("yearly_category_matrix"),basic("date_confidence_stats"),basic("cumulative_records"),basic("policy_timeline"),basic("basic_findings")]);
 const cats=meta.datasets, years=annual.rows.map(r=>r.year);
 const yearLabels=annual.rows.map(r=>String(r.year)+(r.incomplete_year?"＊":""));
 const events=policy.events.filter(e=>e.status==="verified"||e.source_url);
 const event=events.find(row=>row.year===2016), markYear=event?{year:String(event.year),label:"修法背景"}:undefined;
 let category="all",confidence="available",trendMode="count";
 const bar=control(root);
 select(bar,"time-category","年度圖類別",[["all","全部類別"],...choices(cats)],category,v=>{category=v;drawAnnual();});
 select(bar,"time-confidence","日期可信度",[["available","確認與候選日期"],["confirmed","僅確認日期"]],confidence,v=>{confidence=v;drawAnnual();drawTrends();});
 const main=frame(root,"annual","年度登錄及候選年份分布","yearly_stats.json、yearly_category_matrix.json",
  "登錄年份與文化形成時間有別。＊為快照未完整涵蓋的年度，候選日期仍待確認。",{height:420});
 const dateNotice=element("p","全部 "+count(quality.national.total)+" 筆中，確認 "+count(quality.national.confirmed)+
   " 筆、候選 "+count(quality.national.provisional)+" 筆（"+percent(quality.national.provisional/quality.national.total)+
   "）、無合理候選 "+count(quality.national.unknown)+" 筆。","notice");
 main.heading.after(dateNotice);
 let exploreYear="";
 const yearInput=select(main.controls,"explore-year","探索年份",[["","選擇年份"],...years.map(y=>[y,y+" 年"])],"",v=>{
  exploreYear=v?Number(v):"";yearLink();
 });
 const yearEntry=element("span");main.controls.append(yearEntry);
 function yearLink(){
  yearEntry.replaceChildren();
  if(exploreYear)yearEntry.append(archiveLink("探索 "+exploreYear+" 年"+(confidence==="confirmed"?" · 僅確認日期":""),
    "timeline",{from:exploreYear,to:exploreYear,categories:category==="all"?[]:[category],confidence:confidence==="confirmed"?"confirmed":""}));
 }
 const qualityPlot=frame(root,"date-quality","日期資料品質","date_confidence_stats.json","確認日期主要反映人工查核覆蓋程度，無合理候選日期不納入年度圖。");
 const trends=frame(root,"annual-trends","五類年度趨勢","yearly_category_matrix.json",
  "各類占比以該類在當前日期口徑的全部有年份紀錄為分母。可用圖例切換線條。");
 select(trends.controls,"trend-mode","類別序列單位",[["count","紀錄數"],["share","類別內年份分布"]],trendMode,v=>{trendMode=v;drawTrends();});
 const advancedPanel=analysisDetails(root,"timeline-advanced","進階分析 · 累積紀錄與中位年份");
 const curve=frame(advancedPanel,"annual-cumulative","本次公開個案紀錄的累積年份分布","cumulative_records.json",
  "以快照中的有年份紀錄累計，歷年法律效力及有效存量需另查。",{height:355});
 const median=frame(advancedPanel,"annual-median","五類中位分析年","yearly_stats.json 的類別摘要",
  "採已確認和候選日期合併的分析年份。點位僅表示中位數，表格附納入數。");
 const policyBox=element("details");policyBox.append(element("summary","文化資產保存法修法背景"));
 for(const row of events){
  policyBox.append(element("h3",row.name),element("p",row.date+" · "+row.description),external(row.source_url,"查閱已核對的官方來源"));
 }
 policyBox.append(element("p","制度事件提供脈絡，政策因果效果需要額外證據。"));root.append(policyBox);
 callout(root,findings.findings,["year-peak","category-years","confidence-and-cutoff"]);
 const activeRows=()=>category==="all"?annual.rows:matrix.rows.filter(r=>r.category_code===category);
 const conf=[["confirmed","確認日期",blue],["provisional","候選日期",gold],["unknown","無合理候選",red]];
 function drawAnnual(){
  const selected=activeRows();
  const sets=conf.slice(0,confidence==="confirmed"?1:2).map(([key,name,color])=>({name,color,values:selected.map(r=>r[key])}));
  const total=sum(selected.map(r=>confidence==="confirmed"?r.confirmed:r.total));
  reportPlot(main,{option:seriesPlot(yearLabels,sets,{format:count,stack:true,markYear,tip:items=>{
   const r=selected[items[0].dataIndex];return [yearLabels[items[0].dataIndex],"已確認 "+count(r.confirmed),"候選 "+count(r.provisional),
    "納入本圖 "+count(confidence==="confirmed"?r.confirmed:r.total)].join("\n");}}),
   headers:["分析年","確認","候選（來源）","納入本圖"],rows:selected.map((r,i)=>[yearLabels[i],count(r.confirmed),count(r.provisional),count(confidence==="confirmed"?r.confirmed:r.total)]),
   legend:sets.map(s=>[s.name,s.color]),summary:(cats.find(c=>c.code===category)?.name||"全部類別")+" · 納入 "+count(total)+" 筆 · ＊截至 "+meta.snapshot_dates.join("、"),
   bind:p=>{exploreYear=selected[p.dataIndex].year;yearInput.value=exploreYear;yearLink();}});
  yearLink();
 }
 function drawTrends(){
  const format=trendMode==="share"?percent:count;
  const series=cats.map((cat,i)=>{
   const counts=matrix.rows.filter(row=>row.category_code===cat.code).map(row=>confidence==="confirmed"?row.confirmed:row.total);
   const total=sum(counts);return {name:cat.name,type:"line",color:catColors[i],values:counts.map(v=>trendMode==="share"?(total?v/total:null):v),total};
  });
  const option=seriesPlot(yearLabels,series,{format,markYear});
  option.legend={show:true,type:"scroll",top:0};option.grid.top=44;
  reportPlot(trends,{option,
   headers:["年份",...series.map(r=>r.name+"（n="+r.total+"）")],rows:yearLabels.map((y,i)=>[y,...series.map(s=>format(s.values[i]))]),
   legend:series.map(s=>[s.name,s.color]),summary:confidence==="confirmed"?"僅確認日期":"已確認及候選合併"});
 }
 const totals=conf.map(([key])=>quality.national[key]);
 reportPlot(qualityPlot,{option:horizontal(conf.map(r=>r[1]),totals,{format:count,colors:conf.map(r=>r[2])}),
  headers:["日期可信度","筆數","占全部"],rows:conf.map(([key,label],i)=>[label,count(totals[i]),percent(totals[i]/quality.national.total)]),
  legend:conf.map(r=>[r[1],r[2]])});
 const curveSeries=[{name:"累積合計",type:"line",color:greenColor(),values:cumulative.rows.map(r=>r.total)},
  {name:"累積確認",type:"line",color:blue,values:cumulative.rows.map(r=>r.confirmed)}];
 reportPlot(curve,{option:seriesPlot(yearLabels,curveSeries,{format:count,markYear}),headers:["年份","確認","候選","累積合計"],
  rows:cumulative.rows.map((r,i)=>[yearLabels[i],count(r.confirmed),count(r.provisional),count(r.total)]),
  legend:curveSeries.map(s=>[s.name,s.color]),summary:"全部類別 · 使用全部可用日期"});
 const meds=annual.summary.category_year_summary;
 reportPlot(median,{option:{grid:{left:132,right:22,top:12,bottom:42},
  xAxis:{type:"value",min:Math.min(...years),max:Math.max(...years),axisLabel:{formatter:value=>String(value)}},
  yAxis:{type:"category",data:cats.map(c=>c.name),inverse:true,axisLabel:{fontSize:10}},
  tooltip:{confine:true,renderMode:"richText",formatter:p=>cats[p.value[1]].name+"\n中位年 "+fmt(p.value[0])+" · "+count(meds[p.value[1]].dated_count)+" 筆"},
  series:[{type:"scatter",symbolSize:13,data:meds.map((r,i)=>({value:[r.median_year,i],itemStyle:{color:catColors[i]}}))}]},
  headers:["類別","中位分析年","納入紀錄"],rows:meds.map((r,i)=>[cats[i].name,fmt(r.median_year),count(r.dated_count)]),
  legend:[["中位分析年",blue]],summary:"全部可用日期 · 各類分開計算"});
 drawAnnual();drawTrends();
}
function greenColor(){return "#587567";}
