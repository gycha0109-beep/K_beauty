import {readFileSync} from 'node:fs';
import {verifyBatch} from './category-validation-v2.mjs';
try {
  console.log(JSON.stringify(verifyBatch(JSON.parse(readFileSync(0,'utf8'))),null,2));
} catch {
  console.error('Invalid input: expected category-validation-v2 JSON. No records were emitted.');
  process.exitCode=1;
}