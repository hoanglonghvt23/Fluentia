"""Xử lý media: tách âm thanh (ffmpeg), tải YouTube (yt-dlp), nhận dạng giọng nói (Whisper)."""
import os
import subprocess
from pathlib import Path

WHISPER_MODEL = "small"  # đã chốt: small chạy bằng CPU
_model = None


def extract_audio(src: Path, out: Path) -> float:
    """Tách âm thanh thành mp3 mono 64 kbps (nhẹ, đủ cho giọng nói). Trả về thời lượng (giây)."""
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(src), "-vn", "-ac", "1",
         # Nếu âm thanh bắt đầu trễ so với hình thì chèn im lặng ở đầu, để mốc giờ trong file mp3 khớp mốc giờ phụ đề.
         "-af", "aresample=async=1:first_pts=0", "-b:a", "64k", str(out)],
        check=True, capture_output=True,
    )
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)],
        check=True, capture_output=True, text=True,
    )
    return float(probe.stdout.strip())


def words_to_cues(words, max_words: int = 14, max_gap: float = 0.5) -> list[dict]:
    """Gom từng từ (có mốc giờ riêng) thành đoạn ngắn: hết câu, nghỉ lâu, hoặc đủ số từ thì ngắt.

    Mốc giờ theo từ chính xác hơn nhiều so với mốc giờ của cả đoạn Whisper (đoạn có thể dài 30-50 giây).
    """
    cues: list[dict] = []
    cur: list = []

    def flush():
        if cur:
            text = "".join(w.word for w in cur).strip()
            if text:
                cues.append({"start": cur[0].start, "end": cur[-1].end, "text": text})
            cur.clear()

    for w in words:
        if cur and (w.start - cur[-1].end > max_gap or len(cur) >= max_words):
            flush()
        cur.append(w)
        if w.word.strip().endswith((".", "!", "?", "…")):
            flush()
    flush()
    return cues


GAP_SECONDS = 4.0  # khoảng trống từ mức này trở lên mới cần vá bằng lượt phụ


def _gap_edges(words: list) -> list:
    """Các khoảng giữa từ (kể cả từ đầu bài tính từ giây 0): [(điểm bắt đầu hoặc None, điểm kết thúc)]."""
    return [(None, words[0].start)] + [(a.end, b.start) for a, b in zip(words, words[1:])]


def has_gap(main: list, min_gap: float = GAP_SECONDS) -> bool:
    """Lượt chính có khoảng trống đủ dài để cần lượt phụ không? Không có thì lượt phụ chắc chắn không thêm từ nào."""
    if not main:
        return True
    return any(hi - (lo if lo is not None else 0.0) >= min_gap for lo, hi in _gap_edges(main))


def fill_gaps(main: list, fill: list, min_gap: float = GAP_SECONDS) -> list:
    """Vá lượt nhận dạng chính bằng từ của lượt phụ, chỉ ở những khoảng trống dài (>= min_gap giây).

    Lượt chính hay bỏ sót đoạn đầu có nhạc nền; lượt phụ (VAD nhẹ) nghe được nhưng kém chính xác ở chỗ khác,
    nên chỉ lấy từ của nó ở nơi lượt chính không có gì.
    """
    if not main:
        return list(fill)
    out = list(main)
    for lo, hi in _gap_edges(main):
        if hi - (lo if lo is not None else 0.0) >= min_gap:
            lo = 0.0 if lo is None else lo
            out += [w for w in fill if w.start >= lo - 0.1 and w.end <= hi + 0.1]
    return sorted(out, key=lambda w: w.start)


EXTRA_WORDS = 40  # nghe dư một chút so với giới hạn, để câu cuối chắc chắn trọn vẹn
EXTRA_SENTENCES = 3


