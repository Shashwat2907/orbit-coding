export const revisionMethods=['explain','trace','complexity'] as const;
export type RevisionMethod=(typeof revisionMethods)[number];

export const revisionExercises:Record<RevisionMethod,{title:string;prompt:string;check:string}>={
 explain:{
  title:'Explain the approach',
  prompt:'From memory, describe the approach in a few sentences. What does the algorithm keep track of, and why does each step bring it closer to the answer?',
  check:'Check that you can explain why the approach works. Naming a pattern or listing steps is only the starting point.',
 },
 trace:{
  title:'Trace a small example',
  prompt:'Pick a tiny input for this problem. Walk through the approach by hand, then change one part of the input to expose a boundary case.',
  check:'Check the expected output, the intermediate state, and the step that handles the boundary case.',
 },
 complexity:{
  title:'Reason about efficiency',
  prompt:'Describe the main operation in your approach. How often can it happen as the input grows? What extra space does the approach need?',
  check:'Check that you can justify the time and space bounds using the work the algorithm actually does.',
 },
};
