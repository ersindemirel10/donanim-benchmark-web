import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Pagination from '../Pagination.jsx'
import SortableTh from '../SortableTh.jsx'
import SortControl from '../SortControl.jsx'
import ResultCount from '../ResultCount.jsx'
import { defaultSort } from '../sortOptions.js'
import { useListQuery } from '../useListQuery.js'
import { useScrollIntoView } from '../useScrollIntoView.js'
import RunForm from './RunForm.jsx'

// Sıcaklığın parçanın sınırına oranı: %85 altı rahat, %85-95 sınıra yakın, %95 ve üstü kritik
function tempLevel(temp, limit) {
  if (temp == null || !limit) return null
  const ratio = temp / limit
  if (ratio >= 0.95) return { name: 'hot', text: 'kritik' }
  if (ratio >= 0.85) return { name: 'warm', text: 'sınıra yakın' }
  return { name: 'cool', text: 'rahat' }
}

// Sıralama: varsayılan en yeni önce. Tablo başlıklarıyla aynı alanlar.
const SORT_OPTIONS = [
  ['created_at', 'Tarih', true],
  ['score', 'Skor', true],
  ['max_cpu_temp_c', 'CPU sıcaklığı', true],
  ['max_gpu_temp_c', 'GPU sıcaklığı', true],
]
const SORT = defaultSort('-created_at')

