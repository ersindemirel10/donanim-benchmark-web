import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import AdminStats from './AdminStats.jsx'
import UsersTab from './UsersTab.jsx'

// Yönetim sayfası. Menüde sadece yöneticiye görünür; adresi elle açan yönetici olmayan
// kullanıcıya açıklama gösterilir (sunucu zaten 403 verir).
// Açık sekme adreste tutulur (?tab=users); sekme değişince filtreler temizlenir.
export default function Admin() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'users' ? 'users' : 'stats'

  if (!user.is_staff) {
    return (
      <div>
        <h2>Yönetim</h2>
        <p>Bu sayfa sadece yöneticiler içindir.</p>
        <Link to="/">Ana sayfaya dön</Link>
      </div>
    )
  }

  function setTab(next) {
    setSearchParams(next === 'stats' ? {} : { tab: next })
  }

  return (
    <div>
      <div className="page-header">
        <h2>Yönetim</h2>
      </div>

      <div className="tabs" role="tablist">
        <button
          role="tab"
          aria-selected={tab === 'stats'}
          className={tab === 'stats' ? 'tab active' : 'tab'}
          onClick={() => setTab('stats')}
        >
          Özet
        </button>
        <button
          role="tab"
          aria-selected={tab === 'users'}
          className={tab === 'users' ? 'tab active' : 'tab'}
          onClick={() => setTab('users')}
        >
          Kullanıcılar
        </button>
      </div>

      {tab === 'stats' ? <AdminStats /> : <UsersTab />}
    </div>
  )
}
