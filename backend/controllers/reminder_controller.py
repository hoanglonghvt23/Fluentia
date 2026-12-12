"""Controller: gửi email nhắc tải bài, mỗi đợt cảnh báo dung lượng một lần."""
import os

from supabase import Client

from models.notice_model import NoticeModel
from services import mail_service

DEFAULT_SITE_URL = "https://fluteria.vercel.app"


def run(db: Client) -> None:
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "").replace(" ", "")
    if not user or not password:
        print("Chưa đặt SMTP_USER/SMTP_PASSWORD: bỏ qua email nhắc.")
        return

    notices = NoticeModel(db)
    deadline = notices.pending_deadline()
    if not deadline:
        print("Không có cảnh báo dung lượng mới.")
        return

    site = os.environ.get("SITE_URL", "").strip() or DEFAULT_SITE_URL
    messages = [mail_service.reminder(user, to, deadline, site) for to in notices.recipients()]
    sent = mail_service.send_all(user, password, messages) if messages else 0
    print(f"Đã gửi {sent}/{len(messages)} email nhắc.")
    if sent or not messages:  # hỏng hết thì để lần chạy sau thử lại
        notices.mark_emailed(deadline)
