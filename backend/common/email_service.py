"""
Email delivery helpers via Google Apps Script Web App (HTTPS).
"""

import logging
from django.conf import settings
from django.utils.html import escape
import requests

logger = logging.getLogger(__name__)


def send_email(to_email, subject, text_body, html_body=None, sender_name=None):
    """
    Send an email through the configured Google Apps Script Web App endpoint.
    Returns (sent: bool, error: str | None).
    """
    recipient = (to_email or '').strip()
    if not recipient:
        return False, 'Hồ sơ đối tác chưa có địa chỉ email.'

    script_url = getattr(settings, 'GOOGLE_APPS_SCRIPT_URL', '').strip()
    script_secret = getattr(settings, 'GOOGLE_APPS_SCRIPT_SECRET', '').strip()
    if not script_url:
        return False, 'Chưa cấu hình GOOGLE_APPS_SCRIPT_URL trên máy chủ.'
    if not script_secret:
        return False, 'Chưa cấu hình GOOGLE_APPS_SCRIPT_SECRET trên máy chủ.'

    payload = {
        'secret': script_secret,
        'to': recipient,
        'subject': subject,
        'text': text_body or '',
        'senderName': sender_name or getattr(settings, 'EMAIL_SENDER_NAME', 'Sơn Trà REloop'),
    }
    if html_body:
        payload['html'] = html_body

    try:
        response = requests.post(script_url, json=payload, timeout=15)
    except requests.RequestException:
        logger.warning('Google Apps Script email request failed due to network/timeout error.')
        return False, 'Không thể kết nối tới dịch vụ gửi email (Google Apps Script).'

    if response.status_code >= 400:
        logger.warning('Google Apps Script returned HTTP %s when sending email.', response.status_code)
        return False, f'Dịch vụ gửi email trả về lỗi HTTP {response.status_code}.'

    try:
        data = response.json()
    except ValueError:
        logger.warning('Google Apps Script returned non-JSON response.')
        return False, 'Phản hồi từ Google Apps Script không hợp lệ (kiểm tra quyền truy cập Web App).'

    if not isinstance(data, dict) or not data.get('ok'):
        err = data.get('error') if isinstance(data, dict) else None
        logger.warning('Google Apps Script rejected email send: %s', err or 'unknown error')
        return False, f'Không gửi được email: {err}' if err else 'Dịch vụ gửi email từ chối yêu cầu.'

    return True, None


def build_vendor_approval_email(vendor, temp_password=None, login_url=None):
    """
    Build subject, plain-text, and HTML content for vendor approval handover email.
    """
    display_id = f"VAPP-2026-{str(vendor.id).zfill(3)}"
    brand_name = vendor.brand_name or 'Quý đối tác'
    login_email = (getattr(vendor.user, 'email', None) or vendor.email or '').strip()
    portal_url = (login_url or f"{getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost:5173').rstrip('/')}/partner/login")

    subject = f"[Sơn Trà REloop] Phê duyệt hồ sơ đối tác {brand_name} ({display_id})"

    if temp_password:
        password_text_line = f"- Mật khẩu tạm thời: {temp_password}\n"
        password_note_text = (
            "LƯU Ý BẢO MẬT: Đây là mật khẩu khởi tạo ngẫu nhiên. "
            "Hệ thống sẽ yêu cầu quý đối tác ĐỔI MẬT KHẨU MỚI ngay trong lần đăng nhập đầu tiên.\n"
        )
        password_html_row = (
            f'<tr><td style="padding:8px 0;color:#52605a;width:165px;">Mật khẩu tạm thời:</td>'
            f'<td style="padding:8px 0;font-family:monospace;font-size:15px;font-weight:700;color:#19392D;">'
            f'{escape(temp_password)}</td></tr>'
        )
        password_note_html = (
            '<div style="margin-top:16px;padding:12px 14px;border-radius:10px;background:#fff8eb;'
            'border:1px solid #f0c36d;color:#7a4f01;font-size:13px;line-height:1.5;">'
            '<strong>Lưu ý bảo mật:</strong> Đây là mật khẩu khởi tạo ngẫu nhiên. '
            'Hệ thống sẽ yêu cầu quý đối tác <strong>đổi mật khẩu mới</strong> ngay khi đăng nhập lần đầu.'
            '</div>'
        )
    else:
        password_text_line = "- Mật khẩu: Sử dụng mật khẩu quý đối tác đã thiết lập\n"
        password_note_text = ""
        password_html_row = (
            '<tr><td style="padding:8px 0;color:#52605a;width:165px;">Mật khẩu:</td>'
            '<td style="padding:8px 0;color:#1f2933;">Sử dụng mật khẩu quý đối tác đã thiết lập</td></tr>'
        )
        password_note_html = ""

    text_body = (
        f"Kính gửi Ban điều hành {brand_name},\n\n"
        f"Ban Quản Lý Sơn Trà REloop trân trọng thông báo hồ sơ đăng ký đối tác mã {display_id} "
        f"của quý đơn vị đã ĐƯỢC PHÊ DUYỆT và tài khoản Cổng Đối tác đã chính thức kích hoạt.\n\n"
        f"THÔNG TIN ĐĂNG NHẬP CỔNG ĐỐI TÁC:\n"
        f"- Email đăng nhập: {login_email}\n"
        f"{password_text_line}"
        f"- Đường dẫn đăng nhập: {portal_url}\n\n"
        f"{password_note_text}\n"
        f"Trân trọng,\nBan Quản Lý Sơn Trà REloop"
    )

    html_body = (
        '<div style="font-family:Segoe UI,Arial,sans-serif;background:#f5f7f6;padding:24px;">'
        '<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #dfe6e2;border-radius:16px;overflow:hidden;">'
        '<div style="background:#19392D;color:#ffffff;padding:22px 26px;">'
        '<div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;">Sơn Trà REloop · Ban Quản Lý</div>'
        '<h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">Chúc mừng hồ sơ đối tác đã được phê duyệt</h1>'
        '</div>'
        '<div style="padding:24px 26px;color:#1f2933;font-size:14px;line-height:1.6;">'
        f'<p style="margin-top:0;">Kính gửi Ban điều hành <strong>{escape(brand_name)}</strong>,</p>'
        f'<p>Hồ sơ đăng ký đối tác mã <strong style="font-family:monospace;">{escape(display_id)}</strong> '
        'đã hoàn tất thẩm định và được phê duyệt chính thức. Tài khoản quản trị B2B của quý đơn vị đã được kích hoạt.</p>'
        '<div style="background:#f3f7f4;border:1px solid #cfe0d5;border-radius:12px;padding:14px 18px;margin:18px 0;">'
        '<table style="width:100%;border-collapse:collapse;font-size:14px;">'
        f'<tr><td style="padding:8px 0;color:#52605a;width:165px;">Email đăng nhập:</td>'
        f'<td style="padding:8px 0;font-family:monospace;font-weight:700;color:#111827;">{escape(login_email)}</td></tr>'
        f'{password_html_row}'
        f'<tr><td style="padding:8px 0;color:#52605a;">Cổng đối tác:</td>'
        f'<td style="padding:8px 0;"><a href="{escape(portal_url)}" style="color:#19392D;font-weight:600;">{escape(portal_url)}</a></td></tr>'
        '</table>'
        '</div>'
        f'{password_note_html}'
        '<div style="margin-top:22px;text-align:center;">'
        f'<a href="{escape(portal_url)}" style="display:inline-block;background:#19392D;color:#ffffff;'
        'text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px;font-size:14px;">'
        'Đăng nhập Cổng Đối tác'
        '</a>'
        '</div>'
        '<p style="margin:22px 0 0;color:#52605a;font-size:13px;">Trân trọng,<br/>Ban Quản Lý Sơn Trà REloop</p>'
        '</div>'
        '</div>'
        '</div>'
    )

    return subject, text_body, html_body


