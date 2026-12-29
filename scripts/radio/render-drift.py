#!/usr/bin/env python3
"""Offline original instrumental radio masters. No samples, MIDI files, or model tracks.
Usage: python scripts/radio/render-drift.py  (NumPy, SciPy, ffmpeg/libmp3lame)
Engine and arrangements are deliberately authored here, not copied from recordings.
"""
from pathlib import Path
import math
import subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile
from tempfile import TemporaryDirectory

RATE = 44100
TAU = np.pi * 2
OUT = Path(__file__).resolve().parents[2] / "public" / "radio-original"


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def times(duration):
    return np.arange(round(duration * RATE)) / RATE


def env(t, attack=.006, decay=.18, sustain=.38, release=.05):
    v = np.minimum(t / attack, 1) * (sustain + (1-sustain)*np.exp(-t/decay))
    return v*np.minimum((t[-1]-t)/release, 1).clip(0, 1)


def noise(rng, length, low, high):
    wave = rng.uniform(-1, 1, length)
    return signal.sosfilt(signal.butter(2, [low, high], btype="bandpass", fs=RATE, output="sos"), wave)


def saw(t, f, bright=4, phase=0):
    # Bandlimited additive approximation to a warm subtractive oscillator.
    n = min(16, int(16000/f))
    return sum(np.sin(TAU*f*k*t+phase*k) * (1/k) * np.exp(-(k-1)/bright) for k in range(1, n+1))


