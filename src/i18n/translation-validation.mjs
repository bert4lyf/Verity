const forbiddenWords = /\b(certified|certificate)\b/i;

export function interpolationVariables(text) {
  return [...text.matchAll(/{{\s*([^{}]+?)\s*}}/g)]
    .map((match) => match[1].trim())
    .sort();
}

export function findTranslationIssues(english, translated) {
  const issues = [];
  if (translated !== translated.normalize('NFC')) {
    issues.push('not NFC-normalized');
  }
  if (forbiddenWords.test(translated)) {
    issues.push('contains forbidden English word');
  }
  if (
    JSON.stringify(interpolationVariables(english)) !==
    JSON.stringify(interpolationVariables(translated))
  ) {
    issues.push('interpolation variables do not match English');
  }
  return issues;
}
