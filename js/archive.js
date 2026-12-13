
import {$,element,external} from "./utils.js";
import {get,rows,metadata,date,number} from "./data-service.js";
import {dates,hashFor,highlighted,indexCases,parseState,related,resultRows,sortNames,sources} from "./archive-state.js";

const countyText=row=>row.counties.join("、")||"縣市尚待確認";
const button=(label,action,className)=>{
 const node=element("button",label,className);node.type="button";node.addEventListener("click",action);return node;
};
const icon=(code)=>{
 const node=element("img");node.alt="";node.width=node.height=42;
 node.src=new URL("../assets/icons/"+code+".svg",import.meta.url);return node;
};
function options(select,values){
 select.replaceChildren(...values.map(([value,label])=>{
  const node=element("option",label);node.value=value;return node;
 }));
}
function linkFor(state){
 const url=new URL(location.href);url.hash=hashFor(state);return url;
}
async function share(state,target){
 const url=linkFor(state).href;
 let copied=false;
 try {if(navigator.clipboard){await navigator.clipboard.writeText(url);copied=true;}}catch{}
 if(copied){target.replaceChildren(element("span","已複製網址。"));return;}
 const field=element("input");
 field.type="url";field.readOnly=true;field.value=url;field.setAttribute("aria-label","可手動複製的網址");
 target.replaceChildren(element("span","請選取並複製網址。"),field);
 field.focus();field.select();
}
function yearText(row){
 if(row.analysisYear===null)return "尚無可用分析年份";
 return row.analysisYear+" 年 · "+dates[row.registration_date_confidence];
}
function detailRows(row,region){
 const dateLabel=row.registration_date_confidence==="confirmed"?"首次登錄日期":
  row.registration_date_confidence==="provisional"?"候選登錄日期":"分析年份";
 return [["官方案號",row.case_id],["文化資產類別",row.category],["行政登錄級別",row.level],
  ["官方記載縣市",countyText(row)],["所屬地區",[...new Set(row.counties.map(c=>region.get(c)).filter(Boolean))].join("、")||"—"],
  ["主管機關",row.authority||"未提供"],[dateLabel,row.analysisDate?date(row.analysisDate):"尚無可用分析年份"],
  ["日期可信度",dates[row.registration_date_confidence]]];
}

export function setupArchive(){
 const root=$("#archive"), status=$("#archive-status"), body=$("#archive-body"), dialog=$("#case-dialog");
 let run=null, restore=null;
 function load(){
  if(run)return run;
  status.replaceChildren(element("p","載入公開個案索引中…"));
  run=Promise.all([rows("cases.json"),metadata(),get("geography/county-mapping.json")]).then(([data,meta,mapping])=>{
   const indexed=indexCases(data);
   if(new Set(indexed.map(r=>r.case_id)).size!==indexed.length)throw new Error("公開索引有重複案號");
   restore=mount(indexed,meta,mapping.rows);
   body.hidden=false;
   status.replaceChildren();
   restore(true);
  }).catch(()=>{
   run=null;status.replaceChildren(element("p","目前無法載入公開個案，請重試。","error"),button("重試載入",load));
  });
  return run;
 }
 const observer=new IntersectionObserver(entries=>{if(entries.some(r=>r.isIntersecting)){observer.disconnect();load();}},{rootMargin:"240px"});
 observer.observe(root);
 function route(){
  if(location.hash==="#archive"||location.hash.startsWith("#archive?")){
   observer.disconnect();
   if(restore)restore(true);else load();
  }else if(dialog.open)dialog.close();
 }
 addEventListener("hashchange",route);
 addEventListener("popstate",route);
 route();
}

