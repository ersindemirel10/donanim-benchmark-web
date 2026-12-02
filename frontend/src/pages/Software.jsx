import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import Pagination from '../Pagination.jsx'
import CategoryIcon from '../CategoryIcon.jsx'
import SortControl from '../SortControl.jsx'
import ToolbarSearch from '../ToolbarSearch.jsx'
import ResultCount from '../ResultCount.jsx'
import { useListQuery } from '../useListQuery.js'
import TypeBadge from '../TypeBadge.jsx'
import SoftwareForm from './SoftwareForm.jsx'

// Sıralama alanları: yalnızca her kayıtta dolu olanlar (sunucu id, name, category'ye izin verir)
// [alan, etiket, azalan başlasın]
const SORT_OPTIONS = [
  ['id', 'Eklenme sırası', false],
  ['name', 'Ad', false],
  ['category', 'Kategori', false],
]

export default function Software() {
  const { user } = useAuth()

  // Filtre, sıralama ve sayfa adres çubuğunda tutulur; liste sunucudan sayfa sayfa gelir
  const { get, set, page, pageSize, queryString } = useListQuery()
  const ordering = get('ordering')

  const [list, setList] = useState([])
  const [count, setCount] = useState(0)
  const [loadedKey, setLoadedKey] = useState('') // sonuçların geldiği istek (adres + yenileme sayacı)
  const [outOfRange, setOutOfRange] = useState(false) // istenen sayfa artık yok (404)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // formOpen: false = kapalı, 'new' = yeni yazılım, nesne = düzenlenen yazılım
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
      .get(`/software/?${queryString}`)
      .then((data) => {
        if (ignore) return
        setList(data.results)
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
    setSuccess(wasEdit ? 'Yazılım güncellendi.' : 'Yazılım eklendi.')
    reload()
  }

  async function handleDelete(item) {
    if (!window.confirm(`"${item.name}" silinsin mi?`)) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`/software/${item.id}/`)
      setFormOpen(false) // açık düzenleme formu silinen yazılıma ait olabilir, eski kalmasın
      setSuccess('Yazılım silindi.')
      reload()
    } catch (err) {
      // örn. 409: yazılım test sonuçlarında kullanılıyor, 403: başkasına ait
      setError(err.message)
    }
  }

  // Arama kutusu Enter ya da "Ara" ile gönderilir (her tuşta istek atılmaz)
  function handleSearch(e) {
    e.preventDefault()
    set({ search: new FormData(e.currentTarget).get('search').trim() })
  }

  const filtered = Boolean(get('category') || get('search'))

  // Kaydı kimin eklediği: hazır kayıtların sahibi yoktur
  function ownerLabel(item) {
    if (item.created_by === null) return <span className="dim">Hazır kayıt</span>
    if (user && item.created_by === user.id) return <span className="badge me">Sen</span>
    return <span className="dim">Başka kullanıcı</span>
  }

  return (
    <div>
      <div className="page-header">
        <h2>Benchmark Yazılımları</h2>
        {user && !formOpen && (
          <button className="btn" onClick={() => openForm('new')}>
            Yeni Yazılım
          </button>
        )}
      </div>

      <p className="hint">
        {!user
          ? 'Yazılım eklemek için giriş yapmalısın.'
          : user.is_staff
            ? 'Yönetici olarak tüm kayıtları değiştirebilirsin.'
            : 'Sadece kendi eklediğin yazılımları değiştirebilirsin.'}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {success && <p className="success" role="status">{success}</p>}

      {formOpen && (
        <SoftwareForm
          key={`${formOpen === 'new' ? 'new' : formOpen.id}-${formNonce}`}
          software={formOpen === 'new' ? null : formOpen}
          onSaved={handleSaved}
          onCancel={() => setFormOpen(false)}
        />
      )}

      <form className="toolbar" onSubmit={handleSearch}>
        <div className="toolbar-row">
          <ToolbarSearch value={get('search')} placeholder="Yazılım ara, Enter ile ara" />
          <div className="toolbar-end">
            <SortControl
              ordering={ordering}
              options={SORT_OPTIONS}
              onChange={(value) => set({ ordering: value })}
            />
            <select
              aria-label="Sayfa başına kayıt"
              value={pageSize}
              onChange={(e) => set({ page_size: e.target.value === '20' ? '' : e.target.value })}
            >
              {[5, 10, 20, 50, 100].map((n) => (
                <option key={n} value={n}>{n} / sayfa</option>
              ))}
            </select>
          </div>
        </div>
        <div className="toolbar-row toolbar-filters">
          <select
            aria-label="Kategori"
            className={get('category') ? 'is-set' : ''}
            value={get('category')}
            onChange={(e) => set({ category: e.target.value })}
          >
            <option value="">Tüm kategoriler</option>
            <option value="CPU">CPU</option>
            <option value="GPU">GPU</option>
            <option value="Genel">Genel</option>
          </select>
          {filtered && (
            <button
              type="button"
              className="toolbar-clear"
              onClick={() => set({ category: '', search: '' })}
            >
              Filtreyi temizle
            </button>
          )}
        </div>
      </form>

      <ResultCount
        count={count}
        noun="yazılım"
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
      ) : list.length === 0 ? (
        <p className="empty">{filtered ? 'Filtreye uyan yazılım yok.' : 'Henüz yazılım yok.'}</p>
      ) : (
        <>
        <ul className="software-list">
          {list.map((s) => (
            <li key={s.id} className={`software-row cat-${s.category.toLowerCase()}`}>
              <span className="software-icon">
                <CategoryIcon category={s.category} />
              </span>
              <div className="software-main">
                <strong>{s.name}</strong>
                <small className="sub">
                  {s.score_unit ? `Skor birimi: ${s.score_unit}` : 'Skor birimi yok'}
                </small>
              </div>
              <TypeBadge type={s.category} />
              <span className="software-owner">{ownerLabel(s)}</span>
              {/* Düzenle/Sil yazılımı ekleyen kullanıcıya ve yöneticiye görünür */}
              <span className="software-actions">
                {user && (user.is_staff || s.created_by === user.id) && (
                  <>
                    <button className="small" onClick={() => openForm(s)}>
                      Düzenle
                    </button>
                    <button className="small danger" onClick={() => handleDelete(s)}>
                      Sil
                    </button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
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
