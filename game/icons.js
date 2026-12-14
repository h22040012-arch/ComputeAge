'use strict';
const glyphs={
 chip:'M5 5h14v14H5zM9 9h6v6H9zM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3M19 8h3m-3 4h3m-3 4h3',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',
 coin:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 9a4 4 0 1 0 0 6',
 play:'M7 4 20 12 7 20Z',pause:'M6 5h3v14H6zm9 0h3v14h-3z',
 sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
 gear:'m9.5 2-.6 2.4-2 .9-2.3-.9-2.3 4 1.9 1.8v3.6l-1.9 1.8 2.3 4 2.3-.9 2 .9.6 2.4h5l.6-2.4 2-.9 2.3.9 2.3-4-1.9-1.8v-3.6l1.9-1.8-2.3-4-2.3.9-2-.9-.6-2.4zM15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
 sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6',
 grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
 box:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
 network:'M9 3h6v6H9zm-7 13h6v5H2zm14 0h6v5h-6zm-4-7v4m-7 3v-3h14v3',
 lab:'M9 3h6m-5 0v7L4 20q0 1 1 1h14q1 0 1-1l-6-10V3M8 14h8',
 terminal:'M3 4h18v16H3zM7 9l3 3-3 3m6 0h4',
 book:'M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 log:'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h4',
 monitor:'M2 4h20v14H2zm6 17h8m-4-3v3M5 12h3l2-4 3 7 2-4h4',
 target:'M15 4a9 9 0 1 0 5 5m-8-2a5 5 0 1 0 5 5m-5 0 6-6m-1 1V4l3-3v3h3l-3 3z',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3.5 2',
 queue:'M4 5h2v2H4zm6 1h11M4 11h2v2H4zm6 1h11M4 17h2v2H4zm6 1h11',
 tune:'M3 6h8m4 0h6M3 12h3m4 0h11M3 18h10m4 0h4M11 4h4v4h-4zm-5 6h4v4H6zm7 6h4v4h-4z',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M5 5l14 14M5 19 19 5',
 fit:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M9 9h6v6H9z',
 right:'M9 6l6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
 sort:'M3 6h14M3 12h10M3 18h6m9-8v10l-3-3m3 3 3-3',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 pack:'M3 3h7v18H3zm11 0h7v18h-7zM6 7h1m10 0h1',
 spread:'M12 6V3m0 0-3 3m3-3 3 3M12 18v3m0 0-3-3m3 3 3-3M6 12H3m0 0 3-3m-3 3 3 3M18 12h3m0 0-3-3m3 3-3 3M11 11h2v2h-2z',
 check:'m4 12 5 5L20 6',warn:'M12 3 1 21h22zM12 10v4m0 3v.2',
 flag:'M5 22V4q4-3 8-1t8 0v11q-4 2-8 0t-8 1',
 save:'M4 3h13l4 4v14H3V3ZM8 3v6h8V3M7 21v-8h10v8',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.4'
};
function icon(id,n=18){
 return '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" width="'+n+'" height="'+n+'" stroke="currentColor" stroke-width="1.8" fill="'+(['play','pause'].includes(id)?'currentColor':'none')+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[id]+'"/></svg>';
}
// Parametric wire sculptures for each workload family.
const sculptures={};
function art(kind){
 if(sculptures[kind])return sculptures[kind];
 const c=document.createElement('canvas');c.width=c.height=192;
 const ctx=c.getContext('2d'),{sin,cos,PI}=Math;
 const k=['微调','预训练','蒸馏','续训'].indexOf(kind);
 const color=['#5bdafa','#b797ff','#ffae66','#77efb2'][k]||'#7afaca';
 const grad=ctx.createRadialGradient(96,92,8,96,98,138);
 grad.addColorStop(0,color+'42');grad.addColorStop(1,'#0c131c');
 ctx.fillStyle=grad;ctx.fillRect(0,0,192,192);ctx.translate(96,96);ctx.rotate(-.35);
 ctx.globalCompositeOperation='lighter';ctx.lineWidth=1.6;ctx.strokeStyle=color+'90';
 for(let i=0;i<36;i++){
  const t=i/36*PI*2;ctx.beginPath();
  for(let z=0;z<=128;z++){
   let u=z/128*PI*2, x,y;
   if(k===0){const r=51+20*sin(3*u+t);x=r*cos(u);y=r*sin(u)*.84+19*cos(3*u+t);}
   else if(k===1){const a=t/2+.5; x=67*cos(u)*cos(a)-32*sin(u)*sin(a);y=65*cos(u)*sin(a)+32*sin(u)*cos(a);}
   else if(k===2){x=70*(u/PI-1);y=44*cos(u*1.2+2*sin(t))+21*sin(t*2);}
   else{x=63*cos(u)*sin(t);y=67*sin(u)+9*cos(t)*cos(2*u);}
   ctx.lineTo(x,y);
  }ctx.stroke();
 }
 return sculptures[kind]=c.toDataURL();
}
