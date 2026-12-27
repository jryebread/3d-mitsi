# Every sound is synthesised here, timed from the same cue times as src/film.js. No music.
import numpy as np, wave
SR = 48000; D = 15.0; N = int(SR * D); T = np.arange(N) / SR; rs = np.random.default_rng(4); mix = np.zeros((N, 2)); TT, SP, TH = 9.5, 16.5, 12.62
def filt(x, lo=None, hi=None, soft=1.0):  # smooth FFT band filter
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6; g = np.ones_like(f)
    if lo: g *= 1 / (1 + (lo / f) ** (4 * soft))
    if hi: g *= 1 / (1 + (f / hi) ** (4 * soft))
    return np.fft.irfft(F * g, len(x))
def noise(d, lo=None, hi=None): x = filt(rs.standard_normal(int(SR * d)), lo, hi); return x / (np.abs(x).max() + 1e-9)
def tt(d): return np.arange(int(SR * d)) / SR
def env(d, a, k): t = tt(d); return np.minimum(1, t / a) * np.exp(-t * k)
def put(x, t0, g=1., pan=0.):
    i = int(t0 * SR)
    if i < 0: x = x[-i:]; i = 0
    x = x[:max(0, N - i)]; p = (np.asarray(pan) + 1) * np.pi / 4; p = p[:len(x)] if np.ndim(p) else p
    mix[i:i + len(x), 0] += x * g * np.cos(p) * 1.2; mix[i:i + len(x), 1] += x * g * np.sin(p) * 1.2
def sweep(f): return np.sin(2 * np.pi * np.cumsum(f) / SR)
ss = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
# air and birds, falling silent as the rails start to hum
bed = filt(rs.standard_normal(N), 180, 900); bed /= np.abs(bed).max(); put(bed * (1 + .4 * np.sin(T * 1.3)), 0, .035)
for t0, f, p in [(.3, 3300, -.6), (.52, 3700, -.6), (1.5, 2900, .5), (1.66, 3300, .5), (1.82, 2900, .5), (3.9, 3500, .7), (4.1, 3900, .7), (5.0, 3100, -.5), (12.1, 3300, .5), (12.24, 3650, .5), (14.5, 3000, -.5), (14.66, 3400, -.5)]:
    t = tt(.13); put(sweep(f + 700 * np.sin(t * 60) - 2500 * t) * np.sin(np.pi * t / .13) ** 2, t0, .035, p)
# boots: soft leather thump, a scuff, and a squeak from one of them
for k in range(1, 9):
    t0 = -.5 + (k) / 2.55
    if t0 < 0 or t0 > 2.66: continue
    t = tt(.16); th = sweep(95 + 90 * np.exp(-t * 45)) * env(.16, .002, 26); pan = -.45 + .45 * t0 / 2.6; put(th, t0, .34, pan); put(noise(.07, 900, 4200) * env(.07, .003, 55), t0, .10, pan)
    if k % 2: q = tt(.11); put(sweep(820 + 520 * np.sin(np.pi * q / .11)) * np.sin(np.pi * q / .11) ** 2, t0 - .15, .030, pan)
