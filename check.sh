# bash check.sh FILM.mp4  -> black or frozen frames, and any sudden one-frame brightness jump away from a cut
ffmpeg -nostats -hide_banner -i "$1" -vf "blackdetect=d=0.04,freezedetect=n=0.0005:d=0.3,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=/dev/stdout" -an -f null - 2>&1 | python3 -c "
import sys,re
L=sys.stdin.read(); y=[float(v) for v in re.findall(r'YAVG=([0-9.]+)',L)]
print(len(y),'frames, brightness',min(y),'-',max(y)); print('black:',L.count('black_start:'),' frozen:',L.count('freeze_start'))
print('one-frame jumps:',[i for i in range(1,len(y)-1) if (y[i]-y[i-1])*(y[i]-y[i+1])>0 and min(abs(y[i]-y[i-1]),abs(y[i]-y[i+1]))>4])"
