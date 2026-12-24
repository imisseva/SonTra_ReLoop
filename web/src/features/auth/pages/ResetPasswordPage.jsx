import { useState } from 'react'
import { Lock } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, Input } from '../../../components/ui'
import AuthLayout from '../../../layouts/AuthLayout'
import { extractErrorMessage } from '../../../utils/apiError'
import { authService } from '../api/authService'
import { AuthPage } from './AuthPage'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const uid = searchParams.get('uid') || ''
  const token = searchParams.get('token') || ''
  const hasParams = Boolean(uid && token)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (!hasParams) {
      setError('Liên kết đặt lại mật khẩu không hợp lệ hoặc bị thiếu thông tin.')
      return
    }
    if (newPassword.length < 8) {
      setError('Mật khẩu mới phải có ít nhất 8 ký tự.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.')
      return
    }

    setError('')
    setIsSubmitting(true)
    try {
      const data = await authService.resetPassword(uid, token, newPassword)
      setSuccessMessage(
        data?.message || 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.'
      )
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setError(extractErrorMessage(err, 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <AuthPage
        variant="login"
        title="Đặt lại mật khẩu"
        description="Nhập mật khẩu mới cho tài khoản Sơn Trà REloop của bạn."
      >
        {!hasParams ? (
          <div className="auth-form motion-stagger">
            <p className="auth-form__error" role="alert">
              Liên kết đặt lại mật khẩu không hợp lệ hoặc đã thiếu mã xác thực.
            </p>
            <p className="auth-card__footer">
              <Link className="motion-underline" to="/forgot-password">
                Yêu cầu liên kết mới
              </Link>
            </p>
          </div>
        ) : successMessage ? (
          <div className="auth-form motion-stagger">
            <p className="auth-form__success" role="status">
              {successMessage}
            </p>
            <Link className="auth-submit-button" to="/login" style={{ textDecoration: 'none' }}>
              <Button className="auth-submit-button" type="button" size="lg">
                Đăng nhập ngay
              </Button>
            </Link>
          </div>
        ) : (
          <form className="auth-form motion-stagger" onSubmit={submit} noValidate>
            <Input
              label="Mật khẩu mới"
              name="newPassword"
              type="password"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value)
                if (error) setError('')
              }}
              autoComplete="new-password"
              placeholder="Ít nhất 8 ký tự"
              leadingIcon={<Lock size={18} />}
            />
            <Input
              label="Xác nhận mật khẩu mới"
              name="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                if (error) setError('')
              }}
              autoComplete="new-password"
              error={error}
              placeholder="Nhập lại mật khẩu mới"
              leadingIcon={<Lock size={18} />}
            />
            <Button className="auth-submit-button" type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? 'Đang cập nhật...' : 'Xác nhận mật khẩu mới'}
            </Button>
          </form>
        )}
        <p className="auth-card__footer">
          <Link className="motion-underline" to="/login">Quay lại đăng nhập</Link>
        </p>
      </AuthPage>
    </AuthLayout>
  )
}