function mount(rows,meta,mapping){
 const map=new Map(rows.map(row=>[row.case_id,row])), categoryMap=new Map(meta.datasets.map(r=>[r.code,r.name]));
 const counties=mapping.map(r=>r.name), region=new Map(mapping.map(r=>[r.name,r.region]));
 const years=rows.flatMap(r=>r.analysisYear===null?[]:[r.analysisYear]);
 const schema={categories:[...categoryMap.keys()],counties,min:Math.min(...years),max:Math.max(...years)};
 const dialog=$("#case-dialog"), list=$("#archive-results"), summary=$("#archive-summary"), keyword=$("#archive-keyword"),
   catInputs=$("#archive-categories"), countyInputs=$("#archive-counties"), categoryEntries=$("#archive-category-entries"),
   notice=$("#archive-origin"), chips=$("#archive-chips"), issue=$("#archive-notice"), compare=$("#archive-view"),
   pager=$("#archive-pages"), filters=$("#archive-filter-panel"), detail=$("#case-detail");
 const controls={
   level:$("#archive-level"),confidence:$("#archive-confidence"),from:$("#archive-year-from"),to:$("#archive-year-to"),
   duplicate:$("#archive-duplicate"),sort:$("#archive-sort"),size:$("#archive-size"),
 };
 let state=parseState(location.hash,schema), originFocus=null, timer=null, composing=false, selectionSignature="", displayedCase="";
 $("#archive-count").textContent=number(rows.length)+" 筆官方個案紀錄";
 for(const [code,label] of categoryMap){
  const item=button("",()=>toggle("categories",code),"archive-category cat-"+code);
  item.dataset.category=code;
  const tally=rows.filter(r=>r.category_code===code).length;
  item.append(icon(code),element("span",label),element("strong",number(tally)+" 筆"));categoryEntries.append(item);
  checkbox(catInputs,"categories",code,label);
 }
 for(const [name,keys] of Object.entries(Object.groupBy(meta.counties,c=>region.get(c)))){
  const group=element("fieldset");group.append(element("legend",name));
  keys.forEach(c=>checkbox(group,"counties",c,c));countyInputs.append(group);
 }
 options(controls.confidence,[["","全部日期可信度"],...Object.entries(dates)]);
 options(controls.sort,Object.entries(sortNames));
 const yearOptions=Array.from({length:schema.max-schema.min+1},(_,i)=>[schema.min+i,String(schema.min+i)]);
 options(controls.from,[["","不限起年"],...yearOptions]);options(controls.to,[["","不限迄年"],...yearOptions]);
 for(const [key,node] of Object.entries(controls)){
  node.addEventListener("change",()=>{
   const v=["from","to"].includes(key)?(node.value?Number(node.value):null):key==="size"?Number(node.value):node.value;
   const change={[key]:v};
   if(key==="from"&&v!==null&&state.to!==null&&v>state.to)change.to=v;
   if(key==="to"&&v!==null&&state.from!==null&&v<state.from)change.from=v;
   update(change);
  });
 }
 if(matchMedia("(max-width: 760px)").matches)filters.open=false;
 const cards=button("卡片",()=>update({view:"cards"},{reset:false}),"archive-view-option");
 const compact=button("清單",()=>update({view:"list"},{reset:false}),"archive-view-option");
 compare.append(cards,compact);
 keyword.addEventListener("compositionstart",()=>{composing=true;clearTimeout(timer);});
 keyword.addEventListener("compositionend",()=>{composing=false;queueSearch();});
 keyword.addEventListener("input",()=>{if(!composing)queueSearch();});
 $("#archive-search").addEventListener("submit",event=>{event.preventDefault();if(!composing)commitSearch();});
 $("#archive-clear-keyword").addEventListener("click",()=>{clearTimeout(timer);keyword.value="";update({keyword:""});keyword.focus();});
 $("#archive-clear").addEventListener("click",()=>clear());
 $("#archive-share").addEventListener("click",()=>share({...state,caseId:""},$("#archive-share-status")));
 dialog.addEventListener("close",()=>{
   if(dialog.open)return;
   displayedCase="";
   if(state.caseId&&location.hash.startsWith("#archive"))update({caseId:""},{reset:false,replace:true});
   if(location.hash.startsWith("#archive")){
    (originFocus?.isConnected?originFocus:summary).focus({preventScroll:true});
   }
   originFocus=null;
 });
 dialog.addEventListener("keydown",event=>{
  if(event.key!=="Tab")return;
  const focusable=[...dialog.querySelectorAll('a[href],button:not([disabled]),input:not([disabled])')];
  const first=focusable[0],last=focusable.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
  if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
 });

 function checkbox(container,key,value,label){
  const line=element("label",undefined,"archive-check");
  const input=element("input");input.type="checkbox";input.dataset.group=key;input.value=value;
  input.addEventListener("change",()=>{
   const values=state[key].filter(v=>v!==value);
   if(input.checked)values.push(value);
   update({[key]:values});
  });
  line.append(input,element("span",label));container.append(line);
 }
 function clear(focus=false){
  clearTimeout(timer);
  state={...parseState("#archive",schema),sort:state.sort,size:state.size,view:state.view};
  keyword.value="";render();write(false);
  if(focus)keyword.focus();
 }
 function toggle(key,value){
  update({[key]:state[key].includes(value)?state[key].filter(v=>v!==value):[...state[key],value]});
 }
 function queueSearch(){clearTimeout(timer);timer=setTimeout(commitSearch,200);}
 function commitSearch(){
  clearTimeout(timer);update({keyword:keyword.value.trim().slice(0,160)},{replace:true,keepKeyword:true});
 }
 function write(replace){
  const next=hashFor(state);
  if(location.hash!==next)history[replace?"replaceState":"pushState"](null,"",linkFor(state));
 }
 function update(change,{reset=true,replace=false,keepKeyword=false}={}){
  if(reset&&!Object.hasOwn(change,"keyword")&&!composing){
   clearTimeout(timer);
   change={keyword:keyword.value.trim().slice(0,160),...change};
  }
  state={...state,...change,...(reset?{page:1,caseId:""}:{})};
  render(keepKeyword||composing);write(replace);
 }
 function showCase(id,trigger){
  if(trigger)originFocus=trigger;
  update({caseId:id},{reset:false});
 }
 function renderCase(){
  if(!state.caseId){
   if(dialog.open)dialog.close();
   return;
  }
  const row=map.get(state.caseId);
  if(!row){
   issue.textContent="找不到此案號。可繼續使用探索館的搜尋與篩選。";
   if(dialog.open)dialog.close();
   return;
  }
  if(displayedCase===row.case_id&&dialog.open)return;
  const name=element("h3",row.case_name);name.id="archive-case-name";name.tabIndex=-1;
  const info=element("dl",undefined,"archive-detail-fields");
  for(const [label,value] of detailRows(row,region))info.append(element("dt",label),element("dd",value));
  const relatedBox=element("section",undefined,"archive-related");
  relatedBox.append(element("h4","延伸探索"),element("p","按公開類別與記載縣市推薦。歷史關聯需另查。","muted"));
  for(const item of related(rows,row)){
   const reason=[item.same?"同屬 "+row.category:"",item.shared.length?"同樣記載於 "+item.shared.join("、"):""].filter(Boolean).join(" · ");
   const line=element("div");
   line.append(button(item.row.case_name,()=>showCase(item.row.case_id)),element("p",reason,"muted"));
   line.dataset.caseId=item.row.case_id;relatedBox.append(line);
  }
  const shareStatus=element("div",undefined,"archive-share-status");shareStatus.setAttribute("role","status");
  detail.replaceChildren(element("p",row.category,"tag"),name,info,
   ...(row.duplicate?[element("p","本案有可能重疊的官方紀錄，是否為同一文化項目尚待確認。","notice")]:[]),
   element("p","現行法律效力請查閱主管機關正式公告。","muted"),
   external(row.source_url,"查看官方完整資料",["nchdb.boch.gov.tw"]),
   button("複製個案網址",()=>share(state,shareStatus)),shareStatus,relatedBox);
  if(!dialog.open)dialog.showModal();
  displayedCase=row.case_id;name.focus({preventScroll:true});dialog.scrollTop=0;
 }
 function render(keepKeyword=false,showDetail=true){
  if(!keepKeyword&&keyword.value!==state.keyword)keyword.value=state.keyword;
  for(const [key,node] of Object.entries(controls))node.value=state[key]??"";
  for(const node of rootInputs())node.checked=state[node.dataset.group].includes(node.value);
  for(const node of categoryEntries.children)node.setAttribute("aria-pressed",String(state.categories.includes(node.dataset.category)));
  cards.setAttribute("aria-pressed",String(state.view==="cards"));compact.setAttribute("aria-pressed",String(state.view==="list"));
  const results=resultRows(rows,state,schema.categories), pages=results.length?Math.ceil(results.length/state.size):0;
  state.page=Math.min(state.page,Math.max(1,pages));
  const offset=(state.page-1)*state.size,end=Math.min(offset+state.size,results.length);
  const signature=hashFor({...state,caseId:""});
  if(selectionSignature!==signature){
   selectionSignature=signature;
   summary.textContent=results.length?"符合條件的官方個案紀錄 "+number(results.length)+" 筆 · 第 "+number(offset+1)+"–"+number(end)+" 筆 · 第 "+state.page+"／"+pages+" 頁":
     "符合條件的官方個案紀錄 0 筆";
   summary.dataset.total=results.length;summary.dataset.page=pages?state.page:0;summary.dataset.pages=pages;
   renderConditions();
   list.className=state.view==="cards"?"archive-grid":"archive-list";
   list.replaceChildren(...results.slice(offset,end).map(caseCard));
   if(!results.length)list.append(element("p","沒有符合條件的個案。可移除部分條件，或恢復全部紀錄。"),button("恢復全部紀錄",()=>clear(true)));
   renderPager(pages);
  }
  issue.textContent="";
  if(showDetail)renderCase();
 }
 const rootInputs=()=>document.querySelectorAll("#archive input[data-group]");
 function renderConditions(){
  notice.replaceChildren();
  if(state.source){
   const link=element("a","返回"+sources[state.source]);link.href="#"+state.source;
   notice.append(element("p","由「"+sources[state.source]+"」進入，已帶入下列條件。"+
    (state.weighted?"地圖採比例權重；此處按符合條件的唯一案號計數。":"")),link);
  }
  chips.replaceChildren();
  function add(label,key,v){
   const chip=button(label+" ×",()=>{
    if(v)toggle(key,v);else update({[key]:["from","to"].includes(key)?null:""});
    (chips.querySelector("button")||keyword).focus();
   },"archive-chip");
   chip.setAttribute("aria-label","移除 "+label);
   chips.append(chip);
  }
  if(state.keyword)add("搜尋："+state.keyword,"keyword");
  state.categories.forEach(c=>add(categoryMap.get(c),"categories",c));
  state.counties.forEach(c=>add(c,"counties",c));
  if(state.level)add(state.level,"level");
  if(state.confidence)add(dates[state.confidence],"confidence");
  if(state.from)add(state.from+" 年起","from");if(state.to)add("至 "+state.to+" 年","to");
  if(state.duplicate)add(state.duplicate==="yes"?"可能重疊":"未標記可能重疊","duplicate");
 }
 function caseCard(row){
  const node=element("article",undefined,"case-card cat-"+row.category_code);node.dataset.caseId=row.case_id;
  const title=element("h3");title.append(highlighted(row.case_name,state.keyword));
  const open=button("查看詳情",()=>showCase(row.case_id,open));
  open.setAttribute("aria-label","查看詳情 "+row.case_name+" "+row.case_id);
  node.append(icon(row.category_code),element("p",row.category,"tag"),title,
   element("p",countyText(row)+" · "+row.level),element("p",yearText(row),"archive-date"),open);
  return node;
 }
 function renderPager(pages){
  pager.replaceChildren();if(!pages)return;
  const move=n=>{update({page:n},{reset:false});summary.focus();};
  const prev=button("上一頁",()=>move(state.page-1));prev.disabled=state.page===1;
  const next=button("下一頁",()=>move(state.page+1));next.disabled=state.page===pages;
  const jump=element("select");jump.setAttribute("aria-label","跳至頁碼");
  options(jump,Array.from({length:pages},(_,i)=>[i+1,"第 "+(i+1)+" 頁"]));jump.value=state.page;
  jump.addEventListener("change",()=>move(Number(jump.value)));pager.append(prev,jump,next);
 }
 function restore(move){
  clearTimeout(timer);
  state=parseState(location.hash,schema);render(false,false);
  if(move&&location.hash.startsWith("#archive?")&&!dialog.open){
   summary.scrollIntoView({block:"start",behavior:"instant"});summary.focus({preventScroll:true});
  }
  renderCase();
 }
 return restore;
}
