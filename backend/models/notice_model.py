"""Model: cảnh báo dung lượng (bảng storage_notice) và người cần nhận email nhắc."""
from supabase import Client

FAKE_DOMAIN = "@fluteria.local"  # tài khoản username/password: không có email thật


class NoticeModel:
    def __init__(self, db: Client):
        self._db = db

    def pending_deadline(self) -> str | None:
        """Hạn đang mở mà chưa gửi email. Tự đo dung lượng nên không cần ai mở web."""
        self._db.rpc("refresh_storage_notice").execute()
        row = self._db.table("storage_notice").select("deadline_at, emailed_deadline").eq("id", 1).single().execute().data
        return row["deadline_at"] if row["deadline_at"] != row["emailed_deadline"] else None

    def recipients(self) -> list[str]:
        """Email thật của những người đang có bài để tải về."""
        rows = self._db.table("lessons").select("owner").eq("status", "ready").execute().data
        owners = {r["owner"] for r in rows}
        users = self._db.auth.admin.list_users(page=1, per_page=1000)
        return [u.email for u in users if u.id in owners and u.email and not u.email.endswith(FAKE_DOMAIN)]

    def mark_emailed(self, deadline: str) -> None:
        self._db.table("storage_notice").update({"emailed_deadline": deadline}).eq("id", 1).execute()
