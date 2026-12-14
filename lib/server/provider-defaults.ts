// Preserve the original personal preview's server-configured integrations.
export function providerDefaults(env:Record<string,unknown>):Record<string,string|undefined> {
  const result={...env} as Record<string,string|undefined>;
  delete result.GEMINI_API_KEY;
  return result;
}
