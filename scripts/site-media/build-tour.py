import json, subprocess, glob
V = "-c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 25".split()
A = "-c:a aac -b:a 160k -ar 44100 -ac 2".split()
def run(args): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + args, check=True)
def dur(f): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
lines = dict(json.load(open('lines2.json')))
order = [('v_home','v_home',None),('v_leads','v_leads',None),('v_add','v_add','dec1.5'),('v_call','v_call','dec1.2'),('v_pipe','v_pipe',None),('v_visit','v_visit',None),('v_tasks','v_tasks',None),('v_phone','v_phone','phone')]
run(['-loop','1','-t','2.5','-i','intro.png','-f','lavfi','-t','2.5','-i','anullsrc=r=44100:cl=stereo','-vf','fade=t=out:st=2.1:d=0.4']+V+A+['-shortest','t0.mp4'])
segs=['t0.mp4']; cues=[]; t=2.5
for i,(k,raw,mode) in enumerate(order,1):
    src=glob.glob(f'raw/{raw}/*.webm')[0]
    if mode and mode.startswith('dec'):
        sp=mode[3:]; run(['-i',src,'-vf',f'mpdecimate=hi=64*12:lo=64*5:frac=0.33,setpts=N/25/TB/{sp}','-r','25','-an','tmp.mp4'])
    elif mode=='phone':
        run(['-i',src,'-i','../../web/public/site/photos/living-mumbai-1600.webp','-filter_complex','[1:v]scale=-2:900,crop=800:900[bg];[0:v]scale=-2:800,pad=iw+16:ih+16:8:8:color=0x172B4D[ph];color=c=0xF7F8F9:s=1600x900:r=25[base];[base][bg]overlay=0:0[b1];[b1][ph]overlay=(800+(800-w)/2):(900-h)/2:shortest=1','-r','25','-an','tmp.mp4'])
    else:
        run(['-i',src,'-vf','scale=1600:900','-r','25','-an','tmp.mp4'])
    vd=dur('tmp.mp4'); ad=dur(k+'.mp3'); T=round(max(vd, ad+0.9),2)
    run(['-i','tmp.mp4','-i',k+'.mp3','-filter_complex',f'[0:v]tpad=stop_mode=clone:stop_duration=40,trim=duration={T},setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.3[v];[1:a]adelay=300|300,apad,atrim=duration={T}[a]','-map','[v]','-map','[a]']+V+A+[f't{i}.mp4'])
    segs.append(f't{i}.mp4'); cues.append((t+0.3, t+0.3+ad, lines[k])); t+=T
    print(k, round(vd,1), round(ad,1), T)
run(['-loop','1','-t','3.5','-i','outro.png','-f','lavfi','-t','3.5','-i','anullsrc=r=44100:cl=stereo','-vf','fade=t=in:st=0:d=0.4']+V+A+['-shortest','t9.mp4'])
segs.append('t9.mp4')
open('list2.txt','w').write(''.join(f"file '{s}'\n" for s in segs))
run(['-f','concat','-safe','0','-i','list2.txt','-c','copy','-movflags','+faststart','archcrm-tour-v2.mp4'])
# Captions: split each line into chunks of about 9 words, spread over its time.
def ts(x): h=int(x//3600); m=int(x%3600//60); s=x%60; return f'{h:02d}:{m:02d}:{s:06.3f}'
out=['WEBVTT','']
n=1
for a,b,text in cues:
    words=text.split(); chunks=[]; cur=[]
    for w in words:
        cur.append(w)
        if len(cur)>=9 and (w.endswith(',') or w.endswith('.') or len(cur)>=12): chunks.append(' '.join(cur)); cur=[]
    if cur: chunks.append(' '.join(cur))
    total=sum(len(c) for c in chunks); x=a
    for c in chunks:
        d=(b-a)*len(c)/total; out+= [str(n), f'{ts(x)} --> {ts(x+d)}', c, '']; x+=d; n+=1
open('archcrm-tour.en.vtt','w').write('\n'.join(out))
print('total', dur('archcrm-tour-v2.mp4'))
