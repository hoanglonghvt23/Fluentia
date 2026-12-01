// Chạy Whisper nhỏ ngay trong trình duyệt (Web Worker để không làm đơ giao diện).
import { pipeline } from "@huggingface/transformers";

let asr: Promise<(audio: Float32Array) => Promise<{ text: string } | { text: string }[]>> | null = null;

self.onmessage = async (e: MessageEvent<{ audio: Float32Array }>) => {
  try {
    asr ??= pipeline("automatic-speech-recognition", "Xenova/whisper-base.en", {
      dtype: "q8",
      progress_callback: (p: unknown) => self.postMessage({ type: "progress", p }),
    });
    const out = await (await asr)(e.data.audio);
    self.postMessage({ type: "done", text: (Array.isArray(out) ? out[0] : out).text as string });
  } catch (err) {
    asr = null;
    self.postMessage({ type: "error", message: String(err) });
  }
};
