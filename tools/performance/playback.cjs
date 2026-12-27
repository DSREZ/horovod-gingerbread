const { chromium }=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]),result=path.resolve(process.argv[3]);
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--mute-audio']});
  try{
    const page=await b.newPage({viewport:{width:1440,height:900}});
    const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2);
    await page.evaluate(()=>{
      const v=document.querySelector('video');v.pause();v.currentTime=0;
      window.playbackReport={samples:[],ended:false,started:false};
      const frame=(now,meta)=>{
        const r=window.playbackReport;
        if(!r.started)return;
        if(!r.samples.length||meta.mediaTime-r.samples.at(-1).t>=.12){
          const level=r.nodes.map(node=>{const buf=new Float32Array(node.fftSize);node.getFloatTimeDomainData(buf);return Math.max(...buf.map(Math.abs))});
          r.samples.push({t:meta.mediaTime,level,presentedFrames:meta.presentedFrames});
        }
        if(!v.ended)v.requestVideoFrameCallback(frame);
      };
      const trigger=document.createElement('button');trigger.textContent='Проверить локальный файл';trigger.id='start-media';trigger.style.cssText='position:fixed;z-index:2147483647;left:2px;top:2px;';document.body.appendChild(trigger);
      trigger.addEventListener('click',async()=>{
        trigger.remove();
        const r=window.playbackReport;
        const ctx=new AudioContext();const source=ctx.createMediaElementSource(v);
        const split=ctx.createChannelSplitter(2);
        source.connect(split);const silent=ctx.createGain();silent.gain.value=0;source.connect(silent);silent.connect(ctx.destination);
        r.nodes=[0,1].map(ch=>{const n=ctx.createAnalyser();n.fftSize=2048;split.connect(n,ch);return n});
        v.addEventListener('ended',()=>r.ended=true,{once:true});
        await ctx.resume();await v.play();r.started=true;v.requestVideoFrameCallback(frame);
      },{once:true});
    });
    await page.locator('#start-media').click();
    await page.waitForFunction(()=>window.playbackReport.started);
    await page.waitForFunction(()=>window.playbackReport.ended,null,{timeout:225000});
    const stats=await page.evaluate(()=>{
      const v=document.querySelector('video'),{samples,ended}=window.playbackReport;
      const q=v.getVideoPlaybackQuality();
      const report={duration:v.duration,currentTime:v.currentTime,width:v.videoWidth,height:v.videoHeight,ended,mediaError:v.error?.message??null,decoded:q.totalVideoFrames,dropped:q.droppedVideoFrames,trackedSamples:samples.length};
      report.halves=[[0,v.duration/2],[v.duration/2,v.duration]].map(([a,b])=>{const part=samples.filter(s=>s.t>=a&&s.t<b);return [0,1].map(ch=>Math.max(...part.map(s=>s.level[ch])))});
      return report;
    });
    assert.equal(stats.ended,true);assert.equal(stats.mediaError,null);assert.equal(errors.length,0);
    assert.ok(stats.decoded>=Math.floor(stats.duration*29));
    assert.ok(stats.halves.every(stereo=>stereo.every(x=>x>.1&&x<1)));
    fs.writeFileSync(result,JSON.stringify({file,browser:await b.version(),errors,...stats},null,2));
    console.log(JSON.stringify(stats));
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
