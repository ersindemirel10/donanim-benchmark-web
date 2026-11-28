import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import AdminStats from './AdminStats.jsx'

// Yönetim sayfası. Menüde sadece yöneticiye görünür; adresi elle açan yönetici olmayan
// kullanıcıya açıklama gösterilir (sunucu zaten 403 verir).
export default function Admin() {
  const { user } = useAuth()

  if (!user.is_staff) {
    return (
      <div>
        <h2>Yönetim</h2>
        <p>Bu sayfa sadece yöneticiler içindir.</p>
        <Link to="/">Ana sayfaya dön</Link>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Yönetim</h2>
      </div>
      <AdminStats />
    </div>
  )
}
