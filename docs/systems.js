// Fixed, entirely synthetic fixtures. No external connections or orders.
export const marketEvents = [
 [100,92,"evt-01", "persisted"], [100.4,88,"evt-02","persisted"],
 [101.0,103,"evt-03","persisted"], [100.6,97,"evt-04","persisted"],
 [100.6,90,"evt-04","duplicate"], [101.3,115,"evt-05","persisted"],
 [100.9,110,"evt-06","persisted"], [101.5,430,"evt-07","late"],
 [101.2,96,"evt-08","persisted"], [102.0,84,"evt-09","persisted"],
 [101.7,91,"evt-10","persisted"], [102.4,82,"evt-11","persisted"]
];
export const newsEvents = [
 {key:"rail",title:"Regional rail timetable updated",kind:"Transport",source:"RSS A",detail:"A fictional transit notice was normalized for review."},
 {key:"library",title:"Library extends weekend hours",kind:"Community",source:"JSON B",detail:"A fictional community notice was formatted as a compact alert."},
 {key:"rail",title:"Rail timetable update",kind:"Transport",source:"JSON B",detail:"Matching story key already received; duplicate suppressed."},
 {key:"weather",title:"Regional weather advisory revised",kind:"Weather",source:"RSS C",detail:"A fictional public advisory was received and normalized."},
 {key:"utilities",title:"Utility maintenance notice issued",kind:"Infrastructure",source:"RSS A",detail:"A fictional maintenance notice was formatted for review."},
 {key:"library",title:"Weekend library hours extended",kind:"Community",source:"RSS C",detail:"Matching story key already received; duplicate suppressed."},
 {key:"road",title:"City announces roadwork schedule",kind:"Transport",source:"JSON B",detail:"A fictional municipal update was received.",stale:true},
 {key:"parks",title:"Park access advisory updated",kind:"Community",source:"RSS A",detail:"A fictional public notice was normalized for review."}
];
export function marketState(n) {
 const rows=marketEvents.slice(0,n);
 const accepted=rows.filter(r=>r[3]==="persisted");
 return {rows, accepted, duplicates:rows.filter(r=>r[3]==="duplicate").length,
 late:rows.filter(r=>r[3]==="late").length};
}
export function newsState(n) {
 const seen=new Set();
 return newsEvents.slice(0,n).map(e=>{
  const status=e.stale?"Stale":seen.has(e.key)?"Duplicate":"Preview";
  if(!e.stale)seen.add(e.key);
  return {...e,status};
 });
}
function player(root,render,initial,total,prefix) {
 const $=s=>root.querySelector(s);
 let count=initial,timer=null,manual=false,visible=false;
 const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
 const playing=()=>timer!==null;
 const button=()=>{$("#"+prefix+"-play").textContent=playing()?"Ⅱ Pause replay":"▶ Play replay";$("#"+prefix+"-play").setAttribute("aria-pressed",String(playing()))};
 const display=()=>render(count);
 function stop(){if(timer!==null)clearInterval(timer);timer=null;button()}
 function step(){count=count<total?count+1:1;display()}
 function play(){if(playing())return;timer=setInterval(step,1800);button()}
 $("#"+prefix+"-play").addEventListener("click",()=>{manual=true;playing()?stop():play()});
 $("#"+prefix+"-step").addEventListener("click",()=>{manual=true;stop();step()});
 $("#"+prefix+"-reset").addEventListener("click",()=>{manual=true;stop();count=1;display()});
 function sync(){
  if(!visible||document.hidden)stop();
  else if(!manual&&!motion.matches)play();
 }
 if(typeof IntersectionObserver!=="undefined"){
  new IntersectionObserver(([entry])=>{
   visible=entry.intersectionRatio>=.32;
   sync();
  },{threshold:.32}).observe(root);
 }
 motion.addEventListener("change",()=>{if(motion.matches)stop();else sync()});
 document.addEventListener("visibilitychange",sync);
 display();button();
 return ()=>{manual=true;stop()};
}
function initMarket(root) {
 const $=s=>root.querySelector(s);
 player(root,n=>{
  const {rows,accepted}=marketState(n), last=rows.at(-1);
  $("#m-received").textContent=rows.length;
  $("#m-persisted").textContent=accepted.length;
  $("#m-latency").replaceChildren(document.createTextNode(last[1]),Object.assign(document.createElement("small"),{textContent:" ms"}));
  $("#m-index").textContent=accepted.at(-1)[0].toFixed(1);
  $("#m-counter").textContent=String(n).padStart(2,"0")+" / "+marketEvents.length;
  const points=accepted.map((r,i)=>[12+i*(476/10),145-(r[0]-99.5)*42]);
  const p=points.map(v=>v.join(",")).join(" ");
  $("#m-line").setAttribute("points",p);
  $("#m-area").setAttribute("d","M"+points[0][0]+",150 L"+points.map(v=>v.join(",")).join(" L")+" L"+points.at(-1)[0]+",150 Z");
  $("#m-point").setAttribute("cx",points.at(-1)[0]);$("#m-point").setAttribute("cy",points.at(-1)[1]);
  $("#m-chart").setAttribute("aria-label","Synthetic index, "+accepted.length+" accepted values; latest "+accepted.at(-1)[0].toFixed(1));
  $("#m-health").textContent=last[3]==="late"?"Late input held":last[3]==="duplicate"?"Duplicate ignored":"Healthy";
  $("#m-health").dataset.state=last[3];
  const log=$("#m-log");log.replaceChildren();
  rows.slice(-3).reverse().forEach(r=>{
   const div=document.createElement("div");div.className="log-row";
   [r[2],r[3]==="persisted"?"Event persisted":r[3]==="duplicate"?"Repeated ID ignored":"Late event held",r[1]+" ms"].forEach((v,i)=>{
    const span=document.createElement("span");span.textContent=v;if(i===1)span.dataset.state=r[3];div.append(span);
   });log.append(div);
  });
 },5,marketEvents.length,"m");
}
function initNews(root){
 const $=s=>root.querySelector(s); let filter="all",cursor=4,pause=()=>{};
 function render(n){
  cursor=n; const rows=newsState(n);
  const previews=rows.filter(r=>r.status==="Preview");
  $("#n-received").textContent=rows.length;$("#n-unique").textContent=previews.length;$("#n-alerts").textContent=previews.length;
  const chosen=previews.at(-1);
  const chat=$("#n-chat");chat.replaceChildren();
  previews.slice(-2).forEach((row,i)=>{
   const message=document.createElement("div");message.className="chat-message";
   const icon=document.createElement("span");icon.className="chat-icon";icon.textContent="✦";icon.setAttribute("aria-hidden","true");
   const body=document.createElement("div");
   const header=document.createElement("div");header.className="chat-author";header.textContent="Event Monitor  ";
   const app=document.createElement("small");app.textContent="APP";header.append(app);
   const embed=document.createElement("div");embed.className="chat-embed";
   const title=document.createElement("b");title.textContent=row.title;
   const meta=document.createElement("span");meta.textContent=row.kind+" · "+row.source+" · Preview";
   embed.append(title,meta);body.append(header,embed);message.append(icon,body);chat.append(message);
  });

  function setPreview(row){
   $("#n-title").textContent=row.title;$("#n-detail").textContent=row.detail;
   $("#n-meta").textContent=row.kind+" · "+row.source+" · "+row.status;
   $("#n-preview").dataset.state=row.status.toLowerCase();
  }
  const feed=$("#n-feed");feed.replaceChildren();
  const visible=rows.filter(r=>filter==="all"||(filter==="preview"&&r.status==="Preview")||(filter==="filtered"&&r.status!=="Preview")).slice(-3).reverse();
  visible.forEach(row=>{
   const btn=document.createElement("button");btn.type="button";btn.className="news-row";
   const title=document.createElement("span");title.textContent=row.title;
   const status=document.createElement("span");status.textContent=row.status;status.dataset.state=row.status.toLowerCase();
   btn.append(title,status);btn.addEventListener("click",()=>{pause();setPreview(row);});feed.append(btn);
  });
  if(!visible.length){const msg=document.createElement("p");msg.textContent="No matching receipts yet.";feed.append(msg)}
  root.querySelectorAll("[data-feed-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.feedFilter===filter)));
  if(chosen)setPreview(chosen);
 }
 root.querySelectorAll("[data-feed-filter]").forEach(b=>b.addEventListener("click",()=>{pause();filter=b.dataset.feedFilter;render(cursor)}));
 pause=player(root,render,4,newsEvents.length,"n");
}
// Non-geographic, fabricated coordinates for civilian sample aircraft.
export const flightTracks=[
 {id:"DEMO 01",name:"Sample aircraft A",color:"#17668b",start:[125,300],end:[524,95],curve:-22},
 {id:"DEMO 02",name:"Sample aircraft B",color:"#9a5a18",start:[570,310],end:[175,86],curve:18},
 {id:"DEMO 03",name:"Sample aircraft C",color:"#24755e",start:[54,135],end:[630,235],curve:18}
];
export function flightPosition(track,n){
 const t=(Math.max(1,Math.min(12,n))-1)/11;
 const x=track.start[0]+(track.end[0]-track.start[0])*t;
 const y=track.start[1]+(track.end[1]-track.start[1])*t+Math.sin(t*Math.PI)*track.curve;
 const heading=Math.atan2(track.end[1]-track.start[1]+Math.cos(t*Math.PI)*track.curve*Math.PI,track.end[0]-track.start[0])*180/Math.PI+90;
 return {x,y,heading};
}
function initAviation(root){
 const $=s=>root.querySelector(s),NS="http://www.w3.org/2000/svg";let cursor=4,selected=0,pause=()=>{};
 const create=(tag,attrs)=>{const e=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));return e};
 const planes=$("#a-planes"),traces=$("#a-traces"),list=$("#a-flight-list");
 const marks=flightTracks.map((track,i)=>{
  const trace=create("polyline",{stroke:track.color,opacity:".7"});traces.append(trace);
  const group=create("g",{class:"flight-marker",filter:"url(#map-shadow)"});
  const halo=create("circle",{r:15,fill:"#ffffff",stroke:track.color,"stroke-width":"1.5"});
  const symbol=create("path",{d:"M0 -11L2 -3 10 3 10 5 2 3 2 8 5 11 5 12 0 10 -5 12 -5 11 -2 8 -2 3 -10 5 -10 3 -2 -3Z",fill:track.color});
  group.append(halo,symbol);planes.append(group);
  const label=create("text",{"font-size":11,"font-weight":750,fill:track.color,stroke:"#fff","stroke-width":3,"paint-order":"stroke"});label.textContent=track.id;planes.append(label);
  const button=document.createElement("button");button.type="button";button.className="flight-button";
  const swatch=document.createElement("i");swatch.style.background=track.color;const txt=document.createElement("span");txt.textContent=track.id;const sub=document.createElement("small");sub.textContent="Civil sample";button.append(swatch,txt,sub);list.append(button);
  button.addEventListener("click",()=>{pause();selected=i;render(cursor)});
  return {trace,group,symbol,label,button,halo};
 });
 function render(n){
  cursor=n;$("#a-tick").textContent=String(n).padStart(2,"0")+" / 12";
  flightTracks.forEach((track,i)=>{
   const pos=flightPosition(track,n),m=marks[i];
   m.trace.setAttribute("points",Array.from({length:n},(_,j)=>{const v=flightPosition(track,j+1);return v.x+","+v.y}).join(" "));
   m.group.style.transform="translate("+pos.x+"px,"+pos.y+"px)";
   m.symbol.setAttribute("transform","rotate("+pos.heading+")");m.label.setAttribute("x",pos.x+20);m.label.setAttribute("y",pos.y+4);
   m.halo.setAttribute("stroke-width",selected===i?3:1);m.button.setAttribute("aria-pressed",String(selected===i));
  });
  $("#a-flight-id").textContent=flightTracks[selected].id;
  $("#a-detail").textContent=flightTracks[selected].name+" · sample update "+String(n).padStart(2,"0");
 }
 pause=player(root,render,4,12,"a");
}
export function initSystems(){
 const market=document.querySelector("#market-demo"),news=document.querySelector("#news-demo");
 if(market)initMarket(market);if(news)initNews(news);const aircraft=document.querySelector("#aviation-demo");if(aircraft)initAviation(aircraft);
}
