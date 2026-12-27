const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
if(!process.argv[2]||!process.argv[3]) throw Error('node record.cjs <html> <new directory>');
const input = path.resolve(process.argv[2]);
const output = path.join(path.resolve(process.argv[3]), '01');
const bpm = Number(process.env.BPM || 120);
const seconds = 180;
const hash = () => createHash('sha256').update(fs.readFileSync(input)).digest('hex');
const digest = s=>createHash('sha256').update(s).digest('hex');
const loadPart = name => fs.readFileSync(path.join(__dirname,name),'utf8');
const score = loadPart('score.js');
const setup = fs.existsSync(path.join(__dirname,'setup.js')) ? loadPart('setup.js') : '';
const AsyncFunction = Object.getPrototypeOf(async()=>{}).constructor;
const helpers = ['p','mark','chord','pad','step','voice','sweep','knob','glide','config','time','assert'];
const scoreFn = new AsyncFunction(...helpers, 'origin', score);
const setupFn = new AsyncFunction(...helpers, setup);
if(process.env.CHECK_SCORE==='1'){console.log({bpm,sha:hash(),score:digest(score),setup:digest(setup)});process.exit(0)}
fs.mkdirSync(path.dirname(output), {recursive:true});
function prepare() {
  const report = window.performanceTake = {outlet:null, actions:[], events:[], keys:[], phases:[], frameCount:0, stems:[], trajectory:[], meterRange:[Infinity,-Infinity]};
  const pans=[], routes=new WeakMap(), hz=new WeakMap();
  let f3Tap;
  const set=AudioParam.prototype.setValueAtTime, start=OscillatorNode.prototype.start;
  AudioParam.prototype.setValueAtTime=function(value,time){hz.set(this,value);return set.call(this,value,time)};
  OscillatorNode.prototype.start=function(when){
    const midi=69+12*Math.log2((hz.get(this.frequency)||1)/440);
    if(f3Tap && this.type==='triangle' && midi>50.99 && midi<63.01 && Math.abs(Math.round(midi)-midi)<.003){
      const layer=routes.get(this), filter=routes.get(layer), voice=routes.get(filter);
      if(!(layer instanceof GainNode&&filter instanceof BiquadFilterNode&&voice instanceof GainNode))return start.call(this,when);
      // Separate calibration notes and upper-register bass answers from the main mix.
      report.stems.push({time:when,midi:Math.round(midi)});
      original.call(voice,f3Tap,0,1);
    }
    return start.call(this,when);
  };
  const original = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(to,...args) {
    if(!routes.has(this) && to instanceof AudioNode)routes.set(this,to);
    if(this instanceof StereoPannerNode && !pans.includes(this))pans.push(this);
    if (to===this.context.destination && this instanceof GainNode) report.outlet = this;
    return original.call(this,to,...args);
  };
  report.stamp=()=>({ms:performance.now()-report.start,audio:report.outlet.context.currentTime});
  report.log=name=>report.actions.push({name,...report.stamp()});
  window.addEventListener('keydown',e=>{if(report.start)report.keys.push({key:e.code,trusted:e.isTrusted,...report.stamp()})},true);
  window.addEventListener('horovod-event', e=>{
    if(!report.start)return;
    const {kind,index,audioTime,audioNow,midi,responseTime}=e.detail;
    report.events.push({kind,step:index+1,audioTime,audioNow,midi,responseTime,...report.stamp()});
  });
  report.arm=()=>document.addEventListener('click',async()=>{
    try {
      const display=await navigator.mediaDevices.getDisplayMedia({
        preferCurrentTab:true,audio:false,video:{displaySurface:'browser',width:{ideal:1440},height:{ideal:900},frameRate:{ideal:30,max:30}}
      });
      const video=display.getVideoTracks()[0];
      video.contentHint='motion';const screen=video.getSettings();
      if(screen.displaySurface!=='browser'||!video.label.startsWith('current-web-contents-media-stream:'))throw Error('Not this tab: '+video.label);
      const destination=report.outlet.context.createMediaStreamDestination();
      report.outlet.connect(destination);
      const audio=destination.stream.getAudioTracks()[0];
      const ctx=report.outlet.context;
      if(pans.length<3)throw Error('Missing track panners');
      // The reference recorder uses channel 1 for a duplicate of master-left; channel 2 carries only the enveloped bass voice at MIDI 51 to 63.
      const merge=ctx.createChannelMerger(2), masterSplit=ctx.createChannelSplitter(2);
      const syncTap=ctx.createMediaStreamDestination();
      report.outlet.connect(masterSplit);masterSplit.connect(merge,0,0);
      f3Tap=merge;
      merge.connect(syncTap);
      const witness=report.witness=new MediaRecorder(syncTap.stream,{mimeType:'audio/webm;codecs=pcm'});
      function spool(recorder,id){
        let round=Promise.resolve();
        recorder.ondataavailable=event=>{
          const blob=event.data;
          if(!blob.size)return;
          round=round.then(()=>new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onerror=reject;reader.onload=()=>resolve(reader.result.split(',').at(-1));reader.readAsDataURL(blob);
          })).then(bytes=>window.storePiece(id,bytes)).catch(err=>{report.error=String(err);});
        };
        return ()=>round;
      }
      const flushWitness=spool(witness,1);
      witness.onstop=async()=>{
        await flushWitness();report.witnessDone=true;
        syncTap.stream.getTracks().forEach(t=>t.stop());
      };
      witness.start(1230);
      report.anchors=Object.fromEntries([
        ['bass02','.wr-step[data-track=bass][data-index="1"] .wr-bauble'],
        ['bell16','.wr-step[data-track=bell][data-index="15"] .wr-bauble'],
        ['hook','.crook-tip'],['bassPad','.hv-pad[data-pad="53"]'],['calibrationPad',document.title.includes('пряник')?'.hv-pad[data-pad="48"]':'.hv-pad[data-pad="53"]']
      ].map(([k,selector])=>[k,document.querySelector(selector)?.getBoundingClientRect()?.toJSON()]));
      report.audioTrack=audio.getSettings();
      report.screen=screen;
      const stream=new MediaStream([video,audio]);
      const mime='video/x-matroska;codecs=avc1,pcm';
      if(!MediaRecorder.isTypeSupported(mime))throw Error('PCM capture not supported');
      const recorder = report.recorder = new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6000000});
      const flushMovie=spool(recorder,0);
      recorder.onerror=e=>{report.error=String(e.error)};
      recorder.onstop=async()=>{
        display.getTracks().forEach(t=>t.stop());
        destination.stream.getTracks().forEach(t=>t.stop());
        report.outlet.disconnect(destination);
        await flushMovie();report.done=true;
      };
      recorder.start(650);
      report.start=performance.now();
      function inspectFrame(){
        if(recorder.state!=='recording')return;
        report.frameCount++;
        const root=document.getElementById('horovod');
        const phase=root.dataset.orbPhase || 'idle';
        if(phase!==(report.phases.at(-1)?.state||'idle')){
          const row={state:phase,...report.stamp()};
          const landing=document.querySelector('.wr-step[data-landed-orb]');
          if(landing)row.landing=[landing.dataset.track,Number(landing.dataset.index)+1];
          report.phases.push(row);
        }
        if(phase!=='idle' && report.frameCount%2===0){
          const el=document.querySelector('.stolen-orb');
          const rect=el?.getBoundingClientRect();
          if(rect){
            const pt=(node,x=0,y=0)=>{const m=node?.getScreenCTM(); if(!m)return [null,null];
              const p=new DOMPoint(x,y).matrixTransform(m);return [p.x,p.y].map(n=>Number(n.toFixed(2)))};
            report.trajectory.push({ms:Math.round(report.stamp().ms),phase,orb:pt(el),loop:pt(el,0,-23),hook:pt(document.querySelector('.crook-tip')),width:Math.round(rect.width),visible:getComputedStyle(el).visibility==='visible'});
          }
        }
        const angle=parseFloat(document.querySelector('#needle').style.transform.replace('rotate(','')) || 0;
        report.meterRange=[Math.min(angle,report.meterRange[0]),Math.max(angle,report.meterRange[1])];
        requestAnimationFrame(inspectFrame);
      }
      requestAnimationFrame(inspectFrame);
    } catch(e){report.error=String(e)}
  },{once:true});
}
(async()=>{
  const sha=hash();
  if(process.env.PIN) assert.equal(sha,process.env.PIN);
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--auto-accept-this-tab-capture','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  try{
    const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
    const errors=[],network=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url())) network.push(r.url())});
    const reservoir=[output+'.webm',output+'-witness.webm'];
    for(const f of reservoir) fs.writeFileSync(f,'',{flag:'wx'});
    await p.exposeFunction('storePiece',(id,bytes)=>{fs.appendFileSync(reservoir[id],Buffer.from(bytes,'base64'))});
    await p.addInitScript(prepare);
    await p.goto(pathToFileURL(input).href);
    await p.evaluate(()=>document.fonts.ready);
    await p.locator('#bpm').fill(String(bpm));await p.locator('#bpm').press('Enter');
    assert.equal(Number(await p.locator('#bpm').inputValue()),bpm);
    await p.mouse.click(3,3);
    await p.keyboard.down('KeyZ');await p.waitForTimeout(120);await p.keyboard.up('KeyZ');
    await p.waitForFunction(()=>window.performanceTake.outlet?.context.currentTime>1.8);
    await p.evaluate(()=>window.performanceTake.arm());await p.mouse.click(3,3);
    await p.waitForFunction(()=>window.performanceTake.start||window.performanceTake.error,null,{timeout:28000});
    const error=await p.evaluate(()=>window.performanceTake.error);if(error)throw Error(error);
    const mark=async name=>{await p.evaluate(s=>window.performanceTake.log(s),name);if(['Играть','Стащить','Вернуть','Стоп'].includes(name)) console.log(name,new Date().toISOString())};
    async function chord(keys,ms,label){
      await Promise.all(keys.map(key=>p.keyboard.down(key)));
      const pressed=await p.locator('.hv-pad[aria-pressed=true]').count();
      assert.ok(pressed>=keys.filter(k=>/^Key[ZXCVBNMQ]$/.test(k)).length,'Keyboard note count');
      await mark(label);await p.waitForTimeout(ms);
      await Promise.all(keys.map(key=>p.keyboard.up(key)));
    }
    async function pad(midi,ms,label){
      const b=await p.locator('[data-pad="'+midi+'"]').boundingBox();
      await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();
      await mark(label);await p.waitForTimeout(ms);await p.mouse.up();
    }
    async function step(track,n){
      const cell=p.locator('.wr-step[data-track='+track+'][data-index="'+(n-1)+'"]');
      const before=await cell.getAttribute('aria-pressed');
      const [x,y]=await cell.evaluate(e=>{const c=new DOMPoint().matrixTransform(e.getScreenCTM());return[c.x,c.y]});
      await p.mouse.click(x,y);
      assert.notEqual(await cell.getAttribute('aria-pressed'),before,'Step edit');
      
      await mark((before==='false'?'Добавлен ':'Снят ')+track+' · '+n);
    }
    async function voice(id){await p.locator('[data-ring-voice='+id+']').click();await mark('Голос · '+id)}
    async function sweep(ms,move){
      const start=performance.now();
      while(true){
        const t=Math.min(1,(performance.now()-start)/ms);
        await move(.5-.5*Math.cos(Math.PI*t));
        if(t===1)return;
        await new Promise(resolve=>setTimeout(resolve,16));
      }
    }
    async function knob(selector,fraction){
      const knob=p.locator('#'+selector);
      const b=await knob.boundingBox();
      const {min,max,value,log,height}=await knob.evaluate(e=>({min:Number(e.min),max:Number(e.max),value:e.valueAsNumber,log:e.dataset.scale==='log',height:e.clientHeight}));
      const initial=log?Math.log(value/min)/Math.log(max/min):(value-min)/(max-min);
      const travel=(fraction-initial)*Math.max(112,height*1.5);
      const cx=b.x+b.width/2,cy=b.y+b.height/2;
      await p.mouse.move(cx,cy);await p.mouse.down();
      await sweep(390,t=>p.mouse.move(cx,cy-travel*t));
      await p.mouse.up();
      const after=Number(await knob.inputValue());
      const expected=log?min*(max/min)**fraction:min+fraction*(max-min);
      assert.ok(Math.abs(after-expected)<Math.max(2,expected*.07),'Knob: '+selector+' '+after+' vs '+expected);
      await mark(selector+' · '+after);
    }
    async function glide(to){
      const fader=p.locator('#drive'), b=await fader.boundingBox();
      const from=Number(await fader.inputValue());
      const x=v=>b.x+11+(b.width-22)*v/100,y=b.y+b.height/2;
      await p.mouse.move(x(from),y);await p.mouse.down();
      await sweep(615,t=>p.mouse.move(x(from+(to-from)*t),y));
      await p.mouse.up();
      const value=Number(await fader.inputValue());
      assert.ok(Math.abs(value-to)<10,'Fader '+to+' but '+value);
      await mark('Фейдер · '+value+' %');
    }
    const time=()=>p.evaluate(()=>window.performanceTake.stamp().ms/1000);

    async function config(track,keep){
      for(let v=1;v<=16;v++){
        const cell=p.locator('.wr-step[data-track='+track+'][data-index="'+(v-1)+'"]');
        if((await cell.getAttribute('aria-pressed')==='true')!==keep.includes(v)) await step(track,v);
      }
    }
    const args = [p,mark,chord,pad,step,voice,sweep,knob,glide,config,time,assert];
    const markers=[];
    async function syncPoint(label){
      await voice('bass');
      await p.mouse.move(1395,865);
      await p.waitForTimeout(1100);
      const ref=await p.evaluate(()=>({n:performanceTake.keys.length,s:performanceTake.stems.length}));
      await chord(['KeyV'],260,label);
      const rows=await p.evaluate(({n,s})=>({key:performanceTake.keys[n],stem:performanceTake.stems.slice(s).find(t=>t.midi===53)}),ref);
      assert.equal(rows.key?.key,'KeyV','Missing calibration key');
      assert.ok(rows.stem,'F3 witness failed. Check bass oscillator routing before the take.');
      markers.push(rows);
      await p.waitForTimeout(500);
    }
    await p.waitForTimeout(820);
    await syncPoint('Синхрометка до начала');
    await voice('bell');
    await setupFn(...args);
    await p.mouse.move(1395,865);
    await p.waitForTimeout(1700);
    const origin=Math.ceil((await time()+.25)*30)/30;
    console.log('Score begins',origin,bpm,'BPM');
    await scoreFn(...args,origin);
    const left=origin+seconds+.35-(await time());
    if(left>0) await p.waitForTimeout(left*1000);
    if(await p.locator('#play').getAttribute('aria-pressed')==='true'){
      await p.locator('#play').click();
    }
    await p.waitForTimeout(800);
    await syncPoint('Синхрометка после конца');
    await p.evaluate(()=>{window.performanceTake.recorder.stop();window.performanceTake.witness.stop()});
    await p.waitForFunction(()=>window.performanceTake.done&&window.performanceTake.witnessDone,null,{timeout:25000});
    const storeError=await p.evaluate(()=>window.performanceTake.error);if(storeError)throw Error(storeError);
    console.log('Recording complete. Streams saved.');
    const data=await p.evaluate(()=>{
      const {audioTrack,screen,actions,events,keys,phases,trajectory,stems,anchors,frameCount,meterRange}=window.performanceTake;
      return {audioTrack,screen,actions,events,keys,phases,trajectory,stems,anchors,frameCount,meterRange,browser:navigator.userAgent};
    });
    const pairs=[],warnings=[];
    for (const [i,event] of data.events.entries()){
      if(event.kind!=='hole')continue;
      const next=data.events.slice(i+1).find(e=>e.kind==='answer'||e.kind==='hole');
      if(!next||next.kind!=='answer'){
        warnings.push('Missing answer for step '+event.step+' at '+event.audioTime);
        continue;
      }
      const delta=(next.audioTime-event.audioTime)*1000;
      const expected=event.responseTime==null?30000/bpm:(event.responseTime-event.audioTime)*1000;
      const valid=next.step===(event.step+1)%16+1 && next.midi===event.midi-24 && Math.abs(delta-expected)<.5;
      if(!valid)warnings.push('Unexpected answer timing, pitch or step at '+event.audioTime);
      pairs.push({sourceStep:event.step,responseStep:next.step,sourceMidi:event.midi,responseMidi:next.midi,holeMs:event.ms,answerMs:next.ms,holeClock:event.audioTime,answerClock:next.audioTime,audioIntervalMs:delta,expectedIntervalMs:expected,valid});
    }
    const report={input,sha256:sha,bpm,seconds,scoreSha256:digest(score),setupSha256:digest(setup),markers,upperBassWitness:true,performanceOrigin:origin,postMaster:'outlet GainNode → capture-only stereo MediaStreamAudioDestinationNode, PCM',pairs,errors,warnings,network,...data};
    fs.writeFileSync(output+'.json',JSON.stringify(report,null,2));
    fs.writeFileSync(path.join(path.dirname(output),'score.js'),score,{flag:'wx'});
    if(setup)fs.writeFileSync(path.join(path.dirname(output),'setup.js'),setup,{flag:'wx'});
    assert.equal(hash(),sha);
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    assert.ok(data.keys.every(k=>k.trusted));
    console.log(JSON.stringify({output,screen:data.screen,track:data.audioTrack,actions:data.actions.length,pairs:pairs.length,warnings}));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
