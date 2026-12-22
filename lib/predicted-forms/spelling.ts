// Matching a predicted spelling to the corpus's. SLS spelling and the corpus differ in
// predictable ways: ਨ੍ਹ is written ਨ (SLS ਹੋਵਨ੍ਹਿ, corpus ਹੋਵਨਿ), and the nasal of an ending is often
// written, often not (ਹੋਵਾ / ਹੋਵਾਂ). ਣ and ਨ stay distinct in the key: folding them joined ਮਨ
// with ਮਣ 'weight', and ਮੰਨ 'believe' (a tippi on the stem) is kept apart from ਮਨ too.

export function matchKey(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[਼ੱਃ]/g, "")
    .replace(/[ਂਁ]/g, "")
    .replace(/([ਾਿੀੁੂੇੈੋੌ])ੰ/g, "$1")
    .replace(/ੰ$/, "")
    .replace(/ਨ੍ਹ/g, "ਨ");
}

/** Spellings to look up in `words`: the form, its variants, ਨ੍ਹ as ਨ, and the final nasal signs. */
export function surfaceVariants(form: string, variants: string[]): string[] {
  const out = new Set<string>();
  for (const base of [form, ...variants]) {
    for (const s of [base, base.replace(/ਨ੍ਹ/g, "ਨ")]) {
      out.add(s);
      const last = s[s.length - 1];
      if ("ਾੀੂੇੈੋ".includes(last)) out.add(s + "ਂ");
      if ("ਿੁ".includes(last)) { out.add(s + "ੰ"); out.add(s + "ਂ"); }
    }
  }
  return [...out];
}
