import { compare, type DiffToken } from "./diff.ts";
import { arpabetToIpa } from "./ipa.ts";

let worker: Worker | null = null;

// Giải mã bản ghi (webm/mp4/ogg) thành PCM 16 kHz mono mà Whisper cần.
async function decode(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    return buf.getChannelData(0);
  } finally {
    void ctx.close();
  }
}

export function transcribe(blob: Blob, onLoading?: (pct: number) => void): Promise<string> {
  return decode(blob).then(
    (audio) =>
      new Promise<string>((resolve, reject) => {
        worker ??= new Worker(new URL("./whisper.worker.ts", import.meta.url), { type: "module" });
        const w = worker;
        w.onmessage = (e) => {
          const d = e.data;
          if (d.type === "progress") { if (d.p?.status === "progress") onLoading?.(Math.round(d.p.progress)); }
          else if (d.type === "done") resolve(d.text);
          else if (d.type === "error") reject(new Error(d.message));
        };
        w.postMessage({ audio });
      }),
  );
}

export type Checked = { score: number; heard: string; tokens: (DiffToken & { ipa?: string })[] };

export async function check(reference: string, blob: Blob, onLoading?: (pct: number) => void): Promise<Checked> {
  const heard = (await transcribe(blob, onLoading)).trim();
  const { score, tokens } = compare(reference, heard);
  const needIpa = tokens.some((t) => t.status === "missing");
  const dict = needIpa ? (await import("cmu-pronouncing-dictionary")).dictionary : {};
  return {
    score,
    heard,
    tokens: tokens.map((t) => (t.status === "missing" && dict[t.word] ? { ...t, ipa: arpabetToIpa(dict[t.word]) } : t)),
  };
}
