# Tour v4: approved narration lines only, one recording, zoomed scenes fitted to narration, burned-in captions.
import json, subprocess, os, re
V = '-c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -r 30'.split()
A = '-c:a aac -b:a 160k -ar 44100 -ac 2'.split()
def ff(args): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + args, check=True)
def dur(f): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
T0 = json.load(open('frames.json'))[0][1]; P0 = json.load(open('frames-phone.json'))[0][1]
marks = {m['name']: m for m in json.load(open('marks.json'))}
D = json.load(open('n_dur.json')); L = json.load(open('n_lines.json'))
crop = {'call': (800,440,800,450), 'pipe': (240,40,1360,765), 'visit': (300,50,1280,720), 'quote': (240,40,1360,765), 'calendar': (240,40,1360,765)}
LEAD = 0.3; segs = []; cues = []; t = 0.0
def card(img, key, name):
    global t
    T = D[key] + LEAD + 0.6
    ff(['-loop','1','-t',f'{T:.2f}','-i',img,'-i',f'n_{key}.mp3','-filter_complex',f"[0:v]scale=1600:900:flags=lanczos[v];[1:a]adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad,atrim=duration={T:.2f}[a]",'-map','[v]','-map','[a]']+V+A+[name])
    segs.append(name); cues.append((t+LEAD, t+LEAD+D[key], L[key])); t += T
card('intro.png', 'intro', 'q_intro.mp4')
for k in ['call','pipe','visit','quote','calendar']:
    m = marks[k]; x,y,w,h = crop[k]
    ff(['-ss', f"{m['t']-T0:.2f}", '-to', f"{m['end']-T0:.2f}", '-i', 'raw.mp4', '-vf', f'crop={w}:{h}:{x}:{y},scale=1600:900:flags=lanczos', '-r', '30', '-an', 'tmp.mp4'])
    target = D[k] + LEAD + 0.5; speed = min(max(dur('tmp.mp4') / target, 0.5), 4.0)
    ff(['-i','tmp.mp4','-i',f'n_{k}.mp3','-filter_complex',f'[0:v]setpts=PTS/{speed:.4f},tpad=stop_mode=clone:stop_duration=30,trim=duration={target:.2f},setpts=PTS-STARTPTS[v];[1:a]adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad,atrim=duration={target:.2f}[a]','-map','[v]','-map','[a]']+V+A+[f'q_{k}.mp4'])
    segs.append(f'q_{k}.mp4'); cues.append((t+LEAD, t+LEAD+D[k], L[k])); t += target
    print(k, round(speed,2), round(target,1))
pm = json.load(open('marks-phone.json')); target = D['approve'] + LEAD + 0.6
ff(['-ss', f"{max(0, pm['start']-P0):.2f}", '-i', 'raw-phone.mp4', '-loop','1','-i','phonebg.png','-i','bezel.png','-filter_complex',
    "[0:v]scale=462:1000:flags=lanczos,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=30[ph];[1:v][ph]overlay=1240+25:40+30:shortest=1[b];[b][2:v]overlay=1240:40,scale=1600:900:flags=lanczos[v]",
    '-map','[v]','-t',f'{target:.2f}','-r','30','-an','tmp.mp4'])
ff(['-i','tmp.mp4','-i','n_approve.mp3','-filter_complex',f'[0:v]tpad=stop_mode=clone:stop_duration=30,trim=duration={target:.2f}[v];[1:a]adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad,atrim=duration={target:.2f}[a]','-map','[v]','-map','[a]']+V+A+['q_approve.mp4'])
segs.append('q_approve.mp4'); cues.append((t+LEAD, t+LEAD+D['approve'], L['approve'])); t += target
card('outro.png', 'outro', 'q_outro.mp4')
open('list4.txt','w').write(''.join(f"file '{s}'\n" for s in segs))
ff(['-f','concat','-safe','0','-i','list4.txt','-c','copy','tour4-nocap.mp4'])
def ts(x): return f'{int(x//3600):02d}:{int(x%3600//60):02d}:{x%60:06.3f}'
out=['WEBVTT','']; n=1
for a,b,text in cues:
    # One caption per sentence, split further only when a sentence is long.
    sents = re.split(r'(?<=[.?!])\s+', text); chunks=[]
    for s in sents:
        words=s.split()
        if len(words) <= 12: chunks.append(s); continue
        mid = len(words)//2
        for i in range(mid, len(words)):
            if words[i-1].endswith(','): mid = i; break
        chunks += [' '.join(words[:mid]), ' '.join(words[mid:])]
    total=sum(len(c) for c in chunks); xx=a
    for c in chunks:
        d=(b-a)*len(c)/total; out+=[str(n), f'{ts(xx)} --> {ts(xx+d)}', c, '']; xx+=d; n+=1
open('archcrm-tour.en.vtt','w').write('\n'.join(out))
fonts = os.path.expanduser('~/Dev/ArchCRM/.worktrees/site/scripts/site-media/fonts')
style = 'FontName=IBM Plex Sans SmBld,FontSize=17,Bold=0,PrimaryColour=&H00FFFFFF,BackColour=&H404D2B17,BorderStyle=4,Outline=0,Shadow=0,MarginV=34,MarginL=90,MarginR=90'
ff(['-i','tour4-nocap.mp4','-vf',f"subtitles=archcrm-tour.en.vtt:fontsdir={fonts}:force_style='{style}'",'-c:a','copy']+'-c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p'.split()+['-movflags','+faststart','archcrm-tour.mp4'])
print('total', round(dur('archcrm-tour.mp4'),1))