def build_password_reset_email(user, reset_url):
    """
    Build subject, plain-text, and HTML content for password reset email.
    """
    display_name = (getattr(user, 'name', None) or getattr(user, 'email', None) or 'Quý khách').strip()
    subject = '[Sơn Trà REloop] Đặt lại mật khẩu tài khoản của bạn'

    text_body = (
        f'Xin chào {display_name},\n\n'
        'Hệ thống Sơn Trà REloop vừa nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.\n\n'
        f'Vui lòng truy cập đường dẫn sau để tạo mật khẩu mới:\n{reset_url}\n\n'
        'Liên kết này chỉ sử dụng được một lần và sẽ tự động hết hạn sau thời gian quy định.\n'
        'Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.\n\n'
        'Trân trọng,\nĐội ngũ Sơn Trà REloop'
    )

    html_body = (
        '<div style="font-family:Segoe UI,Arial,sans-serif;background:#f5f7f6;padding:24px;">'
        '<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #dfe6e2;border-radius:16px;overflow:hidden;">'
        '<div style="background:#19392D;color:#ffffff;padding:22px 26px;">'
        '<div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;">Sơn Trà REloop · Bảo mật tài khoản</div>'
        '<h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">Yêu cầu đặt lại mật khẩu</h1>'
        '</div>'
        '<div style="padding:24px 26px;color:#1f2933;font-size:14px;line-height:1.6;">'
        f'<p style="margin-top:0;">Xin chào <strong>{escape(display_name)}</strong>,</p>'
        '<p>Hệ thống đã ghi nhận yêu cầu đặt lại mật khẩu cho tài khoản Sơn Trà REloop của bạn. '
        'Nhấn vào nút bên dưới để thiết lập mật khẩu mới:</p>'
        '<div style="margin:22px 0;text-align:center;">'
        f'<a href="{escape(reset_url)}" style="display:inline-block;background:#19392D;color:#ffffff;'
        'text-decoration:none;font-weight:700;padding:12px 26px;border-radius:10px;font-size:14px;">'
        'Đặt lại mật khẩu'
        '</a>'
        '</div>'
        '<div style="background:#f3f7f4;border:1px solid #cfe0d5;border-radius:10px;padding:12px 14px;font-size:12px;color:#52605a;word-break:break-all;">'
        'Nếu nút không hoạt động, hãy sao chép đường dẫn sau vào trình duyệt:<br/>'
        f'<a href="{escape(reset_url)}" style="color:#19392D;">{escape(reset_url)}</a>'
        '</div>'
        '<p style="margin:16px 0 0;color:#52605a;font-size:13px;">'
        'Liên kết chỉ có hiệu lực cho <strong>1 lần sử dụng</strong>. Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.'
        '</p>'
        '<p style="margin:18px 0 0;color:#52605a;font-size:13px;">Trân trọng,<br/>Đội ngũ Sơn Trà REloop</p>'
        '</div>'
        '</div>'
        '</div>'
    )

    return subject, text_body, html_body
