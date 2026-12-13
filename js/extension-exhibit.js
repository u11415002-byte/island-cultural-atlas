import {$,element,external} from "./utils.js";
import {get,number,date} from "./data-service.js";
import {select} from "./visuals.js";
import {createWordCloud,spiralCenters} from "./word-cloud.js";
import {hashFor,tokens,normalize} from "./archive-state.js";

const prefix="extension/";
const read=name=>get(prefix+name+".json");
const bData=()=>read("two_perspectives");
const aData=()=>read("beyond_the_register");
const pct=n=>number(n,"percent");
const hosts=["data.gov.tw","tcmb.culture.tw","cmsdb.culture.tw","hch.hakka.gov.tw",
 "content.yunlin.gov.tw","www.yunlin.gov.tw","ws.yunlin.gov.tw","www.taichung.gov.tw","www.tchac.taichung.gov.tw"];
const countyUnknown="unknown";
const stepLabels=[
 ["raw_tabular_rows","外部原始素材"],["unique_tabular_rows","跨來源 ID 去重後"],["tabular_valid","有效描述"],["tabular_relevant","具初步文化相關性"]
];

function link(hash,label){
 const a=element("a",label,"text-link");a.href=hash;return a;
}

function cloudFigure(parent,title,id,onSelect,options={}){
 const frame=element("figure",undefined,"extension-cloud-box chart-box");
 const heading=element("h3",title), n=element("p",undefined,"muted");
 const host=element("div",undefined,"word-cloud");
 host.id=id;
 host.setAttribute("role","group");
 host.setAttribute("aria-label",title+"詞彙");
 const layout=element("p",undefined,"muted"), chosen=element("p",undefined,"state");
 chosen.setAttribute("aria-live","polite");
 const details=element("details"), table=element("div",undefined,"table-wrap");
 details.append(element("summary","查看詞彙數值"),table);
 frame.append(heading,n,host,layout,chosen,details);
 parent.append(frame);
 const view=createWordCloud(host,layout,chosen,details,table,onSelect,options);
 return {
  select:view.select,
  show(rows,total,limit,active){
   n.textContent=number(total)+" 份有效文件";
   view.render(rows.slice(0,limit).map(r=>({term:r.term,term_frequency:r.tf,document_frequency:r.df,
       document_prevalence:r.df_share})),total,limit,active);
  }
 };
}

function showKeywords(root,values,counts){
 const columns=[["official","官方名錄較突出"],["common","兩側共同"],["external","外部語料較突出"]];
 root.replaceChildren(...columns.map(([key,title])=>{
  const col=element("div",undefined,"extension-keywords");
  const list=element("ul",undefined,"extension-chips");
  for(const row of values[key]){
   const chip=element("li",row.term);
   chip.title="官方 "+row.official.df+"／"+counts.official.documents+" · 外部 "+row.external.df+"／"+counts.external.documents;
   list.append(chip);
  }
  col.append(element("h4",title),list);return col;
 }));
}

function wordEvidence(row,b,variant){
 return "「"+row.word+"」在官方 "+row.official+"／"+variant.counts.official.documents+
   " 份文件、外部 "+row[variant===b.variants.all?"full":"reduced"]+"／"+variant.counts.external.documents+" 份出現。";
}

export async function perspectives(root){
 const b=await bData();
 let scope="all",top=b.default_top,leftActive="",rightActive="";
 const controls=element("div",undefined,"filters extension-controls");
 const info=element("p",undefined,"notice");
 info.setAttribute("aria-live","polite");
 const grid=element("div",undefined,"extension-cloud-pair");
 const fixed={
  scales:[1],
  centers:spiralCenters,
  fontSizes(rows){
   const narrow=matchMedia("(max-width:520px)").matches;
   const [lo,hi]=narrow?[12,50]:[15,68];
   return rows.map(row=>lo+(row.document_prevalence/b.domain[1])**2.25*(hi-lo));
  }
 };
 const left=cloudFigure(grid,"官方民俗歷史沿革","perspectives-official",term=>{leftActive=term;},fixed);
 const right=cloudFigure(grid,"外部民俗實踐描述","perspectives-external",term=>{rightActive=term;},fixed);
 const words=element("div",undefined,"extension-three");
 const reading=element("ul",undefined,"extension-observations");
 const report=element("div",undefined,"extension-block");
 report.append(element("h3","這批語料怎麼說？"),reading,
  element("p","官方歷史沿革與外部活動、實踐及場域描述有不同用途。此處的比較範圍限於民俗與宗教。","muted"));
 select(controls,"perspectives-scope","外部語料",[
   ["all","全部外部民俗語料"],["without_lienchiang","排除"+b.excluded_provider]],scope,value=>{
    scope=value;rightActive="";update(false);
 });
 select(controls,"perspectives-top","每側詞數",b.top_n.map(n=>[String(n),"Top "+n]),String(top),value=>{
  top=+value;update(true);
 });
 const keywords=element("div",undefined,"extension-block");
 keywords.append(element("h3","共同與特色詞彙"),words);
 root.replaceChildren(element("p","跨資料庫詞彙比較 · 民俗與宗教","exhibit-subtitle"),controls,info,grid,
  element("p","兩側與兩種語料模式共用字級尺度。字級依文件出現比例，數值表列出分母及詞頻。","muted"),
  keywords,report);
 function update(refreshLeft){
  const variant=b.variants[scope], all=b.variants.all.counts.external.documents;
  grid.dataset.top=String(top);
  if(refreshLeft)left.show(b.official,variant.counts.official.documents,top,leftActive);
  right.show(variant.external,variant.counts.external.documents,top,rightActive);
  info.textContent="外部語料原有 "+all+" 份，其中 "+b.concentration+" 份由"+b.excluded_provider+
   "供稿。本次顯示 "+variant.counts.external.documents+" 份。官方端固定 "+variant.counts.official.documents+" 份。";
  showKeywords(words,variant.keywords,variant.counts);
  const tracked=new Map(b.tracked_terms.map(r=>[r.word,r]));
  const compareWords=["活動","農曆","時期"].filter(w=>tracked.has(w)).map(w=>{
   const row=tracked.get(w);
   const officialRate=row.official/variant.counts.official.documents;
   const externalRate=row[scope==="all"?"full":"reduced"]/variant.counts.external.documents;
   return wordEvidence(row,b,variant)+(w==="時期"&&officialRate>externalRate?" 官方歷史沿革中比例較高。":"");
  });
  const signal=b.variants.all.keywords.external[0].term;
  const source=tracked.get(signal);
  reading.replaceChildren(...[
   ...compareWords,
   wordEvidence(source,b,variant)+" 移除主要供稿機關後共有 "+source.reduced+" 份。這項差異會隨來源組成改變。"
  ].map(text=>element("li",text)));
 }
 update(true);
}

