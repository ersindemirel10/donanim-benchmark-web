import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import Pagination from '../Pagination.jsx'
import SortableTh from '../SortableTh.jsx'
import { useListQuery } from '../useListQuery.js'
import TypeBadge, { Dim } from '../TypeBadge.jsx'
import ComponentForm from './ComponentForm.jsx'

// Saat sütunu: CPU/GPU için "temel / boost", RAM için sadece hız, boşsa soluk "-"
function clockText(c) {
  if (c.base_clock_mhz == null && c.boost_clock_mhz == null) return <Dim />
  if (c.boost_clock_mhz == null) return c.base_clock_mhz
  if (c.base_clock_mhz == null) return c.boost_clock_mhz
  return `${c.base_clock_mhz} / ${c.boost_clock_mhz}`
}

// Sayısal sütunlarda boş değer soluk "-" olur
const num = (v) => (v == null ? <Dim /> : v)

// RAM için model adının altına bellek türü ve CL değeri küçük yazılır
function ramDetail(c) {
  if (c.type !== 'RAM') return null
  const parts = [c.memory_type, c.cas_latency != null ? `CL${c.cas_latency}` : null].filter(Boolean)
  return parts.length ? <small className="sub">{parts.join(', ')}</small> : null
}

export default function Components() {
  const { user } = useAuth()

  // Filtre, sıralama ve sayfa adres çubuğunda tutulur; liste sunucudan sayfa sayfa gelir
  const { get, set, page, pageSize, queryString } = useListQuery()
  const ordering = get('ordering')

  const [components, setComponents] = useState([])
  const [count, setCount] = useState(0)
  const [outOfRange, setOutOfRange] = useState(false) // istenen sayfa artık yok (404)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // formOpen: false = kapalı, 'new' = yeni parça, nesne = düzenlenen parça
  const [formOpen, setFormOpen] = useState(false)

  // Listeyi yeniden çekmek için bu sayacı artırırız (kayıt/silme sonrası)
  const [reloadKey, setReloadKey] = useState(0)
  const reload = () => setReloadKey((k) => k + 1)

  useEffect(() => {
    let ignore = false // bu istek eskidiyse (filtre değişti) cevabı yok say
    api
      .get(`/components/?${queryString}`)
      .then((data) => {
        if (ignore) return
        setComponents(data.results)
        setCount(data.count)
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

  function handleSaved(saved, wasEdit) {
    setFormOpen(false)
    setError('')
    setSuccess(wasEdit ? 'Parça güncellendi.' : 'Parça eklendi.')
    reload()
  }

  async function handleDelete(component) {
    if (!window.confirm(`"${component.brand} ${component.name}" silinsin mi?`)) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`/components/${component.id}/`)
      setFormOpen(false) // açık düzenleme formu silinen parçaya ait olabilir, eski kalmasın
      setSuccess('Parça silindi.')
      reload()
    } catch (err) {
      // örn. 409: parça bir sistemde kullanılıyor, 403: parça başkasına ait
      setError(err.message)
    }
  }

  // Arama kutusu Enter ya da "Ara" ile gönderilir (her tuşta istek atılmaz)
  function handleSearch(e) {
    e.preventDefault()
    set({ search: new FormData(e.currentTarget).get('search').trim() })
  }

  const filtered = Boolean(get('type') || get('search'))
  const sortProps = { ordering, onSort: (value) => set({ ordering: value }) }

  return (
    <div>
      <div className="page-header">
        <h2>Parçalar</h2>
        {user && !formOpen && (
          <button className="btn" onClick={() => setFormOpen('new')}>
            Yeni Parça
          </button>
        )}
      </div>

      {!user && <p className="hint">Parça eklemek için giriş yapmalısın.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {success && <p className="success" role="status">{success}</p>}

      {formOpen && (
        <ComponentForm
          key={formOpen === 'new' ? 'new' : formOpen.id}
          component={formOpen === 'new' ? null : formOpen}
          onSaved={handleSaved}
          onCancel={() => setFormOpen(false)}
        />
      )}

      <form className="filters" onSubmit={handleSearch}>
        <select value={get('type')} onChange={(e) => set({ type: e.target.value })}>
          <option value="">Tüm türler</option>
          <option value="CPU">CPU</option>
          <option value="GPU">GPU</option>
          <option value="RAM">RAM</option>
        </select>
        {/* key: adres değişince (geri tuşu, filtre temizleme) kutu yeni değerle kurulur */}
        <input
          key={get('search')}
          name="search"
          defaultValue={get('search')}
          placeholder="Marka veya model ara..."
        />
        <button type="submit" className="btn">Ara</button>
        {filtered && (
          <button
            type="button"
            className="secondary"
            onClick={() => set({ type: '', search: '' })}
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
      ) : components.length === 0 ? (
        <p className="empty">{filtered ? 'Filtreye uyan parça yok.' : 'Henüz parça yok.'}</p>
      ) : (
        <>
        <table>
          <thead>
            <tr>
              <SortableTh label="Tür" field="type" {...sortProps} />
              <SortableTh label="Marka" field="brand" {...sortProps} />
              <SortableTh label="Model" field="name" {...sortProps} />
              <SortableTh label="Çekirdek" field="cores" className="num" {...sortProps} />
              <SortableTh label="Saat (MHz)" field="base_clock_mhz" className="num" {...sortProps} />
              <SortableTh label="TDP (W)" field="tdp_w" className="num" {...sortProps} />
              <SortableTh label="Maks. °C" field="max_temp_c" className="num" {...sortProps} />
              <SortableTh label="Bellek (GB)" field="memory_gb" className="num" {...sortProps} />
              <th></th>
            </tr>
          </thead>
          <tbody>
            {components.map((c) => (
              <tr key={c.id}>
                <td><TypeBadge type={c.type} /></td>
                <td>{c.brand}</td>
                <td>
                  {c.name}
                  {ramDetail(c)}
                </td>
                <td className="num">{num(c.cores)}</td>
                <td className="num">{clockText(c)}</td>
                <td className="num">{num(c.tdp_w)}</td>
                <td className="num">{num(c.max_temp_c)}</td>
                <td className="num">{num(c.memory_gb)}</td>
                <td className="row-actions">
                  {/* Düzenle/Sil parçayı ekleyen kullanıcıya ve yöneticiye görünür */}
                  {user && (user.is_staff || c.created_by === user.id) && (
                    <>
                      <button className="small" onClick={() => setFormOpen(c)}>
                        Düzenle
                      </button>
                      <button className="small danger" onClick={() => handleDelete(c)}>
                        Sil
                      </button>
                    </>
                  )}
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
