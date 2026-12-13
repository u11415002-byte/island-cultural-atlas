
import {get,tooltip} from "./visuals.js";
const views=[["main","臺灣本島及近海"],["penghu","澎湖獨立視窗"],["kinmen","金門獨立視窗"],["matsu","連江獨立視窗"],["east","東面遠海分件"],["south","南面遠海分件"]];
const special={"澎湖縣":"penghu","金門縣":"kinmen","連江縣":"matsu"};
function windowFor(feature,rings){
 if(special[feature.properties.name]) return special[feature.properties.name];
 const [lon,lat]=rings[0][0];
 if(lat<20 || lon<118) return "south";
 if(lon>123) return "east";
 return "main";
}
let collection;
export function maps(){
 collection??=get("geography/taiwan-counties.geojson").then(geo=>{
   const output=new Map(views.map(([id])=>[id,[]]));
   for(const feature of geo.features){
     const parts=feature.geometry.type==="Polygon"?[feature.geometry.coordinates]:feature.geometry.coordinates;
     const bins=new Map();
     parts.forEach(part=>{
       const key=windowFor(feature,part);
       if(!bins.has(key))bins.set(key,[]);
       bins.get(key).push(part);
     });
     for(const [key,coordinates] of bins) output.get(key).push({...feature,geometry:{type:"MultiPolygon",coordinates}});
   }
   return output;
 }).catch(error=>{collection=null;throw error;});
 return collection;
}
export const mapViews=views;
export const countyView=county=>special[county]||"main";
export function mapOption(maps,view,values,{max,colors,format,selected,tip}){
 const engine=window.echarts;
 const key="atlas-boundaries-"+view;
 if(engine&&!engine.getMap(key))engine.registerMap(key,{type:"FeatureCollection",features:maps.get(view)});
 const visible=new Set(maps.get(view).map(f=>f.properties.name));
 const visualMap=max===undefined?undefined:{
   min:0,max:Math.max(max,.001),calculable:false,orient:"horizontal",left:"center",bottom:3,
   formatter:format,text:["高","低"],inRange:{color:colors},outOfRange:{color:"#bbb2a4"},
 };
 return {tooltip:tooltip(tip),visualMap,
   series:[{type:"map",map:key,roam:false,showLegendSymbol:false,layoutCenter:["50%",max===undefined?"49%":"45%"],layoutSize:"83%",
     selectedMode:"single",label:{show:false},emphasis:{label:{show:true,color:"#292b29",fontSize:11}},
     itemStyle:{areaColor:"#bfb8ac",borderColor:"#655f53",borderWidth:1},
     select:{itemStyle:{borderColor:"#a94d40",borderWidth:3},label:{show:true,color:"#292b29"}},
     data:values.filter(row=>visible.has(row.name)).map(row=>({...row,selected:row.name===selected}))}]};
}
