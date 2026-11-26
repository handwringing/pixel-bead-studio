import {palette} from '../data/mard.mjs';
import {freeze,counts,csv,demo,rgbaCells,diagnose} from './core.mjs';
const $=id=>document.getElementById(id);
const options=palette.colors.slice().sort((a,b)=>a.code.localeCompare(b.code,'en',{numeric:true}));
for(const {code} of options)$('bead').add(new Option(code,code));
let project=demo(), snapshot, source=null, revision=1;
const history=[];
function message(s){$('status').textContent=s;}
function install(p){
  const next={...p,rev:revision+1};
  const result=freeze(next,palette);
  history.push(project);
  if(history.length>40)history.shift();
  revision++;
  project=next; snapshot=result; render();
}
function render(){
  const {w,h,cells}=project;
  $('size').textContent=w+' × '+h+' 格 · v'+snapshot.version;
  $('width').value=w;$('height').value=h;
  $("undo").disabled=!history.length;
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
  const rect=el.getBoundingClientRect(), x=Math.floor((evt.clientX-rect.left)*project.w/rect.width),y=Math.floor((evt.clientY-rect.top)*project.h/rect.height);
  return x>=0&&y>=0&&x<project.w&&y<project.h?y*project.w+x:-1;
}
for(const id of ['art','beads'])$(id).addEventListener('click',e=>{
  const i=cellIndex(e,$(id));if(i<0)return;
  const erase=$('erase').getAttribute('aria-pressed')==='true';
  const p={...project,cells:project.cells.slice(),overrides:{...project.overrides}};
  if(id==='art')p.cells[i]=erase?null:$('paint').value.toUpperCase();
  else if(e.shiftKey)delete p.overrides[i];
  else p.overrides[i]=erase?null:$('bead').value;
  install(p);
  const x=i%p.w+1,y=Math.floor(i/p.w)+1;
  $('cell').textContent='第 '+y+' 行，第 '+x+' 列 · '+(snapshot.grid[i]??'空格')+(Object.hasOwn(project.overrides,i)?' · 手动覆盖':'');
  message(id==='art'&&Object.hasOwn(project.overrides,i)?'此格有豆号覆盖；Shift + 点击预览可恢复自动映射。':'');
});
$('erase').onclick=()=>{const el=$('erase');el.setAttribute('aria-pressed',el.getAttribute('aria-pressed')!=='true');};
$('undo').onclick=()=>{if(!history.length)return;project={...history.pop(),rev:++revision};snapshot=freeze(project,palette);render();message('已撤销');};
$('demo').onclick=()=>{install(demo());message('已载入内置合成样例');};
let upload=0;
$('file').onchange=async()=>{
  const ticket=++upload, f=$('file').files[0];
  if(!f)return;
  if(f.size>20*1024**2){message('图片不能超过 20 MB。');return;}
  try{
    const next=await createImageBitmap(f);
    if(ticket!==upload){next.close();return;}
    if(next.width*next.height>24_000_000){next.close();throw Error('图片像素太多。');}
    source?.close();source=next;
    $('source').textContent='当前参考：'+f.name+' · '+next.width+' × '+next.height;
    message('参考图已就绪。设定尺寸后点「转换参考图」。');
  }catch(e){if(ticket===upload)message('无法读取图片：'+e.message);}
};
$('convert').onclick=()=>{
  if(!source){message('请先导入参考图片。');return;}
  const w=$('width').valueAsNumber,h=$('height').valueAsNumber;
  if(![w,h].every(v=>Number.isInteger(v)&&v>=1&&v<=120)){message('网格宽高须为 1–120 的整数。');return;}
  const tmp=document.createElement('canvas');tmp.width=w;tmp.height=h;
  const ctx=tmp.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingEnabled=$('strategy').value==='smooth';ctx.imageSmoothingQuality='high';
  const ratio=Math.min(w/source.width,h/source.height);
  const sw=Math.max(1,Math.round(source.width*ratio)),sh=Math.max(1,Math.round(source.height*ratio));
  ctx.drawImage(source,Math.floor((w-sw)/2),Math.floor((h-sh)/2),sw,sh);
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
$('csv').onclick=()=>download('用豆清单-v'+snapshot.version+'.csv',csv(snapshot),'text/csv;charset=utf-8');
$('json').onclick=()=>download('像素豆项目.json',JSON.stringify({schema:1,project,manufacturing:snapshot},null,2),'application/json');
$('project').onchange=async()=>{
  const f=$('project').files[0];if(!f)return;
  try {
    if(f.size>2_000_000)throw Error('项目超过大小上限');
    const data=JSON.parse(await f.text()), p=data.project,s=data.manufacturing;
    if(data.schema!==1||s.palette!==palette.id)throw Error('不支持该项目或色卡版本');
    if(!Number.isSafeInteger(p.rev)||p.rev<1||p.rev>=Number.MAX_SAFE_INTEGER-100||!Array.isArray(p.cells)||!p.overrides||Array.isArray(p.overrides)||typeof p.overrides!=='object')throw Error('项目内容无效');
    if(Object.keys(p.overrides).some(k=>!(/^(0|[1-9][0-9]*)$/.test(k))||+k>=p.w*p.h))throw Error('手动覆盖坐标无效');
    const checked=freeze(p,palette);
    if(s.w!==checked.w||s.h!==checked.h||s.version!==checked.version||JSON.stringify(s.grid)!==JSON.stringify(checked.grid)
      ||JSON.stringify(s.colors)!==JSON.stringify(checked.colors))throw Error('制造快照与项目不一致');
    history.push(project);if(history.length>40)history.shift();
    project=p;snapshot=checked;revision=Math.max(revision,p.rev);render();message('已打开制造版本 v'+s.version+'。');
  }catch(e){message('打开失败：'+e.message);}
  $('project').value='';
};
function printable(s){
  const c=new Map(s.colors.map(({code,hex})=>[code,hex])), pages=[];
  const col=24,row=32, total=Math.ceil(s.w/col)*Math.ceil(s.h/row);
  const tag=(name,text)=>{const e=document.createElement(name);if(text!==undefined)e.textContent=text;return e;};
  for(let y=0;y<s.h;y+=row)for(let x=0;x<s.w;x+=col){
    const page=tag('article');page.className='sheet';
    const x1=Math.min(x+col,s.w),y1=Math.min(y+row,s.h);
    page.append(tag('h2','拼豆施工图 · 第 '+(pages.length+1)+' / '+total+' 页'),
      tag('p','正面 · 格距非实物比例 · 行 '+(y+1)+'–'+y1+' / 列 '+(x+1)+'–'+x1+' · v'+s.version+' · '+s.palette));
    const table=tag('table'), head=table.insertRow();
    head.append(tag('th','行/列'));
    for(let j=x;j<x1;j++)head.append(tag('th',j+1));
    for(let i=y;i<y1;i++){
      const tr=table.insertRow();tr.append(tag('th',i+1));
      for(let j=x;j<x1;j++){
        const code=s.grid[i*s.w+j],td=tag('td');
        if(code){td.style.backgroundColor=c.get(code);td.append(tag('span',code));}
        tr.append(td);
      }
    }
    page.append(table);pages.push(page);
  }
  $('print-page').replaceChildren(...pages);
}
$('print').onclick=()=>{printable(snapshot);window.print();};
snapshot=freeze(project,palette);render();
