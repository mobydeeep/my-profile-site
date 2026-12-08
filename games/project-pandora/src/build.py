import sys
src='./'
s=open(src+'shell.html').read()
import glob, os
# the screen code lives in ui/*.js: one scope split by topic, joined in name order (00-core opens it, 99-title closes it)
ui=''.join(open(f).read() for f in sorted(glob.glob(os.path.join(src,'ui','*.js'))))
for tag,f in [('/*LZ*/','lz.js'),('/*SIM*/','sim.js'),('/*PEOPLE*/','people.js'),('/*ARTPACK*/','artpack.js'),('/*ART*/','art.js'),('/*UI*/',None)]:
    code=(ui if f is None else open(src+f).read()).replace('</script','<\\/script')
    s=s.replace(tag,code)
out=sys.argv[1] if len(sys.argv)>1 else "../index.html"
open(out,'w').write(s); print(out, len(s))
# guard: every inline script must parse, and together they must not declare the same name twice
# (the page shares one global scope across its scripts, so a clash there blanks the whole game)
import re, subprocess, tempfile, shutil
if shutil.which('node'):
    scripts = re.findall(r'<script>([\s\S]*?)</script>', s)
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as t: t.write('\n;\n'.join(scripts)); tp = t.name
    r = subprocess.run(['node', '--check', tp], capture_output=True, text=True); os.unlink(tp)
    if r.returncode: print(r.stderr[-1500:]); sys.exit('build: the page scripts do not parse (see above)')
