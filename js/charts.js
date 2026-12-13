
import {number} from "./data-service.js";
import {element,table} from "./utils.js";
const palette=["--red","--gold","--indigo","--green","--violet"];
const css=(name)=>getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const mounted=new Map();
export function disposeCharts(){
 for(const {chart,observer} of mounted.values()){observer.disconnect();chart.dispose();}
 mounted.clear();
}
addEventListener("pagehide",event=>{if(!event.persisted) disposeCharts();});

export function mount(host,options){
 const engine=window.echarts;
 if(!engine) return false;
 if(!mounted.has(host)){
   const chart=engine.init(host, null,{renderer:"svg"});
   const observer=new ResizeObserver(()=>{if(host.clientWidth && host.clientHeight) chart.resize();});
   observer.observe(host);
   mounted.set(host,{chart,observer});
 }
 const chart=mounted.get(host).chart;
 chart.setOption({
   backgroundColor:"transparent",color:palette.map(css),aria:{enabled:true},
   animation:!matchMedia("(prefers-reduced-motion: reduce)").matches,
   animationDuration:400,textStyle:{fontFamily:css("--sans"),color:css("--ink")},
   legend:{show:false,textStyle:{color:css("--ink")}},
   tooltip:{renderMode:"richText",confine:true,backgroundColor:css("--sheet"),borderColor:css("--rule"),textStyle:{color:css("--ink")}},
   ...options,
 }, {notMerge:true});
 return chart;
}
export function showChart(id, data){
 const figure=document.querySelector('[data-chart="'+id+'"]');
 const host=figure.querySelector(".chart"), status=figure.querySelector(".state");
 if(!data.length) {status.textContent="目前沒有可顯示的資料。";return;}
 const pie=id==="category";
 const names=data.map(row=>pie ? row.category : row.area);
 const values=data.map(row=>pie ? row.record_count : row.weighted_count);
 const mode=pie ? "count" : "weight";
 const option=pie?{
   tooltip:{trigger:"item",renderMode:"richText",confine:true,formatter:info=>info.name+"\n"+number(info.value)+" 筆 · "+number(data[info.dataIndex].national_share,"percent")},
   series:[{type:"pie",radius:["48%","76%"],label:{show:false},itemStyle:{borderWidth:2,borderColor:css("--paper")},
            data:names.map((name,i)=>({name,value:values[i]}))}],
 }:{
   tooltip:{trigger:"axis",renderMode:"richText",confine:true,formatter:items=>items[0].name+"\n比例權重 "+number(items[0].value,"weight")},
   grid:{left:63,right:44,top:15,bottom:44},
   xAxis:{type:"value",axisLabel:{color:css("--muted")},splitLine:{lineStyle:{color:css("--rule"),type:"dotted"}}},
   yAxis:{type:"category",inverse:true,data:names,axisLabel:{color:css("--ink")},axisTick:{show:false},axisLine:{show:false}},
   series:[{name:"比例權重",type:"bar",barMaxWidth:29,itemStyle:{color:css("--green")},
            label:{show:true,position:"right",fontSize:10,formatter:params=>number(params.value,"weight")},data:values}],
 };
 figure.querySelector(".table-wrap").replaceChildren(table(pie?["類別","紀錄數","占比"]:["地區","比例權重","占比"],
   data.map((r,i)=>[names[i],number(values[i],mode),number(pie?r.national_share:r.national_weighted_share,"percent")])));
 const legend=figure.querySelector(".chart-legend");
 legend.replaceChildren(...(pie ? names : ["比例權重"]).map((name,i)=>{
   const item=element("span",undefined,"legend-item"), swatch=element("span",undefined,"swatch");
   swatch.style.setProperty("--accent",css(pie?palette[i]:"--green"));swatch.setAttribute("aria-hidden","true");
   item.append(swatch,element("span",name));return item;
 }));
 try {
   if(mount(host,option)){status.textContent="";figure.dataset.ready="true";return;}
 } catch {
   const instance=mounted.get(host);
   if(instance){instance.observer.disconnect();instance.chart.dispose();mounted.delete(host);}
 }
 host.hidden=true;
 status.textContent="圖表目前無法顯示，可閱讀下方數值表。";
 figure.querySelector("details").open=true;
}
