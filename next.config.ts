import type {NextConfig} from 'next';
import path from 'node:path';
const nextConfig:NextConfig={
  distDir:'.next-standalone',
  outputFileTracingRoot:path.resolve('.'),
  webpack(config,{webpack}){
    // Next's TypeScript path resolver can resolve @/ before Webpack aliases.
    // Match both unresolved and resolved requests at the module boundary.
    for(const name of ['runtime','identity','initial-workspace','storage-services','learning-reads','editor-evidence','provider-defaults','sheet-context'])config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(new RegExp(`(?:^|/)lib/server/${name}(?:\\.ts)?$`),path.resolve(`lib/server/${name}-node.ts`)),
    );
    return config;
  },
};
export default nextConfig;
