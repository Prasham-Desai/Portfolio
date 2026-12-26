"""
Cuts silence, evens out loudness and writes the small files the site ships. Needs ffmpeg.

    python scripts/sounds.py <folder of downloads> src/sfx

The recordings are free downloads from mixkit.co, each saved under its own name there ("Select click" as select-click.mp3).
lib/sound.js layers them: one press can be a click, a breath of air and a bell.
"""
import subprocess, sys, os
import numpy as np
from concurrent.futures import ThreadPoolExecutor
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
# name: (file, channels, longest, lowpass)
S = {
 'hover': ('modern-technology-select',1,.12,5200), 'click': ('select-click',1,.4,7000), 'tab': ('short-wind-swoosh',2,.5,0), 'toggle': ('modern-click-box-check',1,.25,0),
 'open': ('opening-software-interface',2,.6,0), 'back': ('software-interface-back',2,.75,5000), 'error': ('click-error',1,.4,0), 'lock': ('gear-metallic-lock-sound',1,.4,0),
 'bubble': ('water-bubble',1,.25,0), 'chime': ('relaxing-bell-chime',2,1.6,9000), 'bell': ('cinematic-church-bell-hit',2,5.8,0), 'swell': ('mighty-mysterious-swoosh',2,3.4,0),
 'dive': ('cinematic-tunnel-reverb-woosh',2,3.2,0), 'air': ('air-woosh',2,1.1,3800), 'arrive': ('page-forward-single-chime',2,.9,7000), 'success': ('unlock-new-item-game-notification',2,1.2,0),
 'win': ('game-level-completed',2,2.6,0), 'lose': ('player-losing-or-failing',2,2.0,0), 'light': ('magic-sparkle-whoosh',2,1.5,9000), 'drums': ('ominous-drums',2,2.7,0), 'strike': ('whoosh-resonating-metallic-hit',2,1.9,0),
}
BEDS = {'night': ('summer-night-in-the-forest',30,6800), 'water': ('water-flowing-ambience-loop',26,4200), 'waves': ('sea-waves-ambience',28,2600), 'wind': ('wind-blowing-ambience',28,0), 'peak': ('wind-in-the-top-of-the-mountain',28,0), 'trees': ('breeze-through-the-trees',13.5,6500), 'hum': ('deep-cinematic-wind-hum',30,0)}
def pcm(f, extra=()):
    b = subprocess.run(['ffmpeg','-v','error','-i',f,*extra,'-ac','1','-ar','44100','-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(b,np.float32)
def fx(item):
    name,(file,ch,longest,low) = item; f=f'{src}/{file}.mp3'
    af = [f'lowpass=f={low}'] if low else []
    x = pcm(f, ['-af',','.join(af)] if af else []); e = np.sqrt(np.convolve(x**2,np.ones(441)/441,'same')); pk=e.max(); on=np.where(e>pk*.04)[0]
    a, z = max(0,on[0]/44100-.004), min(on[-1]/44100+.12, on[0]/44100+longest); db = -13-20*np.log10(pk)
    af += [f'atrim={a:.4f}:{z:.4f}','asetpts=PTS-STARTPTS',f'volume={db:.2f}dB','alimiter=limit=0.9:level=disabled',f'afade=t=out:st={max(0,z-a-.09):.3f}:d=0.09']
    subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-af',','.join(af),'-ac',str(ch),'-ar','44100','-b:a','96k' if ch>1 else '64k',f'{out}/{name}.mp3'],check=True)
    return f'{name:8s} {z-a:.2f}s {db:+.1f}dB {os.path.getsize(f"{out}/{name}.mp3")//1024}K'
def bed(item):
    name,(file,sec,low)=item; f=f'{src}/{file}.mp3'; x=pcm(f,['-t',str(sec+1)]); r=np.sqrt((x**2).mean()); db=-24-20*np.log10(r)
    af=([f'lowpass=f={low}'] if low else [])+[f'volume={db:.2f}dB','alimiter=limit=0.8:level=disabled']
    subprocess.run(['ffmpeg','-v','error','-y','-ss','0.4','-i',f,'-t',str(sec),'-af',','.join(af),'-ac','2','-ar','44100','-b:a','64k',f'{out}/bed-{name}.mp3'],check=True)
    return f'bed {name} {db:+.1f}dB {os.path.getsize(f"{out}/bed-{name}.mp3")//1024}K'
with ThreadPoolExecutor(6) as ex: print('\n'.join([*ex.map(fx,S.items()),*ex.map(bed,BEDS.items())]))
