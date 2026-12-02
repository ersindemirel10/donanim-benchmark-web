import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import Pagination from '../Pagination.jsx'
import SortableTh from '../SortableTh.jsx'
import ToolbarSearch from '../ToolbarSearch.jsx'
import ResultCount from '../ResultCount.jsx'
import { useListQuery } from '../useListQuery.js'
import UserForm from './UserForm.jsx'

const dateText = (iso) => (iso ? new Date(iso).toLocaleDateString('tr-TR') : '-')

// Yönetim > Kullanıcılar: sayfalı, aramalı, filtreli liste; düzenleme, aktif/pasif ve silme.
export default function UsersTab() {
  const { user, updateUser } = useAuth()

  // Filtre, sıralama ve sayfa adres çubuğunda tutulur (sekme adı da orada: ?tab=users)
  const { get, set, page, pageSize, queryString } = useListQuery()
  const ordering = get('ordering')

  const [list, setList] = useState([])
  const [count, setCount] = useState(0)
  const [loadedKey, setLoadedKey] = useState('') // sonuçların geldiği istek (adres + yenileme sayacı)
  const [outOfRange, setOutOfRange] = useState(false) // istenen sayfa artık yok (404)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('') // işlem hatası (düzenle, sil...)
  const [loadError, setLoadError] = useState('') // liste yüklenemedi
  const [success, setSuccess] = useState('')
  const [editing, setEditing] = useState(null) // düzenlenen kullanıcı ya da null

  const [reloadKey, setReloadKey] = useState(0)
  const reload = () => setReloadKey((k) => k + 1)

  useEffect(() => {
    let ignore = false // bu istek eskidiyse (filtre değişti) cevabı yok say
    api
      .get(`/admin/users/?${queryString}`)
      .then((data) => {
        if (ignore) return
        setList(data.results)
        setCount(data.count)
        setLoadedKey(`${queryString}|${reloadKey}`)
        setOutOfRange(false)
        setLoadError('')
      })
      .catch((err) => {
        if (ignore) return
        if (err.status === 404) setOutOfRange(true)
        else setLoadError(err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [queryString, reloadKey])

  function handleSaved(saved) {
    setEditing(null)
    setError('')
    setSuccess(`"${saved.username}" güncellendi.`)
    // Yönetici kendini düzenlediyse menüdeki kullanıcı adı da güncellensin
    if (saved.id === user.id) {
      updateUser({ id: saved.id, username: saved.username, email: saved.email, is_staff: saved.is_staff })
    }
    reload()
  }

  async function toggleActive(target) {
    setError('')
    setSuccess('')
    try {
      await api.patch(`/admin/users/${target.id}/`, { is_active: !target.is_active })
      setSuccess(
        target.is_active
          ? `"${target.username}" pasifleştirildi, artık giriş yapamaz.`
          : `"${target.username}" tekrar aktif.`
      )
      reload()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(target) {
    const message =
      `"${target.username}" silinsin mi?\n\n` +
      `Kullanıcının ${target.builds_count} sistemi, bunların profilleri ve test sonuçları da silinir. ` +
      'Eklediği parça ve yazılımlar katalogda kalır.'
    if (!window.confirm(message)) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`/admin/users/${target.id}/`)
      if (editing?.id === target.id) setEditing(null) // açık form silinen kullanıcıya ait olabilir
      setSuccess(`"${target.username}" silindi.`)
      // Sayfadaki son kayıt silindiyse bir önceki sayfaya dön
      if (list.length === 1 && page > 1) set({ page: page - 1 })
      else reload()
    } catch (err) {
      setError(err.message)
    }
  }

  // Arama kutusu Enter ya da "Ara" ile gönderilir (her tuşta istek atılmaz)
  function handleSearch(e) {
    e.preventDefault()
    set({ search: new FormData(e.currentTarget).get('search').trim() })
  }

  const filtered = Boolean(get('search') || get('is_staff') || get('is_active'))
  const sortProps = { ordering, onSort: (value) => set({ ordering: value }) }

  return (
    <div>
      {loadError && (
        <p className="error" role="alert">
          {loadError}{' '}
          <button className="small" onClick={reload}>Tekrar dene</button>
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {success && <p className="success" role="status">{success}</p>}

      {editing && (
        <UserForm
          key={editing.id}
          target={editing}
          isSelf={editing.id === user.id}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}

      <form className="toolbar" onSubmit={handleSearch}>
        <div className="toolbar-row">
          <ToolbarSearch value={get('search')} placeholder="Kullanıcı adı veya e-posta ara, Enter ile ara" />
          <div className="toolbar-end">
            {/* Sıralama tablo başlıklarına tıklanarak yapılır */}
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
            aria-label="Rol"
            className={get('is_staff') ? 'is-set' : ''}
            value={get('is_staff')}
            onChange={(e) => set({ is_staff: e.target.value })}
          >
            <option value="">Tüm roller</option>
            <option value="true">Yöneticiler</option>
            <option value="false">Normal kullanıcılar</option>
          </select>
          <select
            aria-label="Durum"
            className={get('is_active') ? 'is-set' : ''}
            value={get('is_active')}
            onChange={(e) => set({ is_active: e.target.value })}
          >
            <option value="">Tüm durumlar</option>
            <option value="true">Aktif</option>
            <option value="false">Pasif</option>
          </select>
          {filtered && (
            <button
              type="button"
              className="toolbar-clear"
              onClick={() => set({ search: '', is_staff: '', is_active: '' })}
            >
              Filtreyi temizle
            </button>
          )}
        </div>
      </form>

      <ResultCount
        count={count}
        noun="kullanıcı"
        filtered={filtered}
        ready={!loading && !outOfRange && !loadError && loadedKey === `${queryString}|${reloadKey}`}
      />

      {loading ? (
        <p>Yükleniyor...</p>
      ) : outOfRange ? (
        <p className="empty">
          Bu sayfada kayıt yok.{' '}
          <button className="small" onClick={() => set({ page: '' })}>1. sayfaya dön</button>
        </p>
      ) : loadError ? null : list.length === 0 ? (
        <p className="empty">{filtered ? 'Filtreye uyan kullanıcı yok.' : 'Henüz kullanıcı yok.'}</p>
      ) : (
        <>
        <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <SortableTh label="Kullanıcı" field="username" {...sortProps} />
              <SortableTh label="E-posta" field="email" {...sortProps} />
              <SortableTh label="Kayıt" field="date_joined" {...sortProps} />
              <SortableTh label="Son giriş" field="last_login" {...sortProps} />
              <th className="num" title="Sistem sayısı">Sistem</th>
              <th className="num" title="Eklediği parça sayısı">Parça</th>
              <th className="num" title="Eklediği yazılım sayısı">Yazılım</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((u) => {
              const isSelf = u.id === user.id
              return (
                <tr key={u.id} className={u.is_active ? '' : 'inactive-row'}>
                  <td>
                    <strong>{u.username}</strong>
                    {isSelf && <span className="badge me user-badge">Sen</span>}
                    {u.is_staff && <span className="badge ok user-badge">Yönetici</span>}
                    {!u.is_active && <span className="badge bad user-badge">Pasif</span>}
                  </td>
                  <td>{u.email || '-'}</td>
                  <td>{dateText(u.date_joined)}</td>
                  <td>{dateText(u.last_login)}</td>
                  <td className="num">{u.builds_count}</td>
                  <td className="num">{u.components_count}</td>
                  <td className="num">{u.software_count}</td>
                  <td className="row-actions">
                    <button className="small" onClick={() => setEditing(u)}>Düzenle</button>
                    {/* Kendi hesabında pasifleştirme ve silme yok (sunucu da 409 verir) */}
                    {!isSelf && (
                      <>
                        <button className="small" onClick={() => toggleActive(u)}>
                          {u.is_active ? 'Pasifleştir' : 'Aktifleştir'}
                        </button>
                        <button className="small danger" onClick={() => handleDelete(u)}>Sil</button>
                      </>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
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
