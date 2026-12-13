
import {basic,metadata,catColors,blue,green,red,count,percent,control,select,frame,reportPlot,
 horizontal,seriesPlot,tooltip,sum,callout,element} from "./visuals.js";
import {archiveLink} from "./archive-state.js";

export async function categories(root){
 const [meta,stats,levels,matrix,findings]=await Promise.all([metadata(),basic("category_stats"),basic("level_stats"),basic("category_level_matrix"),basic("basic_findings")]);
 const cats=meta.datasets, names=cats.map(c=>c.name), colors=Object.fromEntries(names.map((name,i)=>[name,catColors[i]]));
 const records=stats.rows, total=stats.national_total, bar=control(root);
 let featured="",view="pie",mode="count";
 const main=frame(root,"category","五類文化資產比例","category_stats.json","分母為全臺唯一官方案號。選取類別只改變描邊與焦點資訊。",{height:385});
 const index=element("ul",undefined,"exhibit-classification");
 cats.forEach((cat,i)=>{
  const item=element("li",undefined,"cat-"+cat.code),icon=element("img");
  icon.src=new URL("../assets/icons/"+cat.code+".svg",import.meta.url);
  icon.alt="";icon.width=32;icon.height=32;
  item.style.setProperty("--accent",catColors[i]);
  item.append(icon,element("span",cat.name));index.append(item);
 });
 root.insertBefore(index,bar);
 const major=records.filter(r=>["folk_customs","crafts"].includes(r.category_code));
 root.insertBefore(element("p","民俗與傳統工藝合計占本次名錄 "+percent(sum(major.map(r=>r.national_share)))+"。","notice"),bar);
 select(bar,"category-view","圖表檢視",[["pie","圓環圖"],["bar","水平長條"],["tree","矩形面積圖"]],view,value=>{view=value;render();});
 const highlight=select(bar,"category-highlight","突出類別",[["","全部類別"],...names.map(n=>[n,n])],"",value=>{featured=value;render();});
 const archiveEntry=document.createElement("span");bar.append(archiveEntry);
 const level=frame(root,"category-level","中央與地方登錄級別","category_level_matrix.json、level_stats.json",
  "百分比以各類別案號數為分母。登錄級別是行政分工，文化重要程度須另有證據。");
 select(level.controls,"level-mode","級別顯示",[["count","絕對數量"],["percent","類別內占比"]],mode,value=>{mode=value;renderLevels();});
 let selectedLevel="",levelCategory="";
 const knownLevels=levels.rows.filter(r=>r.level_code==="central"||r.level_code==="local");
 const levelInput=select(level.controls,"level-explore","探索級別",[["","選擇級別"],...knownLevels.map(r=>[r.level,r.level])],"",value=>{
  selectedLevel=value;levelCategory="";showLevelLink();
 });
 const levelEntry=document.createElement("span");level.controls.append(levelEntry);
 function showLevelLink(){
  levelEntry.replaceChildren();
  if(selectedLevel)levelEntry.append(archiveLink("探索"+selectedLevel+(levelCategory?" · "+cats.find(c=>c.code===levelCategory).name:""),
    "diversity",{level:selectedLevel,categories:levelCategory?[levelCategory]:[]}));
 }
 callout(root,findings.findings,["registration-level"],level.box);
 const viewNames={pie:"圓環圖 · 類型比例",bar:"水平長條圖 · 官方案號數",tree:"矩形樹圖 · 官方案號數"};
 main.heading.textContent="名錄收錄了哪些文化類型？";
 const viewLabel=element("p",undefined,"exhibit-subtitle");
 main.heading.after(viewLabel);
 function tip(row){return row.category+"\n"+count(row.record_count)+" 筆 · 全臺 "+percent(row.national_share);}
 function render(){
  viewLabel.textContent=viewNames[view];
  const sorted=[...records].sort((a,b)=>b.record_count-a.record_count);
  const data=records.map(row=>({name:row.category,value:row.record_count,itemStyle:{color:colors[row.category],
   borderColor:row.category===featured?"#292b29":"#f5f0e6",borderWidth:row.category===featured?4:2}}));
  const chosen=records.find(row=>row.category===featured);
  archiveEntry.replaceChildren(...(chosen?[archiveLink("探索"+chosen.category,"diversity",{categories:[chosen.category_code]})]:[]));
  const tool=tooltip(p=>{const row=records.find(row=>row.category===p.name);return row?tip(row):"";});
  const option=view==="pie"?{tooltip:tool,graphic:{type:"text",left:"center",top:"middle",
   style:{text:count(total)+"\n全部官方案號",textAlign:"center",font:"600 19px Microsoft JhengHei",fill:blue,lineHeight:27}},
   series:[{type:"pie",radius:["51%","77%"],label:{show:false},selectedMode:false,data}]}:view==="tree"?
    {tooltip:tool,series:[{type:"treemap",roam:false,nodeClick:false,breadcrumb:{show:false},data,
       label:{show:true,fontSize:11,color:"#fff",textBorderColor:"#292b29",textBorderWidth:2}}]}:
    horizontal(sorted.map(r=>r.category),sorted.map(r=>r.record_count),{colors:sorted.map(r=>colors[r.category]),format:count,
     selected:featured,tip:p=>tip(sorted[p.dataIndex])});
  reportPlot(main,{option,rows:sorted.map(r=>[r.category,count(r.record_count),percent(r.national_share)]),
   headers:["文化類別","紀錄數","全臺占比"],legend:names.map(n=>[n,colors[n]]),
   summary:chosen?"已選取 "+tip(chosen).replace("\n"," · "):"全部 "+count(total)+" 筆官方個案。",
   bind:p=>{if(names.includes(p.name)){featured=p.name;highlight.value=featured;render();}}});
 }
 function renderLevels(){
  const series=levels.rows.map((row,i)=>({name:row.level,color:[blue,green,red][i],values:cats.map(cat=>{
   const cell=matrix.rows.find(r=>r.category_code===cat.code&&r.level_code===row.level_code);
   return cell?.[mode==="count"?"record_count":"share_within_category"]??null;
  })}));
  const values=cats.map(cat=>levels.rows.map(row=>matrix.rows.find(r=>r.category_code===cat.code&&r.level_code===row.level_code)));
  const valueText=r=>r?count(r.record_count)+" 筆（"+percent(r.share_within_category)+"）":"—";
  reportPlot(level,{option:seriesPlot(names,series,{stack:true,format:mode==="count"?count:percent,tip:items=>{
    const i=items[0].dataIndex;return [names[i],"類別總數 "+count(sum(values[i].map(r=>r?.record_count??0))),
    ...levels.rows.map((r,j)=>r.level+" "+valueText(values[i][j]))].join("\n");}}),
   headers:["類別",...levels.rows.map(r=>r.level),"類別總數"],rows:values.map((rs,i)=>[names[i],...rs.map(valueText),count(sum(rs.map(r=>r?.record_count??0)))]),
   legend:series.map(s=>[s.name,s.color]),summary:mode==="count"?"絕對數量（筆）":"類別內占比",
   bind:p=>{
    if(!knownLevels.some(r=>r.level===p.seriesName))return;
    selectedLevel=p.seriesName;levelCategory=cats[p.dataIndex].code;levelInput.value=selectedLevel;showLevelLink();
   }});
 }
 render();renderLevels();
}
