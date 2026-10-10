import type { Problem } from './types';

export function personalDifficulty(problem: Problem) {
  return problem.personalDifficulty ?? problem.difficulty ?? 'Unrated';
}

export function updatePersonalDifficulty(problem: Problem, label: string, expected: string, now = new Date().toISOString()) {
  const current = personalDifficulty(problem);
  if (current !== expected) throw new Error('Your difficulty changed on another device. Refresh before changing it.');
  if (!label.trim() || label.trim().length > 40) throw new Error('Choose a difficulty label between 1 and 40 characters.');
  if (current === label.trim()) return;
  problem.difficultyHistory = [...(problem.difficultyHistory || []), { from: current, to: label.trim(), at: now }];
  problem.personalDifficulty = label.trim();
}
