// Only the personal preview bundles this asset. Raw import typing lets the
// independent build type-check the legacy source without possessing this file.
import text from '@/data/seed.json?raw';
import type {Task,Problem,Check} from '../domain/types';
const seed=JSON.parse(text) as {importedAt:string;tasks:Task[];problems:Problem[];checks:Check[]};
export default seed;
