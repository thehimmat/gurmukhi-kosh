import { describe, it, expect } from "vitest";
import { checkAgainstPrint } from "../pipeline/scans/print-check";

// Words the corrected part of the text (pages 1-818) uses.
const known = (...words: string[]) => new Set(words);

describe("checkAgainstPrint", () => {
  // Read by eye on the Budha Dal print, page 1028.
  it("restores letters the typed text lost, when the print's word is known", () => {
    const r = checkAgainstPrint("ਸੀ ਸੁਕਦੇਵ ਬਰਹੁ ਕ੍ਰਿਸ਼ਨ ਗਾਥ", "ਸ੍ਰੀ ਸੁਕਦੇਵ ਬਰਨਹੁ ਕ੍ਰਿਸਨ ਗਾਥ", known("ਸ੍ਰੀ", "ਬਰਨਹੁ"));
    expect(r.text).toBe("ਸ੍ਰੀ ਸੁਕਦੇਵ ਬਰਨਹੁ ਕ੍ਰਿਸ਼ਨ ਗਾਥ");
    expect(r.words).toEqual([
      { typed: "ਸੀ", print: "ਸ੍ਰੀ", kind: "fix", reason: "lost-letter" },
      { typed: "ਬਰਹੁ", print: "ਬਰਨਹੁ", kind: "fix", reason: "lost-letter" },
    ]);
  });

  it("restores a lost subscript ra (ਨਿਪ, ਤਾਨ)", () => {
    expect(checkAgainstPrint("ਪਾਵਤ ਭਏ ਨਿਪ ਪਦ", "ਪਾਵਤ ਭਏ ਨ੍ਰਿਪ ਪਦ", known("ਨ੍ਰਿਪ")).text).toBe("ਪਾਵਤ ਭਏ ਨ੍ਰਿਪ ਪਦ");
    expect(checkAgainstPrint("ਜਿਸ ਸੁਨਹਿ ਤਾਨ", "ਜਿਸ ਸੁਨਹਿ ਤ੍ਰਾਨ", known("ਤ੍ਰਾਨ")).text).toBe("ਜਿਸ ਸੁਨਹਿ ਤ੍ਰਾਨ");
  });

  it("only suggests a restored letter when the print's word is known nowhere else", () => {
    const r = checkAgainstPrint("ਬਿਦਰ ਮੈਯ ਸਉਨਕ", "ਬਿਦਰ ਮੈਤ੍ਰੇਯ ਸਉਨਕ", known());
    expect(r.text).toBe("ਬਿਦਰ ਮੈਯ ਸਉਨਕ");
    expect(r.words).toEqual([{ typed: "ਮੈਯ", print: "ਮੈਤ੍ਰੇਯ", kind: "suggest", reason: "unknown-word" }]);
  });

  it("replaces an impossible spelling with the print's word", () => {
    const r = checkAgainstPrint("ਹਰਿ ਿਟ ਲੋਚਨ", "ਹਰਿ ਦ੍ਰਿਗ ਲੋਚਨ", known("ਦ੍ਰਿਗ"));
    expect(r.words).toEqual([{ typed: "ਿਟ", print: "ਦ੍ਰਿਗ", kind: "fix", reason: "malformed" }]);
  });

  it("only suggests swapping one letter for another: either side could be the error", () => {
    const r = checkAgainstPrint("ਹਰਤ ਦੁਖ ਸਭ", "ਹਰਤ ਸੁਖ ਸਭ", known("ਸੁਖ", "ਦੁਖ"));
    expect(r.text).toBe("ਹਰਤ ਦੁਖ ਸਭ");
    expect(r.words).toEqual([{ typed: "ਦੁਖ", print: "ਸੁਖ", kind: "suggest", reason: "different-letter" }]);
  });

  it("keeps what the OCR loses: nasals, subscripts, vowels", () => {
    const r = checkAgainstPrint("ਮਹਾਂ ਪ੍ਰਸਾਦਿ ਹ੍ਵੈ ਹੋਤ", "ਮਹਾ ਪ੍ਸਾਦਿ ਹੈ ਹੋਤ", known("ਮਹਾ"));
    expect(r.text).toBe("ਮਹਾਂ ਪ੍ਰਸਾਦਿ ਹ੍ਵੈ ਹੋਤ");
    expect(r.words).toEqual([]);
  });

  it("ignores word division (ਸਾਰੰਗ ਪਾਨ / ਸਾਰੰਗਪਾਨ)", () => {
    expect(checkAgainstPrint("ਸੁਜਸ ਮਹਾਤਮ ਸਾਰੰਗ ਪਾਨ", "ਸੁਜਸ ਮਹਾਤਮ ਸਾਰੰਗਪਾਨ", known("ਸਾਰੰਗਪਾਨ")).words).toEqual([]);
    expect(checkAgainstPrint("ਰੰਗਭੂਮਿ ਮਹਿ", "ਰੰਗ ਭੂਮਿ ਮਹਿ", known("ਰੰਗ", "ਭੂਮਿ")).words).toEqual([]);
  });

  it("never drops two or more consonants, whatever the print seems to say", () => {
    const r = checkAgainstPrint("ਸ੍ਰੀ ਜਗਮੋਹਨ ਰਾਇ", "ਸ੍ਰੀ ਜਗ ਰਾਇ", known("ਜਗ"));
    expect(r.text).toBe("ਸ੍ਰੀ ਜਗਮੋਹਨ ਰਾਇ");
    expect(r.words.every((w) => w.kind === "suggest")).toBe(true);
  });

  it("treats edition spelling as spelling (ਮਾਇਆ/ਮਾਯਾ, ਛਤਰ/ਛਤ੍ਰ, ਬਿਸ਼ਨੁ/ਵਿਸਨ)", () => {
    expect(checkAgainstPrint("ਮਾਇਆ ਛਤਰ ਬਿਸ਼ਨੁ", "ਮਾਯਾ ਛਤ੍ਰ ਵਿਸਨ", known("ਮਾਯਾ", "ਛਤ੍ਰ", "ਵਿਸਨ")).words).toEqual([]);
  });

  it("only suggests a word the typed text lacks altogether", () => {
    const r = checkAgainstPrint("ਬਖਤਰ ਸਾਜੈ ਅਤਿ", "ਬਖਤਰ ਤਨ ਸਾਜੈ ਅਤਿ", known("ਤਨ"));
    expect(r.text).toBe("ਬਖਤਰ ਸਾਜੈ ਅਤਿ");
    expect(r.words).toEqual([{ typed: "", print: "ਤਨ", kind: "suggest", reason: "missing-word" }]);
  });

  it("says when no print line was found, and leaves the text alone", () => {
    expect(checkAgainstPrint("ਹਰਿ ਹਰਿ", null, known())).toEqual({ verdict: "no-print", text: "ਹਰਿ ਹਰਿ", words: [] });
  });
});