class Score:
    def __init__(self, bpm, seed, bars=40):
        self.bpm, self.beat, self.bars = bpm, 60/bpm, bars
        self.rng = np.random.default_rng(seed)
        self.n = round((bars*4*self.beat+.42)*RATE)
        self.bus = {name: np.zeros((self.n,2), np.float32) for name in ("drum","bass","music","fx")}
        self.kicks = []

    def add(self, bus, seconds, v, vol, pan=0):
        at = round(seconds*RATE)
        if at >= self.n or at < 0:
            return
        v = (v[:self.n-at]*vol).astype(np.float32)
        # equal power pan; centre maintains coherent sub.
        l = math.cos((pan+1)*math.pi/4)*math.sqrt(2)
        r = math.sin((pan+1)*math.pi/4)*math.sqrt(2)
        self.bus[bus][at:at+len(v),0] += v*l
        self.bus[bus][at:at+len(v),1] += v*r

    def kick(self, beat, phonk, vol=1):
        t = times(.42 if phonk else .28)
        start, end, fall = (105,48,.025) if phonk else (132,49,.018)
        phi = TAU*(end*t+(start-end)*fall*(1-np.exp(-t/fall)))
        v = np.tanh(1.7*np.sin(phi))*np.exp(-t/(.115 if phonk else .076))
        v += .17*noise(self.rng,len(t),700,6200)*np.exp(-t/.008)
        v *= np.minimum(t/.0014,1)*np.minimum((t[-1]-t)/.014,1)
        self.kicks.append(beat*self.beat)
        self.add("drum", beat*self.beat, v, (.48 if phonk else .45)*vol)

    def snare(self, beat, phonk, vol=1):
        t = times(.30)
        burst = (np.exp(-t/.085)*(.78*noise(self.rng,len(t),950,10700))
                 + .23*np.sin(TAU*(188*t-14*t*t))*np.exp(-t/.045))
        for dt in (.009,.017,.024):
            m = t>=dt
            burst[m] += .11*noise(self.rng,m.sum(),1700,9200)*np.exp(-(t[m]-dt)/.035)
        burst *= np.minimum(t/.001,1)*np.minimum((t[-1]-t)/.03,1)
        self.add("drum",beat*self.beat,burst,.36*vol)
        self.add("fx",beat*self.beat+.028,burst,.052*vol,-.65)
        self.add("fx",beat*self.beat+.052,burst,.045*vol,.65)

    def hat(self, beat, open_hat=False, vol=1, pan=.15):
        t = times(.20 if open_hat else .085)
        n = noise(self.rng,len(t),5700,14800)
        n += .11*sum(np.sin(TAU*f*t) for f in (7213,9471,11303))
        n *= np.exp(-t/(.061 if open_hat else .018))*np.minimum(t/.002,1)*np.minimum((t[-1]-t)/.008,1)
        self.add("drum",beat*self.beat,n,.13*vol,pan)

    def bass(self, beat, length, note, phonk, vol=1, slide=0):
        t = times(length*self.beat)
        f = hz(note)
        if slide:
            # Original 808 slides, with continuous integrated phase.
            nextf = hz(note+slide)
            freq = f+(nextf-f)*np.maximum(0,(t-t[-1]*.70)/(t[-1]*.30)).clip(0,1)
            phase = TAU*np.cumsum(freq)/RATE
        else:
            phase = TAU*f*t
        if phonk:
            w = np.tanh(1.75*(np.sin(phase)+.17*np.sin(phase*2)+.08*np.sin(phase*3)))
            w *= env(t,.009,.38,.68,.055)
        else:
            w = np.sin(phase)+.33*np.sin(phase*2)+.16*np.sin(phase*3)+.09*np.sin(phase*4)
            w = np.tanh(.94*w)*env(t,.007,.16,.51,.035)
        self.add("bass",beat*self.beat,w,(.41 if phonk else .30)*vol)

    def pad(self, beat, notes, length=4, vol=1):
        t = times(length*self.beat+.12)
        e = env(t,.09,.46,.74,.24)
        for i,n in enumerate(notes):
            f=hz(n)
            v=.58*saw(t,f*.9983,2.4,i*.13)+.42*saw(t,f*1.0019,2.8,i*.21)
            v = np.tanh(v)*e*(.94+.06*np.sin(TAU*.37*t+i))
            self.add("music",beat*self.beat,v,.053*vol,(-.82+.41*i))
            self.add("fx",beat*self.beat+.039+i*.006,v,.012*vol,(.66-.33*i))

    def pluck(self, beat, note, length, phonk, vol=1, pan=0):
        t=times(length*self.beat+.035)
        f=hz(note)
        if phonk:
            # Synthesized metallic cowbell with a tuned fundamental,
            # tuned inharmonic metallic overtones, no sample or vocal.
            p=TAU*f*t
            x=np.sin(p+.58*np.exp(-t/.037)*np.sin(TAU*f*2.39*t))
            x+=.62*np.sin(p*1.49)*np.exp(-t/.115)+.26*np.sin(p*2.83)*np.exp(-t/.052)
            x=np.tanh(1.3*x)*np.exp(-t/.16)*np.minimum(t/.002,1)*np.minimum((t[-1]-t)/.025,1)
        else:
            x=(.68*saw(t,f,4.7)+.21*saw(t,f*1.003,2.6,.4)+.20*np.sin(TAU*f*.5*t))
            x=np.tanh(.83*x)*env(t,.005,.14,.20,.045)
        self.add("music",beat*self.beat,x,(.20 if phonk else .135)*vol,pan)
        # Synced ping-pong musical echoes are part of the mastered stem,
        # not runtime oscillators or CPU cost in-game.
        for delay,atten,side in ((.75,.22,.75),(1.5,.105,-.75),(2.25,.04,.5)):
            self.add("fx",(beat+delay)*self.beat,x,.10*atten*vol,side)

    def riser(self, beat, length):
        t=times(length*self.beat)
        v=noise(self.rng,len(t),450,13000)*(t/t[-1])**2
        v*=np.minimum((t[-1]-t)/.028,1)
        self.add("fx",beat*self.beat,v,.19,-.25)
        self.add("fx",beat*self.beat+.014,v,.14,.25)

    def master(self):
        # Musical sidechain: rhythm stays punchy under an audible engine,
        # but low frequencies and level do not swamp other game sounds.
        duck = np.ones(self.n,np.float32)
        for at in self.kicks:
            i=round(at*RATE)
            t=times(.27)
            e=1-.74*np.exp(-t/.054)
            n=min(len(e),self.n-i)
            duck[i:i+n]=np.minimum(duck[i:i+n],e[:n])
        mix = self.bus["drum"] + self.bus["bass"]*(.63+.37*duck[:,None])
        mix += self.bus["music"]*duck[:,None] + self.bus["fx"]*(.66+.34*duck[:,None])
        # Gentle high-pass DC/subsonic cleanup and peak soft clipping.
        mix=signal.sosfilt(signal.butter(2,29,btype="highpass",fs=RATE,output="sos"),mix,axis=0)
        mix=np.tanh(mix*1.20)
        mix *= min(.89/max(1e-8,np.max(np.abs(mix))),1.45)
        # No abrupt bumper when the finite player switches tracks.
        fadein=round(.055*RATE);fadeout=round(.34*RATE)
        mix[:fadein]*=np.linspace(0,1,fadein)[:,None]
        mix[-fadeout:]*=np.linspace(1,0,fadeout)[:,None]
        return mix.astype(np.float32)


