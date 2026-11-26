import {test} from 'node:test';
import assert from 'node:assert/strict';
import {palette} from '../data/mard.mjs';
import {freeze,counts,csv,demo,rgbaCells,diagnose,mapper} from '../src/core.mjs';
const p=(w,h,cells,overrides={})=>({w,h,cells,overrides,rev:9});
test('色卡包含 291 个唯一真实编码，H1 不自动映射',()=>{
  assert.equal(new Set(palette.colors.map(c=>c.code)).size,291);
  const h=palette.colors.find(c=>c.code==='H1');
  assert.notEqual(mapper(palette.colors)(h.hex),h.code);
});
test('白色、透明和手动添加的透明豆不混淆',()=>{
  const s=freeze(p(3,1,rgbaCells([255,255,255,255,255,255,255,0,0,0,0,0]),{2:'H1'}),palette);
  assert.notEqual(s.grid[0],null);assert.equal(s.grid[1],null);assert.equal(s.grid[2],'H1');
});
test('手动覆盖优先、同色异号分开计数，未知号拒绝',()=>{
  const pal={id:'test',colors:[{code:'X1',hex:'#FF0000'},{code:'X2',hex:'#FF0000'}]};
  const s=freeze(p(4,1,['#FF0000','#FE0000','#FF0000','#FF0000'],{2:'X2',3:null}),pal);
  assert.deepEqual(s.grid,['X1','X1','X2',null]);assert.deepEqual(counts(s),[['X1',2],['X2',1]]);
  assert.throws(()=>freeze(p(1,1,['#FF0000'],{0:'BAD'}),pal),/未知豆号/);
});
test('制造快照独立，计数和 CSV 同源',()=>{
  const project=demo(),s=freeze(project,palette);project.cells.fill(null);
  assert.equal(s.grid.length,256);
  const sum=counts(s).reduce((n,[_,m])=>n+m,0);
  assert(sum>0);assert.equal(sum,diagnose(s).total);
  const body=csv(s);assert(body.includes(palette.id));assert.equal(body.trim().split('\r\n').length,counts(s).length+1);
});
test('跨行和对角不误连',()=>{
  const s=freeze(p(2,2,[null,'#FFFFFF','#FFFFFF',null]),palette);
  assert.deepEqual(diagnose(s),{components:2,singletons:2,total:2});
});
