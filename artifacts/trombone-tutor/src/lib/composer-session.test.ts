import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createComposerSessionCache} from './composer-session.ts';

test('the current melody remains available when a guided break unmounts the tool and storage fails',()=>{
  const cache=createComposerSessionCache<unknown>();
  const song=[{pitch:48,accidental:'sharp',duration:'quarter',rest:false},null];
  const saved=cache.persist('song',song,()=>{throw new Error('Quota exceeded')});
  assert.equal(saved,false);
  assert.deepEqual(cache.read('song'),song);
  const edited=[{...song[0],pitch:50},null];
  assert.equal(cache.persist('song',edited,()=>{}),true);
  assert.deepEqual(cache.read('song'),edited);
  assert.equal(cache.read('missing'),undefined);
});
