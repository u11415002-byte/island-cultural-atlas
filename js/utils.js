
export const $ = selector=>document.querySelector(selector);
export function element(tag,text,cls){
 const node=document.createElement(tag);
 if(text!==undefined) node.textContent=text;
 if(cls) node.className=cls;
 return node;
}
export function table(headers,values){
 const node=element("table"), head=node.createTHead().insertRow(), body=node.createTBody();
 headers.forEach(label=>{const th=element("th",label);th.scope="col";head.append(th);});
 values.forEach(values=>{const row=body.insertRow(); values.forEach(value=>row.append(element("td",value)));});
 return node;
}
export function external(url,text,allowed=["nchdb.boch.gov.tw","data.gov.tw","www.president.gov.tw","law.moj.gov.tw"]){
 try {
   const parsed=new URL(url);
   if(parsed.protocol!=="https:"||!allowed.includes(parsed.host)||parsed.username||parsed.password) return element("span",text);
   const link=element("a",text);link.href=parsed.href;link.target="_blank";link.rel="noopener noreferrer";return link;
 } catch {return element("span",text);}
}
export function failure(node,error){
 node.replaceChildren(element("p","目前無法載入資料。"+error.message,"error"));
}
