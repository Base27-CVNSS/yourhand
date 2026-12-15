import test from 'node:test';
import assert from 'node:assert/strict';
import {createEpisode,applyItemStage,finishStep,clampPercent,interpretCommand,STAGES} from '../simulation-core.js';
test('all six stages enforce order',()=>{
 const e=createEpisode(['plate','bowl']);
 assert.throws(()=>applyItemStage(e,'plate',2));
 for(let s=0;s<6;s++){
   assert.equal(applyItemStage(e,'plate',s),STAGES[s]);
   assert.throws(()=>finishStep(e));
   applyItemStage(e,'bowl',s);
   assert.equal(finishStep(e),s+1);
 }
 assert.equal(e.phase,6);
});
test('clamps servo 0-100 and rejects duplicate identifiers',()=>{
 assert.equal(clampPercent(-9),0);assert.equal(clampPercent(120),100);
 assert.equal(clampPercent('40'),40);assert.equal(clampPercent(NaN),100);
 assert.throws(()=>createEpisode(['x','x']));
});
test('Vietnamese voice commands and side are parsed',()=>{
 assert.deepEqual(interpretCommand('Nắm tay trái'),{type:'grip',side:'left',open:0});
 assert.deepEqual(interpretCommand('Mở tay phải'),{type:'grip',side:'right',open:100});
 assert.deepEqual(interpretCommand('Chà cọ'),{type:'step',index:3});
 assert.deepEqual(interpretCommand('Để ráo'),{type:'step',index:5});
 assert.deepEqual(interpretCommand('Bắt đầu rửa chén'),{type:'auto'});
});