export default function RunsTab({ buildId, limits = {} }) {
  // Filtre, sıralama ve sayfa adres çubuğunda tutulur; testler sunucudan sayfa sayfa gelir
  const { get, set, page, pageSize, queryString } = useListQuery()
  const ordering = get('ordering')

  const [runs, setRuns] = useState([])
  const [count, setCount] = useState(0)
  const [loadedKey, setLoadedKey] = useState('') // sonuçların geldiği istek (adres + yenileme sayacı)
  const [outOfRange, setOutOfRange] = useState(false) // istenen sayfa artık yok (404)
  const [profiles, setProfiles] = useState([])
  const [softwareList, setSoftwareList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState(null) // { type: 'success' | 'warning', text }

  const [formOpen, setFormOpen] = useState(false)
  const [noteEdit, setNoteEdit] = useState(null) // notu düzenlenen test
  const [noteDraft, setNoteDraft] = useState('')
  // Aşağıdaki bir testin notunu düzenleyince form üstte kalıp kaybolmasın
  const noteFormRef = useScrollIntoView([noteEdit])

  const [reloadKey, setReloadKey] = useState(0)
  const reload = () => setReloadKey((k) => k + 1)

  // Profil adları ve yazılım listesi (filtre ve formdaki açılır listeler). Hazır yazılım
  // listesi küçüktür, en büyük sayfa boyutuyla tek seferde alınır.
  useEffect(() => {
    Promise.all([api.get(`/builds/${buildId}/profiles/`), api.get('/software/?page_size=100')])
      .then(([profileList, softwareData]) => {
        setProfiles(profileList)
        setSoftwareList(softwareData.results)
      })
      .catch((err) => setError(err.message))
  }, [buildId])

  // Testler: filtre, sıralama ve sayfaya göre sunucudan gelir
  useEffect(() => {
    let ignore = false // bu istek eskidiyse (filtre değişti) cevabı yok say
    api
      .get(`/builds/${buildId}/runs/?${queryString}`)
      .then((data) => {
        if (ignore) return
        setRuns(data.results)
        setCount(data.count)
        setLoadedKey(`${queryString}|${reloadKey}`)
        setOutOfRange(false)
        setError('')
      })
      .catch((err) => {
        if (ignore) return
        if (err.status === 404 && page > 1) setOutOfRange(true)
        else setError(err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
    // page yalnızca 404'ün sayfa kaynaklı olup olmadığını ayırmak için okunur
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, queryString, reloadKey])

  function handleSaved(saved) {
    setFormOpen(false)
    setError('')
    if (saved.throttled) {
      setMessage({
        type: 'warning',
        text: `Test eklendi. Termal darboğaz tespit edildi: ${saved.throttle_reason}`,
      })
    } else {
      setMessage({ type: 'success', text: 'Test eklendi. Termal darboğaz yok.' })
    }
    reload()
  }

  function startNoteEdit(run) {
    setNoteEdit(run)
    setNoteDraft(run.notes)
    setMessage(null)
    setError('')
  }

  async function saveNote(e) {
    e.preventDefault()
    try {
      // Test sonucunda sadece not değiştirilebilir (PATCH)
      await api.patch(`/runs/${noteEdit.id}/`, { notes: noteDraft })
      setNoteEdit(null)
      setMessage({ type: 'success', text: 'Not güncellendi.' })
      reload()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(run) {
    if (!window.confirm(`"${run.software_name}" test sonucu silinsin mi?`)) return
    setError('')
    setMessage(null)
    try {
      await api.delete(`/runs/${run.id}/`)
      setMessage({ type: 'success', text: 'Test silindi.' })
      reload()
    } catch (err) {
      setError(err.message)
    }
  }

  const profileName = (id) => profiles.find((p) => p.id === id)?.name ?? '-'
  // Sıcaklık + sınıra göre renkli nokta (renk tek başına bilgi taşımasın diye title ve okuyucu metni de var)
  const tempCell = (temp, limit) => {
    if (temp === null || temp === undefined) return <span className="dim">-</span>
    const level = tempLevel(temp, limit)
    if (!level) return temp
    return (
      <span title={`Sınır ${limit} °C: ${level.text}`}>
        <span className={`temp-dot ${level.name}`} aria-hidden="true" />
        {temp}
        <span className="sr-only"> ({level.text})</span>
      </span>
    )
  }
  const hasLimits = limits.cpu != null || limits.gpu != null

  const filtered = Boolean(get('software') || get('profile') || get('throttled'))
  const sortProps = { ordering, onSort: (value) => set({ ordering: value }) }

  return (
    <div>
      <div className="page-header">
        <h3>Benchmark Testleri</h3>
        {!formOpen && (
          <button className="btn" onClick={() => setFormOpen(true)}>
            Yeni Test
          </button>
        )}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {message && <p className={message.type} role="status">{message.text}</p>}

      {formOpen && (
        <RunForm
          buildId={buildId}
          profiles={profiles}
          softwareList={softwareList}
          onSaved={handleSaved}
          onCancel={() => setFormOpen(false)}
        />
      )}

      {noteEdit && (
        <form className="card" ref={noteFormRef} onSubmit={saveNote}>
          <h3>Notu Düzenle: {noteEdit.software_name}</h3>
          <p className="hint">Ölçüm değerleri sonradan değiştirilemez, sadece not güncellenebilir.</p>
          <textarea rows="2" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
          <div className="actions">
            <button type="submit">Kaydet</button>
            <button type="button" className="secondary" onClick={() => setNoteEdit(null)}>
              Vazgeç
            </button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <div className="toolbar-row">
          <select
            aria-label="Yazılım"
            className={get('software') ? 'is-set' : ''}
            value={get('software')}
            onChange={(e) => set({ software: e.target.value })}
          >
            <option value="">Tüm yazılımlar</option>
            {softwareList.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            aria-label="Profil"
            className={get('profile') ? 'is-set' : ''}
            value={get('profile')}
            onChange={(e) => set({ profile: e.target.value })}
          >
            <option value="">Tüm profiller</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <label className="inline-label toolbar-check">
            <input
              type="checkbox"
              checked={get('throttled') === 'true'}
              onChange={(e) => set({ throttled: e.target.checked ? 'true' : '' })}
            />
            Sadece throttle
          </label>
          {filtered && (
            <button
              type="button"
              className="toolbar-clear toolbar-clear-inline"
              onClick={() => set({ software: '', profile: '', throttled: '' })}
            >
              Filtreyi temizle
            </button>
          )}
          <div className="toolbar-end">
            <SortControl
              ordering={SORT.current(ordering)}
              options={SORT_OPTIONS}
              onChange={(value) => set({ ordering: SORT.fromControl(value) })}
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
      </div>

      <ResultCount
        count={count}
        noun="test"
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
      ) : runs.length === 0 ? (
        <p className="empty">
          {filtered
            ? 'Filtreye uyan test yok.'
            : 'Bu sistem için henüz test sonucu yok.'}
        </p>
      ) : (
        <>
        <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <SortableTh label="Tarih" field="created_at" {...sortProps} />
              <th>Yazılım</th>
              <SortableTh label="Skor" field="score" className="num" {...sortProps} />
              <SortableTh label="CPU °C" field="max_cpu_temp_c" className="num" {...sortProps} />
              <SortableTh label="GPU °C" field="max_gpu_temp_c" className="num" {...sortProps} />
              <th>Profil</th>
              <th>Durum</th>
              <th>Not</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id} className={r.throttled ? 'throttled-row' : ''}>
                <td>{new Date(r.created_at).toLocaleString('tr-TR')}</td>
                <td>{r.software_name}</td>
                <td className="num">
                  <strong>{r.score}</strong> <span className="dim">{r.score_unit}</span>
                </td>
                <td className="num temp">{tempCell(r.max_cpu_temp_c, limits.cpu)}</td>
                <td className="num temp">{tempCell(r.max_gpu_temp_c, limits.gpu)}</td>
                <td>{r.profile ? profileName(r.profile) : <span className="dim">-</span>}</td>
                <td>
                  {r.throttled ? (
                    <>
                      <span className="badge bad">Throttle</span>
                      <div className="reason">{r.throttle_reason}</div>
                    </>
                  ) : (
                    <span className="badge ok">Normal</span>
                  )}
                </td>
                <td>{r.notes || <span className="dim">-</span>}</td>
                <td className="row-actions">
                  <button className="small" onClick={() => startNoteEdit(r)}>
                    Notu düzenle
                  </button>
                  <button className="small danger" onClick={() => handleDelete(r)}>
                    Sil
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {hasLimits && (
          <p className="temp-legend">
            Sıcaklık noktası, parçanın maks. sıcaklığına göre:
            <span><i className="temp-dot cool" /> %85 altı</span>
            <span><i className="temp-dot warm" /> %85–95</span>
            <span><i className="temp-dot hot" /> %95 ve üstü</span>
          </p>
        )}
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
