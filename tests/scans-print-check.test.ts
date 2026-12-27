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

  // The critical edition prints a few avatar pages in its appendix.
  describe("with another edition for the same line", () => {
    it("fixes a swapped letter when the edition has the print's word", () => {
      const r = checkAgainstPrint("ਹਰਤ ਦੁਖ ਸਭ", "ਹਰਤ ਸੁਖ ਸਭ", known(), "ਹਰਤਿ ਸੁਖ ਸਭਿ");
      expect(r.words).toEqual([{ typed: "ਦੁਖ", print: "ਸੁਖ", kind: "fix", reason: "confirmed" }]);
      expect(r.text).toBe("ਹਰਤ ਸੁਖ ਸਭ");
    });

    it("holds a fix back when the edition has the typed word", () => {
      const r = checkAgainstPrint("ਪਦ ਤਾਨ ਸਭ", "ਪਦ ਤ੍ਰਾਨ ਸਭ", known("ਤ੍ਰਾਨ"), "ਪਦ ਤਾਨ ਸਭ");
      expect(r.words).toEqual([{ typed: "ਤਾਨ", print: "ਤ੍ਰਾਨ", kind: "suggest", reason: "contested" }]);
      expect(r.text).toBe("ਪਦ ਤਾਨ ਸਭ");
    });

    it("changes nothing when the edition has neither word", () => {
      const r = checkAgainstPrint("ਹਰਤ ਦੁਖ ਸਭ", "ਹਰਤ ਸੁਖ ਸਭ", known(), "ਹਰਤ ਮੁਖ ਸਭ");
      expect(r.words[0]).toMatchObject({ kind: "suggest", reason: "different-letter" });
    });
  });

  // OCR reads subscript va as subscript ra or ha, in every scan alike.
  describe("subscript va read as ra", () => {
    it("only suggests when the va spelling is a word too", () => {
      const r = checkAgainstPrint("ਦਾਦਸਿ ਬਰਖ ਕੋ", "ਦ੍ਰਾਦਸਿ ਬਰਖ ਕੋ", known("ਦ੍ਰਾਦਸਿ", "ਦ੍ਵਾਦਸਿ"));
      expect(r.words).toEqual([{ typed: "ਦਾਦਸਿ", print: "ਦ੍ਰਾਦਸਿ", kind: "suggest", reason: "unclear-subscript" }]);
    });

    it("does not take the other edition's word for it either", () => {
      const r = checkAgainstPrint("ਆਏ ਦੂਜਵਰ ਕਹ", "ਆਏ ਦ੍ਰਿਜਵਰ ਕਹ", known(), "ਆਏ ਦ੍ਰਿਜਵਰ ਕਹ");
      expect(r.words[0]).toMatchObject({ kind: "suggest" });
    });
  });

  it("does not call a swapped letter a lost one (ਯੁਧ/ਕੁਧ, ਸੌ/ਸਤ, ਰਾਉ/ਰਾਤ੍ਰਿ)", () => {
    for (const [t, p] of [["ਯੁਧ", "ਕੁਧ"], ["ਸੌ", "ਸਤ"], ["ਰਾਉ", "ਰਾਤ੍ਰਿ"]])
      expect(checkAgainstPrint(`ਹਰਿ ${t} ਕੀਨ`, `ਹਰਿ ${p} ਕੀਨ`, known(p)).words).toEqual([{ typed: t, print: p, kind: "suggest", reason: "different-letter" }]);
  });

  it("keeps the typed sihari when the OCR dropped it", () => {
    const r = checkAgainstPrint("ਬਰਨ ਕੀੜਤਿ ਅਤਿ", "ਬਰਨ ਕ੍ਰੀੜਤ ਅਤਿ", known("ਕ੍ਰੀੜਤ", "ਕ੍ਰੀੜਤਿ"));
    expect(r.text).toBe("ਬਰਨ ਕ੍ਰੀੜਤਿ ਅਤਿ");
  });

  it("does not let the edition confirm a word with fewer letters", () => {
    const r = checkAgainstPrint("ਬੈਠਾਰੇ ਬਰਨਹੁ ਰਤਨ", "ਬੈਠਾਰੇ ਬਰਹੁ ਰਤਨ", known(), "ਬੈਠਾਰੇ ਬਰਹੁ ਰਤਨ");
    expect(r.words[0]).toMatchObject({ kind: "suggest" });
  });

  it("ignores OCR noise: a stray margin letter, or a known word misread as no word", () => {
    expect(checkAgainstPrint("ਸਖੀ ਜਲ ਹਰਿ", "ਰ ਸਭੀ ਜਲ ਹਰਿ", known("ਸਖੀ", "ਸਭੀ")).words.map((w) => w.print)).toEqual(["ਸਭੀ"]);
    expect(checkAgainstPrint("ਪਰਮ ਮਧੁਰ ਬਚਨ", "ਪਰਮ ਮਪੁਰ ਬਚਨ", known("ਮਧੁਰ")).words).toEqual([]);
  });

  it("only suggests when the OCR may have dropped a subscript of its own (ਪਾਤ for ਪਾਤ੍ਰ, ਹੈ for ਹ੍ਵੈ)", () => {
    const r = checkAgainstPrint("ਪੁਸਪ ਪਾ ਸੁਭਗ", "ਪੁਸਪ ਪਾਤ ਸੁਭਗ", known("ਪਾਤ", "ਪਾਤ੍ਰ"));
    expect(r.words).toEqual([{ typed: "ਪਾ", print: "ਪਾਤ", kind: "suggest", reason: "unclear-subscript" }]);
    const c = checkAgainstPrint("ਮੁਦਿਤ ਭਏ ਜਾਦਵ", "ਮੁਦਿਤ ਹੈ ਜਾਦਵ", known("ਹੈ", "ਹ੍ਵੈ", "ਭਏ"), "ਮੁਦਿਤ ਹੈ ਜਾਦਵ");
    expect(c.words[0]).toMatchObject({ kind: "suggest" });
  });

  it("does not repeat a neighbour the print joins on (ਆਪ ਨੂੰ / ਆਪਹੂ)", () => {
    const r = checkAgainstPrint("ਸੰਤ ਆਪ ਨੂੰ ਲੀਏ", "ਸੰਤ ਆਪਹੂ ਲੀਏ", known("ਆਪਹੂ"), "ਸੰਤ ਆਪਹੂ ਲੀਏ");
    expect(r.text).not.toContain("ਆਪ ਆਪਹੂ");
  });

  // Wrong fixes found by checking a sample against the page images.
  describe("wrong fixes seen on the page images", () => {
    const kinds = (r: ReturnType<typeof checkAgainstPrint>) => r.words.map((w) => w.kind);

    it("counts ੜ as a letter (ਮੜ is not ਮਤ with a letter lost)", () => {
      expect(kinds(checkAgainstPrint("ਕ੍ਰਿਸਨ ਮੜ ਭਈ", "ਕ੍ਰਿਸਨ ਮਤ ਭਈ", known("ਮਤ")))).toEqual(["suggest"]);
    });

    it("does not let two scans outvote a typed word that is known (ਸਾਛੀ read as ਸਾਡੀ)", () => {
      expect(kinds(checkAgainstPrint("ਆਪ ਸਾਛੀ ਹੋਵੈ", "ਆਪ ਸਾਡੀ ਹੋਵੈ", known("ਸਾਛੀ", "ਸਾਡੀ"), "ਆਪ ਸਾਡੀ ਹੋਵੈ"))).toEqual(["suggest"]);
    });

    it("does not let the edition confirm a word unlike the typed one", () => {
      expect(kinds(checkAgainstPrint("ਹਰਿ ਮੱਤ ਕੀਨ", "ਹਰਿ ਹਾਭ ਕੀਨ", known(), "ਹਰਿ ਹਾਭ ਕੀਨ"))).toEqual(["suggest"]);
    });

    it("adds a sihari only to the letter that had it", () => {
      expect(checkAgainstPrint("ਸਖੀ ਕਿ ਦੇਸਾ", "ਸਖੀ ਕਿਹ ਦੇਸਾ", known("ਕਿਹ", "ਕਿਹਿ")).text).toBe("ਸਖੀ ਕਿਹ ਦੇਸਾ");
    });

    it("only suggests a full ਰ that may be a misread subscript (ਅਸ੍ਵ read as ਅਸਰ)", () => {
      expect(checkAgainstPrint("ਰਤਨ ਅਸ਼ ਭੂਖਨ", "ਰਤਨ ਅਸਰ ਭੂਖਨ", known("ਅਸਰ", "ਅਸ੍ਵ")).words[0]).toMatchObject({ kind: "suggest", reason: "unclear-subscript" });
    });

    it("spots joined words even when the neighbour was paired with something else", () => {
      const r = checkAgainstPrint("ਦੇਵਨ ਹੂੰ ਮਕੀਨ", "ਮਰ ਦੇਵਨਹੂੰ ਸਮ ਕੀਨ", known("ਦੇਵਨਹੂੰ"));
      expect(r.text).toBe("ਦੇਵਨ ਹੂੰ ਮਕੀਨ");
    });
  });
});
