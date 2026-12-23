import {test} from 'node:test'
import assert from 'node:assert/strict'
import connector from '../component/connector/git.json' with {type:'json'}
import manifest from '../component/component.json' with {type:'json'}
import cases from './fixtures/contracts.json' with {type:'json'}

test('Only host Git operations can see the selected repository',()=>{
  assert.equal(manifest.minAidesVersion,'0.8.0')
  assert.deepEqual(connector.resources,[{id:'repository',type:'directory'}])
  assert.deepEqual(connector.operations.map(o=>o.id),['summary','status','history','branches'])
  for(const op of connector.operations){
    assert.deepEqual(op.execution,{adapter:'host',version:1,capability:'command',profile:{id:'git'},action:op.id})
    assert.deepEqual(op.resources,['repository'])
    assert.deepEqual(op.availability,op.id==='summary'?['view','agent','widget']:['view','agent'])
    assert.deepEqual(op.effects,['read'])
    for(const schema of [op.input,op.output]) assert.equal(schema.additionalProperties,false)
    for(const expect of ['accept','deny']) assert.ok(cases.some(c=>c.operation===op.id&&c.expect===expect))
  }
})

test('Summary cannot expose file paths, commits or patch data',()=>{
  const summary=connector.operations.find(o=>o.id==='summary')
  assert.deepEqual(Object.keys(summary.output.properties),['repository','branch','count'])
})
