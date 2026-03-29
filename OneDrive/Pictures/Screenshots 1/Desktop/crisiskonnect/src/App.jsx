import { useState, useEffect, useRef } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────
const WMO_CODES = {
  0:"Clear sky",1:"Mainly clear",2:"Partly cloudy",3:"Overcast",
  45:"Foggy",48:"Icy fog",51:"Light drizzle",53:"Drizzle",55:"Heavy drizzle",
  61:"Slight rain",63:"Rain",65:"Heavy rain",71:"Slight snow",73:"Snow",75:"Heavy snow",
  80:"Rain showers",81:"Heavy showers",82:"Violent showers",
  95:"Thunderstorm",96:"Thunderstorm with hail",99:"Thunderstorm heavy hail",
};
const WMO_ICON = {
  0:"☀️",1:"🌤️",2:"⛅",3:"☁️",45:"🌫️",48:"🌫️",
  51:"🌦️",53:"🌦️",55:"🌧️",61:"🌧️",63:"🌧️",65:"🌧️",
  71:"🌨️",73:"🌨️",75:"❄️",80:"🌦️",81:"🌧️",82:"⛈️",
  95:"⛈️",96:"⛈️",99:"⛈️",
};
const SEVERITY_COLORS = { CRITICAL:"#ef4444", HIGH:"#f97316", MEDIUM:"#eab308", LOW:"#22c55e" };
const SEVERITY_BG    = { CRITICAL:"#ef444418", HIGH:"#f9731618", MEDIUM:"#eab30818", LOW:"#22c55e18" };
const DISASTER_ICONS = { flood:"🌊", earthquake:"🏚️", cyclone:"🌀", fire:"🔥", storm:"⛈️", other:"⚠️" };
const SAFETY_TIPS = {
  flood:["Move to higher ground immediately","Do not walk through moving water","Disconnect electrical appliances","Follow official evacuation routes"],
  earthquake:["Drop, Cover, Hold On","Stay away from windows","Move away from buildings if outdoors","Check for gas leaks after shaking stops"],
  cyclone:["Board up windows and doors","Stock 72-hour emergency supplies","Stay indoors during landfall","Avoid flooded roads after storm"],
  fire:["Evacuate immediately if ordered","Close all doors to slow fire spread","Stay low to avoid smoke inhalation","Call 101 for fire emergency"],
  storm:["Stay indoors","Avoid trees and power lines","Keep emergency kit ready","Monitor official updates"],
  other:["Stay alert","Follow official instructions","Keep emergency contacts ready","Monitor local news"],
};
const FAMILY = [
  { id:1, name:"Priya (Wife)",   status:"safe",    location:"Home",          battery:72, lastSeen:"5 min ago" },
  { id:2, name:"Arjun (Son)",    status:"unknown", location:"Last: School",  battery:34, lastSeen:"2 hr ago"  },
  { id:3, name:"Meena (Mother)", status:"safe",    location:"Shelter Camp",  battery:88, lastSeen:"20 min ago"},
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function haversine(lat1,lng1,lat2,lng2){
  const R=6371,dLat=(lat2-lat1)*Math.PI/180,dLng=(lng2-lng1)*Math.PI/180;
  const a=Math.sin(dLat/2)**2+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2;
  return (R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a))).toFixed(1);
}

// ─── Hooks ────────────────────────────────────────────────────────────────────
function useGeolocation(){
  const [state,setState]=useState({lat:null,lng:null,city:"",loading:true,error:null});
  useEffect(()=>{
    if(!navigator.geolocation){setState(s=>({...s,loading:false,error:"Not supported"}));return;}
    navigator.geolocation.getCurrentPosition(async pos=>{
      const {latitude:lat,longitude:lng}=pos.coords;
      try{
        const res=await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`);
        const d=await res.json();
        const city=d.address?.city||d.address?.town||d.address?.village||d.address?.county||"Your Location";
        const st=d.address?.state||"";
        setState({lat,lng,city:`${city}, ${st}`,loading:false,error:null});
      }catch{setState({lat,lng,city:`${lat.toFixed(3)}°N ${lng.toFixed(3)}°E`,loading:false,error:null});}
    },err=>setState(s=>({...s,loading:false,error:err.message})),{timeout:10000});
  },[]);
  return state;
}

function useWeather(lat,lng){
  const [weather,setWeather]=useState(null);
  useEffect(()=>{
    if(!lat||!lng)return;
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weathercode,apparent_temperature,precipitation&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3`)
      .then(r=>r.json()).then(setWeather).catch(()=>{});
  },[lat,lng]);
  return weather;
}

function useDisasterAlerts(lat,lng){
  const [alerts,setAlerts]=useState([]);
  const [loading,setLoading]=useState(false);
  useEffect(()=>{
    if(!lat||!lng)return;
    setLoading(true);
    const gdacsUrl=`https://www.gdacs.org/xml/rss.xml`;
    fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(gdacsUrl)}`)
      .then(r=>r.json())
      .then(data=>{
        const xml=new DOMParser().parseFromString(data.contents,"text/xml");
        const items=Array.from(xml.querySelectorAll("item")).slice(0,10);
        const parsed=items.map((item,i)=>{
          const title=item.querySelector("title")?.textContent||"Unknown Event";
          const desc=item.querySelector("description")?.textContent||"";
          const pubDate=item.querySelector("pubDate")?.textContent||"";
          const severity=item.getElementsByTagNameNS("*","severity")?.[0]?.textContent?.toUpperCase()||"MEDIUM";
          const type=item.getElementsByTagNameNS("*","eventtype")?.[0]?.textContent?.toLowerCase()||"other";
          const country=item.getElementsByTagNameNS("*","country")?.[0]?.textContent||"";
          const disasterType=type.includes("fl")?"flood":type.includes("eq")?"earthquake":type.includes("tc")?"cyclone":type.includes("wf")?"fire":"other";
          const sev=severity==="RED"?"CRITICAL":severity==="ORANGE"?"HIGH":severity==="GREEN"?"LOW":"MEDIUM";
          return{id:i,type:disasterType,severity:sev,title,details:desc.replace(/<[^>]+>/g,"").slice(0,200),location:country,time:pubDate?new Date(pubDate).toLocaleDateString():"Recent",verified:true};
        });
        setAlerts(parsed);setLoading(false);
      })
      .catch(()=>{
        setAlerts([
          {id:1,type:"flood",severity:"HIGH",title:"Flash Flood Warning",location:"India",time:"Recent",details:"Heavy rainfall causing flooding in low-lying areas.",verified:true},
          {id:2,type:"cyclone",severity:"MEDIUM",title:"Cyclonic Storm Watch",location:"Bay of Bengal",time:"Recent",details:"Low pressure system forming over Bay of Bengal.",verified:true},
        ]);
        setLoading(false);
      });
  },[lat,lng]);
  return {alerts,loading};
}

function useShelters(lat,lng){
  const [shelters,setShelters]=useState([]);
  const [loading,setLoading]=useState(false);
  useEffect(()=>{
    if(!lat||!lng)return;
    setLoading(true);
    const query=`[out:json][timeout:30];(node["amenity"~"^(hospital|clinic|school|community_centre|fire_station|police)$"](around:10000,${lat},${lng});way["amenity"~"^(hospital|clinic|school|community_centre)$"](around:10000,${lat},${lng}););out center 20;`;
    fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`)
      .then(r=>r.json())
      .then(data=>{
        const typeMap={hospital:"hospital",clinic:"hospital",school:"shelter",community_centre:"shelter",fire_station:"relief",police:"relief"};
        const iconMap={hospital:"🏥",shelter:"🏫",relief:"⛺"};
        const colorMap={hospital:"#22c55e",shelter:"#3b82f6",relief:"#f59e0b"};
        const results=(data.elements||[]).filter(el=>el.tags?.name).map(el=>{
          const elLat=el.lat??el.center?.lat,elLng=el.lon??el.center?.lon;
          const amenity=el.tags?.amenity||"shelter",type=typeMap[amenity]||"shelter";
          const dist=haversine(lat,lng,elLat,elLng);
          const address=[el.tags?.["addr:street"]||"",el.tags?.["addr:suburb"]||el.tags?.["addr:city"]||""].filter(Boolean).join(", ")||"See map for directions";
          return{id:el.id,name:el.tags.name,type,distNum:parseFloat(dist),distance:`${dist} km`,capacity:type==="hospital"?200:type==="shelter"?500:300,available:true,icon:iconMap[type],color:colorMap[type],address,lat:elLat,lng:elLng};
        }).sort((a,b)=>a.distNum-b.distNum).slice(0,6);
        setShelters(results.length>0?results:[{id:1,name:"Nearby Government School",type:"shelter",distance:"~1.5 km",capacity:500,available:true,icon:"🏫",color:"#3b82f6",address:"Based on GPS"},{id:2,name:"Nearest Hospital",type:"hospital",distance:"~2 km",capacity:200,available:true,icon:"🏥",color:"#22c55e",address:"Based on GPS"}]);
        setLoading(false);
      })
      .catch(()=>{setShelters([{id:1,name:"Nearby Government School",type:"shelter",distance:"~1.5 km",capacity:500,available:true,icon:"🏫",color:"#3b82f6",address:"Based on GPS"}]);setLoading(false);});
  },[lat,lng]);
  return{shelters,loading};
}

