export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  const digitsOnly = phone.replace(/[^\d]/g, '');
  if (!digitsOnly) return '';
  // Use last 10 digits when >= 10 digits to match across country-code formats
  return digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;
}

export function normalizeNameToken(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function levenshteinDistance(a: string, b: string): number {
  const s1 = a.toLowerCase();
  const s2 = b.toLowerCase();
  const len1 = s1.length;
  const len2 = s2.length;
  if (len1 === 0) return len2;
  if (len2 === 0) return len1;

  const prev = Array.from({ length: len2 + 1 }, (_, i) => i);
  const curr = new Array<number>(len2 + 1);

  for (let i = 1; i <= len1; i++) {
    curr[0] = i;
    for (let j = 1; j <= len2; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= len2; j++) {
      prev[j] = curr[j];
    }
  }
  return prev[len2];
}

export function areNamesSimilar(
  firstA: string,
  lastA: string,
  firstB: string,
  lastB: string
): boolean {
  const fullA = normalizeNameToken(firstA, lastA);
  const fullB = normalizeNameToken(firstB, lastB);
  if (!fullA || !fullB) return false;
  if (fullA === fullB) return true;

  const maxLen = Math.max(fullA.length, fullB.length);
  if (maxLen < 4) return false;
  const dist = levenshteinDistance(fullA, fullB);
  return dist <= 2 || dist / maxLen <= 0.2;
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
