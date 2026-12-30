/*
 * Interface texts live in translations/*.json, one file per language, so that a translator needs no code editor.
 *   "Read more"                              plain text
 *   "{name} is down"                         text with a parameter
 *   { "one": "{count} role", "other": ... }  form chosen by the plural rules of the language for {count}
 * `compile` turns the last two into functions. Their types are generated from en.json into dist/messages.ts.
 */
export type Values = Record<string, string | number>;
export type Template = (values: Values) => string;

export interface PlaygroundText {
  name: string;
  summary: string;
  advantages: string[];
  disadvantages: string[];
  when: string;
  nodes: Record<string, { label: string; text: string }>;
  controls: Record<string, string>;
  metrics: Record<string, string>;
  log: Record<string, string | Template>;
}
export type Playground = Record<string, PlaygroundText>;

const PLACEHOLDER = /\{(\w+)\}/g;
type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export const parametersOf = (text: string) => [...new Set([...text.matchAll(PLACEHOLDER)].map((m) => m[1]!))].sort();

export const isPlural = (value: unknown): value is Forms =>
  typeof value === 'object' && value !== null && 'other' in value && Object.keys(value).every((k) => /^(zero|one|two|few|many|other)$/.test(k));

/** Replaces templates and plural forms anywhere in `messages` with functions. Everything else stays as it is. */
export function compile<T>(messages: unknown, locale: string): T {
  const plural = new Intl.PluralRules(locale);
  const number = new Intl.NumberFormat(locale, { useGrouping: false });
  const fill = (text: string, values: Values) =>
    text.replace(PLACEHOLDER, (placeholder, name: string) => {
      const value = values[name] ?? placeholder;
      return typeof value === 'number' ? number.format(value) : value;
    });
  const walk = (value: unknown): unknown => {
    if (typeof value === 'string') return parametersOf(value).length > 0 ? (values: Values) => fill(value, values) : value;
    if (Array.isArray(value)) return value.map(walk);
    if (isPlural(value)) return (values: Values) => fill(value[plural.select(Number(values.count))] ?? value.other, values);
    return Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, walk(v)]));
  };
  return walk(messages) as T;
}

/** Differences that would make one language show a key name, a raw placeholder or a wrong plural form. */
export function compareMessages(reference: unknown, other: unknown, locale: string, path = ''): string[] {
  const at = path || 'root';
  const parameters = (v: unknown) => (isPlural(v) ? parametersOf(Object.values(v).join()) : typeof v === 'string' ? parametersOf(v) : null);
  const [expected, actual] = [parameters(reference), parameters(other)];
  if (expected || actual) {
    if (!expected || !actual || isPlural(reference) !== isPlural(other)) return [`${at}: a different kind of message`];
    const problems = expected.join() === actual.join() ? [] : [`${at}: parameters {${actual.join()}} instead of {${expected.join()}}`];
    if (isPlural(other)) {
      const needed = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
      const missing = needed.filter((form) => !(form in other));
      if (missing.length > 0) problems.push(`${at}: missing plural forms ${missing.join()}`);
    }
    return problems;
  }
  const [a, b] = [reference as Record<string, unknown>, other as Record<string, unknown>];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) => {
    const child = path ? `${path}.${key}` : key;
    if (!(key in a)) return [`${child}: unknown key`];
    if (!(key in b)) return [`${child}: missing`];
    return compareMessages(a[key], b[key], locale, child);
  });
}

/** TypeScript type of the compiled messages. */
export function typeOf(value: unknown, indent = ''): string {
  const signature = (names: string[], plural: boolean) =>
    `(values: { ${names.map((n) => `${n}: ${plural && n === 'count' ? 'number' : 'string | number'}`).join('; ')} }) => string`;
  if (typeof value === 'string') return parametersOf(value).length > 0 ? signature(parametersOf(value), false) : 'string';
  if (Array.isArray(value)) return `${/^[a-z]+$/.test(typeOf(value[0])) ? typeOf(value[0]) : `(${typeOf(value[0], indent)})`}[]`;
  if (isPlural(value)) return signature(parametersOf(Object.values(value).join()), true);
  const inner = `${indent}  `;
  const lines = Object.entries(value as object).map(([k, v]) => `${inner}${/^\w+$/.test(k) ? k : `'${k}'`}: ${typeOf(v, inner)};`);
  return `{\n${lines.join('\n')}\n${indent}}`;
}
