import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,cpSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import page from '../component/views/repository.json' with {type:'json'}
import widget from '../component/widgets/summary.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}
import manifest from '../component/component.json' with {type:'json'}

function controls(nodes){return nodes.flatMap(n=>[n,...controls(n.children??[])])}
const layout=controls(page.layout)
const find=id=>layout.find(n=>n.id===id)
const request=id=>page.actions.find(a=>a.id===id).input

test('All surfaces require the Git connector and only read minimal data on load',()=>{
  for(const entry of [...manifest.views,...manifest.widgets,...manifest.skills]){
    assert.deepEqual(entry.requires,['connector:git'])
  }
  assert.deepEqual(page.dataSources.map(s=>s.operation),['summary','status'])
  assert.deepEqual(widget.dataSources.map(s=>s.operation),['summary'])
  assert.equal(widget.actions,undefined)
  assert.deepEqual(controls(widget.layout).flatMap(c=>c.fields??[]),['repository','branch','count'])
  assert.equal(widget.target,manifest.views[0].id)
  assert.equal(page.presentationVersion,4)
  assert.equal(widget.presentationVersion,4)
})

test('Gallery sizes show the change count first and only Git summary fields',()=>{
  const {version,variants,sample}=widget.widgetPresentation
  assert.equal(widget.size,'medium')
  assert.equal(version,1)
  assert.deepEqual(variants,{small:{maxRows:1},medium:{maxRows:3},large:{maxRows:6}})
  assert.deepEqual(sample.rows,['count','repository','branch'].map(field=>({
    title:'@l10n:column.'+field,value:'@l10n:widget.summary.sample.'+field
  })))
  for(const locale of [en,zh]){
    const values=sample.rows.map(row=>locale[row.value.slice('@l10n:'.length)])
    assert.match(values[0],/^[1-9][0-9]*$/)
    assert.ok(values.every(text=>text.trim() && !text.includes('/')))
  }
})

test('File comparisons preserve exact row identity and history scope',()=>{
  assert.deepEqual(request('working'),{path:'$row.path'})
  assert.deepEqual(request('staged'),{path:'$row.path',staged:true})
  assert.deepEqual(request('compare'),{path:'$state.filename',from:'$state.start',to:'$state.end'})
  assert.deepEqual(request('history'),{...request('compare'),limit:'$state.limit'})
  assert.equal(page.state.limit,20)
  for(const a of page.actions){
    assert.ok(layout.some(n=>n.type==='button' && n.action===a.id))
    assert.ok(layout.some(n=>n.type==='result' && n.action===a.id))
  }
})

test('Stage and commit have separate initially empty selections',()=>{
  assert.equal(page.state.edit,false)
  assert.deepEqual(request('stage'),{paths:'$state.toStage'})
  assert.deepEqual(request('commit'),{paths:'$state.toCommit',message:'$state.message'})
  for(const id of ['toStage','toCommit']){
    assert.deepEqual(page.state[id],[])
    assert.equal(find(id).required,true)
    assert.equal(find(id).type,'multiselect')
    assert.equal(find(id).source,'changes')
    assert.deepEqual(find(id).fields,['path','label'])
  }
  assert.equal(find('message').required,true)
  assert.equal(page.state.message,'')
  const skill=readFileSync(new URL('../component/skills/review/SKILL.md',import.meta.url),'utf8')
  for(const phrase of ['local inference','separate approval','Never replay','exact full staged paths','Do not forward']) assert.ok(skill.includes(phrase))
})

test('English and Simplified Chinese cover every entry and native label',()=>{
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort())
  for(const key of Object.keys(en)) assert.ok(en[key].trim() && zh[key].trim())
  for(const surface of [page,widget]){
    for(const value of JSON.stringify(surface).matchAll(/"@l10n:([^"]+)"/g)) assert.ok(en[value[1]])
    for(const node of controls(surface.layout)){
      for(const key of ['title','text','accessibility'])if(node[key])assert.match(node[key],/^@l10n:/)
    }
  }
})

const cli=process.env.AIDES_COMPONENT_CLI
test('Partial third language preserves English fallback and rejects Widget escalation',{skip:!cli},t=>{
  const dir=mkdtempSync(join(tmpdir(),'git-component-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const component=join(dir,'component')
  cpSync(new URL('../component/',import.meta.url),component,{recursive:true})
  writeFileSync(join(component,'locales/fr.json'),JSON.stringify({'widget.summary.name':'Résumé du dépôt'}))
  const run=cmd=>JSON.parse(execFileSync(process.execPath,[cli,cmd,component,'--json'],{cwd:dir,stdio:'pipe'}))
  const {fr}=run('locales').locales.coverage
  assert.equal(fr.translated,1)
  assert.ok(fr.missing.includes('view.repository.name'))
  const unsafe=structuredClone(widget)
  unsafe.dataSources[0].operation='status'
  writeFileSync(join(component,'widgets/summary.json'),JSON.stringify(unsafe))
  assert.throws(()=>run('validate'),e=>JSON.parse(e.stderr).code==='dependency')
})

test('Chat uses the existing localized status table and single-file patch, without actions',()=>{
  assert.equal(widget.chat,undefined)
  assert.deepEqual(page.chat,[
    {mode:'summary',connector:'git',operation:'status',layout:'table',fields:['items.path','items.index','items.worktree','items.previous']},
    {mode:'summary',connector:'git',operation:'diff',layout:'text',fields:['path','kind','text']}
  ])
  const changes=layout.find(n=>n.source==='changes'&&n.type==='table')
  const patch=layout.find(n=>n.action==='staged'&&n.type==='result')
  assert.deepEqual(page.chat[0].fields,changes.fields.map(key=>'items.'+key))
  assert.deepEqual(page.chat[1].fields,patch.fields)
  for(const locale of [en,zh]){
    for(const node of [changes,patch]) for(const key of node.fields){
      assert.ok(locale[node.columns[key].label.slice('@l10n:'.length)])
    }
    for(const kind of ['text','large','sensitive','binary'])assert.ok(locale['ui.kind.'+kind])
    assert.ok(locale[page.emptyState.slice('@l10n:'.length)])
  }
})

test('Chat negotiation rejects invalid Git fields, automatic writes and older hosts',{skip:!cli},t=>{
  const dir=mkdtempSync(join(tmpdir(),'git-chat-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const component=join(dir,'component')
  cpSync(new URL('../component/',import.meta.url),component,{recursive:true})
  const inspect=()=>JSON.parse(execFileSync(process.execPath,[cli,'inspect',component,'--json'],{cwd:dir,stdio:'pipe'}))
  const result=inspect()
  assert.deepEqual(result.chatPages,['views/repository.json'])
  assert.deepEqual(result.hostRequirements,{command:1,chatSummary:1,widgetPresentation:1})
  const [status,diff]=page.chat
  const write=chat=>writeFileSync(join(component,manifest.views[0].entry),JSON.stringify({...page,chat}))
  for(const [change,code] of [
    [{fields:['items.patch']},'chat'],
    [{connector:'other'},'dependency'],
    [{autoRun:'stage'},'unknownField'],
    [{input:{paths:['plan.md']}},'unknownField']
  ]){
    write([{...status,...change},diff])
    assert.throws(inspect,e=>JSON.parse(e.stderr).code===code)
  }
  write(page.chat)
  writeFileSync(join(component,'component.json'),JSON.stringify({...manifest,minAidesVersion:'0.8.2'}))
  assert.throws(inspect,e=>JSON.parse(e.stderr).code==='version')
})
