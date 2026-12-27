from pathlib import Path
import json,subprocess as sp, sys, hashlib
import numpy as np
out=Path(sys.argv[1]).resolve()
raw=out/'01.webm';d=json.loads((out/'01.json').read_text())
data=json.loads((out/'01-sync.json').read_text());origin=d['performanceOrigin']
movie=out/'Хоровод — След на снегу.mp4'
scale=data['scale'];shift=data['shift']
vid=f'settb=AVTB,setpts=PTS*{scale}+({shift}-{origin})/TB,fps=30:start_time=0,tpad=stop=-1:stop_mode=clone,trim=end_frame=5400,setsar=1,format=yuv420p'
aud=f'aresample=48000,aformat=channel_layouts=stereo,atrim=start_sample={round(origin*48000)}:end_sample={round(origin*48000)+8640000},asetpts=N/SR/TB'
def ff(*p):
 return sp.check_output(['ffmpeg','-nostdin','-threads','2','-filter_threads','1','-filter_complex_threads','1','-v','error',*map(str,p)])
ff('-y','-i',raw,'-map','0:v:0','-map','0:a:0','-map_metadata','-1','-map_chapters','-1','-vf',vid,'-af',aud,'-c:v','libx264','-preset','veryfast','-crf','15','-threads','3','-g','60','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:a','aac','-b:a','384k','-movie_timescale','48000','-metadata','title=Хоровод — След на снегу','-movflags','+faststart',movie)
streams=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',movie]))
vs,aus=streams['streams'];assert vs['nb_frames']=='5400' and vs['duration']=='180.000000' and aus['duration_ts']==8640000
def audio(f):return np.frombuffer(ff('-i',f,'-map','0:a:0','-ac','2','-ar','48000','-f','f32le','pipe:1'),np.float32).reshape(-1,2)
x=audio(movie)[:8640000];original=audio(raw)[round(origin*48000):round(origin*48000)+8640000]
def db(v):return [round(float(20*np.log10(max(k,1e-10))),2) for k in v]
def stats(y):
 return dict(peakDbFS=db(np.max(np.abs(y),axis=0)),rmsDbFS=db(np.sqrt(np.mean(y**2,axis=0,dtype=np.float64))))
assert len(x)==len(original)==8640000 and aus['channels']==2 and int(aus['sample_rate'])==48000
assert [vs['width'],vs['height']]==[1440,900] and [vs['codec_name'],aus['codec_name']]==['h264','aac']
sections=[dict(start=t,end=t+15,**stats(x[t*48000:(t+15)*48000])) for t in range(0,180,15)]
actions=[dict(time=round(a['ms']/1000-origin,3),name=a.get('name')) for a in d['actions'] if origin<=a['ms']/1000<origin+180]
steals=[]
for row,m in zip(d['pairs'],data['answers'],strict=True):
    steals.append(dict(sourceStep=row['sourceStep'],responseStep=row['responseStep'],midi=row['sourceMidi'],replyMidi=row['responseMidi'],
        hole=round(row['holeMs']/1000-origin,4),answer=round(row['answerMs']/1000-origin,4),
        masterAlignedBass=round(m['audioReturn']-origin,4) if 'audioReturn' in m else None,pitchHz=m.get('peakHz'),
        isolated=m['isolated'],observedPitchMatches=m.get('pitchMatches'),validEventPair=row['valid'],
        musicalMs=round(row['audioIntervalMs'],3),expectedMs=round(row['expectedIntervalMs'],3)))
levels=np.max(np.abs(x.reshape(1800,4800,2)),axis=(1,2))
silent=np.flatnonzero(levels<.0005)
blocks=np.split(silent,np.flatnonzero(np.diff(silent)>1)+1)
quiet=[(float(seq[0])/10,float(seq[-1]+1)/10) for seq in blocks if len(seq)>=2]
hits=np.flatnonzero(np.max(np.abs(x),axis=1)>.001)
assert len(hits),'No audible performance'
first=int(hits[0]);last=int(hits[-1])
startup=[dict(offsetMs=a,**stats(x[first+a*48:first+b*48])) for a,b in [(0,5),(5,15),(15,35),(35,100)]]
meter=sp.run(['ffmpeg','-nostdin','-hide_banner','-nostats','-i',str(movie),'-vn','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],capture_output=True,check=True,text=True).stderr
loudness=meter.split('Summary:')[-1].strip()
(out/'loudness.txt').write_text(loudness+'\n')
correlation=[round(float(np.corrcoef(x[::5,i],original[::5,i])[0,1]),7) for i in [0,1]]
summary=dict(file=str(movie),source=d['input'],sourceSha256=d['sha256'],scoreSha256=d['scoreSha256'],setupSha256=d['setupSha256'],
    sha256=hashlib.sha256(movie.read_bytes()).hexdigest(),fileSize=movie.stat().st_size,frames=int(vs['nb_frames']),
    samples=len(x),seconds=float(vs['duration']),channels=aus['channels'],size=[vs['width'],vs['height']],codecs=['H.264','AAC 48 kHz stereo'],
    audio=stats(x),rawAudio=stats(original),fullScaleSamples=np.sum(np.abs(x)>=1,axis=0).tolist(),
    rawFullScaleSamples=np.sum(np.abs(original)>=1,axis=0).tolist(),rawToEncodedCorrelation=correlation,
    intervals=sections,firstAudible=first/48000,lastAudible=last/48000,initialAttack=startup,final100ms=stats(x[-4800:]),
    actions=actions,quietRegions=quiet,segments=[dict(variant='Имбирный пряник',theft=steals)],loudness=loudness,
    errors=d['errors'],warnings=d['warnings'],network=d['network'],frameGapsMs=data['frameGapsMs'])
(out/'проверка-сета.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False))
print(json.dumps(dict(steals=steals,sha=summary['sha256'],audio=summary['audio'],correlation=correlation,
                      first=first/48000,last=last/48000,quietRegions=quiet),ensure_ascii=False))
print(loudness)
assert max(summary['fullScaleSamples']+summary['rawFullScaleSamples'])==0,'Clipping detected'
assert min(correlation)>.99,'Encoded audio differs from the original stereo master'
assert not summary['errors'] and not summary['network'],'Unexpected page errors or external requests'
