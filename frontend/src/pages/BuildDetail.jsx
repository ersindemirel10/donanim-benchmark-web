import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import TypeBadge from '../TypeBadge.jsx'
import BuildForm from './BuildForm.jsx'
import ProfilesTab from './ProfilesTab.jsx'
import RunsTab from './RunsTab.jsx'
import CompareTab from './CompareTab.jsx'

// Parça kartındaki kısa özellik etiketleri (türe göre, dolu olanlar)
function specChips(c) {
  const chips = []
  if (c.type === 'RAM') {
    if (c.memory_gb != null) chips.push(`${c.memory_gb} GB`)
    if (c.memory_type) chips.push(c.memory_type)
    if (c.base_clock_mhz != null) chips.push(`${c.base_clock_mhz} MHz`)
    if (c.cas_latency != null) chips.push(`CL${c.cas_latency}`)
    return chips
  }
  if (c.type === 'GPU' && c.memory_gb != null) chips.push(`${c.memory_gb} GB VRAM`)
  if (c.cores != null) chips.push(`${c.cores} çekirdek`)
  if (c.base_clock_mhz != null) {
    chips.push(c.boost_clock_mhz != null ? `${c.base_clock_mhz} / ${c.boost_clock_mhz} MHz` : `${c.base_clock_mhz} MHz`)
  }
  if (c.tdp_w != null) chips.push(`${c.tdp_w} W`)
  if (c.max_temp_c != null) chips.push(`maks. ${c.max_temp_c} °C`)
  return chips
}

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
        <p className="error" role="alert">{error || 'Sistem bulunamadı.'}</p>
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
        <h2>
          {build.name} <span className="badge ff">{build.form_factor}</span>
        </h2>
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

      {error && <p className="error" role="alert">{error}</p>}
      {success && <p className="success" role="status">{success}</p>}

      <div className="tabs" role="tablist">
        <button
          role="tab"
          aria-selected={tab === 'general'}
          className={tab === 'general' ? 'tab active' : 'tab'}
          onClick={() => setTab('general')}
        >
          Genel
        </button>
        <button
          role="tab"
          aria-selected={tab === 'profiles'}
          className={tab === 'profiles' ? 'tab active' : 'tab'}
          onClick={() => setTab('profiles')}
        >
          Profiller
        </button>
        <button
          role="tab"
          aria-selected={tab === 'runs'}
          className={tab === 'runs' ? 'tab active' : 'tab'}
          onClick={() => setTab('runs')}
        >
          Testler
        </button>
        <button
          role="tab"
          aria-selected={tab === 'compare'}
          className={tab === 'compare' ? 'tab active' : 'tab'}
          onClick={() => setTab('compare')}
        >
          Kıyas
        </button>
      </div>

      {tab === 'profiles' && <ProfilesTab buildId={build.id} />}
      {tab === 'runs' && (
        <RunsTab
          buildId={build.id}
          limits={{
            cpu: sortedComponents.find((c) => c.type === 'CPU')?.max_temp_c ?? null,
            gpu: sortedComponents.find((c) => c.type === 'GPU')?.max_temp_c ?? null,
          }}
        />
      )}
      {tab === 'compare' && <CompareTab buildId={build.id} />}

      {tab === 'general' && (editing ? (
        <BuildForm build={build} onSaved={handleSaved} onCancel={() => setEditing(false)} />
      ) : (
        <div>
          {build.description && <p className="build-description">{build.description}</p>}
          {sortedComponents.length === 0 ? (
            <p className="empty">Bu sisteme henüz parça eklenmemiş. "Düzenle" ile ekleyebilirsin.</p>
          ) : (
            <div className="part-grid">
              {sortedComponents.map((c) => (
                <article key={c.id} className="part-card">
                  <TypeBadge type={c.type} />
                  <h3>{c.brand} {c.name}</h3>
                  <p className="chips">
                    {specChips(c).map((chip) => (
                      <span key={chip} className="chip">{chip}</span>
                    ))}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
