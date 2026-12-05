// Preserve the original personal preview's server-configured integrations.
export function providerDefaults(env:Record<string,unknown>):Record<string,string|undefined> {
  return {...env} as Record<string,string|undefined>;
}
