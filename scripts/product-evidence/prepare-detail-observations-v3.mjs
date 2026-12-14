import {readFileSync} from "node:fs";
import {prepareDetailBatch,buildDetailImportSql} from "../../crawler/lib/detail-v3-intake.mjs";
const args=process.argv.slice(2);
if(!args[0]||args.some((a,i)=>i>0&&a!=="--sql"))throw Error("Usage: node scripts/product-evidence/prepare-detail-observations-v3.mjs <private-json> [--sql]");
const rows=prepareDetailBatch(JSON.parse(readFileSync(args[0],"utf8")));
if(args.includes("--sql"))process.stdout.write(buildDetailImportSql(rows));
else console.log(JSON.stringify({validated:rows.length,apply:false,existingCatalogApprovalRequired:true}));
