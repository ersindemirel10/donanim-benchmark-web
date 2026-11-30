import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Pagination from '../Pagination.jsx'

const TYPE_ORDER = { CPU: 0, GPU: 1, RAM: 2 }
const PICKER_PAGE_SIZE = 8

// build verilirse düzenleme (PUT), verilmezse yeni sistem (POST)
export default function BuildForm({ build, onSaved, onCancel }) {
  const [name, setName] = useState(build?.name ?? '')
  const [formFactor, setFormFactor] = useState(build?.form_factor ?? 'Laptop')
  const [description, setDescription] = useState(build?.description ?? '')
  // Seçilen parçalar (tam nesne): arama sonuçları değişse de seçim kaybolmasın
  const [selected, setSelected] = useState(build?.component_details ?? [])

  // Parça seçici: katalog büyük ve sayfalı olduğu için aranarak seçilir
  const [pickType, setPickType] = useState('')
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('') // "Ara"ya basılınca uygulanan arama
  const [pickPage, setPickPage] = useState(1)
  const [found, setFound] = useState({ results: [], count: 0 })

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams({ page: pickPage, page_size: PICKER_PAGE_SIZE })
    if (pickType) params.set('type', pickType)
    if (query) params.set('search', query)
    let ignore = false // arama hızlı değişirse eski cevap yenisini ezmesin
    api
      .get(`/components/?${params}`)
      .then((data) => {
        if (!ignore) setFound(data)
      })
      .catch((err) => {
        if (ignore) return
        if (err.status === 404) setFound({ results: [], count: 0 })
        else setError(err.message)
      })
    return () => {
      ignore = true
    }
  }, [pickType, query, pickPage])

  function applySearch() {
    setQuery(searchText.trim())
    setPickPage(1)
  }

  function add(component) {
    if (!selected.some((c) => c.id === component.id)) setSelected([...selected, component])
  }

  function remove(id) {
    setSelected(selected.filter((c) => c.id !== id))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const payload = {
        name,
        form_factor: formFactor,
        description,
        components: selected.map((c) => c.id),
      }
      const saved = build
        ? await api.put(`/builds/${build.id}/`, payload)
        : await api.post('/builds/', payload)
      onSaved(saved, Boolean(build))
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const sortedSelected = [...selected].sort(
    (a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9),
  )
  const hasFilter = Boolean(pickType || query)

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h3>{build ? 'Sistemi Düzenle' : 'Yeni Sistem'}</h3>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="grid">
        <label>
          Sistem adı
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          Tür
          <select value={formFactor} onChange={(e) => setFormFactor(e.target.value)}>
            <option value="Laptop">Laptop</option>
            <option value="Masaüstü">Masaüstü</option>
          </select>
        </label>
      </div>

      <label>
        Açıklama
        <textarea
          rows="2"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>

      <h4>Seçilen parçalar ({selected.length})</h4>
      {sortedSelected.length === 0 ? (
        <p className="hint">Henüz parça seçilmedi. Aşağıdan arayıp ekle.</p>
      ) : (
        <ul className="part-list">
          {sortedSelected.map((c) => (
            <li key={c.id} className="part-row">
              <span>{`${c.type}: ${c.brand} ${c.name}`}</span>
              <button type="button" className="small danger" onClick={() => remove(c.id)}>
                Çıkar
              </button>
            </li>
          ))}
        </ul>
      )}

      <h4>Parça ekle</h4>
      <div className="filters">
        <select
          aria-label="Parça türü"
          value={pickType}
          onChange={(e) => {
            setPickType(e.target.value)
            setPickPage(1)
          }}
        >
          <option value="">Tüm türler</option>
          <option value="CPU">CPU</option>
          <option value="GPU">GPU</option>
          <option value="RAM">RAM</option>
        </select>
        <input
          value={searchText}
          placeholder="Marka veya model ara..."
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={(e) => {
            // Enter bu iç aramayı çalıştırır, sistem formunu göndermez
            if (e.key === 'Enter') {
              e.preventDefault()
              applySearch()
            }
          }}
        />
        <button type="button" className="btn" onClick={applySearch}>Ara</button>
      </div>

      {found.results.length === 0 ? (
        <p className="hint">
          {hasFilter
            ? 'Filtreye uyan parça yok.'
            : 'Katalogda parça yok. Önce "Parçalar" sayfasından parça ekle.'}
        </p>
      ) : (
        <>
          <ul className="part-list">
            {found.results.map((c) => {
              const added = selected.some((s) => s.id === c.id)
              return (
                <li key={c.id} className="part-row">
                  <span>{`${c.type}: ${c.brand} ${c.name}`}</span>
                  <button
                    type="button"
                    className="small"
                    disabled={added}
                    onClick={() => add(c)}
                  >
                    {added ? 'Eklendi' : 'Ekle'}
                  </button>
                </li>
              )
            })}
          </ul>
          <Pagination
            page={pickPage}
            count={found.count}
            pageSize={PICKER_PAGE_SIZE}
            onChange={setPickPage}
          />
        </>
      )}

      <div className="actions">
        <button type="submit" disabled={submitting}>
          {submitting ? 'Kaydediliyor...' : 'Kaydet'}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Vazgeç
        </button>
      </div>
    </form>
  )
}
