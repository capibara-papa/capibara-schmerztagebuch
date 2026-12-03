// flaechen-speicher.ts – merkt sich die berechneten Flächen je Ansicht (einmal pro Sitzung rechnen, dann sofort da).
const speicher = new Map<string, Record<string, string>>();
export const gemerkteFormen = (id: string): Record<string, string> | null => speicher.get(id) ?? null;
export const formenMerken = (id: string, formen: Record<string, string>): void => { speicher.set(id, formen); };
