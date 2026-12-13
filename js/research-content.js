
import {$,element,external} from "./utils.js";
import {get,number,date} from "./data-service.js";

export const project={
 name:"島嶼文化圖譜",subtitle:"臺灣無形文化資產的時空分布與特徵探勘",
 institution:"臺北市立大學",department:"社會暨公共事務學系",course:"資料探勘",
 author:null,instructor:null,academicYear:null,
};

export const findings=[
 {rq:1,id:"diversity",title:"島嶼文化的組成樣貌",lead:"民俗與傳統工藝是公開名錄中案號最多的兩個類別。",
  evidence:["national-mix","registration-level","mix-total"],method:"以唯一案號做描述統計及類別與行政級別交叉。",
  reading:"合併觀察類型與級別，可看到這份名錄的編列結構。",
  limit:"數據描述公開案號的組成。文化重要程度與保存成效需要另外查證。"},
 {rq:2,id:"geography",title:"文化資產的地方特色",lead:"區內組成不同，登錄數較少的縣市也可能出現高區位商數。",
  evidence:["leading-counties","region-south",["regional-mix","south-folk"],["craft-concentration","rare-category"]],
  method:"以每案各縣市 1/n 權重聚合，並以地方占比除以全臺基準得到 LQ。",
  reading:"北部表演藝術與工藝權重接近。新竹市工藝相對集中，連江縣的高值對單案特別敏感。",
  limit:"相關縣市來自官方區域欄位。LQ 為描述性比值，樣本小時較波動。"},
 {rq:3,id:"timeline",title:"文化保存制度留下的時間痕跡",lead:"分析年份有可見高點，各類別的中位分析年也有差異。",
  evidence:[["year-first","year-peak"],"category-years","confidence-and-cutoff","dated-total"],
  method:"已確認案用確認日期，候選案用候選日期；按年彙整，再用完整年度排名。",
  reading:"2016 年公布的修法屬制度背景。可用同一張圖回看資料覆蓋與日期可信度。",
  limit:"形成、官方登錄與分析年份是不同口徑。候選占多數，下載年度未完整，累積圖只描述當次公開案號的年份分布。"},
 {rq:4,id:"fingerprints",title:"紀錄量與類型多樣性各有看點",lead:"紀錄量、出現的類別數與已出現類別的均衡程度，提供不同觀察角度。",
  evidence:[1,2,4,"sensitivity"],method:"以五類比例計 Shannon，非零類別數計豐富度，Pielou 衡量已出現類別的均衡度；Spearman 比較總量與 H 的排名。",
  reading:"嘉義市的三類紀錄相當均衡。苗栗縣與連江縣的 H 及權重總量差異，可與低筆數提示一起讀。",
  limit:"H 衡量名錄組成。相關值只描述本次縣市資料，使用完整計數或比例權重可能改變比較結果。"},
 {rq:5,id:"fingerprints",title:"跨越行政區域的文化指紋",lead:"地理位置不同的縣市也可能在五類紀錄比例上相似。",
  evidence:[[5,"cluster-example"],8,7],method:"各縣市等權，以五類比例做 K-means。PCA 將相同的五維組成特徵投影為兩軸，並比較替代尺度的 ARI。",
  reading:"用比例可比較組成而減少名錄大小的干擾。兩軸解釋變異描述投影保留的資訊量。",
  limit:"五群是探索性結果，名稱只描述群內組成。樣本限縣市，分群受尺度及低筆數影響。"},
 {rq:6,id:"words",title:"從文字看見文化的敘事方式",lead:"歷史沿革、登錄理由與審查基準，各自反映不同的寫作目的。",
  evidence:[[9,"word-df"],10,["criteria-count",11],["history-pair",12]],
  method:"逐欄斷詞並比較 TF、文件出現比例、共用 IDF 的類別平均分數與文件共現。",
  reading:"「吟唱」在口述傳統的歷史沿革相對突出。審查基準的重複顯示制式段落會影響詞彙比較。",
  limit:"語料缺漏、小樣本與斷詞影響解讀。共現只記同一文件出現；保存者觀點及詞語關係需其他資料。"},
];

