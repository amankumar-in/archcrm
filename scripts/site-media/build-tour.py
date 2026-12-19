# Builds the website tour from one continuous recording: zooms each scene to what the narration
# talks about, fits each scene to its narration (no dead air), and writes captions.
import json, subprocess, glob
V = '-c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -r 30'.split()
A = '-c:a aac -b:a 160k -ar 44100 -ac 2'.split()
def ff(args): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + args, check=True)
def dur(f): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
raw = 'raw.mp4'; rawp = 'raw-phone.mp4'
T0 = json.load(open('frames.json'))[0][1]; P0 = json.load(open('frames-phone.json'))[0][1]
marks = {m['name']: m for m in json.load(open('marks.json'))}
D = json.load(open('durations.json')); lines = dict(json.load(open('narration.json')))
# Crop rectangles in CSS px of the 1600x900 viewport (recorded at 2x).
crop = {'home': (300,50,1260,709), 'leads': (240,110,1290,726), 'add': (280,40,1280,720), 'call': (800,440,800,450),
        'pipe': (240,40,1360,765), 'visit': (300,50,1280,720), 'tasks': (232,40,1336,752)}
decimate = set()
LEAD = 0.25  # narration starts this long into each scene
segs = []; cues = []; t = 0.0
ff(['-loop','1','-t','2.2','-i','intro.png','-f','lavfi','-t','2.2','-i','anullsrc=r=44100:cl=stereo','-vf','scale=1600:900:flags=lanczos']+V+A+['-shortest','s0.mp4']); segs.append('s0.mp4'); t += 2.2
order = ['home','leads','add','call','pipe','visit','tasks']
for i, k in enumerate(order, 1):
    m = marks[k]; x,y,w,h = crop[k]
    vf = f'crop={w}:{h}:{x}:{y},scale=1600:900:flags=lanczos'
    if k in decimate: vf = 'mpdecimate=hi=64*12:lo=64*5:frac=0.33,setpts=N/30/TB,' + vf
    ff(['-ss', f"{m['t']-T0:.2f}", '-to', f"{m['end']-T0:.2f}", '-i', raw, '-vf', vf, '-r', '30', '-an', 'tmp.mp4'])
    target = D[k] + LEAD + 0.35; vd = dur('tmp.mp4'); speed = vd / target
    speed = min(max(speed, 0.5 if k == 'call' else 0.85), 4.0)
    ff(['-i','tmp.mp4','-i',k+'.mp3','-filter_complex',f'[0:v]setpts=PTS/{speed:.4f},tpad=stop_mode=clone:stop_duration=10,trim=duration={target:.2f},setpts=PTS-STARTPTS[v];[1:a]adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad,atrim=duration={target:.2f}[a]','-map','[v]','-map','[a]']+V+A+[f's{i}.mp4'])
    segs.append(f's{i}.mp4'); cues.append((t+LEAD, t+LEAD+D[k], lines[k])); t += target
    print(k, 'video', round(vd,1), 'speed', round(speed,2), 'len', round(target,2))
# Phone scene: phone UI large on the right, title on the left.
pm = json.load(open('marks-phone.json')); target = D['phone'] + LEAD + 0.6
ff(['-ss', f"{max(0, pm['start']-P0):.2f}", '-i', rawp, '-loop','1','-i','phonebg.png','-i','bezel.png','-filter_complex',
    f"[0:v]scale=462:1000:flags=lanczos,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=10[ph];[1:v][ph]overlay=1240+25:40+30:shortest=1[b];[b][2:v]overlay=1240:40,scale=1600:900:flags=lanczos[v]",
    '-map','[v]','-t',f'{target:.2f}','-r','30','-an','tmp.mp4'])
ff(['-i','tmp.mp4','-i','phone.mp3','-filter_complex',f'[0:v]tpad=stop_mode=clone:stop_duration=10,trim=duration={target:.2f}[v];[1:a]adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad,atrim=duration={target:.2f}[a]','-map','[v]','-map','[a]']+V+A+['s8.mp4'])
segs.append('s8.mp4'); cues.append((t+LEAD, t+LEAD+D['phone'], lines['phone'])); t += target
ff(['-loop','1','-t','2.4','-i','outro.png','-f','lavfi','-t','2.4','-i','anullsrc=r=44100:cl=stereo','-vf','scale=1600:900:flags=lanczos']+V+A+['-shortest','s9.mp4']); segs.append('s9.mp4')
open('list.txt','w').write(''.join(f"file '{s}'\n" for s in segs))
ff(['-f','concat','-safe','0','-i','list.txt','-c','copy','-movflags','+faststart','archcrm-tour.mp4'])
def ts(x): return f'{int(x//3600):02d}:{int(x%3600//60):02d}:{x%60:06.3f}'
out=['WEBVTT','']; n=1
for a,b,text in cues:
    words=text.split(); chunks=[]; cur=[]
    for wd in words:
        cur.append(wd)
        if len(cur)>=8 and (wd[-1] in ',.:' or len(cur)>=12): chunks.append(' '.join(cur)); cur=[]
    if cur: chunks.append(' '.join(cur))
    total=sum(len(c) for c in chunks); xx=a
    for c in chunks:
        d=(b-a)*len(c)/total; out+=[str(n), f'{ts(xx)} --> {ts(xx+d)}', c, '']; xx+=d; n+=1
open('archcrm-tour.en.vtt','w').write('\n'.join(out))
print('total', round(dur('archcrm-tour.mp4'),1))
