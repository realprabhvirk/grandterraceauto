import sys,glob
from PIL import Image
fs=sorted(sum([glob.glob(f'shots/crew/film/{k}-*.jpg') for k in sys.argv[2:]],[])); n=len(fs); c=5; w=380; h=214; r=(n+c-1)//c; W=Image.new('RGB',(c*w,r*h))
for i,f in enumerate(fs): W.paste(Image.open(f).resize((w,h)),(w*(i%c),h*(i//c)))
W.save(sys.argv[1],quality=84); print(n)