const methods=[
 ["描述性統計","以公開唯一案號、類別與級別為輸入，計算全臺的案數和比例。比例反映快照收錄；同一傳統可有多個案號。","類別占比＝該類唯一案數 ÷ 全臺唯一案數。"],
 ["交叉分析","以類別×級別及類別×地區列出計數與占比。看類內或區內差異時，分母為當前列或群組總量。小格數值易波動。"],
 ["地理分布","依記載縣市分配同一案號，供地圖與區域對照。官方地理欄位可供行政區分組，活動路線需其他資料。","示意：同案涉及兩縣市，完整計數各 1；比例權重各 0.5。"],
 ["LQ 區位商數","以同計數口徑的地方類別占比與全臺基準比較。等於 1 為相同，高於 1 為相對集中，低於 1 為相對占比較低。","LQ＝當地占比 ÷ 全臺占比。比例權重總量低於 10 或該類完整計數低於 3 時提示低筆數；描述性比較。"],
 ["年份分布","確認日期與候選日期分列；年度曲線與中位年以有可用年份案號計算。累積值屬此快照，最後年度未完整。"],
 ["Shannon 多樣性指數","以各縣市五類份額綜合觀察涵蓋及均衡情況。低筆數易受個別紀錄影響。","H = −Σ pᵢ ln(pᵢ)，只取正份額。固定五類的標準化 H 除以 ln(5)。"],
 ["Pielou 均衡度","以各縣市 H 與實際非零類型數 S，顯示已出現類別分布是否接近平均。","J = H / ln(S)，S 小於 2 時不適用。"],
 ["Spearman 相關","輸入縣市總比例權重及 H，比較兩者的等級關聯，可排除低筆數再讀。相關不能判定原因。"],
 ["K-means","以 22 縣市五類比例組成做等權分群，依輪廓、肘部、種子穩定和群組規模選模；組成尺度會影響結果。","比較 K=1–6；主要模型採原始加權占比、k-means++、n_init=50、max_iter=300、tol=0.0001、Lloyd、random_state=42。ARI 用共同縣市比較。"],
 ["PCA","對主要模型同一份比例矩陣以完整 SVD 投影，觀察兩維組成距離與負荷。解釋變異比例描述保留資訊。"],
 ["中文斷詞","依歷史沿革、登錄理由、審查基準分開斷詞，採 jieba 繁體詞典及文化專名詞表，再移除停用詞。族語和專名切分仍可能有誤。"],
 ["詞頻與文件出現比例","TF 為詞出現次數；DF 為含該詞的文件數。文件出現比例以所選範圍有效文件為分母。長文可能在 TF 權重較高。"],
 ["TF-IDF","每類文本共用同一組詞彙空間與 IDF，類別平均納入未出現詞的零值。分數表示該語料的相對區辨性。","平滑 IDF＝ln((1+N)/(1+DF))+1；次線性 TF＝1+ln(TF)；文件向量 L2 正規化。"],
 ["文件共現分析","在歷史沿革與登錄理由以同一文件共現一次，計頻次、Jaccard、NPMI。連線描述共同出現，只有達門檻的範圍分析。","各範圍至少 80 份有效文件，詞需 DF ≥4、文件比例 ≥1.5%；至少共現 3 次。Jaccard＝交集文件數 ÷ 聯集文件數。"],
];

export function methodsAndCredits(){
 $("#methods-list").replaceChildren(...methods.map(([name,body,formula])=>{
  const section=element("details");
  section.append(element("summary",name),element("p",body));
  if(formula)section.append(element("p",formula,"muted"));return section;
 }));
 $("#project-credits").append(element("p",[project.name,project.subtitle].join("：")),
  element("p",[project.institution,project.department,project.course].join(" · ")));
 for(const [key,label] of [["author","製作"],["instructor","授課教師"],["academicYear","學年度"]])
   if(project[key])$("#project-credits").append(element("p",label+" "+project[key]));
}

