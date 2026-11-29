// Runs tsc over every TypeScript project of the repository.
// The Cocos client is checked only once the editor has generated its base tsconfig (cocos/temp/tsconfig.cocos.json).
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const projects = ['packages/shared', 'packages/server'];
if (existsSync('cocos/temp/tsconfig.cocos.json')) projects.push('cocos');
else if (existsSync('cocos')) console.log('typecheck: cocos skipped (open the project in Cocos Creator once to generate temp/tsconfig.cocos.json)');

for (const project of projects) {
  console.log(`typecheck: ${project}`);
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', project, '--noEmit'], { stdio: 'inherit' });
}
