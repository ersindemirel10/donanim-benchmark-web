import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'

export default function CompareTab({ buildId }) {
  const [runs, setRuns] = useState(null) // null: henüz yüklenmedi
  const [selected, setSelected] = useState('') // kullanıcının seçtiği yazılım id'si
  const [data, setData] = useState(null) // kıyas cevabı
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0) // "Tekrar dene" ile artar

  function retry() {
    setError('')
    setReloadKey((k) => k + 1)
  }

  // 1) Sistemin testleri çekilir: hangi yazılımlarla test yapıldığını bulmak için.
  // Liste sayfalı geldiği için tüm sayfalar sırayla okunur (yalnızca yazılım ve birim kullanılır).
  useEffect(() => {
    async function loadAll() {
      const all = []
      for (let page = 1; ; page += 1) {
        const data = await api.get(`/builds/${buildId}/runs/?page_size=100&page=${page}`)
        all.push(...data.results)
        if (!data.next) break
      }
      return all
    }
    let ignore = false // sistem değiştiyse eski cevabı yok say
    loadAll()
      .then((all) => {
        if (!ignore) setRuns(all)
      })
      .catch((err) => {
        if (!ignore) setError(err.message)
      })
    return () => {
      ignore = true
    }
  }, [buildId, reloadKey])

  // Testlerden yazılım listesi: id, ad, birim ve test sayısı
  const options = useMemo(() => {
    const map = new Map()
    for (const r of runs ?? []) {
      const item = map.get(r.software) ?? {
        id: r.software,
        name: r.software_name,
        unit: r.score_unit,
        count: 0,
      }
      item.count += 1
      map.set(r.software, item)
    }
    return [...map.values()]
  }, [runs])

  // Seçim yapılmadıysa sistemin en çok test ettiği yazılım kullanılır
  const activeId = useMemo(() => {
    if (selected) return selected
    if (options.length === 0) return ''
    const top = options.reduce((best, o) => (o.count > best.count ? o : best))
    return String(top.id)
  }, [selected, options])

  // 2) Seçili yazılım için profil kıyaslaması çekilir
  useEffect(() => {
    if (!activeId) return
    let ignore = false // yazılım hızlı değişirse eski cevap yenisini ezmesin
    api
      .get(`/builds/${buildId}/compare/?software=${activeId}`)
      .then((result) => {
        if (ignore) return
        setData(result)
        setError('')
      })
      .catch((err) => {
        if (!ignore) setError(err.message)
      })
    return () => {
      ignore = true
    }
  }, [buildId, activeId, reloadKey])

  const errorBox = error && (
    <p className="error" role="alert">
      {error}{' '}
      <button className="small" onClick={retry}>Tekrar dene</button>
    </p>
  )

  // Testler hiç yüklenemediyse seçilecek bir şey yok: sadece hata ve "Tekrar dene"
  if (runs === null) return errorBox || <p>Yükleniyor...</p>

  if (options.length === 0) {
    return (
      <div>
        <h3>Profil Kıyaslama</h3>
        <p className="empty">Kıyaslama için önce "Testler" sekmesinden test sonucu eklemelisin.</p>
      </div>
    )
  }

  // Seçilen yazılımın cevabı henüz gelmediyse (ya da eski yazılımın cevabı duruyorsa) bekle
  const ready = data && String(data.software_id) === String(activeId)
  const rows = ready ? data.rows : []
  const unit = ready ? data.score_unit : ''

  // Backend satırları ortalama skora göre azalan sırada verir: ilk satırın skoru en yüksektir.
  // Eşit skorlu birden fazla profil olabilir, rozet hepsine gösterilir.
  const bestScore = rows.length > 0 ? rows[0].avg_score : 0

  return (
    <div>
      <h3>Profil Kıyaslama</h3>

      <label className="inline-label">
        Yazılım
        <select value={activeId} onChange={(e) => setSelected(e.target.value)}>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} ({o.count} test)
            </option>
          ))}
        </select>
      </label>
      {errorBox}
      {!ready ? (
        error ? null : <p>Yükleniyor...</p>
      ) : (
        <ul className="compare-list">
          {rows.map((r) => {
            const name = r.profile_name ?? 'Profilsiz'
            const pct = bestScore > 0 ? (r.avg_score / bestScore) * 100 : 0
            const best = r.avg_score === bestScore && rows.length > 1
            return (
              <li key={r.profile_id ?? 'none'}>
                <div className="compare-head">
                  <strong>{name}</strong>
                  {best && <span className="badge ok">En yüksek</span>}
                  <span className="compare-score">
                    {r.avg_score} <span className="dim">{unit}</span>
                  </span>
                </div>
                <div
                  className="compare-track"
                  role="img"
                  aria-label={`${name}: ortalama skor ${r.avg_score}, en yüksek skorun yüzde ${Math.round(pct)} kadarı`}
                >
                  <div className={best ? 'compare-fill best' : 'compare-fill'} style={{ width: `${pct}%` }} />
                </div>
                <p className="compare-meta">
                  <span>{r.run_count} test</span>
                  {r.max_cpu_temp != null && <span>CPU maks. {r.max_cpu_temp} °C</span>}
                  {r.max_gpu_temp != null && <span>GPU maks. {r.max_gpu_temp} °C</span>}
                  {r.throttled_count > 0 ? (
                    <span className="badge bad">Throttle {r.throttled_count} / {r.run_count}</span>
                  ) : (
                    <span className="badge ok">Throttle yok</span>
                  )}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
