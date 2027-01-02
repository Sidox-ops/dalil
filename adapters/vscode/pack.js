// Stage only the trusted runtime and teaching references, outside the source tree.
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const pkg = require('./package.json')
const out = path.resolve(__dirname,'../../dist')
fs.mkdirSync(out,{recursive:true})
const staging = fs.mkdtempSync(path.join(out,'vsix-'))
try {
  for (const f of ['package.json',...pkg.files.filter(f=>!f.startsWith('core/'))])
    fs.copyFileSync(path.join(__dirname,f),path.join(staging,f))
  const src = path.resolve(__dirname,'../../dalil')
  for (const f of ['scripts','references/review.md','references/mentoring.md','references/backlog.md','references/roadmap.md'])
    fs.cpSync(path.join(src,f),path.join(staging,'core',f),{recursive:true,filter:p=>fs.lstatSync(p).isDirectory() || /\.(py|md)$/.test(p)})
  const archive=path.join(out,pkg.name+'-'+pkg.version+'.vsix')
  const cli=process.env.DALIL_VSCE_CLI
  const command=cli ? [path.resolve(cli)] : [process.env.npm_execpath,'exec','--yes','--','@vscode/vsce@4.1.1']
  if(!command[0]) throw Error('Run npm --prefix adapters/vscode run package')
  execFileSync(process.execPath,[...command,'package',
    '--no-dependencies','--out',archive],{cwd:staging,stdio:'inherit'})
} finally { fs.rmSync(staging,{recursive:true,force:true}) }
