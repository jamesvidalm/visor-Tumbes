(() => {
"use strict";
const C = window.APP_CONFIG;
const COLORS = {GFS:"#35A7FF", ECMWF:"#A78BFA", ICON:"#20C997", JMA:"#F472D0"};
let selectedModel="GFS", horizon=72;
let showThresholds=true;
const visibleFlowModels={GFS:true,ECMWF:true,ICON:true,JMA:true};
let observed=[], rainfall=[], forecasts=[];
let rainChart=null, flowChart=null, map=null, basinLayer=null, stationMarker=null;
const $ = id => document.getElementById(id);
const fmt = (v,d=1) => Number.isFinite(Number(v)) ? Number(v).toLocaleString("es-PE",{minimumFractionDigits:d,maximumFractionDigits:d}) : "—";
const dateLabel = d => d instanceof Date && !isNaN(d) ? d.toLocaleString("es-PE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}) : String(d);
function parseDate(v){
  if(v instanceof Date) return v;
  if(typeof v==="number" && window.XLSX?.SSF) return XLSX.SSF.parse_date_code(v) ? new Date(Date.UTC(1899,11,30)+v*86400000) : null;
  const s=String(v??"").trim(); if(!s) return null;
  let m=s.match(/^(\d{2})-(\d{2})-(\d{2,4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if(m){let y=+m[3];if(y<100)y+=2000;return new Date(y,+m[2]-1,+m[1],+m[4],+m[5],+(m[6]||0));}
  const d=new Date(s); return isNaN(d)?null:d;
}
function toNum(v){if(v===null||v===undefined||String(v).trim()==="")return null;const n=Number(v);return Number.isFinite(n)?n:null;}
async function githubDir(path){
  const url=`https://api.github.com/repos/${C.githubOwner}/${C.githubRepo}/contents/${path}?ref=${C.branch}`;
  const r=await fetch(url,{cache:"no-store"}); if(!r.ok) throw new Error(`GitHub API (${r.status}) al consultar ${path}`);
  return await r.json();
}
async function newestFile(path,prefix,ext){
  const items=await githubDir(path);
  const matches=items.filter(x=>x.type==="file"&&x.name.startsWith(prefix)&&x.name.toLowerCase().endsWith(ext)).sort((a,b)=>b.name.localeCompare(a.name));
  if(!matches.length) throw new Error(`No se encontró ${prefix}*${ext} en ${path}`);
  return matches[0];
}
async function rawText(file){const r=await fetch(file.download_url,{cache:"no-store"});if(!r.ok)throw new Error(`No se pudo descargar ${file.name}`);return await r.text();}
async function rawArrayBuffer(file){const r=await fetch(file.download_url,{cache:"no-store"});if(!r.ok)throw new Error(`No se pudo descargar ${file.name}`);return await r.arrayBuffer();}
function parseCSV(text){
  const lines=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/);if(lines.length<2)return [];
  const sep=lines[0].includes(";")?";":",";
  const headers=lines[0].split(sep).map(s=>s.trim().replace(/^"|"$/g,""));
  return lines.slice(1).map(line=>{
    const vals=line.split(sep).map(s=>s.trim().replace(/^"|"$/g,""));
    return Object.fromEntries(headers.map((h,i)=>[h,vals[i]??""]));
  });
}
async function readExcel(file){
  const buf=await rawArrayBuffer(file), wb=XLSX.read(buf,{type:"array",cellDates:true});
  const ws=wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws,{defval:null,raw:false});
}
// Se utiliza únicamente el caudal observado de El Tigre.
// La columna Cabo Inga del CSV se ignora deliberadamente.
function normalizeObserved(rows){
  return rows.map(r=>({date:parseDate(r.fecha_hora),el_tigre:toNum(r.caudal_el_tigre_m3s)})).filter(r=>r.date).sort((a,b)=>a.date-b.date);
}
function normalizeRain(rows){
  return rows.map(r=>({date:parseDate(r.Fecha),GFS:toNum(r.GFS_mm_h),ECMWF:toNum(r.ECMWF_mm_h),ICON:toNum(r.ICON_mm_h),JMA:toNum(r.JMA_mm_h)})).filter(r=>r.date).sort((a,b)=>a.date-b.date);
}
function normalizeForecast(rows){
  return rows.map(r=>({date:parseDate(r.Fecha),GFS:toNum(r.GFS),ECMWF:toNum(r.ECMWF),ICON:toNum(r.ICON),JMA:toNum(r.JMA)})).filter(r=>r.date).sort((a,b)=>a.date-b.date);
}
function niceChartOptions(yTitle,beginAtZero=true){
 return {responsive:true,maintainAspectRatio:false,interaction:{mode:"index",intersect:false},plugins:{legend:{display:false},tooltip:{backgroundColor:"#06172b",titleColor:"#fff",bodyColor:"#dbeafe",borderColor:"#1785a8",borderWidth:1}},scales:{x:{ticks:{color:"#a9c0d3",maxRotation:0,autoSkip:true,maxTicksLimit:12,font:{size:9}},grid:{color:"#18354d"}},y:{beginAtZero,title:{display:true,text:yTitle,color:"#b9cede",font:{size:10}},ticks:{color:"#a9c0d3",font:{size:9}},grid:{color:"#18354d"}}}};
}
function drawRain(){
 const rows=rainfall.slice(-horizon);
 const labels=rows.map(r=>dateLabel(r.date)), vals=rows.map(r=>r[selectedModel]);
 let sum=0;const cumulative=vals.map(v=>{if(v!==null)sum+=v;return +sum.toFixed(3)});
 const data={labels,datasets:[
  {type:"bar",label:`Lluvia horaria ${selectedModel} (mm/h)`,data:vals,backgroundColor:COLORS[selectedModel]+"cc",borderColor:COLORS[selectedModel],borderWidth:1,yAxisID:"y"},
  {type:"line",label:"Lluvia acumulada (mm)",data:cumulative,borderColor:"#ffb02e",backgroundColor:"#ffb02e22",fill:false,tension:.25,pointRadius:0,borderWidth:2,yAxisID:"y1"}
 ]};
 if(rainChart)rainChart.destroy();
 const latest=observed.filter(r=>r.el_tigre!==null).at(-1);
 const rainMarkerIndex=latest&&rows.length?rows.reduce((best,r,i)=>Math.abs(+r.date-+latest.date)<Math.abs(+rows[best].date-+latest.date)?i:best,0):-1;
 const opts=niceChartOptions("Precipitación horaria (mm/h)");
 opts.plugins.latestObservedMarker=latest&&rainMarkerIndex>=0&&Math.abs(+rows[rainMarkerIndex].date-+latest.date)<=90*60*1000?{index:rainMarkerIndex,time:+latest.date,text:"ÚLTIMA HORA OBSERVADA"}:null;
 opts.scales.y1={position:"right",beginAtZero:true,title:{display:true,text:"Acumulada (mm)",color:"#ffbd4a",font:{size:10}},ticks:{color:"#ffbd4a",font:{size:9}},grid:{drawOnChartArea:false}};
 rainChart=new Chart($("rainChart"),{data,options:opts,plugins:[latestObservedLine]});
 $("rainTotal").textContent=`Acumulado de los datos disponibles: ${fmt(sum,1)} mm`;
 const lastRain=[...vals].reverse().find(v=>v!==null);
 $("currentRain").textContent=lastRain!==undefined?`${fmt(lastRain,2)} mm/h`:"—";
 $("rainSource").textContent=`Producto seleccionado: ${selectedModel}`;
}
const latestObservedLine = {
 id:"latestObservedLine",
 afterDraw(chart) {
  const marker=chart.options.plugins.latestObservedMarker;
  if(!marker || !Number.isFinite(marker.time))return;
  const idx=marker.index;
  if(!Number.isInteger(idx)||idx<0||idx>=chart.data.labels.length)return;
  const x=chart.scales.x.getPixelForValue(idx), area=chart.chartArea, ctx=chart.ctx;
  ctx.save();ctx.strokeStyle="#ffffff";ctx.lineWidth=1.8;ctx.setLineDash([6,4]);
  ctx.beginPath();ctx.moveTo(x,area.top);ctx.lineTo(x,area.bottom);ctx.stroke();ctx.setLineDash([]);
  const text=marker.text||"ÚLTIMO DATO OBSERVADO";
  ctx.font="bold 10px Arial";const w=ctx.measureText(text).width+12;
  const bx=Math.min(Math.max(x+6,area.left+3),area.right-w-3), by=area.top+7;
  ctx.fillStyle="#f5c542";ctx.fillRect(bx,by,w,18);ctx.fillStyle="#142033";ctx.fillText(text,bx+6,by+12.5);
  ctx.restore();
 }
};
const flowThresholdLines = {
 id:"flowThresholdLines",
 afterDatasetsDraw(chart) {
  if(!showThresholds)return;
  const y=chart.scales.y, area=chart.chartArea, ctx=chart.ctx;
  if(!y||!area)return;
  const levels=[
   {value:C.thresholds.yellow,label:"AMARILLO 600",color:"#ffe23b"},
   {value:C.thresholds.orange,label:"NARANJA 800",color:"#ff941f"},
   {value:C.thresholds.red,label:"ROJO 1000",color:"#ff4055"}
  ];
  ctx.save();
  levels.forEach(level=>{
   const py=y.getPixelForValue(level.value);
   if(py<area.top||py>area.bottom)return;
   ctx.strokeStyle=level.color;ctx.lineWidth=1.15;ctx.setLineDash([]);
   ctx.beginPath();ctx.moveTo(area.left,py);ctx.lineTo(area.right,py);ctx.stroke();
   ctx.font="bold 9px Arial";
   const w=ctx.measureText(level.label).width+10;
   const bx=area.right-w-4, by=Math.max(area.top+2,Math.min(py-16,area.bottom-16));
   ctx.fillStyle=level.color;ctx.fillRect(bx,by,w,14);
   ctx.fillStyle="#142033";ctx.fillText(level.label,bx+5,by+10);
  });
  ctx.restore();
 }
};
function drawFlow(){
 const obs=observed.filter(r=>r.el_tigre!==null).slice(-horizon);
 const fc=forecasts.slice(0,horizon);
 const allTimes=Array.from(new Set([...obs.map(r=>+r.date),...fc.map(r=>+r.date)])).sort((a,b)=>a-b);
 const labels=allTimes.map(t=>dateLabel(new Date(t)));
 const latest=observed.filter(r=>r.el_tigre!==null).at(-1);
 const datasets=[{label:"Caudal observado – El Tigre",data:obs.map(r=>({x:dateLabel(r.date),y:r.el_tigre})),borderColor:"#f4f8ff",backgroundColor:"#f4f8ff",pointRadius:1.8,pointHoverRadius:4,borderWidth:2.3,tension:.2,spanGaps:false}];
 ["GFS","ECMWF","ICON","JMA"].forEach(m=>datasets.push({label:`Pronóstico ${m}`,data:fc.filter(r=>r[m]!==null).map(r=>({x:dateLabel(r.date),y:r[m]})),borderColor:COLORS[m],backgroundColor:COLORS[m],pointRadius:0,borderWidth:m===selectedModel?2.8:2.0,borderDash:[],hidden:!visibleFlowModels[m],tension:.2,spanGaps:false}));
 if(flowChart)flowChart.destroy();
 const opts=niceChartOptions("Caudal El Tigre (m³/s)");
 opts.plugins.legend={display:true,labels:{color:"#d8e5f0",boxWidth:16,font:{size:9}}};
 const flowMarkerIndex=latest?allTimes.indexOf(+latest.date):-1;
 opts.plugins.latestObservedMarker=flowMarkerIndex>=0?{index:flowMarkerIndex,time:+latest.date,text:"ÚLTIMA HORA OBSERVADA"}:null;
 opts.scales.y.suggestedMax=C.thresholds.red*1.10;
  opts.scales.x.ticks.maxTicksLimit=11;
 flowChart=new Chart($("flowChart"),{type:"line",data:{labels,datasets},options:opts,plugins:[latestObservedLine,flowThresholdLines]});
 $("stationTitle").textContent="Estación El Tigre";
 const vals=obs.map(r=>r.el_tigre).filter(v=>v!==null);
 $("currentFlow").textContent=latest?`${fmt(latest.el_tigre,1)} m³/s`:"Sin dato";
 $("lastObservedTime").textContent=latest?dateLabel(latest.date):"Sin dato";
 $("observedMax").textContent=vals.length?`${fmt(Math.max(...vals),1)} m³/s`:"—";
 updateSummary();
}
function updateSummary(){
 const box=$("modelSummary");box.innerHTML="";
 ["GFS","ECMWF","ICON","JMA"].forEach(m=>{
  const vals=forecasts.map(r=>r[m]).filter(v=>v!==null);const peak=vals.length?Math.max(...vals):null;
  const row=document.createElement("div");row.className="summary-row";
  row.innerHTML=`<span><i class="model-dot" style="background:${COLORS[m]}"></i>${m}</span><strong>${peak===null?"Sin dato":fmt(peak,1)+" m³/s"}</strong>`;
  box.appendChild(row);
 });
 const vals=forecasts.map(r=>r[selectedModel]).filter(v=>v!==null);const peak=vals.length?Math.max(...vals):null;
 const alert=$("alertBox");alert.className="alert-box";
 if(peak===null){alert.classList.add("neutral");alert.innerHTML="<strong>SIN PRONÓSTICO</strong><span>No hay datos válidos para el modelo seleccionado.</span>";}
 else if(peak>=C.thresholds.red){alert.classList.add("red");alert.innerHTML=`<strong>NIVEL ROJO</strong><span>Máximo pronosticado ${selectedModel}: ${fmt(peak,1)} m³/s. Supera el umbral rojo (${fmt(C.thresholds.red,0)} m³/s).</span>`;}
 else if(peak>=C.thresholds.orange){alert.classList.add("orange");alert.innerHTML=`<strong>NIVEL NARANJA</strong><span>Máximo pronosticado ${selectedModel}: ${fmt(peak,1)} m³/s. Supera el umbral naranja (${fmt(C.thresholds.orange,0)} m³/s).</span>`;}
 else if(peak>=C.thresholds.yellow){alert.classList.add("yellow");alert.innerHTML=`<strong>NIVEL AMARILLO</strong><span>Máximo pronosticado ${selectedModel}: ${fmt(peak,1)} m³/s. Supera el umbral amarillo (${fmt(C.thresholds.yellow,0)} m³/s).</span>`;}
 else{alert.classList.add("neutral");alert.innerHTML=`<strong>Sin superar umbrales</strong><span>Máximo pronosticado ${selectedModel}: ${fmt(peak,1)} m³/s. Se mantiene por debajo de ${fmt(C.thresholds.yellow,0)} m³/s.</span>`;}
}
function initMap(){
 map=L.map("map",{zoomControl:true}).setView([-3.768891,-80.456881],9);
 L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{attribution:"Tiles © Esri",maxZoom:19}).addTo(map);
 const stationIcon=L.divIcon({className:"station-pin",html:'<span></span><b>El Tigre</b>',iconSize:[90,28],iconAnchor:[8,14]});
 stationMarker=L.marker([C.stations.el_tigre.lat,C.stations.el_tigre.lon],{icon:stationIcon}).addTo(map)
  .bindPopup("<b>Estación hidrológica El Tigre</b><br>Latitud: -3.768891<br>Longitud: -80.456881");
}
async function fetchShapePart(ext){
 const url=`https://raw.githubusercontent.com/${C.githubOwner}/${C.githubRepo}/${C.branch}/${C.paths.watershed}.${ext}`;
 const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw new Error(`No se encontró ${C.paths.watershed}.${ext} (HTTP ${r.status})`);
 return ext==="prj"||ext==="pri"?await r.text():await r.arrayBuffer();
}
function mapCoordinates(coords,convert){
 if(Array.isArray(coords)&&typeof coords[0]==="number")return convert(coords);
 return coords.map(c=>mapCoordinates(c,convert));
}
async function loadShape(){
 try{
  // El repositorio contiene los componentes individuales del shapefile, no un ZIP.
  const [shpBuffer,dbfBuffer]=await Promise.all([fetchShapePart("shp"),fetchShapePart("dbf")]);
  const source=await shapefile.open(shpBuffer,dbfBuffer);
  const features=[];let item;
  while(!(item=await source.read()).done)features.push(item.value);
  if(!features.length)throw new Error("El shapefile no contiene entidades.");
  const geo={type:"FeatureCollection",features};
  let sample=null;
  const findPair=v=>{if(!Array.isArray(v))return null;if(typeof v[0]==="number"&&typeof v[1]==="number")return v;for(const q of v){const found=findPair(q);if(found)return found;}return null;};
  for(const f of features){sample=findPair(f.geometry?.coordinates);if(sample)break;}
  if(!sample)throw new Error("No se encontraron coordenadas en el shapefile.");
  const geographic=Math.abs(sample[0])<=180&&Math.abs(sample[1])<=90;
  if(!geographic){
   let projection=null;
   try{projection=await fetchShapePart("prj");}catch(_){}
   if(!projection){try{projection=await fetchShapePart("pri");}catch(_){}}
   if(!projection||!/GEOGCS|PROJCS|GEOGCRS|PROJCRS|GEODCRS/i.test(projection))
    throw new Error("Las coordenadas del shape están proyectadas y falta un archivo de proyección válido (.prj). El archivo .pri no sustituye al .prj si no contiene WKT.");
   proj4.defs("BASIN_SOURCE_CRS",projection);
   for(const f of features)if(f.geometry)f.geometry.coordinates=mapCoordinates(f.geometry.coordinates,xy=>proj4("BASIN_SOURCE_CRS","EPSG:4326",xy));
  }
  basinLayer=L.geoJSON(geo,{style:()=>({color:"#00e5ef",weight:3,fillColor:"#00b8cc",fillOpacity:.10}),onEachFeature:(f,l)=>{if(f.properties)l.bindPopup(Object.entries(f.properties).slice(0,8).map(([k,v])=>`<b>${k}:</b> ${v}`).join("<br>"));}}).addTo(map);
  const bounds=basinLayer.getBounds();if(stationMarker)bounds.extend(stationMarker.getLatLng());
  map.fitBounds(bounds,{padding:[24,24]});

 }catch(e){console.error("Error al cargar shapefile:",e);}
}
async function loadAll(){
 try{
  const [flowItems,rainFile,forecastFile]=await Promise.all([
   githubDir(C.paths.observedFlow),
   newestFile(C.paths.rainfall,C.rainfallPrefix,".xlsx"),
   newestFile(C.paths.forecast,C.forecastPrefix,".xlsx")
  ]);
  const flowFile=flowItems.find(x=>x.type==="file"&&x.name===C.observedFlowFilename);
  if(!flowFile)throw new Error(`No existe ${C.observedFlowFilename} en ${C.paths.observedFlow}`);
  const [csv,rainRows,forecastRows]=await Promise.all([rawText(flowFile),readExcel(rainFile),readExcel(forecastFile)]);
  observed=normalizeObserved(parseCSV(csv));rainfall=normalizeRain(rainRows);forecasts=normalizeForecast(forecastRows);
  if(!observed.some(r=>r.el_tigre!==null))throw new Error("El CSV no contiene caudales válidos de El Tigre.");
  if(!rainfall.length)throw new Error("El Excel de lluvia no contiene fechas válidas.");
  if(!forecasts.length)throw new Error("El Excel de pronóstico no contiene fechas válidas.");
  $("updatedAt").textContent="Datos cargados desde GitHub";
  drawRain();drawFlow();
 }catch(e){$("updatedAt").textContent="Error al actualizar datos";console.error("Error al cargar datos desde GitHub:",e);}
}
function wire(){
 $("modelTabs").addEventListener("click",e=>{const b=e.target.closest("button[data-model]");if(!b)return;selectedModel=b.dataset.model;document.querySelectorAll(".model-tabs button").forEach(x=>x.classList.toggle("selected",x===b));drawRain();drawFlow();});
 $("horizon").addEventListener("change",e=>{horizon=+e.target.value;drawRain();drawFlow();});
 $("showThresholds").addEventListener("change",e=>{showThresholds=e.target.checked;if(flowChart)flowChart.draw();});
 document.querySelectorAll("input[data-flow-model]").forEach(input=>{
  input.addEventListener("change",e=>{
   const model=e.target.dataset.flowModel;
   visibleFlowModels[model]=e.target.checked;
   if(flowChart){
    const index=["GFS","ECMWF","ICON","JMA"].indexOf(model)+1;
    flowChart.setDatasetVisibility(index,e.target.checked);
    flowChart.update();
   }
  });
 });
 $("refreshBtn").addEventListener("click",()=>{loadShape();loadAll();});
 $("fitMap").addEventListener("click",()=>{if(basinLayer){const b=basinLayer.getBounds();b.extend(stationMarker.getLatLng());map.fitBounds(b,{padding:[24,24]});}else map.setView(stationMarker.getLatLng(),11);});
 $("mapView").addEventListener("change",()=>{if(basinLayer){const b=basinLayer.getBounds();b.extend(stationMarker.getLatLng());map.fitBounds(b,{padding:[24,24]});}});
}
initMap();wire();loadShape();loadAll();
})();