
import {advanced,metadata,catColors,groupsColors,blue,red,green,gold,by,labels,countOptions,count,weight,fmt,percent,
 control,select,frame,reportPlot,horizontal,scatter,radar,seriesPlot,element,callout,tooltip,table,analysisDetails} from "./visuals.js";
import {maps,mapViews,countyView,mapOption} from "./visual-maps.js";
import {archiveLink} from "./archive-state.js";

export async function fingerprints(root){
 const [meta,div,cor,assign,profiles,pca,loadings,model,stability,sensitivity,findings]=await Promise.all([metadata(),
  advanced("diversity_stats"),advanced("diversity_correlation"),advanced("clustering_results"),advanced("cluster_profiles"),
  advanced("pca_results"),advanced("pca_loadings"),advanced("clustering_model_selection"),advanced("clustering_stability"),
  advanced("clustering_sensitivity"),advanced("advanced_findings")]);
 const cats=meta.datasets, counties=div.rows.map(r=>r.area), diversity=by(div.rows,"area"), clusters=by(assign.rows,"county");
 const groups=profiles.rows, groupBy=by(groups,"group_id"), countyChoices=counties.map(c=>[c,c]);
 let mode="weighted", low="all_counties", first=counties[0], second="", group=groups[0].group_id, county=first, view="main", geography, mapError;
 const shannon=frame(root,"shannon","Shannon H 類型多樣性指數","diversity_stats.json",
  "Shannon H 同時反映類型數與均衡度。自然對數下五類理論上限 ln(5)。低筆數會放大單筆影響。",{height:650});
 select(shannon.controls,"shannon-mode","多樣性口徑",countOptions,mode,v=>{mode=v;drawDiversity();drawRadar();});
 const pair=element("div",undefined,"two-col visual-pair");root.append(pair);
 const richness=frame(pair,"richness","類型豐富度與 Pielou 均衡度","diversity_stats.json",
  "橫軸為有紀錄的類型數，縱軸為已出現類別的均衡程度。同一點位可由多縣市重疊。Pielou 在類型不足兩類時不適用。");
 const relationship=frame(pair,"diversity-scatter","紀錄總量與多樣性之 Spearman 相關分析","diversity_correlation.json",
  "固定採比例權重，Spearman ρ 表示描述性相關。少量樣本需審慎讀取。");
 select(relationship.controls,"diversity-low","低筆數檢視",[["all_counties","包含低筆數縣市"],["excluding_low_total","排除低筆數縣市"]],low,v=>{low=v;drawRelation();});
 const radarFigure=frame(root,"county-radar","縣市文化指紋","diversity_stats.json、clustering_results.json",
  "五軸共用 0–100%。分母為各縣市同口徑的五類合計。雷達顏色區分比對縣市。",{height:430});
 select(radarFigure.controls,"finger-county","第一縣市",countyChoices,first,v=>{first=v;drawRadar();});
 select(radarFigure.controls,"finger-compare","比較縣市",[["","單一縣市"],...countyChoices],second,v=>{second=v;drawRadar();});
 const radarEntries=element("div",undefined,"archive-chart-links");radarFigure.controls.append(radarEntries);
 const groupBar=control(root);
 const groupInput=select(groupBar,"group-select","探索性群組",groups.map(g=>[g.group_id,g.name]),group,v=>{group=Number(v);drawGroups();});
 const groupCountyInput=select(groupBar,"group-county","定位縣市",countyChoices,county,v=>chooseCounty(v,true));
 const groupPanel=element("aside",undefined,"visual-reading");groupPanel.id="group-profile";groupPanel.setAttribute("aria-live","polite");root.append(groupPanel);
 const mapsPair=element("div",undefined,"two-col visual-pair");root.append(mapsPair);
 const groupMap=frame(mapsPair,"cluster-map","K-means 探索性分群地圖","clustering_results.json、官方縣市 GeoJSON",
  "視窗分開縮放。群組依五類紀錄組成相似性形成，行政區界沿用官方資料。",{height:457});
 const viewInput=select(groupMap.controls,"group-map-view","分群地圖視窗",mapViews,view,v=>{view=v;drawGroups();});
 const groupRadar=frame(mapsPair,"group-radar","群組文化指紋","cluster_profiles.json",
  "等縣市權重平均。雷達與合併同群個案後的比例有不同分母。",{height:420});
 const pcaFigure=frame(root,"pca","PCA 主成分分析","pca_results.json、pca_loadings.json、clustering_results.json",
  "兩軸為五維類型組成的二維投影。群中心使用既有投影位置。",{height:425});
 const diagnostic=analysisDetails(root,"model-diagnostic","進階資料探勘與模型分析 · 指標、PCA 與分群診斷");
 const diagnosticGrid=element("div",undefined,"two-col visual-pair");diagnostic.append(diagnosticGrid);
 const inertia=frame(diagnosticGrid,"inertia","K 值與群內平方距離（肘部圖）","clustering_model_selection.json","較低的 Inertia 代表群內距離較小，需與其他指標合讀。");
 const silhouette=frame(diagnosticGrid,"silhouette","K 值與輪廓係數","clustering_model_selection.json","K=1 的跨群比較不適用。採用 K 同時考量肘部、輪廓、種子穩定度與群規模。");
 const candidates=model.tested.weighted_raw.candidates, chosen=model.selected_model.k;
 for(const [plot,key,label] of [[inertia,"inertia","Inertia"],[silhouette,"silhouette","輪廓係數"]]){
  const sets=[{name:label,type:"line",values:candidates.map(r=>r[key]),color:blue}];
  reportPlot(plot,{option:seriesPlot(candidates.map(r=>String(r.k)),sets,{min:key==="silhouette"?-1:0,
   markYear:{year:String(chosen),label:"採用 K = "+chosen},tip:ps=>ps[0].name+" 群 · "+label+" "+fmt(ps[0].value)}),
   headers:["K",label,"群規模"],rows:candidates.map(r=>[r.k,r[key]===null?"不適用":fmt(r[key]),r.group_sizes.join("、")]),legend:[[label,blue]],
   summary:"原始比例權重占比 · 採用 K = "+chosen});
 }
 const scenario={weighted_scaled:"StandardScaler",full_raw:"完整計數占比",weighted_hellinger:"Hellinger",exclude_low_total:"排除低筆數縣市"};
 const comparisons=sensitivity.comparisons.map(r=>[scenario[r.scenario]||r.scenario,fmt(r.ari),count(r.common_n)]);
 const seeds=stability.seeds.map(r=>["附加種子 "+r.random_state,fmt(r.ari),count(r.common_n)]);
 const leave=stability.leave_one_out.map(r=>["逐一排除 "+r.excluded_county,fmt(r.ari),count(r.common_n)]);
 diagnostic.append(element("h3","分群穩定性與敏感度"),
  element("p","ARI 比較各情境與主要模型在共同縣市上的分組一致性。固定尺度的重跑結果一致，改變尺度時部分縣市的群組會改變。"),
  table(["比較情境","ARI","共同縣市"],[...comparisons,...seeds,...leave]));
 const diversityReading=callout(root,findings.findings,[1,2],shannon.box);
 callout(pair,findings.findings,[4],relationship.box);
 const groupReading=callout(root,findings.findings,[5],mapsPair);
 const countyIntro=element("p","每個地方都有自己的文化指紋。選一個縣市，看看官方紀錄呈現哪些類型特色。","exhibit-lead");
 radarFigure.heading.after(countyIntro);
 const groupIntro=element("h3","尋找文化相似的地方","exhibit-group-title");
 root.prepend(radarFigure.box,groupIntro,groupBar,groupPanel,groupReading,mapsPair);
 diagnostic.prepend(pair,pcaFigure.box);
 callout(diagnostic,findings.findings,[7,8],pcaFigure.box);
 shannon.box.after(diversityReading);
 shannon.heading.after(element("p","這項指標描述官方紀錄中各類型的分布。地方文化的價值與傳承情況需要其他證據。","exhibit-lead"));
 function readCount(row){return mode==="weighted"?weight(row[mode].total):count(row[mode].total);}
 function measures(row){
  const v=row[mode];return ["H "+fmt(v.shannon),"豐富度 "+count(v.richness),"Pielou "+(v.pielou===null?"不適用":fmt(v.pielou)),
    "有效類型 "+fmt(v.effective_types),"總量 "+readCount(row),row.low_total_count?"低筆數":"—"];
 }
 function drawDiversity(){
  const order=[...div.rows].sort((a,b)=>(b[mode].shannon??-1)-(a[mode].shannon??-1));
  const legend=mode==="weighted"?"比例權重":"完整計數";
  reportPlot(shannon,{option:horizontal(order.map(r=>r.area),order.map(r=>r[mode].shannon),{max:Math.log(cats.length),
    colors:order.map(r=>r.low_total_count?gold:blue),tip:p=>[p.name,...measures(order[p.dataIndex])].join("\n")}),
    headers:["縣市","Shannon H","豐富度","Pielou","有效類型數","總量","提醒"],rows:order.map(r=>[r.area,...measures(r)]),
    legend:[["Shannon H",blue],["低筆數",gold]],summary:legend+" · 低筆數縣市保留"});
  const dots=div.rows.filter(r=>r[mode].pielou!==null).map(r=>({name:r.area,value:[r[mode].richness,r[mode].pielou],
    itemStyle:{color:r.low_total_count?gold:blue},symbol:r.low_total_count?"diamond":"circle"}));
  reportPlot(richness,{option:scatter(dots,{x:"類型豐富度",y:"Pielou",tip:p=>[p.name,...measures(diversity.get(p.name))].join("\n")}),
   headers:["縣市","類型數","Pielou","Shannon H"],rows:div.rows.map(r=>[r.area,count(r[mode].richness),
    r[mode].pielou===null?"不適用":fmt(r[mode].pielou),fmt(r[mode].shannon)]),legend:[["一般縣市",blue],["低筆數",gold]],summary:legend});
 }
 function drawRelation(){
  const d=cor[low];
  const dots=d.points.map(r=>({name:r.county,value:[r.weighted_total,r.shannon],symbol:r.low_total_count?"diamond":"circle",
    itemStyle:{color:r.low_total_count?gold:blue}}));
  reportPlot(relationship,{option:scatter(dots,{x:"總比例權重",y:"Shannon H",tip:p=>[p.name,"權重 "+weight(p.value[0]),"H "+fmt(p.value[1]),
   "類型 "+diversity.get(p.name).weighted.richness,diversity.get(p.name).low_total_count?"低筆數":"—"].join("\n")}),
   headers:["縣市","權重","H","類型","低筆數"],rows:d.points.map(r=>[r.county,weight(r.weighted_total),fmt(r.shannon),diversity.get(r.county).weighted.richness,r.low_total_count?"是":"—"]),
   legend:[["一般縣市",blue],["低筆數",gold]],summary:"Spearman ρ "+fmt(d.spearman_rho)+" · "+count(d.n)+" 個縣市"});
 }
 function drawRadar(){
  const selected=[...new Set([first,second].filter(Boolean))];
  radarEntries.replaceChildren(...selected.map(name=>archiveLink("探索"+name,"fingerprints",{counties:[name]})));
  const entries=selected.map(name=>({name,values:diversity.get(name)[mode].shares}));
  const rows=selected.flatMap(name=>{
   const row=diversity.get(name);
   return row.categories.map((c,i)=>[name,cats[i].name,mode==="weighted"?weight(c.weighted_count):count(c.full_count),percent(c[mode+"_share"])]);
  });
  const summary=selected.map(name=>name+" · "+clusters.get(name).group_name+" · "+measures(diversity.get(name)).join(" · ")).join("／");
  reportPlot(radarFigure,{option:radar(cats,entries),headers:["縣市","類型","數量／權重","占當地"],rows,
   legend:entries.map((r,i)=>[r.name,[blue,red][i]]),summary});
 }
 function chooseCounty(name,move){
  if(!clusters.has(name))return;
  county=name;group=clusters.get(name).group_id;groupInput.value=group;groupCountyInput.value=name;
  if(move)viewInput.value=view=countyView(name);
  drawGroups();
 }
 function drawGroups(){
  const selected=groupBy.get(group), legend=groups.map(g=>[g.name,groupsColors[g.group_id-1]]);
  groupPanel.replaceChildren(element("h3",selected.name),element("p",count(selected.size)+" 個縣市 · "+selected.members.join("、")),
    element("p","低筆數縣市 "+count(selected.low_total_counties)+" 個。群組以公開登錄紀錄的組成做探索性比較。"),
    archiveLink("探索此群組的文化資產","fingerprints",{counties:selected.members}));
  const values=assign.rows.map(r=>({name:r.county,value:r.group_id,itemStyle:{areaColor:groupsColors[r.group_id-1],
    opacity:r.group_id===group?1:.55}}));
  const rows=assign.rows.map(r=>[r.county,r.group_name,r.low_total_count?"低筆數":"—"]);
  const tips=name=>{const r=clusters.get(name);return r?.county+"\n"+r?.group_name+"\n"+(r?.low_total_count?"低筆數":"");};
  reportPlot(groupMap,{option:geography?()=>mapOption(geography,view,values,{selected:county,tip:p=>tips(p.name)}):null,
   empty:mapError?"圖資無法載入，請使用縣市選擇器與數值表。":"載入官方界線中…",
   headers:["縣市","探索性群組","品質"],rows,legend,summary:"選取 "+selected.name,bind:p=>chooseCounty(p.name,false)});
  reportPlot(groupRadar,{option:radar(cats,[{name:selected.name,values:selected.equal_county_average,color:groupsColors[group-1]}]),
   headers:["類別","等縣市權重平均","合併個案權重組成"],rows:cats.map((c,i)=>[c.name,percent(selected.equal_county_average[i]),percent(selected.pooled_shares[i])]),
   legend:[[selected.name,groupsColors[group-1]]],summary:"群平均 · "+selected.members.join("、")});
  const data=pca.rows.map(r=>({name:r.county,value:[r.pc1,r.pc2],symbol:clusters.get(r.county).low_total_count?"diamond":"circle",
   symbolSize:r.group_id===group?14:9,itemStyle:{color:groupsColors[r.group_id-1],opacity:r.group_id===group?1:.47}}));
  const option=scatter(data,{x:"PC1 · "+percent(pca.explained_variance_ratio[0]),y:"PC2 · "+percent(pca.explained_variance_ratio[1]),
   tip:p=>[clusters.has(p.name)?tips(p.name):p.name,"PC1 "+fmt(p.value[0])+" · PC2 "+fmt(p.value[1])].join("\n")});
  option.series.push({type:"scatter",symbol:"rect",symbolSize:11,data:pca.centers.map(r=>({name:"群 "+r.group_id+" 中心",value:[r.pc1,r.pc2],
   itemStyle:{color:groupsColors[r.group_id-1],borderColor:"#292b29",borderWidth:1}}))});
  const load=loadings.rows.slice(0,2).map((r,i)=>"PC"+(i+1)+" "+r.coefficients.map((v,j)=>[v,cats[j].name]).sort((a,b)=>Math.abs(b[0])-Math.abs(a[0]))
    .slice(0,2).map(([v,name])=>name+" "+fmt(v)).join("、")).join("；");
  reportPlot(pcaFigure,{option,headers:["縣市／中心","PC1","PC2","群組"],rows:[...pca.rows.map(r=>[r.county,fmt(r.pc1),fmt(r.pc2),groupBy.get(r.group_id).name]),
    ...pca.centers.map(r=>["群中心",fmt(r.pc1),fmt(r.pc2),groupBy.get(r.group_id).name])],legend,
   summary:"前兩軸共 "+percent(pca.cumulative_first_two)+" · 主要負荷 "+load,bind:p=>chooseCounty(p.name,true)});
 }
 drawDiversity();drawRelation();drawRadar();drawGroups();
 maps().then(result=>{geography=result;drawGroups();}).catch(error=>{mapError=error;drawGroups();});
}