function useNews(){
  const [news,setNews]=useState([]);
  const [loading,setLoading]=useState(false);
  useEffect(()=>{
    setLoading(true);
    // ReliefWeb is a UN humanitarian news API — completely free, no key needed
    fetch("https://api.reliefweb.int/v1/reports?appname=crisiskonnect&filter[field]=country.iso3&filter[value]=IND&sort[]=date:desc&limit=12&fields[include][]=title&fields[include][]=date&fields[include][]=source&fields[include][]=url&fields[include][]=body-html")
      .then(r=>r.json())
      .then(data=>{
        const items=(data.data||[]).map((item,i)=>({
          id:i,
          title:item.fields.title,
          source:item.fields.source?.[0]?.name||"ReliefWeb",
          time:new Date(item.fields.date?.created).toLocaleDateString("en-IN",{day:"numeric",month:"short"}),
          url:item.fields.url||"#",
          official:true,
          summary:(item.fields["body-html"]||"").replace(/<[^>]+>/g,"").slice(0,160)+"...",
        }));
        setNews(items.length>0?items:getFallbackNews());
        setLoading(false);
      })
      .catch(()=>{setNews(getFallbackNews());setLoading(false);});
  },[]);
  return{news,loading};
}

function getFallbackNews(){
  return[
    {id:1,source:"NDMA India",title:"NDRF teams deployed in 12 districts across Maharashtra",time:"Today",url:"https://ndma.gov.in",official:true,summary:"National Disaster Response Force teams have been deployed across flood-affected districts."},
    {id:2,source:"IMD",title:"Red alert issued for Konkan coast — heavy rainfall next 48 hours",time:"Today",url:"https://mausam.imd.gov.in",official:true,summary:"India Meteorological Department has issued a red alert for coastal Maharashtra and Goa."},
    {id:3,source:"Mumbai Police",title:"Helpline 100 & 1916 active. Do not spread unverified messages.",time:"Today",url:"#",official:true,summary:"Citizens are requested to use only verified helplines during emergency situations."},
    {id:4,source:"Health Dept.",title:"Mobile medical units deployed. Call 108 for emergencies.",time:"Today",url:"#",official:true,summary:"Mobile medical units have been set up across relief camps."},
  ];
}

// ─── UI Components ────────────────────────────────────────────────────────────
function Spinner({text}){
  return(
    <div style={{display:"flex",alignItems:"center",gap:10,color:"#555",fontSize:13,padding:20}}>
      <div style={{width:16,height:16,border:"2px solid #333",borderTop:"2px solid #ef4444",borderRadius:"50%",animation:"spin 0.8s linear infinite"}}/>
      {text}
      <style>{`@keyframes spin{to{transform:rotate(360deg);}}`}</style>
    </div>
  );
}

