// Sayfa numaraları: ilk, son ve aktif sayfanın yakını; aralar "…" olur. Örn: 1 … 4 5 6 … 51
function pageItems(page, pages) {
  const wanted = new Set([1, pages, page - 1, page, page + 1])
  const sorted = [...wanted].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b)
  const items = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) items.push('gap-' + p)
    items.push(p)
  })
  return items
}

export default function Pagination({ page, count, pageSize, onChange }) {
  if (count === 0) return null
  const pages = Math.ceil(count / pageSize)
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, count)

  return (
    <nav className="pagination" aria-label="Sayfalar">
      <span className="pagination-info">
        {from === to ? `${from} / ${count}` : `${from}–${to} / ${count}`} kayıt
      </span>
      <div className="pagination-buttons">
        <button type="button" className="small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Önceki
        </button>
        {pageItems(page, pages).map((item) =>
          typeof item === 'string' ? (
            <span key={item} className="pagination-gap">…</span>
          ) : (
            <button
              key={item}
              type="button"
              className={item === page ? 'small page-current' : 'small'}
              aria-current={item === page ? 'page' : undefined}
              onClick={() => onChange(item)}
            >
              {item}
            </button>
          ),
        )}
        <button type="button" className="small" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Sonraki
        </button>
      </div>
    </nav>
  )
}
