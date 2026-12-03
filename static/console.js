"use strict";
var $=function(id){return document.getElementById(id);};
function put(id,s){if($(id).textContent!==s){$(id).textContent=s;}}
function element(tag,s){var n=document.createElement(tag);if(s!==undefined){n.textContent=s;}return n;}
function fmt(v,n,u){return typeof v==="number"&&isFinite(v)?v.toFixed(n||0)+(u||""):"--";}
function rate(v){return fmt(typeof v==="number"?v/1048576:null,2," MiB/s");}
function ajax(url,cb,body){var r=new XMLHttpRequest();r.open(body?"POST":"GET",url);r.timeout=6500;if(body){r.setRequestHeader("Content-Type","application/json");}r.onloadend=function(){var data=null;try{data=JSON.parse(r.responseText);}catch(e){}cb(data,r.status);};r.send(body?JSON.stringify(body):null);}
var pages=["home","music","gaming","apps","stats"],names=["Home","Music","Gaming","Apps","PC stats"],paths=[
"M3 11L12 3l9 8 M5 10v11h5v-6h4v6h5V10","M9 17V5l11-2v12 M9 17a3 3 0 1 1-3-3h3 M20 15a3 3 0 1 1-3-3h3",
"M3 17l2-9q1-3 4-2l3 1 3-1q3-1 4 2l2 9q0 3-3 2l-4-4h-4l-4 4q-3 1-3-2 M6 10h5 M8.5 7.5v5 M16 10h1 M18 12h1",
"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z","M3 20h18 M5 17v-6h3v6 M11 17V7h3v10 M17 17V3h3v14"];
var page="",sample=null,powers=[],apps=[],paired=false,frozen=false,lastGame=null,gameBusy=false,statsBusy=false,appsBusy=false,filters=[],mixKey="";
pages.forEach(function(k,i){var a=element("a");a.href="#"+k;a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="'+paths[i]+'"/></svg>';a.appendChild(element("span",names[i]));$("rail").appendChild(a);});
function navigate(){var k=location.hash.slice(1);page=pages.indexOf(k)>=0?k:"home";pages.forEach(function(p,i){$(p).hidden=p!==page;var a=$("rail").children[i];a.className=p===page?"active":"";a.setAttribute("aria-current",p===page?"page":"false");});if(page==="apps"){loadApps(false);}if(page==="gaming"){getGame();}if(sample){render(sample);}}
window.addEventListener("hashchange",navigate);
function surface(id){var n=$(id),w=n.clientWidth,h=n.clientHeight;if(!w||!h){return null;}var d=Math.min(2,window.devicePixelRatio||1);if(n.width!==Math.round(w*d)||n.height!==Math.round(h*d)){n.width=Math.round(w*d);n.height=Math.round(h*d);}var c=n.getContext("2d");c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);return {c:c,w:w,h:h};}
function dial(id,v,color){var s=surface(id);if(!s){return;}var c=s.c,x=s.w*.5,y=s.h*.53,r=Math.min(s.w*.44,s.h*.45),start=Math.PI*.78,sweep=Math.PI*1.44;
 function arc(end,ink){c.beginPath();c.arc(x,y,r,start,end);c.strokeStyle=ink;c.lineWidth=Math.max(5,r*.09);c.stroke();}arc(start+sweep,"#293338");if(typeof v==="number"){arc(start+sweep*Math.max(0,Math.min(1,v/100)),color);}}
var receivedAt=0,gameArrival=0,previousFrame=0,displayValues={};
var reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
function plot(id,data,key,color,phase){
 var s=surface(id);if(!s||!data.length){return;}
 var c=s.c,w=s.w,h=s.h,axis=id!=="powerGraph",left=axis?42:3,right=w-4,base=h-(axis?20:3),top=5;
 var last=data[data.length-1].t,span=Math.max(5,axis?Number($("window").value):Math.min(89,Math.max(15,last-data[0].t)));
 var end=last-1+Math.max(0,Math.min(1,phase||0)),start=end-span;
 var values=data.filter(function(p){return p.t>=start-2&&typeof p[key]==="number";});
 if(!values.length){return;}
 var max=1;values.forEach(function(p){max=Math.max(max,p[key]);});max=Math.max(5,Math.ceil(max/5)*5);
 if(axis){c.font="12px Consolas,monospace";c.fillStyle="#b5c5ca";
 for(var i=0;i<3;i++){var gy=top+(base-top)*i/2;c.fillText(String(Math.round(max*(1-i/2))),0,Math.max(12,gy));c.strokeStyle="#29383c";c.beginPath();c.moveTo(left,gy);c.lineTo(right,gy);c.stroke();}
 c.fillText("−"+span+" s",left,h-2);c.fillText("Now",right-25,h-2);}
 c.save();c.beginPath();c.rect(left,0,right-left+2,base+3);c.clip();
 var points=[],lastDot=-100;
 function paint(){if(!points.length){return;}var a=points[0];c.beginPath();c.moveTo(a.x,a.y);
 for(var j=1;j<points.length;j++){var b=points[j],mid=(a.x+b.x)/2;c.bezierCurveTo(mid,a.y,mid,b.y,b.x,b.y);a=b;}
 c.lineWidth=1.65;c.strokeStyle=color;c.stroke();c.lineTo(a.x,base);c.lineTo(points[0].x,base);c.closePath();
 var fill=c.createLinearGradient(0,top,0,base);fill.addColorStop(0,color);fill.addColorStop(1,"transparent");c.globalAlpha=.21;c.fillStyle=fill;c.fill();c.globalAlpha=1;
 c.fillStyle=color;points.forEach(function(p,j){if(p.x-lastDot>=9||j===points.length-1){c.beginPath();c.arc(p.x,p.y,axis?2.2:1.8,0,Math.PI*2);c.fill();lastDot=p.x;}});points=[];}
 values.forEach(function(p,i){if(i&&p.t-values[i-1].t>3){paint();}points.push({x:left+(right-left)*(p.t-start)/span,y:base-(base-top)*p[key]/max});});paint();c.restore();
}
function eased(key,target,alpha){
 if(typeof target!=="number"){delete displayValues[key];return null;}
 var old=displayValues[key];displayValues[key]=typeof old==="number"?old+(target-old)*alpha:target;return displayValues[key];
}
function animate(t){
 requestAnimationFrame(animate);if(document.hidden||!sample||t-previousFrame<32){return;}
 var dt=t-previousFrame;previousFrame=t;var alpha=reducedMotion.matches?1:1-Math.exp(-dt/185);
 if(page==="home"){["cpu","gpu"].forEach(function(k){var x=sample[k],load=eased(k+"load",x.load,alpha);
 put(k+"Load",fmt(load,0,"%"));put(k+"W",fmt(eased(k+"w",x.watts,alpha),0," W"));put(k+"T",fmt(eased(k+"t",x.temp,alpha),0," °C"));
 dial(k+"Dial",load,k==="cpu"?"#40e1ce":"#bd88eb");});put("watts",fmt(eased("power",sample.watts,alpha),0," W"));
 plot("powerGraph",powers,"power","#dfa654",reducedMotion.matches?1:(t-receivedAt)/1000);}
 if(page==="gaming"&&lastGame&&!frozen){gameDraw(lastGame);}
}
requestAnimationFrame(animate);
function statsData(d){var c=d.cpu,g=d.gpu;return {
 "System":[["Device",d.host],["Operating system",d.os],["Uptime",fmt(d.uptime/3600,1," h")],["Processes",fmt(d.processes)]],
 "Processor":[["Model",c.name],["Utilization",fmt(c.load,1,"%")],["Package",fmt(c.watts,1," W")],["Temperature",fmt(c.temp,1," °C")],["CCD",fmt(c.ccd_temp,1," °C")],["Clock",fmt(c.clock,0," MHz")],["Peak clock",fmt(c.max_clock,0," MHz")]],
 "Graphics":[["Model",g.name],["Utilization",fmt(g.load,1,"%")],["Temperature",fmt(g.temp,1," °C")],["Hotspot",fmt(g.hotspot,1," °C")],["Power",fmt(g.watts,1," W")],["VRAM used / total",fmt(g.vram_used,1)+" / "+fmt(g.vram_total,1," GiB")],["Core clock",fmt(g.core_clock,0," MHz")],["Memory clock",fmt(g.mem_clock,0," MHz")],["Fan",fmt(g.fan,0,"%")]],
 "Memory":[["Used / total",fmt(d.ram.used,1)+" / "+fmt(d.ram.total,1," GiB")],["Utilization",fmt(d.ram.percent,1,"%")],["Transfer rate",fmt(d.ram.speed_mt_s,0," MT/s")],["Swap used / total",fmt(d.swap.used,1)+" / "+fmt(d.swap.total,1," GiB")]],
 "Storage":d.disks.map(function(x){return [x.name,fmt(x.percent,0,"% used")+" · "+fmt(x.free_gib,1," GiB free")];}).concat([["Disk read",rate(d.io.read)],["Disk write",rate(d.io.write)]]),
 "Network":[["Upload",rate(d.io.up)],["Download",rate(d.io.down)]],"Cooling":d.fans.map(function(x){return [x.name,fmt(x.rpm,0," RPM")];}),
 "Logical processors":c.cores.map(function(v,i){return ["Thread "+(i+1),fmt(v,0,"%")];}),"Board sensors":d.board.map(function(x){return [x.name,x.value===null?"--":x.display];})};}
function render(d){put("host",d.host);put("live",d.mock?"● DEMO":"● LIVE");put("foot",d.cpu.name+"　 /　 "+d.gpu.name+"　 /　 "+fmt(d.ram.total,0," GiB"));
 if(page==="home"){["cpu","gpu"].forEach(function(k){var x=d[k];put(k+"Name",x.name);});put("ram",fmt(d.ram.percent,0,"%"));$("ramBar").value=d.ram.percent||0;put("memSize",fmt(d.ram.used,1)+" / "+fmt(d.ram.total,1," GiB"));put("up",rate(d.io.up));put("down",rate(d.io.down));}
 if(page==="stats"){var groups=statsData(d),box=$("statGroups"),filter=$("filter");if(!filter.options.length){["All sensors"].concat(Object.keys(groups)).forEach(function(k){filter.add(new Option(k,k));});}box.textContent="";Object.keys(groups).forEach(function(k){if(filter.selectedIndex>0&&filter.value!==k){return;}var a=element("article");a.appendChild(element("h3",k));groups[k].forEach(function(row){var r=element("div");r.className="statRow";r.appendChild(element("span",row[0]));r.appendChild(element("b",row[1]||"--"));a.appendChild(r);});box.appendChild(a);});}
 if(page==="gaming"){tiles("gameHw",[["CPU load",fmt(d.cpu.load,0,"%")],["GPU load",fmt(d.gpu.load,0,"%")],["VRAM used",fmt(d.gpu.vram_used,1," GiB")]]);}
}
function tiles(id,items){var n=$(id);n.textContent="";items.forEach(function(pair){var a=element("article");a.appendChild(element("small",pair[0]));a.appendChild(element("b",pair[1]));n.appendChild(a);});}
function tick(){if(document.hidden){return;}put("clock",new Date().toLocaleTimeString());if(!statsBusy){statsBusy=true;ajax("/api/stats",function(d,status){statsBusy=false;if(status!==200||!d){put("live","Reconnecting");return;}sample=d;if(!powers.length||powers[powers.length-1].t!==d.timestamp){receivedAt=performance.now();powers.push({t:d.timestamp,power:d.watts});}if(powers.length>90){powers.shift();}render(d);});}if(page==="gaming"){getGame();}}
function gameDraw(d){if(!d){return;}var data=d.history||[],end=data.length?data[data.length-1].t:0;data=data.filter(function(p){return end-p.t<Number($("window").value);});var phase=frozen||reducedMotion.matches?1:(performance.now()-gameArrival)/1000;plot("fpsGraph",data,"fps","#40dfce",phase);plot("msGraph",data,"ms","#c28eea",phase);}
function getGame(){if(gameBusy){return;}gameBusy=true;ajax("/api/game?pid="+encodeURIComponent($("gamePick").value),function(d,status){gameBusy=false;if(status!==200||!d){put("captureState","Frame capture unavailable");return;}var pick=$("gamePick"),old=pick.value,key=JSON.stringify(d.apps);if(pick.getAttribute("data-apps")!==key){pick.setAttribute("data-apps",key);pick.options.length=1;Object.keys(d.apps).forEach(function(pid){pick.add(new Option(d.apps[pid]+" · "+pid,pid));});pick.value=d.apps[old]?old:"auto";}put("gameName",d.process||"Frame history");put("captureState",d.status+(d.process?" · Presented frames":" · Open Start FPS Capture.bat on the PC if capture is stopped."));tiles("gameTiles",[["Current FPS",fmt(d.fps)],["1% low · 60 s",fmt(d.low)],["Latest frame",fmt(d.ms,1," ms")]]);if(!frozen){if(!lastGame||!lastGame.history.length||!d.history.length||lastGame.history[lastGame.history.length-1].t!==d.history[d.history.length-1].t){gameArrival=performance.now();}lastGame=d;gameDraw(d);}});}
$("freeze").onclick=function(){frozen=!frozen;put("freeze",frozen?"Resume graph":"Freeze graph");};$("window").onchange=function(){gameDraw(lastGame);};$("gamePick").onchange=function(){frozen=false;put("freeze","Freeze graph");getGame();};$("filter").onchange=function(){if(sample){render(sample);}};
function drawApps(){var g=$("appGrid");g.textContent="";var count=0;apps.forEach(function(item){if(item.name.toLowerCase().indexOf($("searchApps").value.toLowerCase())<0){return;}count++;var b=element("button");if(item.icon){var img=element("img");img.src=item.icon;img.alt="";b.appendChild(img);}else{b.appendChild(element("i","▧"));}b.appendChild(element("span",item.name));b.onclick=function(){if(!paired){$("code").focus();put("appMsg","Pair this device to open Desktop items.");return;}ajax("/api/apps/"+item.id,function(d,s){put("appMsg",s===204?"Opened "+item.name:"Could not open "+item.name);},{});};g.appendChild(b);});put("appCount",count+" items");}
function loadApps(force){if(appsBusy){return;}appsBusy=true;ajax("/api/apps"+(force?"?refresh=1":""),function(d,s){appsBusy=false;if(s!==200||!d){put("appMsg","Desktop unavailable. Tap Refresh to retry.");return;}paired=d.paired;apps=d.items;$("pair").hidden=paired;drawApps();});}
$("reloadApps").onclick=function(){loadApps(true);};$("searchApps").oninput=drawApps;$("pair").onsubmit=function(e){e.preventDefault();ajax("/api/pair",function(d,s){put("appMsg",s===204?"Device paired":"Code not accepted");if(s===204){loadApps(false);}}, {code:$("code").value.trim()});};
window.panelMedia=function(s){if(page!=="music"){return;}var art=$("art");if(s.art){if(art.getAttribute("src")!==s.art){art.src=s.art;}art.hidden=false;}else{art.hidden=true;}document.querySelector(".vinyl").hidden=!art.hidden;put("volText",fmt(s.volume,0,"%"));var arr=s.mixer||[],key=JSON.stringify(arr.map(function(m){return m.name;})),box=$("mixer");
 if(key!==mixKey||!box.children.length){mixKey=key;box.textContent="";if(!arr.length){box.appendChild(element("p","Audio apps appear here when Windows opens their audio sessions."));}arr.forEach(function(m,i){var row=element("div");row.className="mixRow";var label=element("label",m.name),v=element("small");label.htmlFor="mix"+i;label.appendChild(v);var input=element("input");input.id="mix"+i;input.type="range";input.min="0";input.max="100";input.oninput=function(){v.textContent=input.value+"%";};input.onchange=function(){ajax("/api/media",function(d,status){if(status!==204){v.textContent="Unavailable";}}, {action:"app_volume",app:m.name,value:Number(input.value)});input.blur();};row.appendChild(label);row.appendChild(input);box.appendChild(row);});}
 arr.forEach(function(m,i){var input=$("mix"+i);if(input&&document.activeElement!==input){input.value=m.volume;box.children[i].querySelector("small").textContent=m.volume+"%";}});};
window.addEventListener("resize",function(){if(sample){render(sample);}if(page==="gaming"){gameDraw(lastGame);}});navigate();tick();setInterval(tick,1000);
ajax("/api/history",function(data,status){
 if(status!==200||!Array.isArray(data)||!data.length){return;}
 var end=data[data.length-1].t;
 powers=data.slice(-90).concat(powers.filter(function(p){return p.t>end;})).slice(-90);
});