export async function sources(meta){
 const list=$("#datasets"), policy=await get("basic/policy_timeline.json"), snapshot=meta.snapshot_dates.map(date).join("、");
 const entries=meta.datasets.map(row=>[row.name,meta.provider,row.url,snapshot,meta.license,meta.license_url,"統計與個案索引。"]);
 entries.push(["國家文化資產網",meta.provider,"https://nchdb.boch.gov.tw/","個案頁供查閱，獨立下載日未記錄","依各頁或素材授權標示",null,"回查官方案號及公告。"]);
 entries.push(["文化資產保存法","全國法規資料庫","https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=H0170001","制度參考，下載日未記錄","法規條文",null,"依第 91 條與第 93 條查考登錄、類別變更及保存者認定。"]);
 const geo=meta.geography;
 entries.push(["直轄市、縣市界線 "+geo.version,geo.provider,geo.source,date(geo.download_date),geo.license,geo.license_url,"繪製行政區界及分群地圖，依公開圖資簡化。"]);
 for(const row of policy.events.filter(row=>row.source_url))entries.push([row.name,"總統府公報",row.source_url,"公布 "+date(row.date)+"；下載日未記錄","官方法規公布資料",null,"年度圖的制度背景。"]);
 list.replaceChildren(...entries.map(([title,provider,url,access,license,licenseUrl,use])=>{
  const item=element("li"), strong=element("strong");strong.append(external(url,title));
  const attribution=element("p",provider+" · "+access+" · ","muted");
  if(licenseUrl)attribution.append(external(licenseUrl,license));else attribution.append(license);
  item.append(strong,attribution,element("p",use));return item;
 }));
}
const percentFormat=new Intl.NumberFormat("zh-TW",{style:"percent",minimumFractionDigits:2,maximumFractionDigits:2});
const pct=v=>percentFormat.format(v);
const num=v=>number(v,"count");
export async function renderFindings(){
 const [b,a,category,regions,year,quality,profiles,tf,net]=await Promise.all([
  get("basic/basic_findings.json"),get("advanced/advanced_findings.json"),get("basic/category_stats.json"),
  get("basic/region_category_matrix.json"),get("basic/yearly_stats.json"),get("advanced/text_quality.json"),
  get("advanced/cluster_profiles.json"),get("advanced/word_frequency.json"),get("advanced/cooccurrence_network.json")]);
 const lookup=new Map([...b.findings,...a.findings].map(r=>[r.id,r.data_summary]));
 const mix=category.rows.filter(r=>["folk_customs","crafts"].includes(r.category_code));
 lookup.set("mix-total","民俗和工藝合計 "+num(mix.reduce((n,r)=>n+r.record_count,0))+" 筆，占 "+pct(mix.reduce((n,r)=>n+r.national_share,0))+"。");
 lookup.set("south-folk","南部民俗占區內 "+pct(regions.rows.find(r=>r.area==="南部"&&r.category_code==="folk_customs").within_area_share)+"。");
 lookup.set("year-first",year.summary.rank_complete_years[0].year+" 年為資料的完整年度高點。");
 lookup.set("dated-total","可用分析年份共 "+num(year.summary.analysis_record_count)+" 筆。");
 const group=profiles.rows.find(r=>r.members.includes("臺北市")&&r.members.includes("臺東縣"));
 lookup.set("cluster-example",group.members.filter(n=>["臺北市","臺東縣"].includes(n)).join("、")+" 同屬「"+group.name+"」。");
 const word=tf.corpora.history.base.terms[0];
 lookup.set("word-df","歷史沿革「"+word.term+"」出現於 "+num(word.document_frequency)+" 份有效文件，占 "+pct(word.document_prevalence)+"。");
 lookup.set("criteria-count","審查基準原始有效文件共 "+num(quality.corpora.criteria.groups.find(r=>r.category_code==="all").base_effective)+" 份。");
 const history=net.analyses.find(r=>r.text_type==="history"&&r.category_code==="all");
 const pair=history.links.find(r=>[r.source,r.target].includes("排灣族")&&[r.source,r.target].includes("祭儀"));
 lookup.set("history-pair","歷史沿革的「"+pair.source+"」與「"+pair.target+"」共現 "+num(pair.cooccurrence_count)+" 份。");
 $("#findings-list").replaceChildren(...findings.map(f=>{
  const card=element("article",undefined,"research-finding");card.dataset.rq=f.rq;
  const list=element("ul");
  for(const row of f.evidence){
   const ids=Array.isArray(row)?row:[row];
   const item=element("li",ids.map(id=>lookup.get(id)).join(" "));
   item.dataset.evidence=ids.join(",");list.append(item);
  }
  const detail=element("details");detail.append(element("summary","依據及研究限制"),element("p",f.method),element("p",f.limit));
  const link=element("a","前往對應分析章節 →","text-link");link.href="#"+f.id;
  card.append(element("p","RQ"+f.rq,"eyebrow"),element("h3",f.title),element("p",f.lead,"lead"),list,element("p",f.reading),detail,link);
  return card;
 }));
}