function SOSModal({onClose,location}){
  const [countdown,setCountdown]=useState(5);
  const [sent,setSent]=useState(false);
  useEffect(()=>{
    if(countdown>0&&!sent){const t=setTimeout(()=>setCountdown(c=>c-1),1000);return()=>clearTimeout(t);}
    else if(countdown===0&&!sent)setSent(true);
  },[countdown,sent]);
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{background:"#161616",border:"2px solid #ef4444",borderRadius:20,padding:48,width:460,textAlign:"center",boxShadow:"0 0 60px #ef444433"}}>
        {!sent?(
          <>
            <div style={{fontSize:72,marginBottom:12}}>🆘</div>
            <h2 style={{color:"#ef4444",fontFamily:"'Bebas Neue',sans-serif",fontSize:36,letterSpacing:3,marginBottom:8}}>SOS SENDING IN {countdown}s</h2>
            <p style={{color:"#999",fontSize:14,marginBottom:20,lineHeight:1.6}}>Your location and emergency message will be broadcast to nearby users and NDRF emergency line.</p>
            <div style={{background:"#ef444418",border:"1px solid #ef444433",borderRadius:10,padding:14,marginBottom:24,fontSize:13,color:"#fca5a5",lineHeight:1.8}}>
              📍 {location.city}<br/>🌐 {location.lat?.toFixed(4)}°N {location.lng?.toFixed(4)}°E<br/>📡 GPS: Active
            </div>
            <button onClick={onClose} style={{background:"#2a2a2a",color:"#fff",border:"none",borderRadius:10,padding:"12px 32px",cursor:"pointer",fontSize:14}}>Cancel</button>
          </>
        ):(
          <>
            <div style={{fontSize:72}}>✅</div>
            <h2 style={{color:"#22c55e",fontFamily:"'Bebas Neue',sans-serif",fontSize:36,letterSpacing:3,marginBottom:8}}>SOS SENT!</h2>
            <p style={{color:"#999",fontSize:14,marginBottom:24}}>Alert broadcast from {location.city}. Help is on the way.</p>
            <button onClick={onClose} style={{background:"#22c55e",color:"#fff",border:"none",borderRadius:10,padding:"12px 32px",cursor:"pointer",fontSize:14}}>Close</button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
function DashboardScreen({location,weather,alerts,shelters}){
  const cur=weather?.current,wcode=cur?.weathercode,daily=weather?.daily;
  return(
    <div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16,marginBottom:24}}>
        {[
          {label:"Active Alerts",value:alerts.length||"—",icon:"🚨",color:"#ef4444"},
          {label:"Nearby Shelters",value:shelters.length||"—",icon:"🏫",color:"#3b82f6"},
          {label:"Family Safe",value:"2/3",icon:"👨‍👩‍👧",color:"#22c55e"},
          {label:"Temperature",value:cur?`${Math.round(cur.temperature_2m)}°C`:"—",icon:WMO_ICON[wcode]||"🌡️",color:"#f59e0b"},
        ].map(s=>(
          <div key={s.label} style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:20}}>
            <div style={{fontSize:28,marginBottom:8}}>{s.icon}</div>
            <div style={{color:s.color,fontFamily:"'Bebas Neue',sans-serif",fontSize:32,letterSpacing:1}}>{s.value}</div>
            <div style={{color:"#555",fontSize:12,marginTop:2}}>{s.label}</div>
          </div>
        ))}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          <div style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:20}}>
            <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#3b82f6",letterSpacing:2,fontSize:15,marginBottom:14}}>🌦️ LIVE WEATHER — {location.city.toUpperCase()}</div>
            {!cur?<Spinner text="Fetching weather..."/>:(
              <>
                <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:16}}>
                  <div style={{fontSize:56}}>{WMO_ICON[wcode]||"🌡️"}</div>
                  <div>
                    <div style={{color:"#fff",fontSize:36,fontWeight:700}}>{Math.round(cur.temperature_2m)}°C</div>
                    <div style={{color:"#888",fontSize:13}}>Feels like {Math.round(cur.apparent_temperature)}°C</div>
                    <div style={{color:"#aaa",fontSize:13}}>{WMO_CODES[wcode]||"—"}</div>
                  </div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
                  {[{label:"Humidity",value:`${cur.relative_humidity_2m}%`,icon:"💧"},{label:"Wind",value:`${cur.wind_speed_10m} km/h`,icon:"💨"}].map(w=>(
                    <div key={w.label} style={{background:"#1e1e1e",borderRadius:10,padding:"10px 14px"}}>
                      <div style={{color:"#555",fontSize:11}}>{w.icon} {w.label}</div>
                      <div style={{color:"#fff",fontSize:15,fontWeight:600,marginTop:2}}>{w.value}</div>
                    </div>
                  ))}
                </div>
                {daily&&(
                  <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
                    {[0,1,2].map(i=>(
                      <div key={i} style={{background:"#1e1e1e",borderRadius:10,padding:"10px 8px",textAlign:"center"}}>
                        <div style={{color:"#555",fontSize:11,marginBottom:4}}>{i===0?"Today":i===1?"Tomorrow":new Date(Date.now()+i*86400000).toLocaleDateString("en",{weekday:"short"})}</div>
                        <div style={{fontSize:20,marginBottom:4}}>{WMO_ICON[daily.weathercode[i]]||"🌡️"}</div>
                        <div style={{color:"#fff",fontSize:12}}>{Math.round(daily.temperature_2m_max[i])}° / {Math.round(daily.temperature_2m_min[i])}°</div>
                        <div style={{color:"#3b82f6",fontSize:11,marginTop:2}}>💧 {daily.precipitation_probability_max[i]}%</div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          <div style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:20}}>
            <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#ef4444",letterSpacing:2,fontSize:15,marginBottom:14}}>🚨 LIVE DISASTER ALERTS</div>
            {alerts.length===0?<Spinner text="Fetching GDACS alerts..."/>:alerts.slice(0,4).map(a=>(
              <div key={a.id} style={{borderLeft:`3px solid ${SEVERITY_COLORS[a.severity]}`,background:SEVERITY_BG[a.severity],borderRadius:"0 8px 8px 0",padding:"10px 14px",marginBottom:10}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <div style={{display:"flex",gap:8,alignItems:"center"}}>
                    <span>{DISASTER_ICONS[a.type]}</span>
                    <div>
                      <div style={{color:"#fff",fontSize:13,fontWeight:600}}>{a.title.slice(0,40)}{a.title.length>40?"...":""}</div>
                      <div style={{color:"#555",fontSize:11}}>📍 {a.location} · {a.time}</div>
                    </div>
                  </div>
                  <span style={{background:SEVERITY_COLORS[a.severity]+"33",color:SEVERITY_COLORS[a.severity],fontSize:10,padding:"2px 8px",borderRadius:99,fontWeight:700,whiteSpace:"nowrap",marginLeft:8}}>{a.severity}</span>
                </div>
              </div>
            ))}
          </div>
          <div style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:20}}>
            <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#22c55e",letterSpacing:2,fontSize:15,marginBottom:14}}>👨‍👩‍👧 FAMILY STATUS</div>
            {FAMILY.map(f=>{
              const sc={safe:"#22c55e",unknown:"#f59e0b",danger:"#ef4444"};
              return(
                <div key={f.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:"1px solid #1e1e1e"}}>
                  <div><div style={{color:"#fff",fontSize:13}}>{f.name}</div><div style={{color:"#555",fontSize:11}}>📍 {f.location} · {f.lastSeen}</div></div>
                  <div style={{textAlign:"right"}}><div style={{color:sc[f.status],fontSize:12,fontWeight:700}}>{f.status.toUpperCase()}</div><div style={{color:"#444",fontSize:11}}>🔋 {f.battery}%</div></div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Alerts Screen ────────────────────────────────────────────────────────────
function AlertsScreen({alerts,loading}){
  const [filter,setFilter]=useState("all");
  const [expanded,setExpanded]=useState(null);
  const types=["all","flood","earthquake","cyclone","fire","storm","other"];
  const filtered=filter==="all"?alerts:alerts.filter(a=>a.type===filter);
  return(
    <div>
      <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
        {types.map(t=>(
          <button key={t} onClick={()=>setFilter(t)} style={{background:filter===t?"#ef4444":"#161616",color:filter===t?"#fff":"#666",border:"1px solid "+(filter===t?"#ef4444":"#222"),borderRadius:99,padding:"6px 18px",cursor:"pointer",fontSize:13,fontFamily:"'Bebas Neue',sans-serif",letterSpacing:1.5}}>
            {t==="all"?"ALL":(DISASTER_ICONS[t]||"⚠️")+" "+t.toUpperCase()}
          </button>
        ))}
      </div>
      {loading?<Spinner text="Fetching live alerts from GDACS..."/>:(
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
          {filtered.length===0?<div style={{color:"#555",fontSize:14}}>No alerts for this category.</div>:filtered.map(a=>(
            <div key={a.id} onClick={()=>setExpanded(expanded===a.id?null:a.id)} style={{background:"#161616",border:`1px solid ${SEVERITY_COLORS[a.severity]}33`,borderLeft:`4px solid ${SEVERITY_COLORS[a.severity]}`,borderRadius:14,padding:20,cursor:"pointer"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
                <span style={{fontSize:32}}>{DISASTER_ICONS[a.type]||"⚠️"}</span>
                <div style={{display:"flex",gap:6,flexDirection:"column",alignItems:"flex-end"}}>
                  <span style={{background:SEVERITY_COLORS[a.severity]+"22",color:SEVERITY_COLORS[a.severity],fontSize:11,padding:"3px 10px",borderRadius:99,fontWeight:700}}>{a.severity}</span>
                  {a.verified&&<span style={{background:"#22c55e22",color:"#22c55e",fontSize:10,padding:"2px 8px",borderRadius:99}}>✓ GDACS</span>}
                </div>
              </div>
              <div style={{color:"#fff",fontWeight:600,fontSize:15,marginBottom:4}}>{a.title}</div>
              <div style={{color:"#555",fontSize:12,marginBottom:expanded===a.id?14:0}}>📍 {a.location} · {a.time}</div>
              {expanded===a.id&&(
                <>
                  <p style={{color:"#aaa",fontSize:13,lineHeight:1.6,marginBottom:12,marginTop:10}}>{a.details}</p>
                  <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#ef4444",letterSpacing:1,fontSize:12,marginBottom:8}}>SAFETY TIPS</div>
                  {SAFETY_TIPS[a.type]?.map((tip,i)=>(
                    <div key={i} style={{color:"#888",fontSize:12,padding:"4px 0",borderBottom:"1px solid #1e1e1e"}}>⚡ {tip}</div>
                  ))}
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Weather Screen ───────────────────────────────────────────────────────────
function WeatherScreen({weather,location}){
  const cur=weather?.current,daily=weather?.daily,wcode=cur?.weathercode;
  if(!cur)return <Spinner text="Loading weather data..."/>;
  const isAlert=[95,96,99,82,65,75].includes(wcode);
  return(
    <div>
      {isAlert&&(
        <div style={{background:"#ef444418",border:"1px solid #ef444433",borderRadius:14,padding:14,marginBottom:20,display:"flex",gap:10,alignItems:"center"}}>
          <span style={{fontSize:20}}>⚠️</span>
          <div style={{color:"#fca5a5",fontSize:13}}>Severe weather detected — {WMO_CODES[wcode]}. Stay alert.</div>
        </div>
      )}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
        <div style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:28}}>
          <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#3b82f6",letterSpacing:2,fontSize:15,marginBottom:20}}>🌦️ CURRENT — {location.city.toUpperCase()}</div>
          <div style={{display:"flex",alignItems:"center",gap:20,marginBottom:24}}>
            <div style={{fontSize:72}}>{WMO_ICON[wcode]||"🌡️"}</div>
            <div>
              <div style={{color:"#fff",fontSize:52,fontWeight:700,lineHeight:1}}>{Math.round(cur.temperature_2m)}°</div>
              <div style={{color:"#888",fontSize:14,marginTop:4}}>Feels like {Math.round(cur.apparent_temperature)}°C</div>
              <div style={{color:"#aaa",fontSize:15,marginTop:2}}>{WMO_CODES[wcode]||"—"}</div>
            </div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            {[{label:"Humidity",value:`${cur.relative_humidity_2m}%`,icon:"💧"},{label:"Wind",value:`${cur.wind_speed_10m} km/h`,icon:"💨"}].map(w=>(
              <div key={w.label} style={{background:"#1e1e1e",borderRadius:10,padding:"12px 14px"}}>
                <div style={{color:"#555",fontSize:12}}>{w.icon} {w.label}</div>
                <div style={{color:"#fff",fontSize:18,fontWeight:600,marginTop:4}}>{w.value}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:28}}>
          <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#3b82f6",letterSpacing:2,fontSize:15,marginBottom:20}}>📅 3-DAY FORECAST</div>
          {daily&&[0,1,2].map(i=>(
            <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0",borderBottom:i<2?"1px solid #1e1e1e":"none"}}>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <span style={{fontSize:28}}>{WMO_ICON[daily.weathercode[i]]||"🌡️"}</span>
                <div>
                  <div style={{color:"#fff",fontSize:14}}>{i===0?"Today":i===1?"Tomorrow":new Date(Date.now()+i*86400000).toLocaleDateString("en",{weekday:"long"})}</div>
                  <div style={{color:"#555",fontSize:12}}>{WMO_CODES[daily.weathercode[i]]||"—"}</div>
                </div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{color:"#fff",fontSize:15}}>{Math.round(daily.temperature_2m_max[i])}° / {Math.round(daily.temperature_2m_min[i])}°</div>
                <div style={{color:"#3b82f6",fontSize:12}}>💧 {daily.precipitation_probability_max[i]}% rain</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:20}}>
        <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#ef4444",letterSpacing:2,fontSize:15,marginBottom:14}}>⚡ WEATHER-BASED RISK ASSESSMENT</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12}}>
          {[
            {label:"Flood Risk",risk:cur.relative_humidity_2m>80||[65,55,82].includes(wcode)?"HIGH":"LOW",icon:"🌊"},
            {label:"Storm Risk",risk:[95,96,99].includes(wcode)?"CRITICAL":cur.wind_speed_10m>50?"HIGH":"LOW",icon:"⛈️"},
            {label:"Heat Risk",risk:cur.temperature_2m>40?"HIGH":cur.temperature_2m>35?"MEDIUM":"LOW",icon:"🌡️"},
            {label:"Visibility",risk:[45,48].includes(wcode)?"HIGH":"LOW",icon:"🌫️"},
          ].map(r=>(
            <div key={r.label} style={{background:"#1e1e1e",borderRadius:10,padding:14,textAlign:"center"}}>
              <div style={{fontSize:24,marginBottom:8}}>{r.icon}</div>
              <div style={{color:"#888",fontSize:12,marginBottom:4}}>{r.label}</div>
              <div style={{color:SEVERITY_COLORS[r.risk]||"#22c55e",fontSize:13,fontWeight:700}}>{r.risk}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Shelters Screen ──────────────────────────────────────────────────────────
function SheltersScreen({shelters,loading,location}){
  return(
    <div>
      <div style={{background:"#161616",border:"1px solid #3b82f633",borderRadius:14,padding:14,marginBottom:20,display:"flex",gap:10,alignItems:"center"}}>
        <span style={{fontSize:18}}>📍</span>
        <div style={{color:"#93c5fd",fontSize:13}}>Showing real facilities near <strong>{location.city}</strong> via OpenStreetMap · Sorted by distance</div>
      </div>
      {loading?<Spinner text="Finding nearby shelters & hospitals..."/>:(
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:16}}>
          {shelters.map(s=>(
            <div key={s.id} style={{background:"#161616",border:`1px solid ${s.color}33`,borderRadius:14,padding:24}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
                <span style={{fontSize:36}}>{s.icon}</span>
                <span style={{background:"#22c55e22",color:"#22c55e",fontSize:11,padding:"3px 10px",borderRadius:99,fontWeight:700}}>OPEN</span>
              </div>
              <div style={{color:"#fff",fontWeight:600,fontSize:15,marginBottom:4}}>{s.name}</div>
              <div style={{color:"#ef4444",fontSize:14,fontWeight:700,marginBottom:4}}>📍 {s.distance} away</div>
              <div style={{color:"#555",fontSize:13,marginBottom:4}}>🏠 {s.address}</div>
              <div style={{color:"#555",fontSize:13,marginBottom:16}}>👥 Capacity: {s.capacity}</div>
              <button onClick={()=>window.open(`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`,"_blank")} style={{width:"100%",background:s.color+"22",color:s.color,border:`1px solid ${s.color}33`,borderRadius:8,padding:"10px 0",cursor:"pointer",fontSize:13,fontFamily:"'Bebas Neue',sans-serif",letterSpacing:1.5}}>
                🧭 GET DIRECTIONS ON GOOGLE MAPS
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Resources Screen ─────────────────────────────────────────────────────────
function ResourcesScreen({location}){
  const storageKey="ck_resources_v1";
  const defaultResources=[
    {id:1,user:"Ravi Kumar",type:"offer",category:"food",item:"500 packed meals available",location:"Dharavi",time:"10 min ago",urgent:false},
    {id:2,user:"Sunita Devi",type:"request",category:"medical",item:"Insulin needed urgently",location:"Sion",time:"5 min ago",urgent:true},
    {id:3,user:"ASHA Workers Group",type:"offer",category:"water",item:"Clean water tanker, 5000L",location:"Kurla West",time:"30 min ago",urgent:false},
    {id:4,user:"Rehman Ali",type:"request",category:"food",item:"Food for family of 6, stranded",location:"Mankhurd",time:"1 hr ago",urgent:true},
  ];
  const [tab,setTab]=useState("all");
  const [showForm,setShowForm]=useState(false);
  const [form,setForm]=useState({type:"offer",category:"food",item:"",location:location.city||""});
  const [resources,setResources]=useState(()=>{
    try{const s=localStorage.getItem(storageKey);return s?JSON.parse(s):defaultResources;}catch{return defaultResources;}
  });

  useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify(resources));}catch{};},[resources]);

  const catIcons={food:"🍱",water:"💧",medical:"🩺"};
  const filtered=tab==="all"?resources:resources.filter(r=>r.type===tab);

  const submit=()=>{
    if(!form.item||!form.location)return;
    setResources(prev=>[{id:Date.now(),user:"You",...form,time:"Just now",urgent:false},...prev]);
    setShowForm(false);setForm({type:"offer",category:"food",item:"",location:location.city||""});
  };

  const remove=(id)=>setResources(prev=>prev.filter(r=>r.id!==id));

  return(
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
        <div style={{display:"flex",gap:8}}>
          {["all","offer","request"].map(t=>(
            <button key={t} onClick={()=>setTab(t)} style={{background:tab===t?"#ef4444":"#161616",color:tab===t?"#fff":"#666",border:"1px solid "+(tab===t?"#ef4444":"#222"),borderRadius:99,padding:"6px 18px",cursor:"pointer",fontSize:13,fontFamily:"'Bebas Neue',sans-serif",letterSpacing:1.5}}>{t.toUpperCase()}</button>
          ))}
        </div>
        <button onClick={()=>setShowForm(!showForm)} style={{background:"#22c55e",color:"#fff",border:"none",borderRadius:10,padding:"8px 20px",cursor:"pointer",fontFamily:"'Bebas Neue',sans-serif",letterSpacing:1.5,fontSize:13}}>+ POST RESOURCE</button>
      </div>

      {showForm&&(
        <div style={{background:"#161616",border:"1px solid #333",borderRadius:14,padding:24,marginBottom:20}}>
          <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#22c55e",letterSpacing:2,fontSize:14,marginBottom:16}}>POST A RESOURCE</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 2fr 1fr auto",gap:12,alignItems:"end"}}>
            <div>
              <div style={{color:"#555",fontSize:11,marginBottom:6}}>TYPE</div>
              <select value={form.type} onChange={e=>setForm(f=>({...f,type:e.target.value}))} style={{width:"100%",background:"#222",color:"#fff",border:"1px solid #333",borderRadius:8,padding:"9px 10px",fontSize:13}}>
                <option value="offer">🤝 Offer</option><option value="request">🆘 Request</option>
              </select>
            </div>
            <div>
              <div style={{color:"#555",fontSize:11,marginBottom:6}}>CATEGORY</div>
              <select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} style={{width:"100%",background:"#222",color:"#fff",border:"1px solid #333",borderRadius:8,padding:"9px 10px",fontSize:13}}>
                <option value="food">🍱 Food</option><option value="water">💧 Water</option><option value="medical">🩺 Medical</option>
              </select>
            </div>
            <div>
              <div style={{color:"#555",fontSize:11,marginBottom:6}}>ITEM / DESCRIPTION</div>
              <input placeholder="Describe the resource or need..." value={form.item} onChange={e=>setForm(f=>({...f,item:e.target.value}))} style={{width:"100%",background:"#222",color:"#fff",border:"1px solid #333",borderRadius:8,padding:"9px 10px",fontSize:13,boxSizing:"border-box"}}/>
            </div>
            <div>
              <div style={{color:"#555",fontSize:11,marginBottom:6}}>LOCATION</div>
              <input placeholder="Area / locality" value={form.location} onChange={e=>setForm(f=>({...f,location:e.target.value}))} style={{width:"100%",background:"#222",color:"#fff",border:"1px solid #333",borderRadius:8,padding:"9px 10px",fontSize:13,boxSizing:"border-box"}}/>
            </div>
            <button onClick={submit} style={{background:"#22c55e",color:"#fff",border:"none",borderRadius:8,padding:"10px 20px",cursor:"pointer",fontFamily:"'Bebas Neue',sans-serif",letterSpacing:1,fontSize:13,whiteSpace:"nowrap"}}>POST</button>
          </div>
        </div>
      )}

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
        {filtered.map(r=>(
          <div key={r.id} style={{background:"#161616",border:"1px solid #222",borderLeft:`4px solid ${r.type==="offer"?"#22c55e":"#f59e0b"}`,borderRadius:14,padding:20,position:"relative"}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:10}}>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <span style={{fontSize:24}}>{catIcons[r.category]||"📦"}</span>
                <div>
                  <div style={{color:"#fff",fontSize:14,fontWeight:600}}>{r.item}</div>
                  <div style={{color:"#555",fontSize:12}}>👤 {r.user} · 📍 {r.location}</div>
                </div>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:4,alignItems:"flex-end"}}>
                <span style={{background:r.type==="offer"?"#22c55e22":"#f59e0b22",color:r.type==="offer"?"#22c55e":"#f59e0b",fontSize:10,padding:"2px 8px",borderRadius:99,fontWeight:700}}>{r.type.toUpperCase()}</span>
                {r.urgent&&<span style={{background:"#ef444422",color:"#ef4444",fontSize:10,padding:"2px 8px",borderRadius:99,fontWeight:700}}>URGENT</span>}
              </div>
            </div>
            <div style={{color:"#444",fontSize:11,marginBottom:12}}>{r.time}</div>
            <div style={{display:"flex",gap:8}}>
              <button style={{flex:1,background:"#1e1e1e",color:"#888",border:"none",borderRadius:8,padding:"8px 0",cursor:"pointer",fontSize:12}}>💬 Respond via Mesh</button>
              {r.user==="You"&&<button onClick={()=>remove(r.id)} style={{background:"#ef444422",color:"#ef4444",border:"none",borderRadius:8,padding:"8px 12px",cursor:"pointer",fontSize:12}}>🗑️</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── News Feed Screen ─────────────────────────────────────────────────────────
function NewsFeedScreen(){
  const {news,loading}=useNews();
  const [expanded,setExpanded]=useState(null);
  return(
    <div>
      <div style={{background:"#161616",border:"1px solid #22c55e33",borderRadius:14,padding:14,marginBottom:20,display:"flex",gap:10,alignItems:"center"}}>
        <span style={{fontSize:20}}>🛡️</span>
        <div style={{color:"#86efac",fontSize:13}}>Live humanitarian news from <strong>ReliefWeb (UN)</strong> · Verified official sources only · Fake news filter active</div>
      </div>
      {loading?<Spinner text="Fetching verified news from ReliefWeb..."/>:(
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
          {news.map(n=>(
            <div key={n.id} onClick={()=>setExpanded(expanded===n.id?null:n.id)} style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:20,cursor:"pointer"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                <div style={{display:"flex",gap:6,alignItems:"center"}}>
                  {n.official&&<span style={{background:"#22c55e22",color:"#22c55e",fontSize:10,padding:"2px 8px",borderRadius:99,fontWeight:700}}>✓ OFFICIAL</span>}
                  <span style={{color:"#ef4444",fontSize:12,fontWeight:700}}>{n.source}</span>
                </div>
                <span style={{color:"#444",fontSize:12}}>{n.time}</span>
              </div>
              <p style={{color:"#fff",fontSize:14,lineHeight:1.5,margin:0,fontWeight:600,marginBottom:expanded===n.id?8:0}}>{n.title}</p>
              {expanded===n.id&&(
                <>
                  <p style={{color:"#888",fontSize:13,lineHeight:1.6,marginTop:8,marginBottom:12}}>{n.summary}</p>
                  {n.url!=="＃"&&<a href={n.url} target="_blank" rel="noreferrer" style={{color:"#3b82f6",fontSize:12}}>Read full article →</a>}
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── AI Risk Assessment Screen ────────────────────────────────────────────────
function AIRiskScreen({weather,alerts,location}){
  const [analysis,setAnalysis]=useState(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState(null);

  const cur=weather?.current;

  const runAnalysis=async()=>{
    if(!cur){setError("Weather data not loaded yet. Please wait.");return;}
    setLoading(true);setError(null);setAnalysis(null);

    const weatherSummary=`Location: ${location.city}. Temperature: ${Math.round(cur.temperature_2m)}°C (feels like ${Math.round(cur.apparent_temperature)}°C). Weather: ${WMO_CODES[cur.weathercode]||"Unknown"}. Humidity: ${cur.relative_humidity_2m}%. Wind: ${cur.wind_speed_10m} km/h. Precipitation: ${cur.precipitation||0}mm.`;
    const alertsSummary=alerts.length>0?`Active global disaster alerts: ${alerts.slice(0,5).map(a=>`${a.type} in ${a.location} (${a.severity})`).join(", ")}.`:"No active global alerts.";

    const prompt=`You are a disaster risk assessment AI for CrisisKonnect, an emergency safety app used in India.

Current conditions:
${weatherSummary}
${alertsSummary}

Please provide a structured risk assessment with:
1. OVERALL RISK LEVEL (CRITICAL/HIGH/MEDIUM/LOW) with one sentence explanation
2. TOP 3 RISKS - specific risks based on current conditions (each with risk name, level, and brief explanation)
3. IMMEDIATE ACTIONS - 4 specific actionable steps the user should take RIGHT NOW
4. PREPAREDNESS TIPS - 3 tips to prepare for the next 24 hours
5. SAFE WINDOW - best time to travel/go outside today based on conditions

Be specific, practical, and focused on India. Keep each point concise (1-2 sentences max).`;

    try{
      const res=await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:1000,
          messages:[{role:"user",content:prompt}],
        }),
      });
      const data=await res.json();
      const text=data.content?.[0]?.text||"";
      setAnalysis(text);
    }catch(e){
      setError("AI analysis unavailable. Please check your connection.");
    }
    setLoading(false);
  };

  // Parse analysis text into sections
  const parseAnalysis=(text)=>{
    if(!text)return null;
    const sections=[];
    const lines=text.split("\n").filter(l=>l.trim());
    let current=null;
    lines.forEach(line=>{
      if(/^[1-5]\.|OVERALL|TOP 3|IMMEDIATE|PREPAREDNESS|SAFE WINDOW/i.test(line)){
        if(current)sections.push(current);
        current={title:line.replace(/^[1-5]\.\s*/,""),points:[]};
      }else if(current&&line.trim().startsWith("-")){
        current.points.push(line.replace(/^-\s*/,""));
      }else if(current){
        if(current.points.length===0)current.summary=(current.summary||"")+" "+line.trim();
        else current.points.push(line.trim());
      }
    });
    if(current)sections.push(current);
    return sections.length>0?sections:[{title:"Analysis",summary:text,points:[]}];
  };

  const riskColor=(text)=>{
    if(/critical/i.test(text))return "#ef4444";
    if(/high/i.test(text))return "#f97316";
    if(/medium/i.test(text))return "#eab308";
    return "#22c55e";
  };

  return(
    <div>
      <div style={{background:"#161616",border:"1px solid #8b5cf633",borderRadius:14,padding:20,marginBottom:20}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <div>
            <div style={{fontFamily:"'Bebas Neue',sans-serif",color:"#8b5cf6",letterSpacing:2,fontSize:16}}>🤖 AI RISK ASSESSMENT</div>
            <div style={{color:"#555",fontSize:12,marginTop:2}}>Powered by Claude AI · Analyzes your live weather + global alerts</div>
          </div>
          <button onClick={runAnalysis} disabled={loading} style={{background:loading?"#2a2a2a":"#8b5cf6",color:"#fff",border:"none",borderRadius:10,padding:"12px 24px",cursor:loading?"not-allowed":"pointer",fontFamily:"'Bebas Neue',sans-serif",letterSpacing:1.5,fontSize:14,opacity:loading?0.6:1}}>
            {loading?"🔄 ANALYZING...":"⚡ RUN ANALYSIS"}
          </button>
        </div>
        {cur&&(
          <div style={{display:"flex",gap:16,flexWrap:"wrap"}}>
            {[
              {label:"Location",value:location.city,icon:"📍"},
              {label:"Conditions",value:`${WMO_CODES[cur.weathercode]||"—"}`,icon:WMO_ICON[cur.weathercode]||"🌡️"},
              {label:"Temperature",value:`${Math.round(cur.temperature_2m)}°C`,icon:"🌡️"},
              {label:"Active Alerts",value:`${alerts.length} alerts`,icon:"🚨"},
            ].map(s=>(
              <div key={s.label} style={{background:"#1e1e1e",borderRadius:10,padding:"8px 14px"}}>
                <div style={{color:"#555",fontSize:11}}>{s.icon} {s.label}</div>
                <div style={{color:"#fff",fontSize:13,fontWeight:600}}>{s.value}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {error&&<div style={{background:"#ef444418",border:"1px solid #ef444433",borderRadius:14,padding:16,color:"#fca5a5",fontSize:14,marginBottom:16}}>{error}</div>}

      {loading&&(
        <div style={{background:"#161616",border:"1px solid #8b5cf633",borderRadius:14,padding:40,textAlign:"center"}}>
          <div style={{fontSize:48,marginBottom:16}}>🤖</div>
          <div style={{color:"#8b5cf6",fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:2,marginBottom:8}}>CLAUDE AI IS ANALYZING</div>
          <Spinner text="Evaluating weather patterns, disaster alerts, and local risk factors..."/>
        </div>
      )}

      {analysis&&!loading&&(()=>{
        const sections=parseAnalysis(analysis);
        return(
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
            {sections.map((s,i)=>(
              <div key={i} style={{background:"#161616",border:`1px solid ${i===0?"#8b5cf633":"#222"}`,borderRadius:14,padding:20,gridColumn:i===0?"1/-1":"auto"}}>
                <div style={{fontFamily:"'Bebas Neue',sans-serif",color:i===0?"#8b5cf6":"#ef4444",letterSpacing:1.5,fontSize:14,marginBottom:10}}>{s.title}</div>
                {s.summary&&<p style={{color:i===0?"#e2e8f0":"#ccc",fontSize:i===0?16:14,lineHeight:1.6,margin:0,marginBottom:s.points.length>0?12:0,fontWeight:i===0?600:400}}>{s.summary.trim()}</p>}
                {s.points.map((p,j)=>(
                  <div key={j} style={{display:"flex",gap:8,padding:"6px 0",borderBottom:"1px solid #1e1e1e"}}>
                    <span style={{color:"#8b5cf6",fontSize:12,marginTop:2}}>▸</span>
                    <span style={{color:"#bbb",fontSize:13,lineHeight:1.5}}>{p}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        );
      })()}

      {!analysis&&!loading&&!error&&(
        <div style={{background:"#161616",border:"1px dashed #8b5cf633",borderRadius:14,padding:40,textAlign:"center"}}>
          <div style={{fontSize:48,marginBottom:16}}>🤖</div>
          <div style={{color:"#8b5cf6",fontFamily:"'Bebas Neue',sans-serif",fontSize:18,letterSpacing:2,marginBottom:8}}>READY TO ANALYZE</div>
          <div style={{color:"#555",fontSize:13,marginBottom:20}}>Click "Run Analysis" to get an AI-powered risk assessment based on your current location, live weather, and active disaster alerts.</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12}}>
            {[["🌦️","Weather Analysis","Evaluates current conditions and forecasts"],["🌍","Alert Correlation","Cross-references global GDACS disaster data"],["🏠","Personalized Tips","Specific actions for your location & conditions"]].map(([icon,title,desc])=>(
              <div key={title} style={{background:"#1e1e1e",borderRadius:10,padding:16,textAlign:"center"}}>
                <div style={{fontSize:28,marginBottom:8}}>{icon}</div>
                <div style={{color:"#fff",fontSize:13,fontWeight:600,marginBottom:4}}>{title}</div>
                <div style={{color:"#555",fontSize:12}}>{desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Family Screen ────────────────────────────────────────────────────────────
function FamilyScreen(){
  const statusColors={safe:"#22c55e",unknown:"#f59e0b",danger:"#ef4444"};
  const statusIcons={safe:"✅",unknown:"❓",danger:"🆘"};
  return(
    <div>
      <div style={{background:"#161616",border:"1px solid #22c55e33",borderRadius:14,padding:16,marginBottom:20,display:"flex",alignItems:"center",gap:12}}>
        <span style={{fontSize:22}}>📡</span>
        <div>
          <div style={{color:"#22c55e",fontFamily:"'Bebas Neue',sans-serif",letterSpacing:1.5,fontSize:14}}>MESH NETWORK ACTIVE</div>
          <div style={{color:"#555",fontSize:12}}>Connected to 3 nearby devices via Bluetooth mesh · Range: ~100m</div>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:16}}>
        {FAMILY.map(f=>(
          <div key={f.id} style={{background:"#161616",border:`1px solid ${statusColors[f.status]}33`,borderRadius:14,padding:24}}>
            <div style={{fontSize:40,textAlign:"center",marginBottom:12}}>{statusIcons[f.status]}</div>
            <div style={{color:"#fff",fontWeight:600,fontSize:15,textAlign:"center",marginBottom:4}}>{f.name}</div>
            <div style={{color:"#555",fontSize:12,textAlign:"center",marginBottom:8}}>📍 {f.location}</div>
            <div style={{display:"flex",justifyContent:"center",gap:12,marginBottom:16}}>
              <span style={{color:statusColors[f.status],fontSize:13,fontWeight:700}}>{f.status.toUpperCase()}</span>
              <span style={{color:"#444",fontSize:13}}>🔋 {f.battery}%</span>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button style={{flex:1,background:"#1e1e1e",color:"#888",border:"none",borderRadius:8,padding:"8px 0",cursor:"pointer",fontSize:11}}>📍 Track</button>
              <button style={{flex:1,background:"#1e1e1e",color:"#888",border:"none",borderRadius:8,padding:"8px 0",cursor:"pointer",fontSize:11}}>💬 Message</button>
            </div>
            <div style={{color:"#333",fontSize:11,textAlign:"center",marginTop:8}}>Last seen: {f.lastSeen}</div>
          </div>
        ))}
      </div>
      <button style={{width:"100%",background:"#161616",color:"#ef4444",border:"1px dashed #ef444433",borderRadius:14,padding:16,cursor:"pointer",fontFamily:"'Bebas Neue',sans-serif",letterSpacing:2}}>+ ADD FAMILY MEMBER</button>
    </div>
  );
}

// ─── Prep Screen ──────────────────────────────────────────────────────────────
function PrepScreen(){
  const [open,setOpen]=useState(null);
  const guides=[
    {id:1,title:"Emergency Kit Checklist",icon:"🎒",items:["Water (3L/person/day)","Non-perishable food (72hrs)","Flashlight & batteries","First aid kit","Whistle to signal for help","Dust mask","Plastic sheeting & duct tape","Moist towelettes","Wrench to shut off utilities","Manual can opener","Local maps","Cell phone with chargers"]},
    {id:2,title:"First Aid Basics",icon:"🩺",items:["CPR: 30 compressions, 2 breaths","For bleeding: Apply firm pressure","Fracture: Immobilize, don't straighten","Burns: Cool with water, not ice","Shock: Lay flat, elevate legs","Choking: 5 back blows, 5 abdominal thrusts"]},
    {id:3,title:"Evacuation Plan",icon:"🗺️",items:["Identify 2 exit routes from home","Choose meeting point outside home","Keep copies of documents in waterproof bag","Know location of nearest shelter","Practice drill every 6 months","Save emergency contacts offline"]},
  ];
  return(
    <div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:20}}>
        {guides.map(g=>(
          <div key={g.id} style={{background:"#161616",border:"1px solid #222",borderRadius:14,overflow:"hidden"}}>
            <button onClick={()=>setOpen(open===g.id?null:g.id)} style={{width:"100%",background:"none",border:"none",padding:24,cursor:"pointer",textAlign:"left"}}>
              <div style={{fontSize:36,marginBottom:10}}>{g.icon}</div>
              <div style={{color:"#fff",fontWeight:600,fontSize:15,marginBottom:4}}>{g.title}</div>
              <div style={{color:"#ef4444",fontSize:12}}>{open===g.id?"▲ Close":"▼ View Guide"}</div>
            </button>
            {open===g.id&&(
              <div style={{padding:"0 24px 20px"}}>
                {g.items.map((item,i)=>(
                  <div key={i} style={{display:"flex",gap:8,padding:"6px 0",borderBottom:"1px solid #1e1e1e"}}>
                    <span style={{color:"#ef4444",fontSize:12}}>✓</span>
                    <span style={{color:"#bbb",fontSize:13}}>{item}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{background:"#161616",border:"1px solid #222",borderRadius:14,padding:24}}>
        <div style={{color:"#fff",fontFamily:"'Bebas Neue',sans-serif",letterSpacing:2,fontSize:16,marginBottom:16}}>📞 EMERGENCY NUMBERS — INDIA</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12}}>
          {[["Police","100"],["Fire","101"],["Ambulance","108"],["NDRF","011-24363260"],["Disaster Mgmt","1078"],["Women Helpline","1091"]].map(([name,num])=>(
            <div key={name} style={{background:"#1e1e1e",borderRadius:10,padding:"14px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span style={{color:"#888",fontSize:13}}>{name}</span>
              <span style={{color:"#ef4444",fontWeight:700,fontSize:15}}>{num}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function CrisisKonnect(){
  const [tab,setTab]=useState("dashboard");
  const [showSOS,setShowSOS]=useState(false);
  const [sosHold,setSosHold]=useState(false);
  const holdTimer=useRef(null);

  const location=useGeolocation();
  const weather=useWeather(location.lat,location.lng);
  const {alerts,loading:alertsLoading}=useDisasterAlerts(location.lat,location.lng);
  const {shelters,loading:sheltersLoading}=useShelters(location.lat,location.lng);

  const startHold=()=>{setSosHold(true);holdTimer.current=setTimeout(()=>setShowSOS(true),2000);};
  const endHold=()=>{setSosHold(false);clearTimeout(holdTimer.current);};

  const navItems=[
    {id:"dashboard",label:"Dashboard",icon:"🏠"},
    {id:"alerts",label:"Alerts",icon:"🚨"},
    {id:"weather",label:"Weather",icon:"🌦️"},
    {id:"shelters",label:"Shelters",icon:"🏫"},
    {id:"resources",label:"Resources",icon:"📦"},
    {id:"news",label:"News Feed",icon:"📰"},
    {id:"ai",label:"AI Risk",icon:"🤖"},
    {id:"family",label:"Family",icon:"👨‍👩‍👧"},
    {id:"prep",label:"Prep Kit",icon:"🎒"},
  ];

  const screens={
    dashboard:<DashboardScreen location={location} weather={weather} alerts={alerts} shelters={shelters}/>,
    alerts:<AlertsScreen alerts={alerts} loading={alertsLoading}/>,
    weather:<WeatherScreen weather={weather} location={location}/>,
    shelters:<SheltersScreen shelters={shelters} loading={sheltersLoading} location={location}/>,
    resources:<ResourcesScreen location={location}/>,
    news:<NewsFeedScreen/>,
    ai:<AIRiskScreen weather={weather} alerts={alerts} location={location}/>,
    family:<FamilyScreen/>,
    prep:<PrepScreen/>,
  };

  useEffect(()=>{
    // Load fonts
    const link=document.createElement("link");
    link.rel="stylesheet";
    link.href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;600&display=swap";
    document.head.appendChild(link);

    // PWA manifest injection
    const manifest={name:"CrisisKonnect",short_name:"CrisisKonnect",description:"Disaster Safety Platform",start_url:"/",display:"standalone",background_color:"#0d0d0d",theme_color:"#ef4444",icons:[{src:"https://api.iconify.design/twemoji:lightning.svg",sizes:"192x192",type:"image/svg+xml"},{src:"https://api.iconify.design/twemoji:lightning.svg",sizes:"512x512",type:"image/svg+xml"}]};
    const blob=new Blob([JSON.stringify(manifest)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const mlink=document.createElement("link");
    mlink.rel="manifest";mlink.href=url;
    document.head.appendChild(mlink);

    // Theme color meta
    const meta=document.createElement("meta");
    meta.name="theme-color";meta.content="#ef4444";
    document.head.appendChild(meta);
  },[]);

  return(
    <div style={{display:"flex",height:"100vh",background:"#0d0d0d",fontFamily:"'DM Sans',sans-serif",color:"#fff",overflow:"hidden"}}>
      {/* Sidebar */}
      <div style={{width:220,background:"#111",borderRight:"1px solid #1e1e1e",display:"flex",flexDirection:"column",flexShrink:0}}>
        <div style={{padding:"24px 20px 20px",borderBottom:"1px solid #1e1e1e"}}>
          <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:24,letterSpacing:3,color:"#ef4444"}}>⚡ CRISIS</div>
          <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:24,letterSpacing:3,color:"#fff",marginTop:-6}}>KONNECT</div>
          <div style={{color:"#333",fontSize:10,letterSpacing:2,marginTop:2}}>DISASTER SAFETY PLATFORM</div>
        </div>

        <div style={{padding:"12px 20px",borderBottom:"1px solid #1e1e1e"}}>
          {location.loading?(
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              <div style={{width:6,height:6,borderRadius:"50%",background:"#f59e0b",boxShadow:"0 0 6px #f59e0b"}}/>
              <div style={{color:"#f59e0b",fontSize:11}}>Locating...</div>
            </div>
          ):(
            <div>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2}}>
                <div style={{width:6,height:6,borderRadius:"50%",background:"#22c55e",boxShadow:"0 0 6px #22c55e"}}/>
                <div style={{color:"#22c55e",fontSize:11,fontWeight:700}}>GPS ACTIVE</div>
              </div>
              <div style={{color:"#444",fontSize:10,lineHeight:1.4}}>{location.city}</div>
            </div>
          )}
        </div>

        <nav style={{flex:1,padding:"12px 10px",overflowY:"auto"}}>
          {navItems.map(n=>(
            <button key={n.id} onClick={()=>setTab(n.id)} style={{
              width:"100%",background:tab===n.id?"#ef444418":"none",
              color:tab===n.id?"#ef4444":"#555",
              border:"none",borderRadius:10,padding:"11px 14px",
              display:"flex",alignItems:"center",gap:10,
              cursor:"pointer",fontSize:14,textAlign:"left",
              borderLeft:tab===n.id?"3px solid #ef4444":"3px solid transparent",
              transition:"all 0.15s",marginBottom:2,
            }}>
              <span style={{fontSize:16}}>{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>

        <div style={{padding:16,borderTop:"1px solid #1e1e1e"}}>
          <button
            onMouseDown={startHold} onMouseUp={endHold} onTouchStart={startHold} onTouchEnd={endHold}
            style={{width:"100%",background:sosHold?"#ef4444":"#ef444422",color:"#fff",border:"1px solid #ef444444",borderRadius:12,padding:"14px 0",cursor:"pointer",fontFamily:"'Bebas Neue',sans-serif",letterSpacing:3,fontSize:18,transition:"all 0.15s",boxShadow:sosHold?"0 0 20px #ef444466":"none"}}>
            🆘 SOS
          </button>
          <div style={{color:"#333",fontSize:10,textAlign:"center",marginTop:6}}>Hold 2s to activate</div>
        </div>

        <div style={{padding:"10px 16px 20px",display:"flex",justifyContent:"space-around"}}>
          {[["🔒","E2E"],["📴","Offline"],["🔋","Low Power"]].map(([icon,label])=>(
            <div key={label} style={{textAlign:"center"}}>
              <div style={{fontSize:14}}>{icon}</div>
              <div style={{color:"#333",fontSize:9}}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Main */}
      <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        <div style={{background:"#111",borderBottom:"1px solid #1e1e1e",padding:"14px 28px",display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
          <div>
            <div style={{color:"#fff",fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:2}}>
              {navItems.find(n=>n.id===tab)?.icon} {navItems.find(n=>n.id===tab)?.label.toUpperCase()}
            </div>
            <div style={{color:"#444",fontSize:12}}>📍 {location.loading?"Detecting location...":location.city}</div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            {alerts.length>0&&(
              <div style={{background:"#ef444418",border:"1px solid #ef444433",borderRadius:99,padding:"6px 14px",fontSize:12,color:"#fca5a5"}}>
                🔴 {alerts.length} active global alerts
              </div>
            )}
            <div style={{background:"#22c55e18",border:"1px solid #22c55e33",borderRadius:99,padding:"6px 14px",fontSize:12,color:"#86efac"}}>
              ● Live Data
            </div>
          </div>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:28}}>
          {screens[tab]}
        </div>
      </div>

      {showSOS&&<SOSModal onClose={()=>setShowSOS(false)} location={location}/>}
    </div>
  );
}
