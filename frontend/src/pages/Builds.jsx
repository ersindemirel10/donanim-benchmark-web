import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api.js'
import Pagination from '../Pagination.jsx'
import SortableTh from '../SortableTh.jsx'
import { useListQuery } from '../useListQuery.js'
import BuildForm from './BuildForm.jsx'

export default function Builds() {
  // Filtre, sıralama ve sayfa adres çubuğunda tutulur; liste sunucudan sayfa sayfa gelir
  const { get, set, page, pageSize, queryString } = useListQuery()
  const ordering = get('ordering')

  const [builds, setBuilds] = useState([])
  const [count, setCount] = useState(0)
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
    api
      .get(`/builds/?${queryString}`)
      .then((data) => {
        setBuilds(data.results)
        setCount(data.count)
        setOutOfRange(false)
        setError('')
      })
      .catch((err) => {
        if (err.status === 404) setOutOfRange(true)
        else setError(err.message)
      })
      .finally(() => setLoading(false))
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
  const sortProps = { ordering, onSort: (value) => set({ ordering: value }) }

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

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      {formOpen && <BuildForm onSaved={handleSaved} onCancel={() => setFormOpen(false)} />}

      <form className="filters" onSubmit={handleSearch}>
        <select value={get('form_factor')} onChange={(e) => set({ form_factor: e.target.value })}>
          <option value="">Tüm türler</option>
          <option value="Laptop">Laptop</option>
          <option value="Masaüstü">Masaüstü</option>
        </select>
        {/* key: adres değişince (geri tuşu, filtre temizleme) kutu yeni değerle kurulur */}
        <input
          key={get('search')}
          name="search"
          defaultValue={get('search')}
          placeholder="Ad veya açıklama ara..."
        />
        <button type="submit" className="btn">Ara</button>
        {filtered && (
          <button
            type="button"
            className="secondary"
            onClick={() => set({ form_factor: '', search: '' })}
          >
            Filtreyi temizle
          </button>
        )}
        <select
          aria-label="Sayfa başına kayıt"
          value={pageSize}
          onChange={(e) => set({ page_size: e.target.value === '20' ? '' : e.target.value })}
        >
          {[10, 20, 50, 100].map((n) => (
            <option key={n} value={n}>{n} / sayfa</option>
          ))}
        </select>
      </form>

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
        <table>
          <thead>
            <tr>
              <SortableTh label="Ad" field="name" {...sortProps} />
              <SortableTh label="Tür" field="form_factor" {...sortProps} />
              <th>Parça sayısı</th>
              <SortableTh label="Eklenme" field="created_at" {...sortProps} />
              <th></th>
            </tr>
          </thead>
          <tbody>
            {builds.map((b) => (
              <tr key={b.id}>
                <td>
                  <Link to={`/builds/${b.id}`}>{b.name}</Link>
                </td>
                <td>{b.form_factor}</td>
                <td>{b.components.length}</td>
                <td>{new Date(b.created_at).toLocaleDateString('tr-TR')}</td>
                <td className="row-actions">
                  <Link className="small-link" to={`/builds/${b.id}`}>
                    Detay
                  </Link>
                  <button className="small danger" onClick={() => handleDelete(b)}>
                    Sil
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
