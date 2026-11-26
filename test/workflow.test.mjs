import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exactGrid, region, pathCells, mergeEdges, printPages} from '../src/workflow.mjs';

test('网格只接受精确放大，不误判纯色和偏移边界',()=>{
  const [a,b,c]=[[255,1,1,255],[2,0,0,255],[0,0,0,0]];
  const full=Array.from({length:24},(_,i)=>[a,b,c,b,a,c][Math.floor(i/12)*3+Math.floor(i%6/2)]).flat();
  assert.deepEqual(exactGrid(full,6,4),{w:3,h:2,scale:2});
  assert.equal(exactGrid(Array(16).fill(a).flat(),4,4),null);
  full[4]=9;assert.equal(exactGrid(full,6,4),null);
});
test('填充只连四邻且同值，插值包含所有中间格',()=>{
  assert.deepEqual(region([1,1,0,1,0,1],3,2,0).sort(),[0,1,3]);
  assert.deepEqual(pathCells(0,14,5),[0,6,7,13,14]);
});
test('并色只统计有颜色且边相邻的有效格',()=>{
  assert.deepEqual(mergeEdges(['a','b','a',null],['A','A','S',null],2,2),
    {boundaries:1,merged:1,codes:[['A',1]]});
});
test('镜像与普通分块都不漏格、不重格',()=>{
  for(const mirror of [true,false]){
    const all=new Set(),p=printPages(120,119,34,42,mirror);
    for(const {y,y1,cols} of p)for(let row=y;row<y1;row++)for(const col of cols){
      const i=row*120+col;assert(!all.has(i));all.add(i);
    }
    assert.equal(all.size,120*119);
    assert.deepEqual(p[0].cols.slice(0,3),mirror?[119,118,117]:[0,1,2]);
  }
});