# Two future synth harmonies and leads, independent tonal/rhythmic material.
SYNTH = [
    dict(file="ion-oversteer", bpm=134, seed=613, roots=[40,43,47,48,45,47,40,38],
         chords=[[52,55,59,62,66],[55,59,62,66,69],[54,57,59,62,66],[52,55,59,62,67],
                 [52,55,57,60,64],[54,57,59,62,66],[52,55,59,62,64],[50,54,57,60,64]],
         leads=[[76,74,71,79,78],[74,71,69,76,78],[78,76,74,71,69],[76,79,83,81,79],
                [72,76,79,78,76],[74,78,81,79,78],[76,71,74,78,79],[74,72,69,66,71]]),
    dict(file="vector-bloom", bpm=144, seed=942, roots=[42,38,45,40,42,45,47,37],
         chords=[[54,57,61,64,68],[54,57,62,64,69],[52,57,61,64,71],[52,56,59,64,66],
                 [54,57,61,64,69],[57,61,64,68,71],[54,57,59,62,66],[53,56,61,64,68]],
         leads=[[73,76,78,81,80],[74,78,76,73,71],[76,81,83,80,76],[71,74,76,80,83],
                [78,76,73,81,84],[81,83,80,76,73],[74,78,81,79,76],[73,76,77,80,73]])
]
PHONK = [
    dict(file="carbon-sideslip",bpm=158,seed=1416,roots=[31,31,34,32,31,27,34,30],
         chords=[[55,58,62],[55,58,63],[58,61,65],[56,60,63],[55,58,62],[51,55,60],[58,61,64],[54,58,61]],
         leads=[[79,82,86,81,77],[79,75,82,86,84],[82,85,89,85,80],[80,84,87,82,79],
                [79,83,82,77,74],[75,79,84,82,79],[82,85,88,84,82],[78,81,85,82,78]]),
    dict(file="blacktop-arc",bpm=166,seed=2927,roots=[28,33,31,35,28,30,33,27],
         chords=[[52,55,59],[52,57,60],[55,58,62],[54,59,63],[52,55,60],[54,57,61],[57,60,64],[51,55,58]],
         leads=[[76,79,83,81,74],[81,84,88,83,79],[79,82,86,84,77],[83,87,90,85,83],
                [76,80,84,79,76],[78,81,85,83,78],[81,85,88,86,84],[75,79,82,78,75]])
]


