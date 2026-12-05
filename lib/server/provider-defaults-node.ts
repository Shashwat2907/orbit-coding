// Independent accounts use their own sealed keys. A server model preference is
// shared configuration; personal GitHub/Google/AI tokens are not shared defaults.
export function providerDefaults(env:Record<string,unknown>):Record<string,string|undefined> {
  const allowed=['GEMINI_MODEL','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET'] as const;
  return Object.fromEntries(allowed.filter(name=>typeof env[name]==='string').map(name=>[name,env[name] as string]));
}