def enough(words: list, max_sentences: int | None, max_words: int | None) -> bool:
    """Đã đủ chữ cho giới hạn của bài chưa? Web giữ các câu đầu đến khi chạm một trong hai giới hạn.

    Đếm câu thấp hơn hoặc bằng cách tách ở web (frontend/src/lib/segment.ts): câu dưới 30 ký tự coi như bị gộp với câu
    sau, đoạn không dấu câu dài 300 ký tự coi như một câu. Giới hạn trống (None) thì không bao giờ dừng vì nó.
    """
    if max_words and len("".join(w.word for w in words).split()) >= max_words + EXTRA_WORDS:
        return True
    if not max_sentences:
        return False
    count = size = 0
    for w in words:
        size += len(w.word)
        if size >= 300 or (size >= 30 and w.word.strip().endswith((".", "!", "?", "…"))):
            count += 1
            size = 0
    return count >= max_sentences + EXTRA_SENTENCES


def _run(audio: Path, stop, **options) -> list:
    """Một lượt Whisper, trả về danh sách từ có mốc giờ. Bỏ đoạn mà Whisper tự chấm là nhiễu (hay ra chữ 'You').

    Whisper nhận dạng dần từng đoạn khi được duyệt tới, nên ngừng duyệt (`stop(words)` đúng) là ngừng tính toán.
    """
    segments, _ = _model.transcribe(
        str(audio), language="en", word_timestamps=True, condition_on_previous_text=False,
        beam_size=1,  # giải mã tham lam: nhanh hơn khoảng một nửa so với mặc định (5), chỉ kém chính xác chút ít
        **options,
    )
    words: list = []
    for s in segments:
        if s.no_speech_prob > 0.8 and s.avg_logprob < -0.7:
            continue
        words += s.words or []
        if stop(words):
            break
    return words


def transcribe(audio: Path, max_sentences: int | None = None, max_words: int | None = None) -> list[dict]:
    """Nhận dạng tiếng Anh bằng faster-whisper (tải model lần đầu, khoảng 500 MB).

    Hai lượt: (1) tắt VAD, vì VAD mặc định nhầm giọng hát có nhạc nền là im lặng và bỏ mất hơn nửa số chữ;
    (2) VAD nhẹ để vá các khoảng trống dài của lượt 1 (thường là đoạn mở đầu).
    Có giới hạn số câu/số chữ thì dừng nghe khi đã đủ, không nghe hết file.
    """
    global _model
    if _model is None:
        from faster_whisper import WhisperModel

        # Dùng hết số nhân CPU của máy (mặc định chỉ 4 luồng).
        _model = WhisperModel(WHISPER_MODEL, device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 4)
    def full(words: list) -> bool:
        return enough(words, max_sentences, max_words)

    main = _run(audio, full, vad_filter=False, no_speech_threshold=None, log_prob_threshold=None)
    if not has_gap(main):
        return words_to_cues(main)  # không có khoảng trống cần vá: bỏ lượt phụ, kết quả y hệt mà nhanh gần gấp đôi
    # Lượt phụ chỉ cần nghe tới chỗ lượt chính dừng: sau đó không còn khoảng trống nào để vá.
    past_main = (lambda words: bool(words) and words[-1].end >= main[-1].start) if main else full
    fill = _run(
        audio, past_main, vad_filter=True,
        vad_parameters={"threshold": 0.25, "min_silence_duration_ms": 1500, "speech_pad_ms": 500},
    )
    return words_to_cues(fill_gaps(main, fill))


def download_youtube(url: str, workdir: Path) -> tuple[Path, Path | None, str]:
    """Tải âm thanh và phụ đề do người đăng tải (KHÔNG lấy phụ đề tự động). Trả về (âm thanh, phụ đề, tiêu đề)."""
    import truststore

    truststore.inject_into_ssl()  # dùng kho chứng chỉ của Windows (tránh lỗi khi có phần mềm quét HTTPS)
    import yt_dlp

    opts = {
        "format": "bestaudio/best",
        "outtmpl": str(workdir / "source.%(ext)s"),
        "writesubtitles": True,
        "writeautomaticsub": False,
        "subtitleslangs": ["en.*"],
        "subtitlesformat": "vtt",
        "noplaylist": True,
        "quiet": True,
        "js_runtimes": {"node": {}},  # yt-dlp mới cần trình chạy JS để đọc YouTube
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
    subs = next(iter(sorted(workdir.glob("source*.vtt"))), None)
    audio = next(p for p in workdir.glob("source.*") if p.suffix != ".vtt")
    return audio, subs, info.get("title") or url
