import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api.js'
import Pagination from '../Pagination.jsx'
import TypeBadge from '../TypeBadge.jsx'
import { useListQuery } from '../useListQuery.js'
import SortControl from '../SortControl.jsx'
import ToolbarSearch from '../ToolbarSearch.jsx'
import ResultCount from '../ResultCount.jsx'
import { defaultSort } from '../sortOptions.js'
import BuildForm from './BuildForm.jsx'

const TYPE_ORDER = { CPU: 0, GPU: 1, RAM: 2 }

// Sıralama: varsayılan en yeni önce (-id). "Eklenme sırası" yeniden eskiye başlar.
const SORT_OPTIONS = [
  ['id', 'Eklenme sırası', true],
  ['name', 'Ad', false],
  ['form_factor', 'Form faktörü', false],
  ['runs_count', 'Test sayısı', true],
]
const SORT = defaultSort('-id')
const dateText = (iso) => new Date(iso).toLocaleDateString('tr-TR')

// Kart üzerinde parçalar CPU, GPU, RAM sırasıyla gösterilir
function sortedParts(build) {
  return [...build.component_details].sort(
    (a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9) || a.id - b.id
  )
}

export default function Builds() {
  // Filtre, sıralama ve sayfa adres çubuğunda tutulur; liste sunucudan sayfa sayfa gelir
  const { get, set, page, pageSize, defaultPageSize, queryString } = useListQuery(12)
  const ordering = get('ordering')

  const [builds, setBuilds] = useState([])
  const [count, setCount] = useState(0)
  const [loadedKey, setLoadedKey] = useState('') // sonuçların geldiği istek (adres + yenileme sayacı)
  const [outOfRange, setOutOfRange] = useState(false) // istenen sayfa artık yok (404)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const location = useLocation()
  // Detay sayfasından silince buraya mesaj taşınır
  const [success, setSuccess] = useState(location.state?.message ?? '')
  const [formOpen, setFormOpen] = useState(false)

  // Listeyi yeniden çekmek için bu sayacı artırırız (kayıt/silme sonrası)
  const [reloadKey, setReloadKey] = useState(0)
  const reload = () => setReloadKey((k) => k + 1)

  // Sayfa yenilenince mesaj tekrar görünmesin diye taşınan durumu temizle
  useEffect(() => {
    window.history.replaceState({}, '')
  }, [])

  useEffect(() => {
    let ignore = false // bu istek eskidiyse (filtre değişti) cevabı yok say
    api
      .get(`/builds/?${queryString}`)
      .then((data) => {
        if (ignore) return
        setBuilds(data.results)
        setCount(data.count)
        setLoadedKey(`${queryString}|${reloadKey}`)
        setOutOfRange(false)
        setError('')
      })
      .catch((err) => {
        if (ignore) return
        if (err.status === 404) setOutOfRange(true)
        else setError(err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [queryString, reloadKey])

  function handleSaved() {
    setFormOpen(false)
    setError('')
    setSuccess('Sistem eklendi.')
    reload()
  }

  async function handleDelete(build) {
    const ok = window.confirm(
      `"${build.name}" silinsin mi? Bu sisteme ait profiller ve benchmark sonuçları da silinir.`,
    )
    if (!ok) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`/builds/${build.id}/`)
      setSuccess('Sistem silindi.')
      reload()
    } catch (err) {
      setError(err.message)
    }
  }

  // Arama kutusu Enter ya da "Ara" ile gönderilir (her tuşta istek atılmaz)
  function handleSearch(e) {
    e.preventDefault()
    set({ search: new FormData(e.currentTarget).get('search').trim() })
  }

  const filtered = Boolean(get('form_factor') || get('search'))

  return (
    <div>
      <div className="page-header">
        <h2>Sistemlerim</h2>
        {!formOpen && (
          <button className="btn" onClick={() => setFormOpen(true)}>
            Yeni Sistem
          </button>
        )}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {success && <p className="success" role="status">{success}</p>}

      {formOpen && <BuildForm onSaved={handleSaved} onCancel={() => setFormOpen(false)} />}

      <form className="toolbar" onSubmit={handleSearch}>
        <div className="toolbar-row">
          <ToolbarSearch value={get('search')} placeholder="Ad veya açıklama ara, Enter ile ara" />
          <div className="toolbar-end">
            <SortControl
              ordering={SORT.current(ordering)}
              options={SORT_OPTIONS}
              onChange={(value) => set({ ordering: SORT.fromControl(value) })}
            />
            <select
              aria-label="Sayfa başına kayıt"
              value={pageSize}
              onChange={(e) => set({ page_size: Number(e.target.value) === defaultPageSize ? '' : e.target.value })}
            >
              {[12, 24, 48, 96].map((n) => (
                <option key={n} value={n}>{n} / sayfa</option>
              ))}
            </select>
          </div>
        </div>
        <div className="toolbar-row toolbar-filters">
          <select
            aria-label="Form faktörü"
            className={get('form_factor') ? 'is-set' : ''}
            value={get('form_factor')}
            onChange={(e) => set({ form_factor: e.target.value })}
          >
            <option value="">Tüm türler</option>
            <option value="Laptop">Laptop</option>
            <option value="Masaüstü">Masaüstü</option>
          </select>
          {filtered && (
            <button
              type="button"
              className="toolbar-clear"
              onClick={() => set({ form_factor: '', search: '' })}
            >
              Filtreyi temizle
            </button>
          )}
        </div>
      </form>

      <ResultCount
        count={count}
        noun="sistem"
        filtered={filtered}
        ready={!loading && !outOfRange && loadedKey === `${queryString}|${reloadKey}`}
      />

      {loading ? (
        <p>Yükleniyor...</p>
      ) : outOfRange ? (
        <p className="empty">
          Bu sayfada kayıt yok.{' '}
          <button className="small" onClick={() => set({ page: '' })}>1. sayfaya dön</button>
        </p>
      ) : builds.length === 0 ? (
        <p className="empty">
          {filtered
            ? 'Filtreye uyan sistem yok.'
            : 'Henüz sistemin yok. "Yeni Sistem" ile ilkini ekle.'}
        </p>
      ) : (
        <>
        <div className="build-grid">
          {builds.map((b) => (
            <article key={b.id} className="build-card">
              <div className="build-card-head">
                <h3>
                  <Link to={`/builds/${b.id}`}>{b.name}</Link>
                </h3>
                <span className="badge ff">{b.form_factor}</span>
              </div>

              {b.component_details.length === 0 ? (
                <p className="dim">Parça eklenmemiş</p>
              ) : (
                <ul className="build-parts">
                  {sortedParts(b).map((c) => (
                    <li key={c.id}>
                      <TypeBadge type={c.type} />
                      <span>{c.brand} {c.name}</span>
                    </li>
                  ))}
                </ul>
              )}

              <p className="build-meta">
                {b.runs_count > 0 ? (
                  <>
                    <strong>{b.runs_count}</strong> test, son test {dateText(b.last_run_at)}
                  </>
                ) : (
                  <span className="dim">Henüz test yok</span>
                )}
              </p>

              <div className="build-card-actions">
                <Link className="btn" to={`/builds/${b.id}`}>Aç</Link>
                <button className="small danger" onClick={() => handleDelete(b)}>
                  Sil
                </button>
              </div>
            </article>
          ))}
        </div>
        <Pagination
          page={page}
          count={count}
          pageSize={pageSize}
          onChange={(p) => set({ page: p })}
        />
        </>
      )}
    </div>
  )
}
