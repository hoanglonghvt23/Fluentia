"""Service: gửi email qua Gmail SMTP (miễn phí, cần "Mật khẩu ứng dụng" của Google)."""
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

VN = timezone(timedelta(hours=7))


def reminder(sender: str, to: str, deadline: str, site_url: str) -> EmailMessage:
    when = datetime.fromisoformat(deadline).astimezone(VN).strftime("%H:%M ngày %d/%m/%Y (giờ Việt Nam)")
    msg = EmailMessage()
    msg["From"] = f"Fluentia <{sender}>"
    msg["To"] = to
    msg["Subject"] = "Fluentia: hãy tải bài học về máy trước hạn"
    msg.set_content(
        "Chào bạn,\n\n"
        f"Dung lượng lưu trữ của Fluentia sắp đầy. Hãy tải các bài học về máy trước {when}.\n"
        "Quá hạn, bạn phải tải hết bài (rồi bài được xóa khỏi hệ thống) mới dùng tiếp được.\n\n"
        f"Mở Fluentia: {site_url}\n"
    )
    return msg


def send_all(user: str, password: str, messages: list[EmailMessage]) -> int:
    """Gửi từng thư riêng (người nhận không thấy email của nhau). Trả về số thư gửi được."""
    sent = 0
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30) as smtp:
        smtp.login(user, password)
        for msg in messages:
            try:
                smtp.send_message(msg)
                sent += 1
            except smtplib.SMTPException as e:
                print(f"Không gửi được một email nhắc: {type(e).__name__}")  # log công khai: không in địa chỉ
    return sent
