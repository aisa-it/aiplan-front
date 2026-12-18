const VERSION_PATTERN = /^v?(\d+(?:\.\d+)*)(?:-([\da-z-]+(?:\.[\da-z-]+)*))?(?:\+[\da-z.-]+)?$/i;
const NUMERIC_IDENTIFIER = /^\d+$/;

export function isNewerVersion(version: string, previous: string | null): boolean {
  if (!version || version === previous) return false;
  if (!previous) return true;

  const next = VERSION_PATTERN.exec(version);
  const current = VERSION_PATTERN.exec(previous);
  if (!next || !current) return false;

  const nextNumbers = next[1].split('.').map(Number);
  const currentNumbers = current[1].split('.').map(Number);
  for (let i = 0; i < Math.max(nextNumbers.length, currentNumbers.length); i++) {
    const difference = (nextNumbers[i] ?? 0) - (currentNumbers[i] ?? 0);
    if (difference) return difference > 0;
  }

  const nextPrerelease = next[2];
  const currentPrerelease = current[2];
  if (!nextPrerelease || !currentPrerelease) return !nextPrerelease && !!currentPrerelease;

  const nextParts = nextPrerelease.split('.');
  const currentParts = currentPrerelease.split('.');
  for (let i = 0; i < Math.min(nextParts.length, currentParts.length); i++) {
    const newPart = nextParts[i];
    const oldPart = currentParts[i];
    if (newPart === oldPart) continue;

    const newNumeric = NUMERIC_IDENTIFIER.test(newPart);
    const oldNumeric = NUMERIC_IDENTIFIER.test(oldPart);
    if (newNumeric !== oldNumeric) return oldNumeric;
    if (!newNumeric) return newPart > oldPart;

    const difference = Number(newPart) - Number(oldPart);
    if (difference) return difference > 0;
  }

  return nextParts.length > currentParts.length;
}
