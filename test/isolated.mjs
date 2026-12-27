// Opt-in only. Own every workspace and repository from creation to cleanup.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {isAbsolute,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import connector from '../component/connectors/git.json' with {type:'json'}
import summaryDefinition from '../component/widgets/summary.json' with {type:'json'}
import repository from '../component/views/repository.json' with {type:'json'}

const cli=process.env.AIDES_COMPONENT_CLI
assert.ok(cli&&isAbsolute(cli),'Supply the absolute path to the reviewed components CLI')
const {planWidgetPlacement,checkWidgetPlacement}=await import(new URL('./lib/isolated.mts',pathToFileURL(cli)))
const server=process.env.AIDES_DEBUG_SERVER
assert.ok(server&&isAbsolute(server),'Supply the absolute path of a disposable debug AidesServer')
const [zip,format='sha256']=process.argv.slice(2)
assert.ok(['sha1','sha256'].includes(format))
const archive=readFileSync(zip)
assert.equal(createHash('sha256').update(archive).digest('hex'),readFileSync(zip+'.sha256','utf8').split(/\s+/)[0])
const uuid=()=>randomUUID().toUpperCase()
const listener=createServer().listen(0,'127.0.0.1')
await once(listener,'listening')
const {port}=listener.address()
listener.close()
await once(listener,'close')
const root=realpathSync(mkdtempSync(join(tmpdir(),'aides-git-test-')))
const workspace=join(root,'workspace'),repo=join(root,'selected')
const env={HOME:root,PATH:'/usr/bin:/bin:/usr/sbin:/sbin',TMPDIR:root,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',
  AIDES_HOST:'127.0.0.1',AIDES_PORT:String(port),AIDES_DATA_DIR:workspace,AIDES_TEST_COMPONENT_ROOT:workspace,AIDES_MODEL_CACHE_DIR:join(root,'weights')}
const run=(cmd,args)=>execFileSync(cmd,args,{cwd:root,env,encoding:'utf8',stdio:'pipe'}).trim()
const git=(...args)=>run('/usr/bin/git',['-C',repo,...args])
const file=(name,data,mode=0o600)=>writeFileSync(join(repo,name),data,{mode})
const child=spawn(server,['serve'],{env,cwd:root,stdio:'ignore'})
const exit=once(child,'exit').catch(()=>{})
const stop=()=>child.kill('SIGTERM')
process.once('SIGTERM',stop)
process.once('SIGINT',stop)
let token
async function call(route,body){
  const response=await fetch('http://127.0.0.1:'+port+'/api/v1/'+route,{
    redirect:'error',signal:AbortSignal.timeout(30000),method:body?'POST':'GET',
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:body&&JSON.stringify(body)})
  if(!response.ok) throw Object.assign(new Error([route,body?.action,body?.operation,response.status].join(' ')),{status:response.status})
  return response.json()
}
async function denied(promise,label){
  try {
    const r=await promise
    assert.ok(['denied','invalid','conflict','failed','unavailable','limit'].includes(r.status),label+' '+r.status)
  } catch (error) {
    if(![400,403,404,409,422].includes(error.status)) throw error
  }
  console.log('Blocked',label)
}

