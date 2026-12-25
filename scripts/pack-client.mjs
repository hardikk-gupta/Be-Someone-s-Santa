import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),web=path.join(root,'imported','website');
const esbuild=process.env.ESBUILD_MODULE?await import(pathToFileURL(process.env.ESBUILD_MODULE).href):await import('esbuild');
const build=esbuild.build??esbuild.default.build;
await build({entryPoints:[path.join(web,'js','main.js')],outfile:path.join(web,'js','app.bundle.js'),bundle:true,format:'esm',target:['es2022'],platform:'browser',minifyWhitespace:true,minifySyntax:true,legalComments:'eof',plugins:[{name:'local-three',setup(b){b.onResolve({filter:/^three$/},()=>({path:path.join(web,'vendor','three','three.module.min.js')}));b.onResolve({filter:/^three\/addons\//},a=>({path:path.join(web,'vendor','three','addons',a.path.slice('three/addons/'.length))}));}}]});console.log('Packed Santa browser modules into one ESM request.');
