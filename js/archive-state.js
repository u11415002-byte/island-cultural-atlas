
const DEFAULT={keyword:"",categories:[],counties:[],level:"",confidence:"",from:null,to:null,duplicate:"",
 sort:"name",page:1,size:12,view:"cards",caseId:"",source:"",weighted:false};
export const sources={diversity:"文化百態",geography:"文化足跡",timeline:"時光留痕",fingerprints:"地方文化指紋",words:"文字中的文化",beyond:"名錄之外"};
export const dates={confirmed:"已確認日期",provisional:"候選日期",unknown:"無合理候選日期"};
export const sortNames={name:"個案名稱",new:"分析年份：新至舊",old:"分析年份：舊至新",category:"文化資產類別",county:"縣市"};
const collator=new Intl.Collator("zh-Hant-TW",{numeric:true,sensitivity:"variant"});
const segmenter=new Intl.Segmenter("zh-Hant-TW",{granularity:"grapheme"});
export const normalize=text=>String(text??"").normalize("NFKC").toLocaleLowerCase("zh-TW").replaceAll("臺","台");
export const tokens=text=>normalize(text).trim().split(/\s+/).filter(Boolean);
const tie=(a,b)=>a.case_id<b.case_id?-1:a.case_id>b.case_id?1:0;
export function indexCases(rows){
 return rows.map(row=>{
  const confidence=row.registration_date_confidence;
  const date=confidence==="confirmed"?row.registration_date:confidence==="provisional"?row.registration_date_candidate:null;
  const year=/^\d{4}-\d\d-\d\d$/.test(date??"")?Number(date.slice(0,4)):null;
  const countyKey=[...row.counties].sort(collator.compare)[0]??null;
  const text=[row.case_name,row.case_id,row.category,row.counties.join(" "),row.authority].map(normalize);
  return {...row,analysisYear:year,analysisDate:date,countyKey,searchFields:text,duplicate:row.quality_flags.includes("possible_duplicate")};
 });
}
const enumValue=(value,values,fallback="")=>values.includes(value)?value:fallback;
const limitYear=(v,map)=>typeof v==="string"&&/^\d{4}$/.test(v)&&Number(v)>=map.min&&Number(v)<=map.max?Number(v):null;
const unique=(values,allowed)=>[...new Set(values.filter(v=>allowed.includes(v)))];
export function parseState(hash,map){
 const out={...DEFAULT};
 const params=new URLSearchParams(hash.startsWith("#archive?")?hash.slice(9):"");
 out.keyword=(params.get("q")??"").trim().slice(0,160);
 out.categories=unique(params.getAll("cat"),map.categories);
 out.counties=unique(params.getAll("county").map(s=>s.replaceAll("台","臺")),map.counties);
 out.level=enumValue(params.get("level"),["中央","地方"]);
 out.confidence=enumValue(params.get("date"),Object.keys(dates));
 out.from=limitYear(params.get("from"),map);out.to=limitYear(params.get("to"),map);
 if(out.from!==null&&out.to!==null&&out.from>out.to)[out.from,out.to]=[out.to,out.from];
 out.duplicate=enumValue(params.get("duplicate"),["yes","no"]);
 out.sort=enumValue(params.get("sort"),Object.keys(sortNames),"name");
 const page=params.get("page");
 out.page=/^\d{1,6}$/.test(page??"")?Math.max(1,Number(page)):1;
 const size=Number(params.get("size"));out.size=[12,24,48].includes(size)?size:12;
 out.view=enumValue(params.get("view"),["cards","list"],"cards");
 out.caseId=String(params.get("case")??"").slice(0,40);
 out.source=enumValue(params.get("source"),Object.keys(sources));
 out.weighted=out.source==="geography"&&params.get("weighted")==="1";
 return out;
}
export function hashFor(partial={}){
 const state={...DEFAULT,...partial},params=new URLSearchParams();
 for(const [key,value,defaultValue] of [["q",state.keyword,""],["level",state.level,""],["date",state.confidence,""],
   ["from",state.from,null],["to",state.to,null],["duplicate",state.duplicate,""],["sort",state.sort,"name"],
   ["page",state.page,1],["size",state.size,12],["view",state.view,"cards"],["case",state.caseId,""],
   ["source",state.source,""],["weighted",state.weighted,false]]){
   if(value!==defaultValue)params.set(key,key==="weighted"?"1":String(value));
 }
 state.categories.forEach(c=>params.append("cat",c));
 state.counties.forEach(c=>params.append("county",c));
 return "#archive"+(params.size?"?"+params.toString():"");
}
export function archiveLink(label,source,conditions={}){
 const link=document.createElement("a");
 link.className="text-link archive-entry";
 link.textContent=label+" →";
 link.href=hashFor({...conditions,source});
 return link;
}
export function resultRows(rows,state,categories){
 const terms=tokens(state.keyword);
 const result=rows.filter(r=>
   terms.every(word=>r.searchFields.some(field=>field.includes(word))) &&
   (!state.categories.length||state.categories.includes(r.category_code)) &&
   (!state.counties.length||r.counties.some(c=>state.counties.includes(c))) &&
   (!state.level||r.level===state.level) &&
   (!state.confidence||r.registration_date_confidence===state.confidence) &&
   (!state.duplicate||r.duplicate===(state.duplicate==="yes")) &&
   ((state.from===null&&state.to===null)||(r.analysisYear!==null&&
     (state.from===null||r.analysisYear>=state.from)&&(state.to===null||r.analysisYear<=state.to))));
 const rank=new Map(categories.map((code,i)=>[code,i]));
 function compare(a,b){
   switch(state.sort){
   case "category": return rank.get(a.category_code)-rank.get(b.category_code);
   case "county": return a.countyKey===null||b.countyKey===null?Number(a.countyKey===null)-Number(b.countyKey===null):collator.compare(a.countyKey,b.countyKey);
   case "old":
   case "new": return a.analysisYear===null||b.analysisYear===null?Number(a.analysisYear===null)-Number(b.analysisYear===null):
     (state.sort==="old"?1:-1)*(a.analysisYear-b.analysisYear);
   default: return collator.compare(a.case_name,b.case_name);
   }
 }
 return result.sort((a,b)=>compare(a,b)||tie(a,b));
}
export function related(rows,current){
 return rows.filter(r=>r.case_id!==current.case_id).map(row=>{
  const same=row.category_code===current.category_code;
  const shared=row.counties.filter(c=>current.counties.includes(c));
  return {row,same,shared,rank:(same?2:0)+(shared.length?1:0)};
 }).filter(r=>r.rank).sort((a,b)=>b.rank-a.rank||b.shared.length-a.shared.length||tie(a.row,b.row)).slice(0,4);
}
export function highlighted(text,query){
 const fragment=document.createDocumentFragment(),needle=tokens(query).sort((a,b)=>b.length-a.length);
 const ranges=[];
 let normalized="";
 for(const item of segmenter.segment(text)){
  const start=normalized.length;
  normalized+=normalize(item.segment);
  ranges.push({start,end:normalized.length,text:item.segment});
 }
 const mask=new Uint8Array(normalized.length);
 for(const word of needle){
  for(let i=normalized.indexOf(word);i>=0;i=normalized.indexOf(word,i+word.length))mask.fill(1,i,i+word.length);
 }
 let mark=null;
 for(const {start,end,text} of ranges){
  if(mask.subarray(start,end).some(Boolean)){
   if(!mark){mark=document.createElement("mark");fragment.append(mark);}
   mark.append(text);
  }else{mark=null;fragment.append(text);}
 }
 return fragment;
}