try {
  for(let attempt=0;;attempt++){
    assert.ok(attempt<100&&child.exitCode===null&&child.pid,'Debug server unavailable')
    if(await call('health').then(v=>v.status==='ok',()=>false))break
    await delay(100)
  }
  const pair=await call('pair',{name:'Git test',code:run(server,['invite'])})
  token=pair.token
  assert.ok(token)
  const area=uuid()
  await call('areas',{name:'Synthetic Git',icon:'book',id:area})
  const api=(action,options={})=>call('components/manage',{action,...(['catalog','install','bind','invoke','approve','page'].includes(action)?{hostCapabilities:{command:1,chatSummary:1,widgetPresentation:1}}:{}),...options})
  const catalog=()=>api('catalog',{area,localeCapability:3})
  const edit=async(action,options)=>api(action,{revision:(await catalog()).revision,...options})
  const {workspaceID,installations}=await catalog()
  assert.ok(workspaceID&&!installations.length)
  const proof=run(server,['desktop-proof',workspaceID,pair.deviceID])
  const registered=await call('device-files',{workspace:workspaceID,action:'register',localProof:proof,
    profile:{id:pair.deviceID,enabled:true,alias:'Local host',version:1,lastSeen:new Date().toISOString()}})
  assert.equal(registered.board.host,pair.deviceID)
  const {installation,generation}=await edit('install',{zip:archive.toString('base64')})
  assert.ok(installation)
  await edit('join',{area,workspaceID,installation,generation})
  assert.equal((await catalog()).bindings.length,0)
  mkdirSync(repo)
  git('init','--object-format='+format,'-b','main')
  git('config','user.name','Synthetic Author')
  git('config','user.email','review@example.invalid')
  const directoryToken=uuid()
  mkdirSync(join(workspace,'Context'),{recursive:true})
  writeFileSync(join(workspace,'Context',directoryToken+'.directory'),JSON.stringify({path:repo}),{mode:0o600,flag:'wx'})
  async function bind(kind,entry,extra){
    await edit('bind',{binding:{area,installation,kind,entry,enabled:true,...extra}})
    const row=(await catalog()).bindings.find(b=>b.kind===kind&&b.entry===entry)
    assert.ok(row)
    return row
  }
  const grant=await bind('connector','git',{directoryToken,resources:['repository'],operations:connector.operations.map(o=>o.id)})
  const linked={connector:grant.id}
  let view=await bind('view','repository',linked)
  const boundWidget=await bind('widget','summary',linked)
  await bind('skill','review',linked)
  const request=b=>({area,binding:b.id,version:b.version,presentationVersion:4})
  const invoke=(operation,input={},options={},b=view)=>api('invoke',{...request(b),operation,input,requestID:uuid(),
    readOnly:operation==='summary'||operation==='status',...options})
  const read=async(operation,input={},b=view)=>{
    const r=await invoke(operation,input,{},b)
    assert.equal(r.status,'ok',operation+' returned '+r.status)
    return r.data
  }
  const snapshot=await catalog()
  const widget=snapshot.bindings.find(b=>b.id===boundWidget.id)
  assert.equal(widget?.version,boundWidget.version)
  const installed=snapshot.installations[0]
  assert.deepEqual(installed.hostRequirements,{command:1,chatSummary:1,widgetPresentation:1})
  assert.equal(installed.upgradeClient,false)
  const {size,widgetPresentation}=summaryDefinition
  assert.deepEqual(installed.widgetTemplates,{summary:{size,widgetPresentation}})
  const legacy=await api('catalog',{area,localeCapability:3,hostCapabilities:{command:1,chatSummary:1}})
  assert.equal(legacy.installations[0].widgetTemplates,undefined)
  assert.deepEqual(legacy.installations[0].hostRequirements,{command:1,chatSummary:1})
  assert.deepEqual(installed.languages,['en','zh-Hans'])
  assert.equal(installed.locales['zh-Hans']['action.stage'],'核对暂存内容…')
  assert.equal(installed.locales.en['action.stage'],'Review staging…')
  console.log('Installed verified archive and bound four entries with both languages')
  const placement=planWidgetPlacement(snapshot,widget,uuid())
  if(placement){
    await assert.rejects(api('page',request(widget)),{status:403})
    await assert.rejects(invoke('summary',{},{},widget),{status:403})
    const receipt=await api('widgetLayout',placement)
    checkWidgetPlacement(await catalog(),placement,receipt)
    console.log('Hidden Widget denied page and summary reads. Verified placement receipt and layout.')
  }
  for(const surface of [view,widget]){
    const {page}=await api('page',request(surface))
    assert.equal(page.presentationVersion,4)
    assert.equal(page.widgetPresentation,undefined)
    assert.deepEqual(page.chat,surface===view?repository.chat:undefined)
    assert.deepEqual(page.dataSources.map(s=>s.operation),surface===view?['summary','status']:['summary'])
  }
  await denied(api('page',{...request(view),hostCapabilities:{command:1,widgetPresentation:1}}),'client without chatSummary')
  const second=uuid()
  await call('areas',{name:'Unbound area',icon:'book',id:second})
  await edit('join',{area:second,workspaceID,installation,generation})
  assert.equal((await api('catalog',{area:second})).bindings.length,0)
  await denied(invoke('status',{},{area:second}),'foreign Area')
  await edit('leave',{area:second,workspaceID,installation,generation})
  const empty=await read('status')
  assert.equal(empty.head,'')
  assert.equal(empty.clean,true)
  assert.deepEqual((await read('history')).items,[])
  assert.deepEqual(await read('summary',{},widget),{repository:'repository',branch:'main',count:0})
  await denied(invoke('status',{},{},widget),'Widget file access')
  await denied(invoke('status',{resource:'other'}),'wrong alias')
  await denied(invoke('status',{},{hostCapabilities:{}}),'unsupported client')
  await denied(invoke('diff',{path:'../other'}),'parent path')
  console.log('Passed empty-repository and Widget checks')
  const selected='-plan [1] 中文.md',other='other.md'
  file(selected,'Old line\n')
  file(other,'Unrelated\n')
  git('add','--',selected,other)
  git('commit','-m','Seed')
  let before=git('rev-parse','HEAD')
  assert.equal(before.length,format==='sha1'?40:64)
  assert.deepEqual((await read('branches')).items,[{branch:'main',commit:before}])
  file(selected,'New line\n')
  file(other,'Unrelated draft\n')
  file('payload.bin',Buffer.from([0,128,255]))
  file('large.txt','a'.repeat(160*1024))
  file('.env','synthetic=true\n')
  const changed=await read('status')
  assert.equal(changed.count,5)
  assert.equal(changed.clean,false)
  assert.ok(!JSON.stringify(changed).includes('.env'))
  assert.equal(changed.items.find(i=>i.path===selected).worktree,'M')
  assert.match((await read('diff',{path:selected})).text,/\+New line/)
  for(const [path,kind] of [['payload.bin','binary'],['large.txt','large'],['.env','sensitive']]){
    const r=await read('diff',{path})
    assert.equal(r.kind,kind)
    assert.equal(r.text,'')
  }
  console.log('Passed changed status, special path and withheld content checks')
  const approve=(approval,allow=true)=>api('approve',{...request(view),approval,allow})
  const proposal=async(operation,input)=>{
    const requestID=uuid()
    const r=await invoke(operation,input,{requestID})
    assert.equal(r.status,'waiting')
    for(const field of [before,'Synthetic Author',...input.paths]){
      assert.ok(r.review.arguments.includes(field),field)
    }
    if(input.message)assert.ok(r.review.arguments.includes(input.message))
    return requestID
  }
  const stage={paths:[selected]}
  const commit={...stage,message:'Update plan'}
  await denied(invoke('stage',{paths:['.env']}),'sensitive file')
  await denied(invoke('stage',{paths:['[sensitive]']}),'redacted placeholder')
  await denied(invoke('commit',{paths:[selected],message:'test',author:'override'}),'identity override')
  await denied(invoke('diff',{path:selected,from:'HEAD^'}),'non-literal revision')
  await denied(invoke('stage',{paths:[selected,selected]}),'duplicate path')
  await denied(invoke('stage',stage,{readOnly:true}),'automatic write')
  await denied(invoke('commit',{...commit,message:'文'.repeat(1000)}),'oversize UTF-8 message')
  const first=await proposal('stage',stage)
  assert.equal((await approve(first,false)).status,'denied')
  const stale=await proposal('stage',stage)
  file(selected,'Reviewed again\n')
  await denied(approve(stale),'file changed after review')
  assert.equal(git('diff','--cached','--name-only'),'')
  // Move only the branch tip in this disposable repository. The selected
  // file, working tree and index still match what the approval captured.
  const staleHead=await proposal('stage',stage)
  const next=git('commit-tree','HEAD^{tree}','-p',before,'-m','Synthetic concurrent commit')
  git('update-ref','HEAD',next,before)
  await denied(approve(staleHead),'HEAD changed after review')
  assert.equal(git('diff','--cached','--name-only'),'')
  assert.equal((await read('status')).head,next)
  before=next
  const accepted=await proposal('stage',stage)
  const staged=await approve(accepted)
  assert.equal(staged.status,'ok')
  assert.equal(staged.data.status,'staged')
  assert.deepEqual(staged.data.paths,[selected])
  assert.equal(git('diff','--cached','--name-only','-z'),selected+'\0')
  assert.match((await read('diff',{path:selected,staged:true})).text,/\+Reviewed again/)
  file(selected,'Further edit\n')
  const mixed=(await read('status')).items.find(row=>row.path===selected)
  assert.deepEqual([mixed.index,mixed.worktree],['M','M'])
  assert.match((await read('diff',{path:selected})).text,/\+Further edit/)
  assert.doesNotMatch((await read('diff',{path:selected,staged:true})).text,/Further edit/)
  file(selected,'Reviewed again\n')
  await denied(invoke('stage',stage),'overwriting staged path')
  const saved=git('rev-parse',':'+selected)
  const unrelated=await proposal('stage',{paths:[other]})
  assert.equal((await approve(unrelated)).data.status,'staged')
  await denied(invoke('commit',{paths:[other],message:'Partial commit'}),'omitted staged file')
  assert.equal(git('rev-parse',':'+selected),saved)
  assert.equal(git('rev-parse','HEAD'),before)
  // A fixture operator resolves the extra staged path manually, outside Aides.
  git('restore','--staged','--',other)
  const oldIdentity=await proposal('commit',commit)
  git('config','user.name','Synthetic Replacement')
  await denied(approve(oldIdentity),'identity changed after review')
  git('config','user.name','Synthetic Author')
  assert.equal(git('rev-parse','HEAD'),before)
  const submit=await proposal('commit',commit)
  const result=await approve(submit)
  assert.equal(result.status,'ok')
  assert.equal(result.data.status,'committed')
  const head=git('rev-parse','HEAD')
  assert.equal(result.data.head,head)
  assert.equal(git('rev-parse','HEAD^'),before)
  assert.equal(git('show','-s','--format=%s'),commit.message)
  assert.equal(git('show','-s','--format=%an'),'Synthetic Author')
  assert.equal(git('diff-tree','-r','--no-commit-id','--name-only','-z','HEAD'),selected+'\0')
  assert.equal(git('diff','--name-only'),other)
  assert.equal(readFileSync(join(repo,other),'utf8'),'Unrelated draft\n')
  const history=await read('history',{path:selected,from:before,to:head,limit:5})
  assert.equal(history.items.length,1)
  assert.equal(history.items[0].commit,head)
  assert.equal(history.items[0].subject,commit.message)
  for(const range of [{from:before,to:head},{to:head}]){
    assert.match((await read('diff',{path:selected,...range})).text,/\+Reviewed again/)
  }
  assert.equal((await read('status')).count,4)
  assert.equal((await invoke('commit',commit,{requestID:submit})).status,'ok')
  assert.equal(git('rev-list','--count','HEAD'),'3')
  git('fsck','--strict')
  console.log('Verified one reviewed commit, parent, paths, identity, history, retained drafts and idempotence')

  const originalHead=readFileSync(join(repo,'.git/HEAD'))
  file('.git/HEAD',head+'\n')
  assert.equal((await read('status')).reason,'detached')
  await denied(invoke('stage',{paths:[other]}),'detached HEAD')
  file('.git/HEAD',originalHead)
  git('mv','--',selected,'renamed.md')
  const rename=(await read('status')).items
  assert.ok(rename.some(row=>row.previous===selected&&row.path==='renamed.md'))
  assert.ok(rename.some(row=>row.path===selected))
  await denied(invoke('commit',{paths:['renamed.md'],message:'Incomplete rename'}),'partial rename')
  git('mv','--','renamed.md',selected)

  const index=readFileSync(join(repo,'.git/index'))
  const otherBlob=git('rev-parse','HEAD:'+other)
  execFileSync('/usr/bin/git',['-C',repo,'update-index','--index-info'],{cwd:root,env,
    input:'0 '+'0'.repeat(before.length)+'\t'+other+'\n'+[otherBlob,saved,otherBlob].map((id,i)=>'100644 '+id+' '+(i+1)+'\t'+other+'\n').join('')})
  assert.equal((await read('status')).reason,'conflict')
  await denied(invoke('stage',{paths:[other]}),'conflicted index')
  file('.git/index',index)
  const config=readFileSync(join(repo,'.git/config'))
  const marker=join(root,'unexpected')
  file('.git/hooks/pre-commit','#!/bin/sh\ntouch '+marker+'\n',0o700)
  git('config','filter.example.clean','touch '+marker)
  git('config','core.fsmonitor','touch '+marker)
  file('.gitattributes','* filter=example\n')
  assert.equal((await read('status')).reason,'policy')
  await denied(invoke('stage',{paths:[other]}),'policy and hooks')
  assert.ok(!existsSync(marker))
  rmSync(join(repo,'.git/hooks/pre-commit'))
  rmSync(join(repo,'.gitattributes'))
  file('.git/config',config)
  file('.gitmodules','[submodule "sample"]\n path = sample\n')
  await denied(invoke('status'),'submodule declaration')
  rmSync(join(repo,'.gitmodules'))
  renameSync(join(repo,'.git'),join(root,'external'))
  file('.git','gitdir: ../external\n')
  await denied(invoke('status'),'external gitdir')
  rmSync(join(repo,'.git'))
  renameSync(join(root,'external'),join(repo,'.git'))
  const baseline=await catalog()
  assert.equal(baseline.componentsAlwaysOn,1)
  assert.equal(baseline.areaEnabled,true)
  assert.equal(baseline.componentPause,undefined)
  for(const enabled of [false,true]){
    await assert.rejects(edit('areaEnabled',{workspaceID,area,enabled}),{status:409})
    await assert.rejects(edit('componentEnabled',{workspaceID,area,installation,generation,enabled}),{status:409})
  }
  assert.equal((await catalog()).revision,baseline.revision)
  assert.equal((await read('status')).head,head)

  const toggleView=async enabled=>{
    const {id,version}=view
    view=await bind('view','repository',{...linked,id,version,enabled})
    assert.equal(view.id,id)
    assert.equal(view.version,version+1)
    assert.equal(view.configuredEnabled,enabled)
    assert.equal(view.enabled,enabled)
  }
  const interrupted=uuid()
  assert.equal((await invoke('stage',{paths:[other]},{requestID:interrupted})).status,'waiting')
  await toggleView(false)
  await denied(invoke('status'),'disabled Repository View')
  assert.equal((await read('summary',{},widget)).count,4)
  await toggleView(true)
  assert.equal((await read('status')).head,head)
  await denied(approve(interrupted),'approval after View reactivation')
  assert.equal(git('diff','--cached','--name-only'),'')
  console.log('Retired switches rejected. The Widget remained active and the old approval expired.')

  const reviewID=uuid()
  const pending=await invoke('stage',{paths:[other]},{requestID:reviewID})
  assert.equal(pending.status,'waiting')
  await edit('remove',{binding:grant.id})
  await denied(invoke('status'),'grant revocation')
  await denied(approve(reviewID),'approval after revocation')
  assert.equal(git('diff','--cached','--name-only'),'')
  await edit('leave',{workspaceID,area,installation,generation})
  await edit('uninstall',{installation})
  assert.equal((await catalog()).installations.length,0)
  assert.ok(existsSync(join(repo,'.git')))
  assert.equal(git('rev-parse','HEAD'),head)
  assert.equal(git('diff','--name-only'),other)
  assert.equal(readFileSync(join(repo,selected),'utf8'),'Reviewed again\n')
  console.log('Uninstalled and retained original repository',format)
}finally{
  if(child.exitCode===null){
    stop()
    const timer=setTimeout(()=>child.kill('SIGKILL'),5000)
    await exit
    clearTimeout(timer)
  }
  rmSync(root,{recursive:true,force:true})
}
