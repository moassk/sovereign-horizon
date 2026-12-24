/**
 * Signed numbers and percentages inside Arabic text. Without isolation the bidi
 * algorithm moves the sign and % to the wrong side ("1.4+%"), so each such number
 * is wrapped in LRI … PDI and read left to right.
 */
import { Children, type ReactNode } from 'react';

export const LRI = '\u2066';
export const PDI = '\u2069';

// A sign glued to a letter or digit is a name or range (F-16, 2000-2040), not a sign.
const NUMBER = /(?<![A-Za-z0-9.,])[≥≤<>~≈]?[+\-−±]?\$?\d+(?:[.,]\d+)*(?:%|[BKM](?![A-Za-z]))?\+?/g;

export function isolateNumbers(text: string): string {
  // Parts already isolated are passed through untouched.
  return text
    .split(/(\u2066[^\u2069]*\u2069)/)
    .map((part) =>
      part.startsWith(LRI) ? part : part.replace(NUMBER, (n) => (/[+\-−±%$]/.test(n) ? `${LRI}${n}${PDI}` : n)),
    )
    .join('');
}

/** Same for JSX content: neighbouring text and numbers are joined first, elements are left alone. */
export function Bidi({ children }: { children?: ReactNode }) {
  const out: ReactNode[] = [];
  let text = '';
  const flush = () => {
    if (text) out.push(isolateNumbers(text));
    text = '';
  };
  for (const child of Children.toArray(children)) {
    if (typeof child === 'string' || typeof child === 'number') text += child;
    else {
      flush();
      out.push(child);
    }
  }
  flush();
  return <>{out}</>;
}
