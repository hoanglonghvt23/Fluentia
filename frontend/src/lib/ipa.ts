// Đổi phiên âm ARPAbet (CMUdict, chuẩn Mỹ) sang IPA.
const MAP: Record<string, string> = {
  AA: "ɑ", AE: "æ", AH: "ʌ", AO: "ɔ", AW: "aʊ", AY: "aɪ", EH: "ɛ", ER: "ɝ", EY: "eɪ",
  IH: "ɪ", IY: "i", OW: "oʊ", OY: "ɔɪ", UH: "ʊ", UW: "u",
  B: "b", CH: "tʃ", D: "d", DH: "ð", F: "f", G: "ɡ", HH: "h", JH: "dʒ", K: "k", L: "l",
  M: "m", N: "n", NG: "ŋ", P: "p", R: "ɹ", S: "s", SH: "ʃ", T: "t", TH: "θ", V: "v",
  W: "w", Y: "j", Z: "z", ZH: "ʒ",
};

export function arpabetToIpa(arpa: string): string {
  return arpa
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => {
      const stress = p.match(/[012]$/)?.[0];
      const base = p.replace(/[012]$/, "");
      if (base === "AH" && stress === "0") return "ə"; // schwa khi không nhấn
      if (base === "ER" && stress === "0") return "ɚ";
      return (stress === "1" ? "ˈ" : "") + (MAP[base] ?? "");
    })
    .join("");
}
