'use strict';
const {execFileSync}=require('node:child_process');
const tests=['combo','expedition','finish','line','local-music','mini-media','skills','start'];
for(const name of tests){
 execFileSync(process.execPath,['verify-'+name+'.cjs'],{cwd:__dirname,stdio:'inherit'});
}
console.log('Passed '+tests.length+' test suites.');
