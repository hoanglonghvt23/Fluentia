-- Dán toàn bộ file này vào Supabase > SQL Editor rồi bấm Run (sau 0005).
-- Ghi lại hạn dọn dữ liệu đã gửi email nhắc, để mỗi đợt cảnh báo chỉ gửi một lần.
alter table public.storage_notice add column emailed_deadline timestamptz;