def swish(t0, d, g, lo=500, hi=3500, pan=0): x = noise(d, lo, hi); t = tt(d); put(x * np.sin(np.pi * t / d) ** 2.2, t0, g, pan)
swish(2.62, .26, .10); swish(3.34, .34, .16, 400, 2600); swish(5.18, .3, .10); swish(5.68, .24, .24, 600, 4500, .2); swish(8.60, .22, .30, 700, 5000, .2); swish(13.45, .34, .13, 400, 2600)
def clink(t0, g, f0=3100): t = tt(.35); put(sum(np.sin(2 * np.pi * f0 * m * t) * np.exp(-t * (22 + 9 * i)) / (i + 1) for i, m in enumerate([1, 1.51, 2.27, 3.13])), t0, g)
clink(3.68, .06); clink(3.76, .035, 3600); clink(5.45, .03); clink(13.80, .05)
def tick(t0, g, hi=0): t = tt(.05); put((np.sin(2 * np.pi * (2300 + 500 * hi) * t) * np.exp(-t * 160) + noise(.05, 2500, 8000) * np.exp(-t * 230)), t0, g)
for i in range(9, 14): tick(i * .4, .17, i % 2)
for i in range(35, 38): tick(i * .4, .15, i % 2)
# tiny grunt of satisfaction, muffled by the moustache
def hum(t0, f0, f1, d, g): t = tt(d); f = f0 + (f1 - f0) * t / d; x = sum(np.sin(2 * np.pi * np.cumsum(f * h) / SR) * a for h, a in [(1, 1), (2, .55), (3, .28), (4, .12)]); put(filt(x, 80, 750) * np.sin(np.pi * np.minimum(1, t / d)) ** .7, t0, g)
hum(5.22, 150, 190, .20, .16); hum(14.42, 165, 128, .30, .17)
# far whistle, then rumble that grows until it arrives
def whistle(t0, d, g, bend=1., pan=.6): t = tt(d); v = np.minimum(1, t / .05) * np.minimum(1, (d - t) / .10); b = np.linspace(1, bend, len(t)) * (1 + .004 * np.sin(t * 38)); x = sum(sweep(f * b) * a for f, a in [(587, 1), (740, .8), (880, .7), (1174, .3)]) + .25 * noise(d, 1500, 5000); put(x * v, t0, g, pan)
whistle(6.75, .42, .030); whistle(7.28, .70, .038); whistle(8.95, .50, .085)
pos = (T - TT) * SP; dist = np.where(pos < 0, -pos, np.where(pos > 20.4, pos - 20.4, 0)); near = 1 / (1 + (dist / 4.5) ** 2); rise = ss(6.7, 9.4, T) ** 2
rum = filt(rs.standard_normal(N), 28, 130); rum /= np.abs(rum).max(); put(rum * np.maximum(rise * .30, near * .95) * (1 - ss(11.6, 13.2, T)), 0, .85)
roar = filt(rs.standard_normal(N), 160, 2600, .6); roar /= np.abs(roar).max(); put(roar * near ** 1.2, 0, .80, np.clip(-pos / 14 + .2, -.7, .7))
hiss = filt(rs.standard_normal(N), 3500, 11000); hiss /= np.abs(hiss).max(); put(hiss * near ** 1.6 * (.6 + .4 * np.sign(np.sin(T * 2 * np.pi * 7))), 0, .16)
for i in range(1, 60):  # chuffs
    t0 = 7.9 + i * .068
    if t0 < 10.4: d = abs(t0 - TT) * SP; put(noise(.06, 120, 1500) * env(.06, .004, 45), t0, .50 / (1 + (d / 4) ** 2), .3 if t0 < TT else -.4)
for car in range(5):  # wheels over the rail joint
    for w in (.6, 1.15, 3.35, 3.9):
        t0 = TT + ([0, 4.35, 6.3, 11.05, 15.8][car] + w) / SP; t = tt(.09); put(sweep(140 + 160 * np.exp(-t * 60)) * env(.09, .001, 45) + .5 * noise(.09, 1800, 6000) * env(.09, .001, 80), t0, .36, .1)
whistle(9.42, .95, .15, .80, 0.)
# the spin: a falling, fluttering whirr; the hat pops off with a slide whistle
t = tt(2.4); r = 24 * (1 - t / 2.4) ** 1.5 + 1; put(noise(2.4, 300, 2400) * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(r * .55) / SR)) * (1 - t / 2.4) ** .8, TT + .02, .30)
t = tt(.09); put(sweep(300 + 900 * (t / .09)) * np.sin(np.pi * t / .09), TT + .02, .32)
t = tt(.60); put(sweep(700 + 1500 * (t / .6) ** .8 + 22 * np.sin(t * 42)) * np.minimum(1, t / .03) * (1 - t / .6), TT + .05, .15)
t = tt(.75); put((sweep(np.full(len(t), 172.) * (1 + .20 * np.sin(t * 2 * np.pi * 13) * np.exp(-t * 4))) + .4 * sweep(np.full(len(t), 455.))) * np.exp(-t * 6), 11.86, .20, .3)
# leaves settling, then the hat coming home
put(noise(1.6, 2500, 8000) * np.exp(-tt(1.6) * 1.8), 11.0, .035)
t = tt(.52); put(sweep(1900 - 1250 * (t / .52) ** 1.2 + 16 * np.sin(t * 45)) * np.minimum(1, t / .05) * (.4 + .6 * t / .52), TH - .52, .10)
t = tt(.28); put(sweep(70 + 260 * np.exp(-t * 38)) * env(.28, .001, 15), TH, .72); put(noise(.12, 300, 2400) * env(.12, .002, 34), TH, .34); t = tt(.10); put(sweep(420 + 500 * t / .1) * np.sin(np.pi * t / .1), TH + .05, .12)
# a little open-air echo, then level
for d, g in [(.043, .12), (.097, .08), (.171, .05)]: k = int(d * SR); mix[k:] += mix[:-k, ::-1] * g
mix *= 10 ** (3 / 20); mix = np.tanh(mix * 1.1) / 1.1; mix *= (np.minimum(1, T / .08) * np.minimum(1, (D - T) / .25))[:, None]; mix *= .89 / max(.89, np.abs(mix).max())
w = wave.open('out/sound.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes()); w.close()
for a in range(15): s = mix[a * SR:(a + 1) * SR]; print(a, 'rms %.1f dB  peak %.2f' % (20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9), np.abs(s).max()))
