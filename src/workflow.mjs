const gcd=(a,b)=>b?gcd(b,a%b):a;

// 只识别每个方块完全同色、并与图片边界对齐的整数倍网格。
export function exactGrid(bytes,w,h){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h*4!==bytes.length)throw Error('源像素尺寸无效');
  let k=gcd(w,h), edges=0;
  if(k<2)return null;
  const same=(a,b)=>{
    const x=4*a,y=4*b;
    if(bytes[x+3]===0&&bytes[y+3]===0)return true;
    return bytes[x]===bytes[y]&&bytes[x+1]===bytes[y+1]&&bytes[x+2]===bytes[y+2]&&bytes[x+3]===bytes[y+3];
  };
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x;
    if(x&&x%k&& !same(i,i-1)){edges++;k=gcd(k,x);}
    if(k===1)return null;
    if(y&&y%k&& !same(i,i-w)){edges++;k=gcd(k,y);}
    if(k===1)return null;
  }
  // edges 可能为零：若所有变化刚好处于候选网格边界，仍需确认不是纯色图。
  if(!edges){
    for(let y=0;y<h&&!edges;y+=k)for(let x=0;x<w&&!edges;x+=k)if(!same(0,y*w+x))edges++;
  }
  return edges?{w:w/k,h:h/k,scale:k}:null;
}

export function neighbors(i,w,h){
  return [i%w?i-1:-1,i%w<w-1?i+1:-1,i>=w?i-w:-1,i+w<w*h?i+w:-1].filter(n=>n>=0);
}
export function region(cells,w,h,start){
  const target=cells[start], seen=new Set([start]), q=[start];
  for(let j=0;j<q.length;j++)for(const n of neighbors(q[j],w,h)){
    if(!seen.has(n)&&cells[n]===target){seen.add(n);q.push(n);}
  }
  return q;
}
export function pathCells(from,to,w){
  let x=from%w,y=Math.floor(from/w);
  const tx=to%w,ty=Math.floor(to/w),dx=Math.abs(tx-x),dy=-Math.abs(ty-y);
  const sx=x<tx?1:-1,sy=y<ty?1:-1,points=[];
  let error=dx+dy;
  while(true){
    points.push(y*w+x);if(x===tx&&y===ty)return points;
    const d=2*error;
    if(d>=dy){error+=dy;x+=sx;}if(d<=dx){error+=dx;y+=sy;}
  }
}
export function mergeEdges(cells,grid,w,h){
  let boundaries=0, merged=0;const codes=new Map();
  for(let i=0;i<cells.length;i++){
    const c=cells[i], code=grid[i]; if(c===null||code===null)continue;
    for(const n of [i%w<w-1?i+1:-1,i+w<w*h?i+w:-1]){
      if(n<0||cells[n]===null||grid[n]===null||cells[n]===c)continue;
      boundaries++;
      if(grid[n]===code){merged++;codes.set(code,(codes.get(code)||0)+1);}
    }
  }
  return {boundaries,merged,codes:[...codes].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
}
export function printPages(w,h,maxW,maxH,mirror=false){
  const pages=[];
  for(let y=0;y<h;y+=maxH)for(let x=0;x<w;x+=maxW){
    const cols=Array.from({length:Math.min(maxW,w-x)},(_,j)=>mirror?w-1-(x+j):x+j);
    pages.push({y,y1:Math.min(y+maxH,h),cols});
  }
  return pages;
}
