"use client";

import { useFormStatus } from "react-dom";

// Màn hình chờ phủ toàn trang; chặn bấm tiếp trong lúc hệ thống đang xử lý.
export function LoadingOverlay({ label }: { label: string }) {
  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <span className="spinner" />
      <p className="font-medium">{label}</p>
    </div>
  );
}

// Đặt bên trong <form action={...}>: tự hiện khi form đang gửi lên máy chủ.
export function FormLoading({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return pending ? <LoadingOverlay label={label} /> : null;
}