function cardFor(card,labels,categories){
 const item=element("article",undefined,"case-card extension-card");
 item.dataset.externalId=card.id;
 const identity=element("p",categories.get(card.category)+" · "+(card.counties.join("、")||"地區待確認"),"eyebrow");
 const status=element("p",card.status_label,"extension-status");
 status.dataset.status=card.status;
 item.append(identity,element("h3",card.title),element("p",card.summary),status,element("p",card.reason,"muted"));
 const source=external(card.source_url,"原始資料 · "+card.provider,hosts);
 source.className="text-link";
 item.append(source);
 if(card.related_official_ids.length){
  const list=element("ul",undefined,"extension-official");
  card.related_official_ids.forEach(id=>{
   const li=element("li");
   li.append(link(hashFor({caseId:id,source:"beyond"}),"官方個案 · "+(labels[id]||id)));list.append(li);
  });
  item.append(list);
 }
 if(card.dated_evidence?.length){
  const details=element("details"), list=element("ul");
  details.append(element("summary","日期與行政證據"));
  for(const evidence of card.dated_evidence){
   const stamp=evidence.kind==="scheduled_agenda"?"預定 "+date(evidence.date)+"（公告 "+date(evidence.notice_date)+"）":
    evidence.date?date(evidence.date):evidence.notice_date?"消息發佈 "+date(evidence.notice_date):"資料日期待確認";
   const row=element("li");
   row.append(element("strong",stamp),element("p",evidence.note),external(evidence.url,"查閱證據",hosts));
   list.append(row);
  }
  details.append(list);item.append(details);
 }
 return item;
}

function flowDiagram(data){
 const box=element("div",undefined,"extension-block");
 const flow=element("ol",undefined,"extension-flow");
 for(const [key,label] of stepLabels){
  const li=element("li");li.append(element("span",label),element("strong",number(data.flow[key])));flow.append(li);
 }
 const total=data.counts.reduce((n,row)=>n+row.count,0);
 const note=element("aside",undefined,"notice");
 note.append(element("strong","比對另加入地方行政與調查證據"),
  element("p",number(data.flow.unique_tabular_rows)+" 筆去重外部素材加上 "+number(data.flow.local_evidence)+
   " 筆地方證據紀錄，共 "+number(total)+" 筆。其中 "+number(data.flow.compared_rows)+
   " 筆具可判讀的比對線索。這個範圍也包含同名直查與行政資料，與上方的相關性篩選口徑不同。"));
 box.append(element("h3","從公開素材到可查核紀錄"),flow,note);
 return box;
}

