(() => {
"use strict";
const C = window.APP_CONFIG;
const COLORS = {GFS:"#168cf4", ECMWF:"#ff9d18", ICON:"#00d27a", JMA:"#b45cff"};
let selectedModel="GFS", selectedStation="el_tigre", horizon=72;
let observed=[], rainfall=[], forecasts=[];
let rainChart=null, flowChart=null, map=null, basinLayer=null;
const $ = id => document.getElementById(id);
const fmt = (v,d=1) => Number.isFinite(Number(v)) ? Number(v).toLocaleString("es-PE",{minimumFractionDigits:d,maximumFractionDigits:d}) : "—";
const dateLabel = d => d instanceof Date && !isNaN(d) ? d.toLocaleString("es-PE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}) : String(d);
function parseDate(v){
  if(v instanceof Date) return v;
  if(typeof v==="number" && window.XLSX?.SSF) return XLSX.SSF.parse_date_code(v) ? new Date(Date.UTC(1899,11,30)+v*86400000) : null;
  const s=String(v??"").trim(); if(!s) return null;
  // CSV example: 26-11-26 14:00 or ISO-like timestamp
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
function normalizeObserved(rows){
  return rows.map(r=>({date:parseDate(r.fecha_hora),el_tigre:toNum(r.caudal_el_tigre_m3s),cabo_inga:toNum(r.caudal_cabo_inga_m3s)})).filter(r=>r.date).sort((a,b)=>a.date-b.date);
}
function normalizeRain(rows){
  return rows.map(r=>({date:parseDate(r.Fecha),GFS:toNum(r.GFS_mm_h),ECMWF:toNum(r.ECMWF_mm_h),ICON:toNum(r.ICON_mm_h),JMA:toNum(r.JMA_mm_h)})).filter(r=>r.date).sort((a,b)=>a.date-b.date);
}
function normalizeForecast(rows){
  return rows.map(r=>({date:parseDate(r.Fecha),GFS:toNum(r.GFS),ECMWF:toNum(r.ECMWF),ICON:toNum(r.ICON),JMA:toNum(r.JMA)})).filter(r=>r.date).sort((a,b)=>a.date-b.date);
}
function niceChartOptions(yTitle,beginAtZero=true){
 return {responsive:true,maintainAspectRatio:false,interaction:{mode:"index",intersect:false},plugins:{legend:{display:false},tooltip:{backgroundColor:"#06172b",titleColor:"#fff",bodyColor:"#dbeafe",borderColor:"#1785a8",borderWidth:1}},scales:{x:{ticks:{color:"#a9c0d3",maxRotation:0,autoSkip:true,maxTicksLimit:12,font:{size:9}},grid:{color:"#18354d"}},y:{beginAtZero, title:{display:true,text:yTitle,color:"#b9cede",font:{size:10}},ticks:{color:"#a9c0d3",font:{size:9}},grid:{color:"#18354d"}}}};
}
function drawRain(){
 const rows=rainfall.slice(-horizon);
 const labels=rows.map(r=>dateLabel(r.date)), vals=rows.map(r=>r[selectedModel]);
 let sum=0;const cumulative=vals.map(v=>{sum+=v??0;return +sum.toFixed(3)});
 const data={labels,datasets:[
  {type:"bar",label:`Lluvia horaria ${selectedModel} (mm/h)`,data:vals,backgroundColor:COLORS[selectedModel]+"cc",borderColor:COLORS[selectedModel],borderWidth:1,yAxisID:"y"},
  {type:"line",label:"Lluvia acumulada (mm)",data:cumulative,borderColor:"#ffb02e",backgroundColor:"#ffb02e22",fill:false,tension:.25,pointRadius:0,borderWidth:2,yAxisID:"y1"}
 ]};
 if(rainChart)rainChart.destroy();
 const opts=niceChartOptions("Precipitación horaria (mm/h)");
 opts.scales.y1={position:"right",beginAtZero:true,title:{display:true,text:"Acumulada (mm)",color:"#ffbd4a",font:{size:10}},ticks:{color:"#ffbd4a",font:{size:9}},grid:{drawOnChartArea:false}};
 rainChart=new Chart($("rainChart"),{data,options:opts});
 $("rainTotal").textContent=`Acumulado de los datos disponibles: ${fmt(sum,1)} mm`;
 const lastRain=[...vals].reverse().find(v=>v!==null);
 $("currentRain").textContent=lastRain!==undefined?`${fmt(lastRain,2)} mm/h`:"—";
 $("rainSource").textContent=`Producto: ${selectedModel}`;
}
function thresholdLines(){
 return [C.thresholds.yellow,C.thresholds.orange,C.thresholds.red].map((v,i)=>({type:"line",label:["Amarillo","Naranja","Rojo"][i],data:[],borderColor:["#ffe600","#ff9d18","#ff3448"][i],borderDash:[6,5],borderWidth:1.5,pointRadius:0}));
}
function drawFlow(){
 const key=selectedStation;
 const obs=observed.filter(r=>r[key]!==null).slice(-horizon);
 const fc=forecasts.slice(0,horizon);
 const labels=Array.from(new Set([...obs.map(r=>+r.date),...fc.map(r=>+r.date)])).sort((a,b)=>a-b).map(t=>dateLabel(new Date(t)));
 const datasets=[{label:"Caudal observado",data:obs.map(r=>({x:dateLabel(r.date),y:r[key]})),borderColor:"#f4f8ff",backgroundColor:"#f4f8ff",pointRadius:1.8,pointHoverRadius:4,borderWidth:2,tension:.2,spanGaps:false}];
 if(key==="el_tigre"){
  ["GFS","ECMWF","ICON","JMA"].forEach(m=>datasets.push({label:`Pronóstico ${m}`,data:fc.filter(r=>r[m]!==null).map(r=>({x:dateLabel(r.date),y:r[m]})),borderColor:COLORS[m],backgroundColor:COLORS[m],pointRadius:0,borderWidth:m===selectedModel?3:1.7,borderDash:m===selectedModel?[]:[5,3],tension:.2,spanGaps:false}));
 }
 if(flowChart)flowChart.destroy();
 const opts=niceChartOptions("Caudal (m³/s)");opts.plugins.legend={display:true,labels:{color:"#d8e5f0",boxWidth:16,font:{size:9}}};
 opts.scales.x.ticks.maxTicksLimit=11;
 flowChart=new Chart($("flowChart"),{type:"line",data:{labels,datasets},options:opts});
 $("stationTitle").textContent=`Estación ${key==="el_tigre"?"El Tigre":"Cabo Inga"}`;
 const vals=obs.map(r=>r[key]).filter(v=>v!==null);
 $("currentFlow").textContent=vals.length?`${fmt(vals[vals.length-1],1)} m³/s`:"Sin dato";
 $("observedMax").textContent=vals.length?`${fmt(Math.max(...vals),1)} m³/s`:"—";
 updateSummary();
}
function updateSummary(){
 const box=$("modelSummary");box.innerHTML="";
 if(selectedStation!=="el_tigre"){
  box.innerHTML='<p class="muted">El Excel de pronóstico disponible corresponde únicamente a El Tigre. No se dibuja ni se atribuye ese pronóstico a Cabo Inga.</p>';
  const alert=$("alertBox");alert.className="alert-box neutral";alert.innerHTML="<strong>PRONÓSTICO NO DISPONIBLE</strong><span>Falta un archivo de pronóstico específico para Cabo Inga.</span>";return;
 }
 ["GFS","ECMWF","ICON","JMA"].forEach(m=>{
  const vals=forecasts.map(r=>r[m]).filter(v=>v!==null);const peak=vals.length?Math.max(...vals):null;
  const row=document.createElement("div");row.className="summary-row";
  row.innerHTML=`<span><i class="model-dot" style="background:${COLORS[m]}"></i>${m}</span><strong>${peak===null?"Sin dato":fmt(peak,1)+" m³/s"}</strong>`;
  box.appendChild(row);
 });
 const vals=forecasts.map(r=>r[selectedModel]).filter(v=>v!==null);const peak=vals.length?Math.max(...vals):null;
 const alert=$("alertBox");alert.className="alert-box";
 if(peak===null){alert.classList.add("neutral");alert.innerHTML="<strong>SIN PRONÓSTICO</strong><span>No hay datos válidos para el modelo seleccionado.</span>";}
 else if(peak>=C.thresholds.red){alert.classList.add("red");alert.innerHTML=`<strong>NIVEL ROJO</strong><span>Máximo ${selectedModel}: ${fmt(peak,1)} m³/s. Supera el umbral configurado de ${fmt(C.thresholds.red,0)} m³/s.</span>`;}
 else if(peak>=C.thresholds.orange){alert.classList.add("orange");alert.innerHTML=`<strong>NIVEL NARANJA</strong><span>Máximo ${selectedModel}: ${fmt(peak,1)} m³/s.</span>`;}
 else if(peak>=C.thresholds.yellow){alert.classList.add("yellow");alert.innerHTML=`<strong>NIVEL AMARILLO</strong><span>Máximo ${selectedModel}: ${fmt(peak,1)} m³/s.</span>`;}
 else{alert.classList.add("neutral");alert.innerHTML=`<strong>Sin superar umbrales</strong><span>Máximo ${selectedModel}: ${fmt(peak,1)} m³/s.</span>`;}
}
function initMap(){
 map=L.map("map",{zoomControl:true}).setView([-3.65,-80.45],8);
 L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{attribution:"Tiles © Esri",maxZoom:19}).addTo(map);
}
async function loadShape(){
 try{
  const r=await fetch(`https://raw.githubusercontent.com/${C.githubOwner}/${C.githubRepo}/${C.branch}/${C.paths.watershed}`,{cache:"no-store"});
  if(!r.ok)throw new Error("No se encontró el ZIP del shapefile");
  const geo=await shp(await r.arrayBuffer());
  basinLayer=L.geoJSON(geo,{style:()=>({color:"#00e5ef",weight:3,fillColor:"#00b8cc",fillOpacity:.10}),onEachFeature:(f,l)=>{if(f.properties)l.bindPopup(Object.entries(f.properties).slice(0,8).map(([k,v])=>`<b>${k}:</b> ${v}`).join("<br>"));}}).addTo(map);
  map.fitBounds(basinLayer.getBounds(),{padding:[20,20]});
  $("fileStatus").innerHTML+='<span class="ok">✓ Cuenca cargada</span>';
 }catch(e){$("fileStatus").innerHTML+='<span class="err">⚠ Shape: '+e.message+'</span>';}
}
async function loadAll(){
 $("loadStatus").textContent="Buscando archivos en GitHub...";
 $("fileStatus").textContent="";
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
  if(!observed.length)throw new Error("El CSV no contiene registros válidos de caudal.");
  if(!rainfall.length)throw new Error("El Excel de lluvia no contiene fechas válidas.");
  if(!forecasts.length)throw new Error("El Excel de pronóstico no contiene fechas válidas.");
  $("rainFile").textContent=`Lluvia: ${rainFile.name}`;
  $("fileStatus").innerHTML=`<span class="ok">✓ Caudal: ${flowFile.name}</span><span class="ok">✓ Lluvia: ${rainFile.name}</span><span class="ok">✓ Pronóstico: ${forecastFile.name}</span>`;
  $("updatedAt").textContent="Datos cargados desde GitHub";
  $("loadStatus").textContent=`Lectura correcta: ${observed.length} registros observados, ${rainfall.length} registros de lluvia y ${forecasts.length} horas de pronóstico.`;
  drawRain();drawFlow();
 }catch(e){$("loadStatus").textContent="Error al cargar datos: "+e.message;$("fileStatus").innerHTML='<span class="err">Revisa las carpetas y nombres de archivos indicados en config.js.</span>';console.error(e);}
}
function wire(){
 $("modelTabs").addEventListener("click",e=>{const b=e.target.closest("button[data-model]");if(!b)return;selectedModel=b.dataset.model;document.querySelectorAll(".model-tabs button").forEach(x=>x.classList.toggle("selected",x===b));drawRain();drawFlow();});
 $("station").addEventListener("change",e=>{selectedStation=e.target.value;drawFlow();});
 $("horizon").addEventListener("change",e=>{horizon=+e.target.value;drawRain();drawFlow();});
 $("refreshBtn").addEventListener("click",loadAll);
 $("fitMap").addEventListener("click",()=>{if(basinLayer)map.fitBounds(basinLayer.getBounds(),{padding:[20,20]});});
 $("mapView").addEventListener("change",e=>{if(e.target.value==="basin"&&basinLayer)map.fitBounds(basinLayer.getBounds(),{padding:[20,20]});});
}
initMap();wire();loadShape();loadAll();
})();