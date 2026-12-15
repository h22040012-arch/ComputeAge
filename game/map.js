'use strict';
// Corners on the painted floor in source pixels. The light pass shares the same projection.
const bounds=[
 [[203,147],[439,147],[454,190],[431,415],[414,422],[163,422],[147,411],[179,207]],
 [[518,147],[726,147],[747,179],[758,412],[743,422],[490,422],[480,411],[497,185]],
 [[813,147],[1025,147],[1045,185],[1079,413],[1064,423],[818,423],[800,412],[790,187]],
 [[1100,147],[1315,147],[1340,177],[1405,411],[1391,423],[1140,423],[1125,414],[1080,189]],
 [[143,502],[392,502],[424,540],[399,822],[379,838],[86,838],[67,822],[113,546]],
 [[494,501],[734,501],[760,535],[777,821],[758,838],[474,838],[456,822],[470,541]],
 [[850,501],[1080,501],[1115,538],[1146,822],[1128,839],[841,839],[822,821],[815,543]],
 [[1183,502],[1411,502],[1447,543],[1520,820],[1504,837],[1214,837],[1196,823],[1150,542]]
];
const centers=[[309,275],[619,275],[927,275],[1238,275],[251,663],[613,663],[971,663],[1325,663]];
let hovered=-1;
const draw=$('lights').getContext('2d');
const paths=bounds.map(pts=>new Path2D('M'+pts.join('L')+'Z'));
function drawMap(){
 const j=active(),p=ready(j)?preview():j;
 put('views',['机房','负载','互联'].map((x,i)=>button('view:'+i,icon(['box','grid','network'][i],16)+x,'flex '+(mapMode===i?'on':''))).join(''));
 put('camera',ib('zoom:-1','minus','缩小')+ib('resetview','fit','复位视角')+ib('zoom:1','plus','放大，可拖动机房'));
 const links=[];
 put('pins',s.pods.map((r,i)=>{
  const [x,y]=centers[i],plan=p?.placement[i]||0,rate=Math.round(r.used/12.8);
  const bad=r.fault||danger(r);
  const value=r.fault?(r.repair?r.repair+'m':'离线'):bad?'预警':mapMode===1?fixed(r.power,2)+' MW':mapMode===2?(plan?N(plan)+' 卡':'—'):rate+'%';
  if(plan)links.push([x,y]);
  const title=pod(i)+' · '+(r.fault||N(r.used)+' / 1,280 GPU')+(plan&&ready(j)?' · 预分配 '+N(plan)+' 卡':'')+' · 点击查看分区';
  const sub=plan&&ready(j)&&p.ok&&mapMode===0?`<i>+${N(plan)}</i>`:'';
  return `<button class="pin ${bad?'fault':plan?'planned':r.used?'active':''}" data-a="pod:${i}" title="${title}" style="left:${x/15.36}%;top:${y/10.24}%"><div><u></u>${pod(i)}<b>${value}</b></div>${sub}</button>`;
 }).join(''));
 let wires='';
 if(mapMode===2){
  const fabric=j&&p?.placement?.some(Boolean)?[p]:jobsIn(1);
  for(const [k,a] of fabric.entries()){
   const clr=['#7bffd0','#ffbd74','#8fc6ff','#efa5ff'][k%4],bus=451+k*6;
   const ends=centers.filter((_,i)=>a.placement[i]);
   if(!ends.length)continue;
   for(const [x,y] of ends){
    const line=`M${x},${y} V${bus} H768`;
    wires+=`<path d="${line}" stroke="#09151e" stroke-width="10"/><path d="${line}" stroke="${clr}" stroke-width="4"/><path class="flow" d="${line}" stroke="#fff" stroke-width="3" stroke-dasharray="13 55"/>`;
   }
   wires+=`<circle cx="768" cy="${bus}" r="10" fill="${clr}" stroke="#071110" stroke-width="4"/>`;
  }
 }
 put('fabric',wires);
 lightPass();
}
function lightPass(){
 const j=active(),p=ready(j)?preview():j,t=performance.now()/1000;
 draw.clearRect(0,0,1536,1024);
 for(const r of s.pods){
  const i=r.id,h=hovered===i,fault=!!r.fault,risk=danger(r),pick=p?.placement[i]&&(!ready(j)||p.ok);
  const clr=fault?'#ff604f':risk?'#ffb762':h?'#ffffff':pick?'#65ffcf':r.used>1100?'#ffb966':r.used?'#63d8ff':'#7f9eac';
  draw.save();
  if(mapMode||h||pick||fault||risk){
   draw.fillStyle=clr;draw.globalAlpha=(mapMode===1?.32:mapMode?.14:h?.12:.075)+(fault||risk?.14+.08*Math.sin(4*t):0);
   draw.fill(paths[i]);draw.globalAlpha=1;draw.strokeStyle=clr;draw.shadowColor=clr;draw.shadowBlur=13;draw.lineWidth=3.2;draw.stroke(paths[i]);draw.stroke(paths[i]);
  }
  draw.restore();
  const back=i<4,x0=bounds[i][5][0]+(back?43:55),x1=bounds[i][4][0]-(back?36:40),y0=back?316:715;
  if(!r.used||fault)continue;
  draw.save();draw.globalCompositeOperation='lighter';
  for(let k=0;k<r.used/28;k++){
   const hash=Math.sin((k+17)*(i+7)*29.31)*10000;
   const x=x0+(x1-x0)*(hash-Math.floor(hash)),y=y0+Math.abs(Math.cos(hash*7))*(back?79:90);
   const a=Math.sin(t*5+hash);if(a<.2)continue;
   draw.globalAlpha=a*.32;draw.fillStyle=k%6?'#32fcd1':'#ffb844';draw.fillRect(x-3,y-3,7,7);
   draw.globalAlpha=a*.9;draw.fillRect(x-1,y-1,3.5,3.5);
  }
  draw.restore();
 }
}
setInterval(()=>{if(!document.hidden&&!dlg.open)lightPass();},125);
function hit(e){
 const b=$('world').getBoundingClientRect(),x=(e.clientX-b.x)*1536/b.width,y=(e.clientY-b.y)*1024/b.height;
 return paths.findIndex(path=>draw.isPointInPath(path,x,y));
}
function position(){
 const dx=(zoom-1)*surface.clientWidth/2,dy=(zoom-1)*surface.clientHeight/2;
 panX=Math.max(-dx,Math.min(dx,panX));panY=Math.max(-dy,Math.min(dy,panY));
 $('world').style.transform=`translate(${panX}px,${panY}px) scale(${zoom})`;
 $('world').style.setProperty('--inverse',1/zoom);
}
function changeZoom(delta,e){
 const prev=zoom;zoom=Math.min(2.25,Math.max(1,zoom+.25*delta));
 const b=surface.getBoundingClientRect(),x=e?e.clientX-b.x-b.width/2:0,y=e?e.clientY-b.y-b.height/2:0;
 panX=x+(panX-x)*zoom/prev;panY=y+(panY-y)*zoom/prev;position();
}
function resetView(){zoom=1;position();}
let drag=null,dragged=false;
surface.addEventListener('wheel',e=>{e.preventDefault();changeZoom(e.deltaY<0?1:-1,e);},{passive:false});
surface.addEventListener('pointerdown',e=>{
 if(e.button!==0||e.target.closest('button,.glass'))return;
 drag=[e.clientX,e.clientY,panX,panY];dragged=false;surface.setPointerCapture(e.pointerId);
});
surface.addEventListener('pointermove',e=>{
 if(drag){
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
  if(Math.abs(dx)+Math.abs(dy)>5)dragged=true;
  if(dragged){panX=drag[2]+dx;panY=drag[3]+dy;position();}
 }else{
  hovered=e.target.closest('.glass,button')?-1:hit(e);
  surface.style.cursor=hovered>=0?'pointer':zoom>1?'grab':'default';
 }
});
surface.addEventListener('pointerleave',()=>hovered=-1);
surface.addEventListener('pointercancel',()=>drag=null);
surface.addEventListener('pointerup',e=>{
 if(!drag)return;drag=null;
 const i=hit(e);
 if(!dragged&&i>=0)act('pod:'+i);
});
window.addEventListener('resize',position);
$('nav').innerHTML=[['company','layers','公司经营','B'],['shop','chip','显卡商店','G'],['monitor','monitor','集群监控','M'],['term','terminal','作业工作台','T'],['studio','lab','模型工程','L'],['field','book','工程实训','K'],['academy','layers','案例库',''],['logs','log','事件日志','J'],['help','info','手册','H']].map(([a,i,l,k])=>button(a,icon(i,18)+l,'flex',l+(k?' ['+k+']':''))).join('');
switchTab(jobsIn(0).length?0:jobsIn(1).length?1:2);render();
if(s.finished)show('end');
else if(!savable)toast('无法读取本地存档，当前从第一班开始。','warn');

