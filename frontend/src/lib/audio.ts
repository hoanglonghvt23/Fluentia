export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Mỗi thẻ <audio> chỉ có một lượt phát hiện hành: lượt cũ không được phép dừng lượt mới.
const current = new WeakMap<HTMLAudioElement, number>();
let seq = 0;

// Phát đoạn [start, end] của một file âm thanh rồi dừng. Đặt cancel.v = true để hủy.
// Mốc giờ của câu (nhất là Whisper và câu nằm giữa cue) thường trễ vài phần mười giây nên mất chữ đầu: lùi điểm bắt đầu
// và kéo dài điểm kết thúc một chút (0,05 giây) khi phát. Chỉ ảnh hưởng lúc phát, không đổi dữ liệu câu.
const LEAD_IN = 0.25;
const TAIL_OUT = 0.05;

export function playSegment(a: HTMLAudioElement, start: number, end: number, rate: number, cancel: { v: boolean }) {
  start = Math.max(0, start - LEAD_IN);
  end += TAIL_OUT;
  const id = ++seq;
  current.set(a, id);
  const stale = () => current.get(a) !== id;

  return new Promise<void>((resolve) => {
    const begin = () => {
      if (stale() || cancel.v) return resolve();
      a.currentTime = start;
      a.playbackRate = rate;
      const timer = setInterval(() => {
        if (stale()) { clearInterval(timer); return resolve(); } // lượt mới đã tiếp quản, không được pause
        if (cancel.v || a.currentTime >= end || a.ended) {
          clearInterval(timer);
          a.pause();
          resolve();
        }
      }, 40);
      // Phát sau khi nhảy xong, tránh phát từ vị trí cũ khi trình duyệt chưa kịp nhảy.
      const go = () => {
        if (stale() || cancel.v) return;
        a.play().catch(() => { clearInterval(timer); resolve(); }); // bị lượt khác chen ngang hoặc trình duyệt chặn
      };
      if (a.seeking) {
        a.addEventListener("seeked", go, { once: true });
        setTimeout(() => { a.removeEventListener("seeked", go); go(); }, 1500);
      } else go();
    };
    // Chưa tải xong thông tin file thì đặt currentTime sẽ bị bỏ qua: đợi tải rồi mới phát.
    if (a.readyState >= 1) begin();
    else {
      a.addEventListener("loadedmetadata", begin, { once: true });
      if (a.networkState === a.NETWORK_EMPTY || a.networkState === a.NETWORK_NO_SOURCE) a.load();
    }
  });
}