def arrange(p, phonk=False):
    a=Score(p["bpm"],p["seed"])
    for bar in range(a.bars):
        b=bar*4
        j=bar%8
        phase="intro" if bar<4 else "build" if bar<8 else "drop" if bar<20 else "break" if bar<24 else "peak" if bar<36 else "outro"
        active=phase not in ("intro","break")
        full=phase in ("drop","peak")
        peak=phase=="peak"
        root=p["roots"][j]
        # Intro motif, build, twelve-bar drop, four-bar release, alternate
        # twelve-bar peak and resolved outro. Drums leave room for steering.
        chord=p["chords"][j]
        if not phonk:
            a.pad(b,chord,vol=1.1 if phase=="break" else .85 if full else .70)
            arp=[chord[0]+12,chord[2]+12,chord[3]+12,chord[1]+12,
                 chord[4]+12,chord[2]+12,chord[1]+12,chord[3]+12]
            if bar>=4 and phase!="break":
                for k,v in enumerate(arp):
                    if full or k%2==0:
                        a.pluck(b+k*.5,v+(-12 if peak and k%3==0 else 0),.32,False,.45 if full else .30,(-.48 if k%2 else .48))
        elif phase not in ("drop","peak") or bar%2==0:
            a.pad(b,chord,vol=.58 if full else .82)
        motif=p["leads"][j]
        accent=[0,.75,1.5,2.5,3.25] if phonk else [.25,1.0,1.75,2.75,3.5]
        for k,(tick,note) in enumerate(zip(accent,motif)):
            if (phase=="intro" and k not in (0,3)) or (phase=="break" and k in (1,4)):
                continue
            if phase=="outro" and bar>=38 and k>1: continue
            octave=12 if peak and k==3 and j%2==0 and not phonk else 0
            a.pluck(b+tick,note+octave,.38 if phonk else .48,phonk,
                    (1.0 if full else .65)*(1.08 if k==0 else .9),(.25 if k%2 else -.22))
            if peak and j%2==1 and k==4:
                a.pluck(b+3.75,note-12,.16,phonk,.56,.45)
        if active:
            if phonk:
                kicks=([0,1.5,2.75,3.5] if j%2==0 else [0,.75,2.5,3.25])
                if not full:kicks=[0,2.5]
                for k in kicks:a.kick(b+k,True,1 if k==0 else .86)
                a.snare(b+1,True,.85);a.snare(b+3,True,1)
                bass=([0,1.0,1.75,2.75,3.5] if j%2==0 else [0,.75,2,2.75,3.5])
                for i,k in enumerate(bass):
                    stop=bass[i+1] if i+1<len(bass) else 4
                    pitch=root+(12 if peak and i==3 and j%2 else 0)
                    a.bass(b+k,(stop-k)*.93,pitch,True,.92,slide=(7 if i==4 and j%2 else 0))
            else:
                for k in range(4):a.kick(b+k,False,.95 if full else .74)
                a.snare(b+1,False,.81);a.snare(b+3,False,.94)
                for k in range(8):
                    pitch=root+(12 if k in ((3,7) if peak else (7,)) else 0)
                    a.bass(b+k*.5,.34 if k%2==0 else .29,pitch,False,1 if full else .64)
            for k in range(8):
                a.hat(b+k*.5+.012*(k%2),open_hat=(k in (3,7) and full),vol=(.84 if k%2 else .58),pan=.33*(-1 if k%2 else 1))
            if phonk and (peak or j%4==3):
                for k in range(3):a.hat(b+3.5+k/6,vol=.68-.12*k,pan=.35*(-1 if k%2 else 1))
            if j%4==3 and full:a.snare(b+3.75,phonk,.48)
        else:
            a.bass(b,2.3,root,phonk,.45)
            if bar%2:a.hat(b+3.5,True,.48)
        if bar in (7,23):a.riser(b+2,2)
    return a.master()


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix="highway-radio-") as directory:
        for phonk,program in ((False,SYNTH),(True,PHONK)):
            for p in program:
                samples=arrange(p,phonk)
                # Match the four decoded station masters around -16 LUFS.
                # Static trim preserves the original musical transients.
                samples*=10**((-4.1 if phonk else -1.6)/20)
                pcm=Path(directory)/"master.wav"
                wavfile.write(pcm,RATE,samples)
                target=OUT/(p["file"]+".mp3")
                # CBR MPEG1 stereo matches the existing nanomp3 worker,
                # bounded and small enough for bundled/offline radio.
                subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(pcm),
                                "-map_metadata","-1","-c:a","libmp3lame","-b:a","96k","-ar",str(RATE),
                                "-ac","2","-write_xing","0","-id3v2_version","0",str(target)],check=True)
                rms=float(np.sqrt(np.mean(samples*samples)))
                print(f"{target.name}: {len(samples)/RATE:.2f} s {target.stat().st_size} bytes, peak {np.max(np.abs(samples)):.3f}, rms {20*np.log10(rms):.2f} dBFS")


if __name__=="__main__":
    main()
