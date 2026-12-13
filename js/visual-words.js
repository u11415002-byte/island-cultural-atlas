
import {advanced,metadata,catColors,blue,green,gold,count,fmt,percent,choices,control,select,button,frame,
 reportPlot,horizontal,tooltip,element,callout,analysisDetails} from "./visuals.js";
import {archiveLink} from "./archive-state.js";
import {createWordCloud} from "./word-cloud.js";

export async function words(root){
 const [meta,aggregate,df,byCategory,quality,keywords,network,findings]=await Promise.all([metadata(),advanced("word_frequency"),
  advanced("document_frequency"),advanced("category_word_frequency"),advanced("text_quality"),advanced("tfidf_keywords"),
  advanced("cooccurrence_network"),advanced("advanced_findings")]);
 const cats=meta.datasets, scopes=[["all","全部類別"],...choices(cats)];
 let type="history",category="all",version="base",top=30,selectedTerm="",selectedNode="",edgeMetric="count";
 const bar=control(root);
 const typeInput=select(bar,"text-type","文本",[["history","歷史沿革"],["registration_reason","登錄理由"],["criteria","審查基準"]],type,v=>{type=v;update(true);});
 const catInput=select(bar,"text-category","文化類別",scopes,category,v=>{category=v;update(true);});
 const versionInput=select(bar,"text-version","文字處理版本",[["base","基礎版"],["admin","行政詞過濾版"]],version,v=>{version=v;update(true);});
 const topInput=select(bar,"text-top","顯示詞數",[[10,"Top 10"],[20,"Top 20"],[30,"Top 30"],[50,"Top 50"]],top,v=>{top=Number(v);update(false);});
 const archiveEntry=element("div",undefined,"archive-chart-links");bar.append(archiveEntry);
 button(bar,"重設文本",()=>{typeInput.value=type="history";catInput.value=category="all";versionInput.value=version="base";
   topInput.value=top=30;update(true);});
 const corpus=element("div",undefined,"metric-row visual-quality");corpus.id="text-quality";root.append(corpus);
 const caution=element("p",undefined,"notice");caution.setAttribute("role","status");root.append(caution);
 const cloud=element("figure",undefined,"chart-box visual-box");cloud.dataset.chart="word-cloud";
 const cloudTerms=element("div",undefined,"word-cloud"), cloudText=element("p",undefined,"state");
 cloudTerms.setAttribute("role","group");cloudTerms.setAttribute("aria-label","依詞頻排列的詞彙");
 const cloudStatus=element("p",undefined,"muted");cloudStatus.setAttribute("role","status");
 cloudText.setAttribute("aria-live","polite");
 const cloudDetails=element("details"), cloudTable=element("div",undefined,"table-wrap");
 cloudDetails.append(element("summary","查看文字雲數值"),cloudTable);
 cloud.append(element("h3","詞頻文字雲"),element("p","文字大小依目前所選語料中的詞彙出現次數調整。"),
  element("p","字級反映目前所選語料內的相對詞頻，不宜直接比較不同語料中文字的絕對大小。","muted"),
  cloudTerms,cloudStatus,cloudText,cloudDetails,element("figcaption","來源：word_frequency.json、category_word_frequency.json。文件比例以當前有效文件為分母。顏色供閱讀辨識。"));root.append(cloud);
 const cloudLayout=createWordCloud(cloudTerms,cloudStatus,cloudText,cloudDetails,cloudTable,term=>{selectedTerm=term;});
 const extra=analysisDetails(root,"words-advanced","進階分析 · 詞頻、文件出現比例與 TF-IDF");
 const plots=element("div",undefined,"two-col visual-pair");extra.append(plots);
 const frequency=frame(plots,"word-frequency","詞頻排行","word_frequency.json、category_word_frequency.json","一次出現計一次，分母參考當前有效文件。",{height:475});
 const presence=frame(plots,"word-prevalence","文件出現比例","document_frequency.json、category_word_frequency.json",
  "DF ÷ 所選範圍的有效文件。個別類別在已匯出的詞彙清單內按 DF 排序。",{height:475});
 const tf=frame(extra,"tfidf","TF-IDF 關鍵詞排行","tfidf_keywords.json","同一文本內使用共同 IDF，類別平均保留零值。分數描述相對區辨性。",{height:420});
 const comparison=element("section",undefined,"visual-reading");comparison.id="keyword-comparison";
 comparison.append(element("h3","五類代表關鍵詞比較"));extra.append(comparison);
 const graph=frame(root,"word-network","文件共現網絡","cooccurrence_network.json",
  "節點大小依文件頻率。圓周位置供排版；連線表示同文件共同出現，因果或同義關係需其他證據。",{height:460});
 select(graph.controls,"network-weight","網絡線寬",[["count","共現文件數"],["jaccard","Jaccard"]],edgeMetric,v=>{edgeMetric=v;drawNetwork();});
 const nodeSelect=select(graph.controls,"network-node","突出詞彙",[["","全部詞彙"]],"",v=>{selectedNode=v;drawNetwork();});
 button(graph.controls,"重設網絡視圖",()=>{selectedNode="";nodeSelect.value="";drawNetwork();});
 const methods=element("details");methods.append(element("summary","文字分析方法"),
  element("p","先以 jieba 繁體詞典斷詞，增加文化專名與族語詞彙，再去掉一般停用詞。行政詞過濾版針對登錄理由、審查基準移除行政制式詞。"),
  element("p","詞頻是詞的出現次數，文件頻率是包含該詞的文件數。TF-IDF 降低各文件普遍詞的權重，協助辨識有區辨性的詞。"),
  element("p","共現以同一份文件計一次。Jaccard 為兩詞同時出現的文件數，除以至少含其中一詞的文件數。"));root.append(methods);
 callout(root,findings.findings,[9],cloud);
 callout(extra,findings.findings,[10],tf.box);
 root.insertBefore(graph.box,extra);
 callout(root,findings.findings,[11,12],graph.box);

 function current(){return category==="all"?aggregate.corpora[type][version]:byCategory.corpora[type][category][version];}
 function info(row,n){return [row.term,count(row.term_frequency)+" 次 · "+count(row.document_frequency)+" / "+count(n)+" 份",percent(row.document_prevalence)].join("\n");}
 function getN(n){return Math.min(n,top);}
 function update(clear){
  if(clear){selectedTerm="";selectedNode="";}
  archiveEntry.replaceChildren(...(category==="all"?[]:[archiveLink("依類別探索 · "+cats.find(c=>c.code===category).name,
    "words",{categories:[category]})]));
  const block=current(), n=block.effective_documents;
  const data=block.terms.slice(0,getN(block.terms.length));
  const qualityRow=quality.corpora[type].groups.find(r=>r.category_code===category);
  corpus.replaceChildren(...[["原始文件",qualityRow.original_documents],["有效文件",n],["缺失",qualityRow.missing_documents],
   ["缺文註記",qualityRow.placeholder_documents],["參與完全重複",qualityRow.exact_duplicate_documents]].map(([label,value])=>{
    const node=element("div");node.append(element("strong",count(value)),element("span",label));return node;}));
  caution.textContent=type==="criteria"?"審查基準含大量重複全文及行政制式語句。跨文本比較需分開解讀。":
   n<10?"有效文件少，單筆紀錄可能明顯改變排行。":"";
  if(!data.some(row=>row.term===selectedTerm))selectedTerm="";
  cloudLayout.render(data,n,top,selectedTerm);
  cloud.dataset.ready="true";
  const list=category==="all"?df.corpora[type][version].terms:[...block.terms].sort((a,b)=>b.document_frequency-a.document_frequency||b.term_frequency-a.term_frequency||a.term.localeCompare(b.term,"zh-Hant"));
  for(const [figure,terms,key,format] of [[frequency,data,"term_frequency",count],[presence,list.slice(0,getN(list.length)),"document_prevalence",percent]]){
   figure.host.style.setProperty("--plot-height",Math.max(340,terms.length*26+55)+"px");
   reportPlot(figure,{option:horizontal(terms.map(r=>r.term),terms.map(r=>r[key]),{format,tip:p=>info(terms[p.dataIndex],n)}),
    headers:["詞彙","詞頻","包含文件數","有效文件數","文件比例"],
    rows:terms.map(r=>[r.term,count(r.term_frequency),count(r.document_frequency),count(n),percent(r.document_prevalence)]),
    legend:[[key==="term_frequency"?"出現次數":"文件比例",blue]],summary:"有效文件 "+count(n)+" · 顯示 "+terms.length+" 詞"});
  }
  drawKeywords();drawNetwork();
 }
 function drawKeywords(){
  const data=keywords.corpora[type].categories, existing=comparison.querySelector("div");
  if(existing)existing.remove();
  const groups=element("div",undefined,"keyword-grid");comparison.append(groups);
  groups.append(...cats.map((cat,i)=>{
   const block=data[cat.code], words=block.keywords, first=words[0]?.category_mean_tfidf;
   const tied=words.filter(r=>r.category_mean_tfidf===first);
   const shown=words.slice(0,Math.max(3,tied.length));
   const box=element("article");
   box.style.borderTopColor=catColors[i];
   box.append(element("h4",cat.name),element("p","有效文件 "+count(block.effective_documents)+" 份"+(block.effective_documents<10?" · 低筆數":"")),
    element("p",shown.map(r=>r.term+" "+fmt(r.category_mean_tfidf)).join("、")),
    ...(tied.length>1?[element("p","並列首位："+tied.map(r=>r.term).join("、"),"muted")]:[]));return box;
  }));
  const selected=data[category], list=selected?.keywords?.slice(0,top)||[];
  if(!selected||version==="admin"){
   reportPlot(tf,{headers:["類別","有效文件","並列首詞（基礎版）"],
    rows:cats.map(cat=>{const b=data[cat.code], first=b.keywords[0]?.category_mean_tfidf;
      return [cat.name,count(b.effective_documents),b.keywords.filter(r=>r.category_mean_tfidf===first).map(r=>r.term).join("、")];}),
    empty:version==="admin"?"行政詞過濾版沒有公開的逐詞 TF-IDF 分數。下方比較區及數值表使用基礎版。":"整體語料提供下方五類比較。選擇單一類別可閱覽專屬排行。"});
   tf.details.open=true;return;
  }
  reportPlot(tf,{option:horizontal(list.map(r=>r.term),list.map(r=>r.category_mean_tfidf),{tip:p=>{
   const r=list[p.dataIndex];return [r.term,"平均 "+fmt(r.category_mean_tfidf),"文件 "+count(r.category_document_frequency)+" / "+count(r.category_effective_documents),
    "出現比例 "+percent(r.category_document_prevalence)].join("\n");}}),
   headers:["詞","類別平均 TF-IDF","含詞文件","有效文件","文件比例"],rows:list.map(r=>[r.term,fmt(r.category_mean_tfidf),count(r.category_document_frequency),
    count(r.category_effective_documents),percent(r.category_document_prevalence)]),legend:[["類別平均 TF-IDF",blue]],
   summary:"基礎版 · 有效文件 "+count(selected.effective_documents)+" 份"});
 }
 function drawNetwork(){
  const source=network.analyses.find(r=>r.text_type===type&&r.category_code===category);
  const limit=network.thresholds.effective_documents_at_least;
  const n=source?.effective_documents??current().effective_documents;
  if(version==="admin"||source?.status!=="completed"){
   nodeSelect.replaceChildren(element("option","無可選節點"));
   reportPlot(graph,{empty:version==="admin"?"此網絡只提供基礎版，切回基礎版可檢視。":
    "有效文件 "+count(n)+" 份 · 門檻 "+count(limit)+"。"+(source?.reason||"審查基準不在共現分析範圍。")+" 可繼續查閱詞頻及 TF-IDF。"});
   return;
  }
  nodeSelect.replaceChildren(...[["","全部詞彙"],...source.nodes.map(r=>[r.name,r.name])].map(([value,label])=>{
    const option=element("option",label);option.value=value;return option;}));nodeSelect.value=selectedNode;
  const edges=source.links, adjacent=new Set(edges.flatMap(r=>r.source===selectedNode?[r.target]:r.target===selectedNode?[r.source]:[]));
  const option={tooltip:tooltip(p=>p.dataType==="edge"?[p.data.source+" ↔ "+p.data.target,"共現 "+count(p.data.cooccurrence_count)+" / "+count(n),
   "Jaccard "+fmt(p.data.jaccard)].join("\n"):[p.name,"DF "+count(p.data.document_frequency)+" / "+count(n)].join("\n")),
   series:[{type:"graph",layout:"circular",circular:{rotateLabel:false},roam:true,left:"17%",right:"17%",top:"15%",bottom:"15%",
    label:{show:true,position:"top",fontSize:10,overflow:"truncate",width:85},emphasis:{focus:"adjacency"},data:source.nodes.map(r=>({...r,
      symbolSize:r.symbol_size,itemStyle:{color:r.name===selectedNode?gold:green,opacity:!selectedNode||r.name===selectedNode||adjacent.has(r.name)?1:.25}})),
    links:edges.map(r=>({...r,lineStyle:{width:1+(edgeMetric==="count"?Math.sqrt(r.cooccurrence_count):6*r.jaccard),
      opacity:!selectedNode||r.source===selectedNode||r.target===selectedNode ? .85:.13}}))}]};
   reportPlot(graph,{option,headers:["詞 A","詞 B","共現文件","有效文件","Jaccard"],
    rows:edges.filter(r=>!selectedNode||r.source===selectedNode||r.target===selectedNode).map(r=>[r.source,r.target,count(r.cooccurrence_count),count(n),fmt(r.jaccard)]),
    legend:[[edgeMetric==="count"?"線寬依共現文件數":"線寬依 Jaccard",green]],
    summary:"有效文件 "+count(n)+" 份 · "+(selectedNode?"突出 "+selectedNode:"顯示所有已發布詞對"),
    bind:p=>{if(p.dataType==="node"){selectedNode=p.name;drawNetwork();}}});
 }
 update(false);
}
