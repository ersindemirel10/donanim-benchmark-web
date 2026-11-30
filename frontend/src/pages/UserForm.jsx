import { useState } from 'react'
import { api } from '../api.js'
import { useScrollIntoView } from '../useScrollIntoView.js'

// Yönetici bir kullanıcıyı düzenler (PATCH). Kendi hesabında aktif ve yönetici seçenekleri
// kapalıdır: sunucu da bunları reddeder, böylece yönetici kendini kilitleyemez.
export default function UserForm({ target, isSelf, onSaved, onCancel }) {
  const formRef = useScrollIntoView()
  const [username, setUsername] = useState(target.username)
  const [email, setEmail] = useState(target.email)
  const [isActive, setIsActive] = useState(target.is_active)
  const [isStaff, setIsStaff] = useState(target.is_staff)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const saved = await api.patch(`/admin/users/${target.id}/`, {
        username,
        email,
        is_active: isActive,
        is_staff: isStaff,
      })
      onSaved(saved)
    } catch (err) {
      // 400: geçersiz değer, 409: kullanıcı adı/e-posta başkasında
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="card" ref={formRef} onSubmit={handleSubmit}>
      <h3>Kullanıcıyı Düzenle</h3>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="grid">
        <label>
          Kullanıcı adı
          <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label>
          E-posta
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
      </div>

      <div className="user-flags">
        <label className="inline-label">
          <input
            type="checkbox"
            checked={isActive}
            disabled={isSelf}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          Aktif (pasif kullanıcı giriş yapamaz)
        </label>
        <label className="inline-label">
          <input
            type="checkbox"
            checked={isStaff}
            disabled={isSelf}
            onChange={(e) => setIsStaff(e.target.checked)}
          />
          Yönetici
        </label>
      </div>
      {isSelf && <p className="hint">Kendi hesabında bu iki seçenek değiştirilemez.</p>}

      <div className="actions">
        <button type="submit" disabled={submitting}>
          {submitting ? 'Kaydediliyor...' : 'Kaydet'}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Vazgeç
        </button>
      </div>
    </form>
  )
}
