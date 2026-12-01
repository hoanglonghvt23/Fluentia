"use client";

import { useEffect, useState } from "react";

// Tải cả file âm thanh về bộ nhớ một lần rồi phát từ đó. Nhảy tới mốc nào cũng tức thì, không
// phụ thuộc máy chủ có hỗ trợ tải từng đoạn hay không, và URL ký lại khi trang làm mới không làm gián đoạn.
// Trả về undefined trong lúc đang tải; nếu tải lỗi thì dùng thẳng URL gốc.
export function useAudioSrc(audioUrl: string): string | undefined {
  const [first] = useState(audioUrl);
  const [src, setSrc] = useState<string>();

  useEffect(() => {
    const ac = new AbortController();
    let obj: string | undefined;
    fetch(first, { signal: ac.signal })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
      .then((b) => { obj = URL.createObjectURL(b); setSrc(obj); })
      .catch(() => { if (!ac.signal.aborted) setSrc(first); });
    return () => { ac.abort(); if (obj) URL.revokeObjectURL(obj); };
  }, [first]);

  return src;
}
