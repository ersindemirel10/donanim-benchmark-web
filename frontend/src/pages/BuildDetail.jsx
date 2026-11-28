import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import BuildForm from './BuildForm.jsx'
import ProfilesTab from './ProfilesTab.jsx'
import RunsTab from './RunsTab.jsx'
import CompareTab from './CompareTab.jsx'

export default function BuildDetail() {
  const { id } = useParams() // adresteki /builds/:id kısmı
  const navigate = useNavigate()

  const [build, setBuild] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [editing, setEditing] = useState(false)
  // Açık sekme adreste tutulur (?tab=runs): sayfa yenilenince aynı sekme açılır.
  // Sekme değişince o sekmenin filtreleri (software, page...) temizlenir.
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') || 'general' // general | profiles | runs | compare
  function setTab(next) {
    setSearchParams(next === 'general' ? {} : { tab: next })
  }

  // Sistemin parçaları cevapta (component_details) gelir; tüm katalog çekilmez
  useEffect(() => {
    api
      .get(`/builds/${id}/`)
      .then(setBuild)
      .catch((err) => setError(err.message)) // 404: yok, 403: başkasına ait
      .finally(() => setLoading(false))
  }, [id])

  function handleSaved(saved) {
    setBuild(saved)
    setEditing(false)
    setError('')
    setSuccess('Sistem güncellendi.')
  }

  async function handleDelete() {
    const ok = window.confirm(
      `"${build.name}" silinsin mi? Bu sisteme ait profiller ve benchmark sonuçları da silinir.`,
    )
    if (!ok) return
    try {
      await api.delete(`/builds/${build.id}/`)
      navigate('/builds', { state: { message: 'Sistem silindi.' } })
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading) return <p>Yükleniyor...</p>

  if (!build) {
    return (
      <div>
        <p className="error">{error || 'Sistem bulunamadı.'}</p>
        <Link to="/builds">Sistemlerime dön</Link>
      </div>
    )
  }

  // Parçaları CPU, GPU, RAM sırasıyla göster
  const typeOrder = { CPU: 0, GPU: 1, RAM: 2 }
  const sortedComponents = [...build.component_details].sort(
    (a, b) => (typeOrder[a.type] ?? 9) - (typeOrder[b.type] ?? 9),
  )

  return (
    <div>
      <p>
        <Link to="/builds">← Sistemlerim</Link>
      </p>

      <div className="page-header">
        <h2>{build.name}</h2>
        {!editing && (
          <div className="actions">
            <button
              className="btn"
              onClick={() => {
                setTab('general')
                setEditing(true)
              }}
            >
              Düzenle
            </button>
            <button className="btn danger-btn" onClick={handleDelete}>
              Sil
            </button>
          </div>
        )}
      </div>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      <div className="tabs">
        <button className={tab === 'general' ? 'tab active' : 'tab'} onClick={() => setTab('general')}>
          Genel
        </button>
        <button className={tab === 'profiles' ? 'tab active' : 'tab'} onClick={() => setTab('profiles')}>
          Profiller
        </button>
        <button className={tab === 'runs' ? 'tab active' : 'tab'} onClick={() => setTab('runs')}>
          Testler
        </button>
        <button className={tab === 'compare' ? 'tab active' : 'tab'} onClick={() => setTab('compare')}>
          Kıyas
        </button>
      </div>

      {tab === 'profiles' && <ProfilesTab buildId={build.id} />}
      {tab === 'runs' && <RunsTab buildId={build.id} />}
      {tab === 'compare' && <CompareTab buildId={build.id} />}

      {tab === 'general' && (editing ? (
        <BuildForm build={build} onSaved={handleSaved} onCancel={() => setEditing(false)} />
      ) : (
        <div className="card">
          <p>
            <strong>Tür:</strong> {build.form_factor}
          </p>
          <p>
            <strong>Açıklama:</strong> {build.description || '-'}
          </p>
          <h4>Parçalar</h4>
          {sortedComponents.length === 0 ? (
            <p className="hint">Bu sisteme henüz parça eklenmemiş.</p>
          ) : (
            <ul>
              {sortedComponents.map((c) => (
                <li key={c.id}>{`${c.type}: ${c.brand} ${c.name}`}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  )
}
