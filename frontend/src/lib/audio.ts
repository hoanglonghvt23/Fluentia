export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Mỗi thẻ <audio> chỉ có một lượt phát hiện hành: lượt cũ không được phép dừng lượt mới.
const current = new WeakMap<HTMLAudioElement, number>();
let seq = 0;

// Phát đoạn [start, end] của một file âm thanh rồi dừng. Đặt cancel.v = true để hủy.
// Mốc giờ của câu (nhất là Whisper và câu nằm giữa cue) thường trễ vài phần mười giây nên mất chữ đầu.
// Khi phát: câu sau bắt đầu cách chỗ kết thúc của câu trước GAP giây (không chồng lên đuôi câu trước, nhưng
// lấy lại khoảng lặng ở đầu câu); câu đầu tiên lùi LEAD_IN giây. Kết thúc kéo dài thêm TAIL_OUT giây.
// Chỉ ảnh hưởng lúc phát, không đổi dữ liệu câu.
const GAP = 0.2;
const LEAD_IN = 0.25;
const TAIL_OUT = 0.05;

export function playStart<T extends { start: number; end: number }>(list: T[], sent: T): number {
  const i = list.indexOf(sent);
  if (i <= 0) return Math.max(0, sent.start - LEAD_IN);
  return Math.min(sent.start, list[i - 1].end + GAP); // chỉ dời sớm hơn, không bao giờ muộn hơn mốc gốc
}

export function playSegment(a: HTMLAudioElement, start: number, end: number, rate: number, cancel: { v: boolean }) {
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
