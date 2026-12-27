"""Measure A/V sync on two excluded calibration notes. Never mix the witness into the movie."""
from pathlib import Path
import numpy as np
import subprocess as sp
import sys, json

p = Path(sys.argv[1]).resolve()
source, witness = p/'01.webm', p/'01-witness.webm'
d = json.loads((p/'01.json').read_text())
sr=48000
markers=d['markers']
times=[row['key']['ms']/1000 for row in markers]
assert len(times)==2 and times[0]<d['performanceOrigin'] and times[1]>d['performanceOrigin']+d['seconds']

def ff(file,*args):
    return sp.check_output(['ffmpeg','-nostdin','-threads','2','-filter_threads','1','-v','error','-i',str(file),*args,'pipe:1'])
def pcm(file):
    return np.frombuffer(ff(file,'-map','0:a:0','-ac','2','-ar',str(sr),'-f','f32le'),np.float32).reshape(-1,2)
def first(signal,t,threshold=.004):
    lo,hi=round((t-.38)*sr),round((t+.4)*sr)
    magnitude=abs(signal[lo:hi])
    # Ignore a residual delay from the performance, if there is any.
    threshold=max(threshold,float(np.max(magnitude[:4800]))*2)
    hits=np.flatnonzero(magnitude>threshold)
    assert len(hits),('No onset near calibration point',t,threshold)
    return int(lo+hits[0])

audio=pcm(source)
ref=pcm(witness)
master=[first(audio[:,0],t) for t in times]
offsets=[m-first(ref[:,0],t) for m,t in zip(master,times)]
assert offsets[0]==offsets[1],('Witness recording drifted',offsets)
offset=offsets[0]
err=max(float(np.max(abs(audio[m:m+9600,0]-ref[m-offset:m-offset+9600,0]))) for m in master)
assert err<.0001,('Witness/master mismatch',offset,err)
voiced=[first(ref[:,1],t)+offset for t in times]
latency=np.mean(np.subtract(master,voiced))/sr

# Keep actual presentation timestamps for variable-rate Chrome captures.
packets=json.loads(sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','packet=pts_time','-of','json',str(source)]))['packets']
pts=np.array(sorted(float(i['pts_time']) for i in packets))
ranges=[(a-.65,a+.52) for a in times]
pick='select='+'+'.join(f'between(t\\,{lo:.6f}\\,{hi:.6f})' for lo,hi in ranges)
r=d['anchors']['bassPad']
w,h,x,y=[int(v)//2*2 for v in [min(86,r['width']),min(56,r['height']),r['x'],r['y']]]
pixels=np.frombuffer(ff(source,'-map','0:v:0','-fps_mode','passthrough','-enc_time_base','1/1000','-an','-vf',pick+f',crop={w}:{h}:{x}:{y},format=rgb24','-f','rawvideo'),np.uint8).reshape((-1,h,w,3))
index=pts[np.logical_or.reduce([(pts>=lo)&(pts<=hi) for lo,hi in ranges])]
assert len(index)==len(pixels),(len(index),len(pixels))
cal=[]
for j,(lo,hi) in enumerate(ranges):
    t=times[j]
    mask=(index>=lo)&(index<=hi)
    ts=index[mask]
    clip=pixels[mask].astype(float)
    rest=np.median(clip[ts<t-.22],axis=0)
    diff=np.sqrt(np.mean((clip-rest)**2,axis=(1,2,3)))
    peak=float(np.max(diff[(ts>t-.09)&(ts<t+.37)]))
    assert peak>8,('Insufficient key contrast',t,peak)
    active=diff>.28*peak
    hits=np.flatnonzero(active[1:-1] & active[2:] & ~active[:-2] & (ts[1:-1]>t-.17))
    assert len(hits),('Missing visible key press',t,list(zip(ts,diff)))
    video=float(ts[hits[0]+1])
    cal.append(dict(key=t,video=video,pcm=master[j]/sr,voice=voiced[j]/sr,stem=markers[j]['stem']['time'],
                    rawLagMs=(video-master[j]/sr)*1000,RGBcontrast=peak))
def map_clock(src,dst):
    a,b=cal
    factor=(b[dst]-a[dst])/(b[src]-a[src])
    return factor,a[dst]-factor*a[src]
scale,shift=map_clock('video','pcm')
factor,zero=map_clock('stem','voice')
origin=d['performanceOrigin']
assert abs(scale-1)<.01 and abs(shift)<.55 and 0<origin and origin+180<len(audio)/sr,(scale,shift,origin,len(audio))
answers=[]
for j,e in enumerate(d['pairs']):
    midi=e['responseMidi']
    hz=440*2**((midi-69)/12)
    a=dict(ordinal=j+1,midi=midi,expectedHz=round(hz,3),isolated=False,dom=e['answerMs']/1000)
    answers.append(a)
    if midi<51:
        a['reason']='Below the isolated bass range'
        continue
    stem=next((v for v in d['stems'] if v['midi']==midi and abs(v['time']-e['answerClock'])<.010),None)
    if not stem:
        a['reason']='No matching voice in the witness'
        continue
    pos=round((factor*stem['time']+zero)*sr)-offset
    q=ref[:,1]
    lo=pos-1920
    block=abs(q[lo:pos+4800])
    bg=float(block[:480].max())
    hit=np.flatnonzero(block>.004)
    a.update(background=bg,attack=float(block.max()))
    if bg>.004 or not len(hit) or abs(hit[0]-1920)>960:
        a['reason']='Overlapping or ambiguous pre-strip attack'
        continue
    onset=int(lo+hit[0])
    sig=q[onset+480:onset+4800].astype(float)
    powers=abs(np.fft.rfft(sig*np.hanning(len(sig)),n=sr))
    peak=int(np.argmax(powers[100:400])+100)
    voice=(onset+offset)/sr
    a.update(isolated=True,peakHz=peak,pitchMatches=abs(hz-peak)<2.5,voicePCMOnset=voice,audioReturn=voice+latency,
             measuredVoiceToMasterMs=latency*1000)
gaps=np.diff(pts[(pts*scale+shift>=origin)&(pts*scale+shift<origin+d['seconds'])])*1000
report=dict(calibration=cal,scale=scale,shift=shift,captureHead=origin,sourceLength=len(audio)/sr,
            witnessSync=dict(masterMinusWitnessSamples=offset,identicalMaxError=err,voiceLatencyMs=latency*1000),
            frameGapsMs=dict(median=float(np.median(gaps)),p95=float(np.percentile(gaps,95)),maximum=float(max(gaps)),
                             over100=int(np.sum(gaps>100))),answers=answers)
(p/'01-sync.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
print(json.dumps(dict(scale=scale,shift=shift,lag=report['frameGapsMs'],answers=len(answers),
                      isolated=sum(a['isolated'] for a in answers),matched=sum(a.get('pitchMatches',False) for a in answers))))
