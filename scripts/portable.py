"""构建不依赖服务器的单文件体验版。用法：python3 scripts/portable.py 输出.html"""
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(encoding='utf-8')
css=(root/'src/style.css').read_text(encoding='utf-8')
order=['data/mard.mjs','data/samples.mjs','src/core.mjs','src/workflow.mjs','src/app.mjs']
js='\n'.join('\n'.join(l for l in (root/f).read_text(encoding='utf-8').splitlines() if not l.startswith('import ')) for f in order)
if '</script' in js.lower() or '</style' in css.lower():
    raise ValueError('不支持直接嵌入含结束标签的源码')
html=html.replace('<link rel="stylesheet" href="./src/style.css">','<style>'+css+'</style>')
html=html.replace('<script type="module" src="./src/app.mjs"></script>','<script type="module">\n'+js+'\n</script>')
Path(sys.argv[1] if len(sys.argv)>1 else '像素豆工坊.html').write_text(html,encoding='utf-8')
