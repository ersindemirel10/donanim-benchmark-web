import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { useAuth } from './auth/AuthContext.jsx'
import ProtectedRoute from './auth/ProtectedRoute.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Builds from './pages/Builds.jsx'
import BuildDetail from './pages/BuildDetail.jsx'
import Components from './pages/Components.jsx'
import Software from './pages/Software.jsx'
import Account from './pages/Account.jsx'
import Admin from './pages/Admin.jsx'

// Marka simgesi: termometre (konu: termal benchmark). Favicon ile aynı çizim.
function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
      <rect x="13.5" y="5" width="5" height="16" rx="2.5" fill="#f9fafb" />
      <circle cx="16" cy="23" r="5" fill="#f9fafb" />
      <rect x="15" y="12" width="2" height="11" rx="1" fill="#f97316" />
      <circle cx="16" cy="23" r="3" fill="#f97316" />
    </svg>
  )
}

function NotFound() {
  return (
    <div>
      <h2>Sayfa bulunamadı</h2>
      <p>Aradığınız adres yok.</p>
      <Link to="/">Ana sayfaya dön</Link>
    </div>
  )
}

export default function App() {
  const { user, logout, offline, retry } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    // Korumalı sayfadaysak ProtectedRoute da /login'e yönlendirir (dönüş adresi olmadan)
    logout()
    navigate('/login')
  }

  return (
    <>
      <nav className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand">
            <Logo />
            Donanım Benchmark
          </Link>
          <NavLink to="/" end>Ana Sayfa</NavLink>
          <NavLink to="/components">Parçalar</NavLink>
          <NavLink to="/software">Yazılımlar</NavLink>
          {user && <NavLink to="/builds">Sistemlerim</NavLink>}
          {user?.is_staff && <NavLink to="/admin">Yönetim</NavLink>}
          <span className="spacer" />
          {user ? (
            <>
              <NavLink to="/account" className="username">{user.username}</NavLink>
              <button className="nav-logout" onClick={handleLogout}>Çıkış</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Giriş</NavLink>
              <NavLink to="/register">Kayıt</NavLink>
            </>
          )}
        </div>
      </nav>

      <main className="container">
        {offline && (
          <p className="warning" role="status">
            Sunucuya ulaşılamıyor. Oturum bilgin korunuyor.{' '}
            <button className="small" onClick={retry}>
              Tekrar dene
            </button>
          </p>
        )}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/components" element={<Components />} />
          <Route path="/software" element={<Software />} />

          {/* Giriş gerektiren sayfalar */}
          <Route element={<ProtectedRoute />}>
            <Route path="/builds" element={<Builds />} />
            <Route path="/builds/:id" element={<BuildDetail />} />
            <Route path="/account" element={<Account />} />
            <Route path="/admin" element={<Admin />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
