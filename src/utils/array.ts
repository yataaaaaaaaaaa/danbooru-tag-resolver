export function uniqueStable(values: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      output.push(value);
    }
  }

  return output;
}

export function assertUniqueId(existingIds: string[], id: string, label: string): void {
  if (existingIds.includes(id)) {
    throw new Error(`${label} with id "${id}" already exists.`);
  }
}
