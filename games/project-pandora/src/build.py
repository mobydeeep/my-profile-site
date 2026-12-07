import sys
src='./'
s=open(src+'shell.html').read()
for tag,f in [('/*LZ*/','lz.js'),('/*SIM*/','sim.js'),('/*PEOPLE*/','people.js'),('/*ARTPACK*/','artpack.js'),('/*ART*/','art.js'),('/*UI*/','ui.js')]:
    code=open(src+f).read().replace('</script','<\\/script')
    s=s.replace(tag,code)
out=sys.argv[1] if len(sys.argv)>1 else "../index.html"
open(out,'w').write(s); print(out, len(s))
