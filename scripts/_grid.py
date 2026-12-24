import subprocess,sys
d=sys.argv[1]; n=sys.argv[2:]; i=[x for k in n for x in('-i',f'shots/{d}/{k}.jpg')]; c=3; R=-(-len(n)//c)
while len(n)<R*c: n.append(n[-1]); i+=['-i',f'shots/{d}/{n[-1]}.jpg']
f=''.join(''.join(f'[{c*r+k}]' for k in range(c))+f'hstack={c}[r{r}];' for r in range(R))+(''.join(f'[r{r}]' for r in range(R))+f'vstack={R},scale=2000:-1' if R>1 else '[r0]scale=2000:-1')
subprocess.run(['ffmpeg','-y','-loglevel','error',*i,'-filter_complex',f,'shots/w.jpg'],check=True)
