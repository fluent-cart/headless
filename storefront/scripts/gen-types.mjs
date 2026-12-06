// Generates src/schema.ts from openapi.yaml. Running it twice gives no diff.
// `--check` writes nothing and exits 1 when src/schema.ts is out of date.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import openapiTS, {astToString} from 'openapi-typescript';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const target = path.join(root, 'src', 'schema.ts');
const ast = await openapiTS(new URL('../openapi.yaml', import.meta.url));
const header = '// Generated from openapi.yaml by `npm run gen-types`. Do not edit.\n\n';
const generated = header + astToString(ast);

if (process.argv.includes('--check')) {
  if (fs.readFileSync(target, 'utf8') !== generated) {
    process.stderr.write('src/schema.ts does not match openapi.yaml. Run `npm run gen-types -w storefront` and commit the result.\n');
    process.exit(1);
  }
} else {
  fs.writeFileSync(target, generated);
}
