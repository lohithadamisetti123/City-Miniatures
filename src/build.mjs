// Rebuild: npm install, then npm run build. Set DEPS to use a node_modules folder kept somewhere else.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'), deps=process.env.DEPS||path.join(root,'node_modules');
const { buildSync }=createRequire(path.join(deps,'x.js'))('esbuild');
buildSync({ entryPoints:[path.join(root,'src/main.js')], bundle:true, minify:true, format:'iife', target:'es2020', nodePaths:[deps], outfile:path.join(root,'assets/app.js'), legalComments:'eof' });
const woff=f=>fs.readFileSync(path.join(deps,f)).toString('base64');
fs.writeFileSync(path.join(root,'index.html'),fs.readFileSync(path.join(root,'src/page.html'),'utf8')
  .replace('%FONT%',woff('@fontsource-variable/jost/files/jost-latin-wght-normal.woff2')).replace('%DISPLAY%',woff('@fontsource/gloock/files/gloock-latin-400-normal.woff2')));
