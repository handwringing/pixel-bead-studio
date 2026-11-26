export function lab(hex) {
  const rgb = hex.slice(1).match(/../g).map(t => parseInt(t,16)/255)
    .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  const [r,g,b]=rgb;
  const f=x=>x>216/24389?Math.cbrt(x):(24389/27*x+16)/116;
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047);
  const y=f(.2126729*r+.7151522*g+.0721750*b);
  const z=f((.0193339*r+.1191920*g+.9503041*b)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
}
export function mapper(colors) {
  const entries=colors.filter(c=>c.code!=='H1').map(c=>[c.code,lab(c.hex)]);
  const cache=new Map();
  return hex=>{
    if(hex===null)return null;
    if(cache.has(hex))return cache.get(hex);
    const v=lab(hex); let best=null, d=Infinity;
    for(const [code,c] of entries) {
      const dist=v.reduce((s,x,i)=>s+(x-c[i])**2,0);
      if(dist<d){best=code;d=dist;}
    }
    if(cache.size>=32768)cache.clear();
    cache.set(hex,best);return best;
  };
}
export const hexColor=(r,g,b)=>'#'+[r,g,b].map(c=>c.toString(16).padStart(2,'0')).join('').toUpperCase();
export function rgbaCells(bytes) {
  const cells=[];
  for(let i=0;i<bytes.length;i+=4)cells.push(bytes[i+3]<128?null:hexColor(bytes[i],bytes[i+1],bytes[i+2]));
  return cells;
}
const paletteMappers=new WeakMap();
export function freeze(p, palette) {
  if(!Number.isInteger(p.w)||!Number.isInteger(p.h)||p.w<1||p.h<1||p.w>120||p.h>120||p.cells.length!==p.w*p.h)
    throw Error('无效网格');
  if(p.cells.some(c=>c!==null&&!/^#[0-9a-f]{6}$/i.test(c)))throw Error('无效颜色');
  const colors=palette.colors.map(({code,hex})=>({code,hex}));
  const codes=new Set(colors.map(c=>c.code));
  let map=paletteMappers.get(palette);
  if(!map){map=mapper(colors);paletteMappers.set(palette,map);}
  const grid=p.cells.map((c,i)=>{
    const v=Object.hasOwn(p.overrides,i)?p.overrides[i]:map(c);
    if(v!==null&&!codes.has(v))throw Error('未知豆号');
    return v;
  });
  return {schema:1,w:p.w,h:p.h,version:p.rev,palette:palette.id,colors,grid};
}
export function counts(snapshot) {
  const out=new Map();
  for(const code of snapshot.grid)if(code!==null)out.set(code,(out.get(code)||0)+1);
  return Array.from(out).sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}));
}
export const csv=s=>'\uFEFF豆号,准确用量,制造版本,色卡版本\r\n'+counts(s)
  .map(([code,n])=>[code,n,s.version,s.palette].join(',')).join('\r\n')+'\r\n';
export function diagnose(s) {
  const {w,h,grid}=s, seen=new Set(), sizes=[];
  for(let i=0;i<grid.length;i++){
    if(grid[i]===null||seen.has(i))continue;
    const queue=[i];seen.add(i);
    for(let j=0;j<queue.length;j++){
      const k=queue[j];
      const next=[k%w>0?k-1:-1,k%w<w-1?k+1:-1,k>=w?k-w:-1,k+w<w*h?k+w:-1];
      for(const n of next)if(n>=0&&grid[n]!==null&&!seen.has(n)){seen.add(n);queue.push(n);}
    }
    sizes.push(queue.length);
  }
  return {components:sizes.length,singletons:sizes.filter(n=>n===1).length,total:seen.size};
}
export function demo() {
  const rows=[
    '................','......OOOO......','....OORRRROO....','...ORRRRRRRRO...',
    '...ORRRRRRRRO...','..OWWWWWWWWWO...','..OHHHHHHHHHO...','..OHSSSSSSHHO...',
    '..OHSOSOSSHHO...','..OHSSSSSSHO....','...OHHSSHO......','....ORRRLOOOO...',
    '...ORRRRLOGGO...','...ORRRSOGGGO...','....OOOOGGGO....','.......OOOO.....',
  ];
  const c={O:'#29233B',R:'#D95166',W:'#FFF9EE',H:'#774354',S:'#F5BF9F',L:'#EA7989',G:'#86AFB3'};
  return {w:16,h:16,cells:rows.join('').split('').map(k=>c[k]??null),overrides:{},rev:1};
}
