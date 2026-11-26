import {palette} from '../data/mard.mjs';
import {samples} from '../data/samples.mjs';
import {freeze,counts,csv,demo,rgbaCells,diagnose} from './core.mjs';
import {exactGrid,region,pathCells,mergeEdges,printPages} from './workflow.mjs';
const $=id=>document.getElementById(id);
const options=palette.colors.slice().sort((a,b)=>a.code.localeCompare(b.code,'en',{numeric:true}));
for(const {code} of options)$('bead').add(new Option(code,code));
let project=demo(), snapshot, source=null, revision=1, sourceInfo=null, sourceUrl=null;
const history=[], future=[], SAVE_KEY='pixel-bead-studio-draft-v1';
const byCode=new Map(palette.colors.map(c=>[c.code,c.hex]));
function save(){
  try{localStorage.setItem(SAVE_KEY,JSON.stringify({schema:1,project,manufacturing:snapshot}));
    $('saved').textContent='已保存在此浏览器 · v'+snapshot.version;
  }catch{$('saved').textContent='自动保存不可用，请下载项目 JSON。';}
}
function openProject(data){
  const p=data.project,s=data.manufacturing;
  if(data.schema!==1||s?.palette!==palette.id)throw Error('不支持该项目或色卡版本');
  if(!Number.isSafeInteger(p?.rev)||p.rev<1||p.rev>=Number.MAX_SAFE_INTEGER-100||!Array.isArray(p.cells)||
    !p.overrides||Array.isArray(p.overrides)||typeof p.overrides!=='object')throw Error('项目内容无效');
  if(Object.keys(p.overrides).some(k=>!(/^(0|[1-9][0-9]*)$/.test(k))||+k>=p.w*p.h))throw Error('手动覆盖坐标无效');
  const checked=freeze(p,palette);
  if(s.w!==checked.w||s.h!==checked.h||s.version!==checked.version||JSON.stringify(s.grid)!==JSON.stringify(checked.grid)
      ||JSON.stringify(s.colors)!==JSON.stringify(checked.colors))throw Error('制造快照与项目不一致');
  return [p,checked];
}
function message(s){$('status').textContent=s;}
function install(p){
  const next={...p,rev:revision+1};
  const result=freeze(next,palette);
  history.push(project);
  if(history.length>40)history.shift();
  revision++;
  project=next; snapshot=result; future.length=0; render();save();
}
function render(){
  const {w,h,cells}=project;
  $('size').textContent=w+' × '+h+' 格 · v'+snapshot.version;
  $('width').value=w;$('height').value=h;
  $('undo').disabled=!history.length;
  $('redo').disabled=!future.length;
  const m=mergeEdges(cells,snapshot.grid,w,h);
  $('review').textContent=m.merged
    ? '发现 '+m.merged+' / '+m.boundaries+' 条异色邻边在映射后消失。优先检查 '+m.codes.slice(0,3).map(x=>x[0]).join('、')+' 的明暗分界。'
    : '没有发现因映射到同一豆号而消失的异色邻边。';
  const colors=new Map(snapshot.colors.map(c=>[c.code,c.hex]));
  function draw(id, values) {
    const el=$(id), ctx=el.getContext('2d'); const k=Math.max(3,Math.floor(480/Math.max(w,h)));
    el.width=w*k;el.height=h*k;
    el.style.maxWidth=Math.min(10000,Math.floor(470*w/h))+"px";
    ctx.imageSmoothingEnabled=false;
    values.forEach((value,i)=>{
      const x=i%w,y=Math.floor(i/w);
      ctx.fillStyle=value??((x+y)%2?'#EAE5EC':'#F8F5F9');
      ctx.fillRect(x*k,y*k,k,k);
    });
    if(k>=12){
      ctx.strokeStyle='#28213922';ctx.beginPath();
      for(let x=1;x<w;x++){ctx.moveTo(x*k+.5,0);ctx.lineTo(x*k+.5,h*k);}
      for(let y=1;y<h;y++){ctx.moveTo(0,y*k+.5);ctx.lineTo(w*k,y*k+.5);}
      ctx.stroke();
    }
  }
  draw('art',cells);draw('beads',snapshot.grid.map(code=>colors.get(code)??null));
  const d=diagnose(snapshot);
  $('stats').textContent=d.total+' 颗 · '+d.components+' 个四邻接组件'+(d.singletons?' · '+d.singletons+' 个单格组件':'');
  $('counts').replaceChildren(...counts(snapshot).map(([code,n])=>{
    const row=document.createElement('div');row.className='count';
    const sw=document.createElement('i');sw.className='swatch';sw.style.backgroundColor=colors.get(code);
    const label=document.createElement('span');label.textContent=code;
    const total=document.createElement('strong');total.textContent=n;
    row.append(sw,label,total);return row;
  }));
}
function cellIndex(evt,el){
  const box=el.getBoundingClientRect(), left=box.left+el.clientLeft,top=box.top+el.clientTop;
  const x=Math.floor((evt.clientX-left)*project.w/el.clientWidth),y=Math.floor((evt.clientY-top)*project.h/el.clientHeight);
  return x>=0&&y>=0&&x<project.w&&y<project.h?y*project.w+x:-1;
}
function tip(i){
  $('cell').textContent='第 '+(Math.floor(i/project.w)+1)+' 行，第 '+(i%project.w+1)+' 列 · '+(snapshot.grid[i]??'空格')
    +(Object.hasOwn(project.overrides,i)?' · 手动豆号':'');
}
let stroke=null;
function edit(st,i){
  if(i<0||i===st.last)return;
  const {id,p,mode,shift,erase}=st;
  const base=id==='art'?project.cells:snapshot.grid;
  const points=mode==='fill'?region(base,p.w,p.h,i):pathCells(st.last<0?i:st.last,i,p.w);
  for(const n of points){
    if(id==='art'){
      if(p.cells[n]===st.value)continue;
      p.cells[n]=st.value;
    }else if(shift||mode==='auto'){
      if(!Object.hasOwn(p.overrides,n))continue;
      delete p.overrides[n];
    }else{
      if(Object.hasOwn(p.overrides,n)&&p.overrides[n]===st.value)continue;
      p.overrides[n]=st.value;
    }
    st.changed=true;
    const el=$(id), k=el.width/p.w, x=n%p.w,y=Math.floor(n/p.w),ctx=el.getContext('2d');
    const v=id==='art'?p.cells[n]:(shift||mode==='auto'?null:byCode.get(p.overrides[n]));
    ctx.fillStyle=v??((x+y)%2?'#EAE5EC':'#F8F5F9');ctx.fillRect(x*k,y*k,k,k);
  }
  st.last=i;
}
for(const id of ['art','beads']){
  const el=$(id);
  el.addEventListener('pointerdown',e=>{
    if(stroke||e.button!==0)return;
    const i=cellIndex(e,el);if(i<0)return;
    const mode=$('tool').value;
    const erase=$('erase').getAttribute('aria-pressed')==='true';
    if(mode==='pick'){
      if(id==='art'&&project.cells[i])$('paint').value=project.cells[i];
      else if(id==='beads'&&snapshot.grid[i])$('bead').value=snapshot.grid[i];
      tip(i);return;
    }
    if(mode==='auto'&&id==='art'){message('请在右侧豆号预览上恢复自动映射。');return;}
    stroke={id,p:{...project,cells:project.cells.slice(),overrides:{...project.overrides}},mode,erase,
      value:erase?null:(id==='art'?$('paint').value.toUpperCase():$('bead').value),
      shift:e.shiftKey,last:-1,changed:false,pointer:e.pointerId};
    el.setPointerCapture(e.pointerId);edit(stroke,i);
  });
  el.addEventListener('pointermove',e=>{
    if(stroke?.id!==id||stroke.pointer!==e.pointerId||stroke.mode==='fill')return;
    edit(stroke,cellIndex(e,el));
  });
  const finish=e=>{
    if(stroke?.id!==id||stroke.pointer!==e.pointerId)return;
    const s=stroke;stroke=null;
    if(s.changed){if(e.type==='pointercancel'){render();return;}install(s.p);}
    tip(s.last);
    message(id==='art'&&Object.hasOwn(project.overrides,s.last)?'此格保留了手动豆号；可在预览图恢复自动映射。':'');
  };
  el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);el.addEventListener('lostpointercapture',finish);
}
$('erase').onclick=()=>{const el=$('erase');el.setAttribute('aria-pressed',el.getAttribute('aria-pressed')!=='true');};
function travel(from,to,notice){
  if(!from.length)return;
  to.push(project);project={...from.pop(),rev:++revision};snapshot=freeze(project,palette);render();save();message(notice);
}
$('undo').onclick=()=>travel(history,future,'已撤销');
$('redo').onclick=()=>travel(future,history,'已重做');
window.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='z'||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  e.preventDefault();(e.shiftKey?$('redo'):$('undo')).click();
});
$('demo').onclick=()=>{install(demo());message('已载入内置合成样例');};
function sourceDimensions(){
  const crop=$('trim').checked?sourceInfo.bounds:sourceInfo.full;
  const g=crop.grid, acceptable=g&&g.w<=120&&g.h<=120;
  $('restoreGrid').disabled=!acceptable;
  $('gridHint').textContent=acceptable?'检测到可能的 '+g.scale+' 倍整齐像素网格 → '+g.w+' × '+g.h+'。':'未检测到可用的整数放大网格；可手填格数。';
  if($('trim').checked&&sourceInfo.empty)$('gridHint').textContent='参考图没有不透明内容。';
  return crop;
}
$('trim').onchange=()=>{if(sourceInfo)sourceDimensions();};
$('restoreGrid').onclick=()=>{
  if(!sourceInfo)return;
  const {grid}=sourceDimensions();
  if(grid){$('width').value=grid.w;$('height').value=grid.h;$('strategy').value='nearest';}
};
let upload=0;
async function loadSource(f){
  const ticket=++upload;
  if(!f)return;
  if(f.size>20*1024**2){message('图片不能超过 20 MB。');return;}
  try{
    const next=await createImageBitmap(f);
    if(ticket!==upload){next.close();return;}
    if(next.width*next.height>24_000_000){next.close();throw Error('图片像素太多。');}
    const cv=document.createElement('canvas');cv.width=next.width;cv.height=next.height;
    const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(next,0,0);
    const full={x:0,y:0,w:next.width,h:next.height}, b=cx.getImageData(0,0,full.w,full.h).data;
    let x0=full.w,y0=full.h,x1=-1,y1=-1;
    for(let y=0;y<full.h;y++)for(let x=0;x<full.w;x++)if(b[4*(y*full.w+x)+3]>=128){
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    const bounds=x1<0?full:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
    // 避免为大照片做两遍昂贵的精确检测；导图和缩放仍可使用。
    full.grid=b.length<=8_000_000?exactGrid(b,full.w,full.h):null;
    if(bounds!==full)bounds.grid=bounds.w===full.w&&bounds.h===full.h?full.grid:
      (bounds.w*bounds.h<=2_000_000?exactGrid(cx.getImageData(bounds.x,bounds.y,bounds.w,bounds.h).data,bounds.w,bounds.h):null);
    source?.close();source=next;sourceInfo={full,bounds,empty:x1<0};
    if(sourceUrl)URL.revokeObjectURL(sourceUrl);
    sourceUrl=URL.createObjectURL(f);$('sourcePreview').src=sourceUrl;$('sourcePreview').hidden=false;
    $('source').textContent='当前参考：'+f.name+' · '+next.width+' × '+next.height;
    sourceDimensions();message('参考图已就绪。设定尺寸后点「转换参考图」。');
  }catch(e){if(ticket===upload)message('无法读取图片：'+e.message);}
}
$('file').onchange=async()=>{const f=$('file').files[0];$('file').value='';await loadSource(f);};
for(const sample of samples)$('publicSample').add(new Option(sample.name,sample.key));
$('publicSample').onchange=async()=>{
  const sample=samples.find(s=>s.key===$('publicSample').value);
  $('publicSample').value='';if(!sample)return;
  const data=Uint8Array.from(atob(sample.data),c=>c.charCodeAt(0));
  await loadSource(new File([data],sample.name+'.png',{type:'image/png'}));
};
$('convert').onclick=()=>{
  if(!source){message('请先导入参考图片。');return;}
  const w=$('width').valueAsNumber,h=$('height').valueAsNumber;
  if(![w,h].every(v=>Number.isInteger(v)&&v>=1&&v<=120)){message('网格宽高须为 1–120 的整数。');return;}
  const tmp=document.createElement('canvas');tmp.width=w;tmp.height=h;
  const ctx=tmp.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingEnabled=$('strategy').value==='smooth';ctx.imageSmoothingQuality='high';
  const crop=sourceDimensions();
  const ratio=Math.min(w/crop.w,h/crop.h);
  const sw=Math.max(1,Math.round(crop.w*ratio)),sh=Math.max(1,Math.round(crop.h*ratio));
  ctx.drawImage(source,crop.x,crop.y,crop.w,crop.h,Math.floor((w-sw)/2),Math.floor((h-sh)/2),sw,sh);
  const override=project.w===w&&project.h===h?project.overrides:{};
  if(Object.keys(project.overrides).length&&Object.keys(override).length===0&&!confirm('网格尺寸改变，原坐标的手动豆号无法沿用。仍要转换吗？之前的版本可以撤销。'))return;
  install({w,h,cells:rgbaCells(ctx.getImageData(0,0,w,h).data),overrides:{...override}});
  message(Object.keys(override).length?'转换完成；同坐标手动豆号已保留，请检查内容是否仍对齐。':'转换完成。');
};
function download(name,body,type){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('png').onclick=()=>{
  const c=document.createElement('canvas');c.width=snapshot.w;c.height=snapshot.h;
  const ctx=c.getContext('2d');
  snapshot.grid.forEach((code,i)=>{if(code!==null){ctx.fillStyle=byCode.get(code);ctx.fillRect(i%c.width,Math.floor(i/c.width),1,1);}});
  const name='豆号预览-v'+snapshot.version+'.png';
  c.toBlob(blob=>{if(blob)download(name,blob,'image/png');},'image/png');
};
$('csv').onclick=()=>download('用豆清单-v'+snapshot.version+'.csv',csv(snapshot),'text/csv;charset=utf-8');
$('json').onclick=()=>download('像素豆项目.json',JSON.stringify({schema:1,project,manufacturing:snapshot},null,2),'application/json');
$('project').onchange=async()=>{
  const f=$('project').files[0];if(!f)return;
  try {
    if(f.size>2_000_000)throw Error('项目超过大小上限');
    const [p,checked]=openProject(JSON.parse(await f.text()));
    history.push(project);if(history.length>40)history.shift();future.length=0;
    project=p;snapshot=checked;revision=Math.max(revision,p.rev);render();save();message('已打开制造版本 v'+checked.version+'。');
  }catch(e){message('打开失败：'+e.message);}
  $('project').value='';
};
function printable(s){
  const c=new Map(s.colors.map(({code,hex})=>[code,hex])), pages=[];
  const pitch=Number($('pitch').value), mirror=$('mirror').checked;
  const layouts=printPages(s.w,s.h,pitch===2.6?60:pitch===5?34:24,pitch===2.6?76:pitch===5?42:32,mirror);
  const tag=(name,text)=>{const e=document.createElement(name);if(text!==undefined)e.textContent=text;return e;};
  const format=pitch?'格距 '+pitch.toFixed(1)+' mm':'放大读数图';
  for(const {y,y1,cols} of layouts){
    const page=tag('article');page.className='sheet';
    page.append(tag('h2','拼豆施工图 · 第 '+(pages.length+1)+' / '+layouts.length+' 页'),
      tag('p',(mirror?'水平镜像':'正面')+' · '+format+' · 行 '+(y+1)+'–'+y1+' / 原稿列 '+(cols[0]+1)+'–'+(cols.at(-1)+1)+' · v'+s.version+' · '+s.palette));
    if(pitch){
      const verify=tag('p','横线与右侧竖线均为 50 mm。A4 按 100% 打印后实测，勿选适合页面。'+(pitch===2.6?' 圆点为有豆，豆号请另打放大读数图。':''));
      verify.prepend(Object.assign(tag('i'),{className:'measure'}));page.append(verify);
    }
    const table=tag('table');
    if(pitch){table.className=pitch===2.6?'precise mini':'precise';table.style.setProperty('--pitch',pitch+'mm');table.style.width=(pitch*(cols.length+1))+'mm';}
    const head=table.insertRow();head.append(tag('th',pitch===2.6?'#':'行/列'));
    for(const j of cols)head.append(tag('th',pitch===2.6&&(j+1)%5?'' : j+1));
    for(let i=y;i<y1;i++){
      const tr=table.insertRow();tr.append(tag('th',pitch===2.6&&(i+1)%5?'':i+1));
      for(const j of cols){
        const code=s.grid[i*s.w+j],td=tag('td');
        if(code){td.style.backgroundColor=c.get(code);if(pitch!==2.6)td.append(tag('span',code));else td.append(Object.assign(tag('i'),{className:'bead-dot'}));}
        tr.append(td);
      }
    }
    const wrap=tag('div');wrap.className='paper-grid';wrap.append(table);
    if(pitch)wrap.append(Object.assign(tag('i'),{className:'measure vertical'}));
    page.append(wrap);pages.push(page);
  }
  $('print-page').replaceChildren(...pages);
}
$('print').onclick=()=>{printable(snapshot);window.print();};
try{
  const saved=localStorage.getItem(SAVE_KEY);
  if(saved){[project,snapshot]=openProject(JSON.parse(saved));revision=project.rev;$('saved').textContent='已恢复本地项目 · v'+revision;}
}catch{$('saved').textContent='未能恢复本地草稿，可重新打开项目 JSON。';}
snapshot??=freeze(project,palette);render();
