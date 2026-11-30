import { useEffect, useState } from 'react'
import { api } from '../api.js'

const dateText = (iso) => new Date(iso).toLocaleDateString('tr-TR')

// Yönetim özeti: sayı kartları, parça türü dağılımı, throttle oranı,
// en çok test edilen yazılımlar ve son kayıt olan kullanıcılar.
export default function AdminStats() {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    api
      .get('/admin/stats/')
      .then((data) => {
        setStats(data)
        setError('')
      })
      .catch((err) => setError(err.message))
  }, [reloadKey])

  if (error) {
    return (
      <p className="error" role="alert">
        {error}{' '}
        <button className="small" onClick={() => setReloadKey((k) => k + 1)}>Tekrar dene</button>
      </p>
    )
  }
  if (!stats) return <p>Yükleniyor...</p>

  const { users, components, runs, top_software: topSoftware, recent_users: recentUsers } = stats
  const maxRuns = Math.max(1, ...topSoftware.map((s) => s.runs_count))
  const typeParts = [
    { key: 'cpu', label: 'CPU', count: components.cpu },
    { key: 'gpu', label: 'GPU', count: components.gpu },
    { key: 'ram', label: 'RAM', count: components.ram },
  ]

  return (
    <div className="admin-stats">
      <div className="stat-grid">
        <div className="stat-card">
          <strong>{users.total}</strong>
          <span>Kullanıcı</span>
          <small>
            {users.active} aktif, {users.staff} yönetici, son 7 günde {users.new_last_7_days} yeni
          </small>
        </div>
        <div className="stat-card">
          <strong>{components.total}</strong>
          <span>Parça</span>
          {components.total > 0 && (
            <div className="seg" role="img" aria-label="Parça türü dağılımı">
              {typeParts.map((p) => (
                <span key={p.key} className={`seg-${p.key}`} style={{ flexGrow: p.count }} />
              ))}
            </div>
          )}
          <small>
            {typeParts.map((p) => `${p.label} ${p.count}`).join(', ')}
          </small>
        </div>
        <div className="stat-card">
          <strong>{stats.software}</strong>
          <span>Yazılım</span>
        </div>
        <div className="stat-card">
          <strong>{stats.builds}</strong>
          <span>Sistem</span>
        </div>
        <div className="stat-card">
          <strong>{runs.total}</strong>
          <span>Test</span>
        </div>
      </div>

      <div className="admin-columns">
        <section className="card">
          <h3>Throttle oranı</h3>
          {runs.total === 0 ? (
            <p className="hint">Henüz test yok.</p>
          ) : (
            <>
              <p className="meter-value">
                <strong>%{runs.throttled_percent}</strong>
                <span>{runs.throttled} / {runs.total} test</span>
              </p>
              <div className="meter" role="img" aria-label={`Testlerin %${runs.throttled_percent}'i throttle oldu`}>
                <div className="meter-fill" style={{ width: `${runs.throttled_percent}%` }} />
              </div>
            </>
          )}
        </section>

        <section className="card">
          <h3>En çok test edilen yazılımlar</h3>
          {topSoftware.length === 0 ? (
            <p className="hint">Henüz test yok.</p>
          ) : (
            <ul className="rank-list">
              {topSoftware.map((s) => (
                <li key={s.id}>
                  <span className="rank-name">{s.name}</span>
                  <span className="rank-bar">
                    <span style={{ width: `${(s.runs_count / maxRuns) * 100}%` }} />
                  </span>
                  <span className="rank-count">{s.runs_count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <h3>Son kayıt olanlar</h3>
        <ul className="recent-users">
          {recentUsers.map((u) => (
            <li key={u.id}>
              <strong>{u.username}</strong>
              {u.is_staff && <span className="badge ok">Yönetici</span>}
              {!u.is_active && <span className="badge bad">Pasif</span>}
              <span className="hint">{dateText(u.date_joined)}</span>
              <span className="hint">
                {u.builds_count} sistem, {u.components_count} parça, {u.software_count} yazılım
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
