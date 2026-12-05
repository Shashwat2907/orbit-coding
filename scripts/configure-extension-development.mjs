import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {developmentConfig, validateDevelopmentTarget} from './extension-development.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.argv[2]) throw new Error('Provide the absolute path of your existing loaded Orbit extension folder.');
const directory = validateDevelopmentTarget(process.argv[2], resolve(root, 'extension'));
writeFileSync(resolve(root, developmentConfig), JSON.stringify({schema:1, directory}, null, 2) + '\n', {mode:0o600});
console.log('Local extension folder configured. Builds will update the existing installation without changing its path.');
