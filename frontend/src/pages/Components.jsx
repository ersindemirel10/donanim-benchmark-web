import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import Pagination from '../Pagination.jsx'
import { useListQuery } from '../useListQuery.js'
import SortControl from '../SortControl.jsx'
import { hasSortField } from '../sortOptions.js'
import { clearedFilters, filterChangesForType, FILTER_PARAMS, filtersFor } from '../componentFilters.js'
import TypeBadge, { Dim } from '../TypeBadge.jsx'
import ComponentForm from './ComponentForm.jsx'

// Saat: CPU/GPU için "temel / boost", RAM için sadece hız, boşsa soluk "-"
function clockText(c) {
  if (c.base_clock_mhz == null && c.boost_clock_mhz == null) return <Dim />
  if (c.boost_clock_mhz == null) return c.base_clock_mhz
  if (c.base_clock_mhz == null) return c.boost_clock_mhz
  return `${c.base_clock_mhz} / ${c.boost_clock_mhz}`
}

// Boş değer soluk "-" olur
const num = (v, unit) => (v == null ? <Dim /> : unit ? `${v} ${unit}` : v)

// Kartta gösterilen değerler türe göre değişir: [etiket, değer]
function statsOf(c) {
  if (c.type === 'RAM') {
    const kind = [c.memory_type, c.cas_latency != null ? `CL${c.cas_latency}` : null].filter(Boolean)
    return [
      ['Bellek', num(c.memory_gb, 'GB')],
      ['Hız', num(c.base_clock_mhz, 'MHz')],
      ['Tür', kind.length ? kind.join(', ') : <Dim />],
    ]
  }
  const stats = []
  if (c.type === 'GPU') stats.push(['VRAM', num(c.memory_gb, 'GB')])
  else stats.push(['Çekirdek', num(c.cores)])
  stats.push(['Saat', c.base_clock_mhz == null && c.boost_clock_mhz == null ? <Dim /> : `${clockText(c)} MHz`])
  stats.push(['TDP', num(c.tdp_w, 'W')])
  stats.push(['Sıcaklık sınırı', num(c.max_temp_c, '°C')])
  return stats
}

// TDP'nin türe göre kaba bir üst sınıra oranı (kartta küçük çubuk için); RAM'de TDP yok
const TDP_SCALE = { CPU: 300, GPU: 600 }
function tdpPercent(c) {
  if (c.tdp_w == null || !TDP_SCALE[c.type]) return null
  return Math.min(100, Math.round((c.tdp_w / TDP_SCALE[c.type]) * 100))
}

// Sıralama alanları türe göre değişir. Türe özgü alanlar (TDP, sıcaklık sınırı...) bazı türlerde
// boştur ve boşlar sona gider; "Tüm türler"de bunları sunmak parçaların süzülmüş gibi görünmesine yol açar.
// [alan, etiket, azalan başlasın]
const SORT_COMMON = [
  ['id', 'Eklenme sırası', false],
  ['brand', 'Marka', false],
  ['name', 'Model', false],
]
const SORT_BY_TYPE = {
  CPU: [
    ['tdp_w', 'TDP', true],
    ['max_temp_c', 'Sıcaklık sınırı', true],
    ['cores', 'Çekirdek', true],
  ],
  GPU: [
    ['tdp_w', 'TDP', true],
    ['max_temp_c', 'Sıcaklık sınırı', true],
    ['memory_gb', 'VRAM', true],
  ],
  RAM: [
    ['memory_gb', 'Bellek', true],
    ['base_clock_mhz', 'Hız', true],
  ],
}
const sortOptionsFor = (type) => [...SORT_COMMON, ...(SORT_BY_TYPE[type] ?? [])]

