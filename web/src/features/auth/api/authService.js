import { api, clearAuthSession } from '../../../lib/axios'
import { resetAppQueryCache } from '../../../lib/queryClient'

function readStoredUserId() {
  try {
    const raw = localStorage.getItem('user_info')
    return raw ? JSON.parse(raw)?.id ?? null : null
  } catch {
    return null
  }
}

function persistAuthSession(data) {
  const prevUserId = readStoredUserId()
  const nextUserId = data?.user?.id ?? null
  if (prevUserId != null && nextUserId != null && String(prevUserId) !== String(nextUserId)) {
    void resetAppQueryCache()
  }
  localStorage.removeItem('user_eco_stats')
  if (data?.access) localStorage.setItem('access_token', data.access)
  if (data?.refresh) localStorage.setItem('refresh_token', data.refresh)
  if (data?.user) {
    localStorage.setItem('user_info', JSON.stringify(data.user))
    if (data.user.role) localStorage.setItem('user_role', data.user.role)
    if (data.user.name || data.user.email) {
      localStorage.setItem('user_name', data.user.name || data.user.email)
    }
  }
}

let facebookSdkPromise
const facebookAppId = import.meta.env.VITE_FACEBOOK_APP_ID?.trim() || '1741111640521083'

function loadFacebookSdk() {
  if (facebookSdkPromise) return facebookSdkPromise

  const page = window
  facebookSdkPromise = new Promise((resolve, reject) => {
    const initialize = () => {
      page.FB.init({ appId: facebookAppId, cookie: true, xfbml: false, version: 'v25.0' })
      resolve(page.FB)
    }
    if (page.FB?.init) {
      initialize()
      return
    }
    const script = document.createElement('script')
    script.async = true
    script.defer = true
    script.crossOrigin = 'anonymous'
    script.src = 'https://connect.facebook.net/en_US/sdk.js'
    const fail = () => {
      clearTimeout(timeout)
      delete page.fbAsyncInit
      script.remove?.()
      reject({ message: 'Không thể tải Facebook SDK.' })
    }
    const timeout = setTimeout(fail, 10000)
    timeout.unref?.()
    page.fbAsyncInit = () => {
      clearTimeout(timeout)
      delete page.fbAsyncInit
      try {
        initialize()
      } catch {
        fail()
      }
    }
    script.onerror = fail
    document.body.appendChild(script)
  }).catch((error) => {
    facebookSdkPromise = undefined
    throw error
  })
  return facebookSdkPromise
}

export const authService = {
  preloadFacebook: loadFacebookSdk,
  // Login with Email & Password via DRF Backend
  async loginWithEmail(email, password) {
    try {
      const response = await api.post('/accounts/login/', {
        email,
        password
      })
      persistAuthSession(response.data)
      return response.data
    } catch (error) {
      if (error.response && error.response.data) {
        throw error.response.data
      }
      throw { message: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra Backend.' }
    }
  },

  // Register User via DRF Backend
  async register(userData) {
    try {
      const response = await api.post('/accounts/register/', userData)
      persistAuthSession(response.data)
      return response.data
    } catch (error) {
      if (error.response && error.response.data) {
        throw error.response.data
      }
      throw { message: 'Không thể đăng ký tài khoản. Vui lòng thử lại.' }
    }
  },

  // Send Google Token to DRF Backend OAuth API
  async loginWithGoogleToken(token) {
    try {
      const response = await api.post('/accounts/google/', { token })
      persistAuthSession(response.data)
      return response.data
    } catch (error) {
      if (error.response && error.response.data) {
        throw error.response.data
      }
      throw { message: 'Xác thực Google với máy chủ backend thất bại.' }
    }
  },

  // Send Facebook Token to DRF Backend OAuth API
  async loginWithFacebookToken(token) {
    try {
      const response = await api.post('/accounts/facebook/', { token })
      persistAuthSession(response.data)
      return response.data
    } catch (error) {
      if (error.response && error.response.data) {
        throw error.response.data
      }
      throw { message: 'Xác thực Facebook với máy chủ backend thất bại.' }
    }
  },

  async getFacebookAccessToken() {
    const facebook = await loadFacebookSdk()
    return new Promise((resolve, reject) => {
      facebook.login((response) => {
        if (response?.authResponse?.accessToken) {
          resolve(response.authResponse.accessToken)
        } else {
          reject({ message: 'Bạn đã hủy đăng nhập bằng Facebook.' })
        }
      }, { scope: 'email,public_profile' })
    })
  },

  // Get Current User Profile
  async getProfile() {
    try {
      const response = await api.get('/accounts/me/')
      if (response.data) {
        localStorage.setItem('user_info', JSON.stringify(response.data))
      }
      return response.data
    } catch (error) {
      if (error.response && error.response.data) {
        throw error.response.data
      }
      throw { message: 'Không thể tải thông tin hồ sơ.' }
    }
  },

  // Update User Profile
  async updateProfile(profileData) {
    try {
      const response = await api.patch('/accounts/me/', profileData)
      if (response.data?.user) {
        localStorage.setItem('user_info', JSON.stringify(response.data.user))
        window.dispatchEvent(new CustomEvent('user_profile_updated', { detail: response.data.user }))
      }
      return response.data
    } catch (error) {
      if (error.response && error.response.data) {
        throw error.response.data
      }
      throw { message: 'Không thể cập nhật hồ sơ người dùng.' }
    }
  },

  // Request Password Reset
  async forgotPassword(email) {
    try {
      const response = await api.post('/accounts/forgot-password/', { email })
      return response.data
    } catch (error) {
      if (error.response && error.response.data) {
        throw error.response.data
      }
      throw { message: 'Không thể gửi yêu cầu khôi phục mật khẩu. Vui lòng thử lại.' }
    }
  },

  // Confirm Password Reset
  async resetPassword(uid, token, newPassword) {
    try {
      const response = await api.post('/accounts/reset-password/', {
        uid,
        token,
        new_password: newPassword,
      })
      return response.data
    } catch (error) {
      if (error.response && error.response.data) {
        throw error.response.data
      }
      throw { message: 'Không thể đặt lại mật khẩu. Vui lòng thử lại.' }
    }
  },

  // Logout Handler
  logout() {
    return clearAuthSession()
  }
}

export default authService
