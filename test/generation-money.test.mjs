import test from 'node:test';
import assert from 'node:assert/strict';
import {usd,inputMicro,inputUsd} from '../lib/generation-money.mjs';
test('owner prices and limits preserve exact six-decimal USD values without floating rounding',()=>{
 for(const [value,expected] of [['0.000001','1'],['1.234567','1234567'],['999999999999.999999','999999999999999999']]){assert.equal(inputMicro(value),expected);assert.equal(inputUsd(expected),value);assert.equal(usd(expected),'$'+value+' USD');}
 assert.equal(usd('0'),'$0.000000 USD');assert.equal(usd(null),'—');assert.equal(inputUsd(undefined),'');
 for(const bad of ['0','-1','0.0000001','1e3','1,000','01.2','NaN',''])assert.throws(()=>inputMicro(bad));
});