export default function Components() {
  const { user } = useAuth()

  // Filtre, sıralama ve sayfa adres çubuğunda tutulur; liste sunucudan sayfa sayfa gelir
  const { get, set, page, pageSize, defaultPageSize, queryString } = useListQuery(12)
  const ordering = get('ordering')

  const [components, setComponents] = useState([])
  const [count, setCount] = useState(0)
  const [loadedKey, setLoadedKey] = useState('') // sonuçların geldiği istek (adres + yenileme sayacı)
  const [outOfRange, setOutOfRange] = useState(false) // istenen sayfa artık yok (404)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // formOpen: false = kapalı, 'new' = yeni parça, nesne = düzenlenen parça
  const [formOpen, setFormOpen] = useState(false)
  // Her "Düzenle"/"Yeni" tıklamasında form sıfırdan açılsın (reddedilen eski değer kalmasın)
  const [formNonce, setFormNonce] = useState(0)
  function openForm(target) {
    setError('')
    setSuccess('')
    setFormNonce((n) => n + 1)
    setFormOpen(target)
  }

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

  const filtered = Boolean(get('type') || get('search') || FILTER_PARAMS.some((p) => get(p)))

  return (
    <div>
      <div className="page-header">
        <h2>Parçalar</h2>
        {user && !formOpen && (
          <button className="btn" onClick={() => openForm('new')}>
            Yeni Parça
          </button>
        )}
      </div>

      {!user && <p className="hint">Parça eklemek için giriş yapmalısın.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {success && <p className="success" role="status">{success}</p>}

      {formOpen && (
        <ComponentForm
          key={`${formOpen === 'new' ? 'new' : formOpen.id}-${formNonce}`}
          component={formOpen === 'new' ? null : formOpen}
          onSaved={handleSaved}
          onCancel={() => setFormOpen(false)}
        />
      )}

      <form className="toolbar" onSubmit={handleSearch}>
        <div className="toolbar-row">
          <div className="toolbar-search">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M13 13l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            {/* key: adres değişince (geri tuşu, filtre temizleme) kutu yeni değerle kurulur.
                Enter ile aranır, her tuşta istek atılmaz. */}
            <input
              key={get('search')}
              name="search"
              type="search"
              aria-label="Ara"
              defaultValue={get('search')}
              placeholder="Marka veya model ara, Enter ile ara"
            />
          </div>
          <div className="toolbar-end">
            <SortControl
              ordering={ordering}
              options={sortOptionsFor(get('type'))}
              onChange={(value) => set({ ordering: value })}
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
            aria-label="Tür"
            className={get('type') ? 'is-set' : ''}
            value={get('type')}
            onChange={(e) => {
              const type = e.target.value
              // Seçili sıralama yeni türde yoksa varsayılana dön; yeni türde olmayan ek filtreler de temizlenir
              set({
                type,
                ordering: hasSortField(sortOptionsFor(type), ordering) ? ordering : '',
                ...filterChangesForType(type, get),
              })
            }}
          >
            <option value="">Tüm türler</option>
            <option value="CPU">CPU</option>
            <option value="GPU">GPU</option>
            <option value="RAM">RAM</option>
          </select>
          {filtersFor(get('type')).map(([param, label, options]) => (
            <select
              key={param}
              aria-label={label}
              className={get(param) ? 'is-set' : ''}
              value={get(param)}
              onChange={(e) => set({ [param]: e.target.value })}
            >
              <option value="">{label}</option>
              {options.map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </select>
          ))}
          {filtered && (
            <button
              type="button"
              className="toolbar-clear"
              onClick={() =>
                set({
                  type: '',
                  search: '',
                  ordering: hasSortField(sortOptionsFor(''), ordering) ? ordering : '',
                  ...clearedFilters(),
                })
              }
            >
              Filtreyi temizle
            </button>
          )}
        </div>
      </form>

      {!loading && !outOfRange && loadedKey === `${queryString}|${reloadKey}` && (
        <p className="result-count">
          <strong>{count}</strong> parça{filtered ? ' bulundu' : ''}
        </p>
      )}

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
        <div className="component-grid">
          {components.map((c) => {
            const canEdit = user && (user.is_staff || c.created_by === user.id)
            const stats = statsOf(c)
            const tdpShare = tdpPercent(c)
            return (
              <article key={c.id} className={`component-card type-${c.type.toLowerCase()}`}>
                <div className="component-card-head">
                  <TypeBadge type={c.type} />
                  <span className="component-brand">{c.brand}</span>
                </div>
                <h3>{c.name}</h3>
                <dl className="part-stats">
                  {stats.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {tdpShare !== null && (
                  <div className="tdp-meter" aria-hidden="true" title="TDP, türün üst sınırına göre">
                    <i style={{ width: `${tdpShare}%` }} />
                  </div>
                )}
                {/* Düzenle/Sil parçayı ekleyen kullanıcıya ve yöneticiye görünür */}
                {canEdit ? (
                  <div className="component-card-actions">
                    <button className="small" onClick={() => openForm(c)}>
                      Düzenle
                    </button>
                    <button className="small danger" onClick={() => handleDelete(c)}>
                      Sil
                    </button>
                  </div>
                ) : (
                  user && (
                    // Görünmez yer tutucu: düzenleyemediğin kartlar da aynı boyda kalsın,
                    // yoksa sayfadan sayfaya liste boyu değişir ve sayfa düğmeleri kayar
                    <div className="component-card-actions is-placeholder" aria-hidden="true">
                      <button className="small" tabIndex={-1}>Düzenle</button>
                      <button className="small danger" tabIndex={-1}>Sil</button>
                    </div>
                  )
                )}
              </article>
            )
          })}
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
