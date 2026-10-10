export type CommandMode = 'find' | 'ask' | 'do';

// This routing is deterministic and editable. It never calls a model while typing.
export function commandIntent(text: string): CommandMode {
  const value = text.trim();
  if (/^\/(find|ask|do)\b/i.test(value)) return value.match(/^\/(find|ask|do)/i)![1].toLowerCase() as CommandMode;
  if (/^(schedule|reschedule|move|plan|change|set|add)\s+(my\s+)?(revision|task|session|availability|study|reminder|block|tomorrow|today|problem)\b/i.test(value)) return 'do';
  if (/^(why|how|what|when|can|could|should|explain|help|debug|review|compare)\b/i.test(value) || /\?\s*$/.test(value)) return 'ask';
  return 'find';
}

export function commandText(text: string) {
  return text.replace(/^\/(find|ask|do)\b\s*/i, '').trim();
}

// Search wins for exact saved titles/identifiers. An unavailable index must not
// be mistaken for an empty database. Routing never sends a model request.
export function resolveCommand(text:string,hasExactMatch:boolean,matches:number,searchState:'pending'|'ready'|'failed'):CommandMode{
 const intent=commandIntent(text);
 if(!text.trim())return 'find';
 if(/^\/(ask|do)\b/i.test(text.trim()))return intent;
 if(hasExactMatch||/^\/find\b/i.test(text.trim()))return 'find';
 if(intent!=='find')return intent;
 return searchState==='ready'&&matches===0?'ask':'find';
}
