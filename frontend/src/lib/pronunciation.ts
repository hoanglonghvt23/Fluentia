import { compare } from "./diff.ts";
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

export type Cell = { word: string; ipa?: string };
// Một cột: ok = đọc đúng; ngược lại heard (trên) là chữ máy nghe được, ref (dưới) là chữ đúng.
export type Column = { ok: boolean; ref?: Cell; heard?: Cell };
export type Checked = { score: number; heard: string; columns: Column[] };

export async function check(reference: string, blob: Blob, onLoading?: (pct: number) => void): Promise<Checked> {
  const heard = (await transcribe(blob, onLoading)).trim();
  const { score, tokens } = compare(reference, heard);
  const { dictionary } = await import("cmu-pronouncing-dictionary");
  const cell = (word: string): Cell => ({ word, ipa: dictionary[word] ? arpabetToIpa(dictionary[word]) : undefined });

  const columns: Column[] = [];
  let missing: string[] = [];
  let extra: string[] = [];
  // Từ thiếu và từ thừa nằm liền nhau là một chỗ đọc sai: ghép từng cặp.
  const flush = () => {
    for (let k = 0; k < Math.max(missing.length, extra.length); k++)
      columns.push({ ok: false, ref: missing[k] ? cell(missing[k]) : undefined, heard: extra[k] ? cell(extra[k]) : undefined });
    missing = [];
    extra = [];
  };
  for (const t of tokens) {
    if (t.status === "ok") { flush(); columns.push({ ok: true, ref: cell(t.word) }); }
    else if (t.status === "missing") missing.push(t.word);
    else extra.push(t.word);
  }
  flush();
  return { score, heard, columns };
}
