
import {get,metadata,number,date} from "./data-service.js";
import {$,element,failure} from "./utils.js";
import {navigation} from "./navigation.js";
import {chapter} from "./visuals.js";
import {categories} from "./visual-categories.js";
import {geography} from "./visual-geography.js";
import {timeline} from "./visual-time.js";
import {fingerprints} from "./visual-fingerprints.js";
import {words} from "./visual-words.js";
import {setupArchive} from "./archive.js";
import {methodsAndCredits,sources,renderFindings} from "./research-content.js";
import {perspectives,beyond,extensionOverview,extensionFindings,extensionSources} from "./extension-exhibit.js";

const definitions={
 performing_arts:"流傳於各族群與地方的傳統表演藝能。",
 crafts:"以手工製作為主，流傳於各族群與地方的傳統技藝。",
 oral_traditions:"透過口說或吟唱代代傳承的文化表現。",
 folk_customs:"與生活相關、具特殊文化意義的傳統風俗、儀式、祭典與節慶。",
 traditional_knowledge:"族群或社群為適應與管理自然環境，長期累積的知識、技術與實踐。",
};

function lazy(id,run,onError,fragment){
 const node=document.getElementById(id);
 let started=false;
 const start=()=>{
   if(started)return;
   started=true;
   observer.disconnect();
   removeEventListener("hashchange",onHash);
   Promise.resolve().then(run).catch(onError??(error=>failure(node.querySelector(".chapter-intro div"),error)));
 };
 const onHash=()=>{
   if(location.hash.slice(1)===fragment)start();
 };
 const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting))start();
 },{rootMargin:"280px"});
 if(fragment && location.hash.slice(1)===fragment){
   start();
 }else{
   if(fragment)addEventListener("hashchange",onHash);
   observer.observe(node);
 }
}

navigation();
metadata().then(async meta=>{
 const snapshot=meta.snapshot_dates.map(date).join("、");
 $("#snapshot-date").textContent=snapshot;
 $("#about-date").textContent="資料快照 "+snapshot;
 $("#footer-date").textContent="資料快照 "+snapshot;
 $("#category-intro").replaceChildren(...meta.datasets.map(row=>{
   const li=element("li",undefined,"cat-"+row.code);
   li.append(icon(row.code),element("strong",row.name),element("p",definitions[row.code]));return li;
 }));
 const overview=await get("basic/overview.json",data=>["record_count","county_count_observed","category_count"].every(k=>Number.isInteger(data?.[k])));
 for (const [id,key] of [["record-count","record_count"],["county-count","county_count_observed"],["category-count","category_count"]]){
   document.getElementById(id).textContent=number(overview[key]);
 }
}).catch(error=>failure($("#snapshot-date"),error));

function icon(code){
 const img=element("img");img.alt="";img.width=42;img.height=42;
 img.src=new URL("../assets/icons/"+(Object.hasOwn(definitions,code)?code:"atlas")+".svg",import.meta.url);return img;
}
for(const [id,init] of [
 ["diversity",categories],["geography",geography],["timeline",timeline],["fingerprints",fingerprints],["words",words],
]) chapter(id,async root=>{root.replaceChildren();await init(root);});

setupArchive();

methodsAndCredits();
lazy("findings",renderFindings,error=>failure($("#findings-list"),error));
lazy("about",()=>metadata().then(sources),error=>failure($("#datasets"),error));
for(const [id,init,fragment] of [
 ["perspectives-exhibit",perspectives,"perspectives"],["beyond-exhibit",beyond,"beyond"],
 ["extension-overview",extensionOverview],["extension-findings",extensionFindings],
 ["extension-source-list",extensionSources]
]){
 const root=$("#"+id);
 lazy(id,()=>init(root),error=>failure(root,error),fragment);
}
get("basic/yearly_stats.json").then(({summary})=>{
const values = [summary.first_year,summary.last_year,summary.analysis_record_count,summary.snapshot_date];
$("#research-coverage").textContent = `${values[0]}–${values[1]} 年有可用分析年份的紀錄為 ${number(values[2])} 筆。資料下載日 ${date(values[3])}。`;
}).catch(error=>failure($("#research-coverage"),error));
