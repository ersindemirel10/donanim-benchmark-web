import { useSearchParams } from 'react-router-dom'

// Liste sayfalarının filtre, sıralama ve sayfa bilgisini adres çubuğunda tutar
// (örn. /components?type=CPU&search=ryzen&page=3). Böylece sayfa yenilenince, geri tuşuna
// basınca ya da adres paylaşılınca aynı liste açılır.
export function useListQuery() {
  const [params, setParams] = useSearchParams()

  const get = (name) => params.get(name) ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const pageSize = Number(params.get('page_size')) || 20

  // changes: { type: 'CPU', search: '' }  (boş değer parametreyi kaldırır)
  // Sayfa dışında bir şey değişirse 1. sayfaya dönülür; sonuç sayısı değişmiş olabilir.
  function set(changes) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value == null) next.delete(key)
      else next.set(key, String(value))
    }
    const pageChanged = 'page' in changes
    if (!pageChanged) next.delete('page')
    // Sayfa geçişleri geri tuşuyla dönülebilsin; filtre değişiklikleri geçmişi doldurmasın
    setParams(next, { replace: !pageChanged })
  }

  return { get, set, page, pageSize, queryString: params.toString() }
}
