
export function calculateMatch(person, currentUser = {}) {
  const splitSkills = (value) =>
    String(value || '')
      .split(',')
      .map(skill => skill.trim().toLowerCase())
      .filter(Boolean);

  const theyCanTeach = splitSkills(person?.teach);
  const youWantToLearn = splitSkills(currentUser.learn);
  const youCanTeach = splitSkills(currentUser.teach);
  const theyWantToLearn = splitSkills(person?.learn);

  const matches = theyCanTeach.filter(
    skill => youWantToLearn.includes(skill)
  );

  const reverseMatches = theyWantToLearn.filter(
    skill => youCanTeach.includes(skill)
  );

  const total = new Set([
    ...youWantToLearn,
    ...theyWantToLearn
  ]).size;

  const score = total === 0
    ? 0
    : Math.round(
        ((matches.length + reverseMatches.length) / total) * 100
      );

  return {
    score: Math.min(score, 100),
    matches,
    reverseMatches
  };
}
