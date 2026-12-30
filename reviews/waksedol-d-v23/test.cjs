'use strict';
const {execFileSync}=require('node:child_process');
for (const part of ['finish','line','scene','combo','expedition','start','physics']) {
  execFileSync(process.execPath,['verify-'+part+'.cjs'],{cwd:__dirname,stdio:'inherit'});
}
