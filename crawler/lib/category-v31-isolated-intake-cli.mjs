import { readFileSync } from 'node:fs';
import { auditObservedIntake, checkCollectionSidecars } from './category-v31-isolated-intake.mjs';
try{
 const [newPath,oldPath,coveragePath,unresolvedPath]=process.argv.slice(2);
 const load=p=>JSON.parse(readFileSync(p,'utf8'));
 const report=auditObservedIntake(load(newPath),load(oldPath));
 if(coveragePath||unresolvedPath)report.collection=checkCollectionSidecars(report,load(coveragePath),load(unresolvedPath));
 console.log(JSON.stringify(report,null,2));
}catch{
 console.error('Input structure, identity or validation audit failed; no private rows emitted.');
 process.exitCode=1;
}