export async function beyond(root){
 const data=await aData();
 const categories=new Map(data.filters.categories.map(r=>[r.code,r.name]));
 const counts=element("dl",undefined,"extension-status-grid");
 for(const row of data.counts){
  const stat=element("div");stat.dataset.matchStatus=row.status;
  stat.append(element("dt",row.label),element("dd",number(row.count)));counts.append(stat);
 }
 const limits=element("p","計數單位是素材及地方證據紀錄。只有資訊充足的材料才有可判讀結果。比對以 "+
   data.official_snapshot_dates.map(date).join("、")+" 的 "+number(data.snapshot_case_count)+
   " 筆官方案號快照為限，現行登錄狀態仍須依主管機關確認。","muted");
 const corpus=data.extended_cloud;
 const cloudRoot=element("div",undefined,"extension-block");
 cloudRoot.append(element("h3","代表性候選的詞彙"),
  element("p","由 "+number(corpus.documents)+" 份尚無明確對應且已公開的卡片描述形成。全區共有 "+
   number(data.cards.length)+" 張卡片，點詞只查看與該詞關聯的公開卡片。"));
 let term="",state="",theme="",county="";
 const cloud=cloudFigure(cloudRoot,"選詞查看相關探索卡片","beyond-words",value=>{term=value;render();});
 const results=element("div",undefined,"extension-block");
 const filters=element("div",undefined,"filters extension-controls");
 const label=element("label","搜尋文化紀錄");label.htmlFor="beyond-search";
 const search=element("input");search.id="beyond-search";search.type="search";search.placeholder="輸入名稱或簡介中的詞";
 label.append(search);filters.append(label);
 select(filters,"beyond-status","比對狀態",[["","全部狀態"],...data.counts.map(r=>[r.status,r.label])],"",v=>{state=v;render();});
 select(filters,"beyond-category","文化主題",[["","全部主題"],...categories],"",v=>{theme=v;render();});
 select(filters,"beyond-county","地區",[["","全部地區"],...data.filters.counties.map(c=>[c,c]),
   [countyUnknown,"地區待確認"]],"",v=>{county=v;render();});
 const active=element("p",undefined,"notice");active.setAttribute("aria-live","polite");
 const clear=element("button","清除詞彙篩選");clear.type="button";clear.addEventListener("click",()=>{term="";cloud.select("");render();});
 const controls=element("div",undefined,"extension-filter-note");controls.append(active,clear);
 const go=link("#beyond-cards","前往公開卡片篩選 →");cloudRoot.append(go);
 const list=element("div",undefined,"archive-grid extension-cards");
 results.id="beyond-cards";results.append(element("h3","名錄之外的文化探索館"),filters,controls,list);
 root.replaceChildren(flowDiagram(data),element("h3","四種比對狀態"),counts,limits,cloudRoot,results);
 search.addEventListener("input",render);
 cloud.show(corpus.words,corpus.documents,corpus.words.length,"");
 render();
 function render(){
  const allowed=term?new Set(corpus.index[term]??[]):null;
  const query=tokens(search.value);
  const filtered=data.cards.filter(card=>
     (!allowed||allowed.has(card.id))&&(!state||card.status===state)&&(!theme||card.category===theme)&&
     (!county||(county===countyUnknown?!card.counties.length:card.counties.includes(county)))&&
     query.every(key=>normalize([card.title,card.summary,card.status_label,...card.keywords,...card.counties].join(" ")).includes(key)));
  active.textContent=(term?"「"+term+"」連到 "+number(allowed.size)+" 張公開卡片。":"有 "+number(data.cards.length)+" 張公開卡片。")+
   " 目前符合條件 "+number(filtered.length)+" 張。";
  clear.disabled=!term;
  list.replaceChildren(...(filtered.length?filtered.map(card=>cardFor(card,data.official_case_labels,categories)):
   [element("p","沒有符合目前條件的公開卡片。可清除詞彙或調整篩選。","notice")]));
 }
}

export async function extensionOverview(root){
 const [a,b]=await Promise.all([aData(),bData()]);
 const n=b.variants.all.counts;
 root.replaceChildren(element("h3","從官方名錄延伸至地方紀錄"),
  element("p","原研究以 "+number(a.snapshot_case_count)+" 筆官方案號為準。延伸研究蒐集 "+
    number(a.flow.raw_tabular_rows)+" 列外部原始素材，其中民俗文字比較實際採用官方 "+
    number(n.official.documents)+" 份和外部 "+number(n.external.documents)+" 份。"),
  link("#perspectives","比較兩種文化敘事 →"),link("#beyond","探索名錄之外 →"));
}

export async function extensionFindings(root){
 const [a,b]=await Promise.all([aData(),bData()]);
 const first=element("article",undefined,"research-finding");
 first.append(element("h3","同樣談民俗，來源會影響用詞"),
  element("p","官方歷史沿革與外部實踐描述都常談活動、農曆與儀式。外部 "+
    b.concentration+" 份由"+b.excluded_provider+"供稿，排除後部分特色詞的差異會縮小。"),
  link("#perspectives","前往兩種文化敘事 →"));
 const second=element("article",undefined,"research-finding");
 second.append(element("h3","從整體名錄回到可查核的地方素材"),
  element("p","這次比對有 "+a.flow.compared_rows+" 筆具可判讀線索。外部素材的記錄範圍可能只涵蓋一場活動或一座宮廟，與官方案號的範圍不同。"),
  link("#beyond","前往名錄之外 →"));
 root.replaceChildren(first,second);
}

export async function extensionSources(root){
 const manifest=await read("manifest");
 root.replaceChildren(...manifest.sources.map(source=>{
  const li=element("li"), strong=element("strong");
  strong.append(external(source.url,source.title,hosts));
  li.append(strong,element("p",source.provider+" · "+number(source.count)+" "+source.unit),
   element("p","下載日 "+source.dates.map(date).join("、")+" · "+source.license,"muted"));
  return li;
 }));
}
