// Tıklanınca sıralayan tablo başlığı: artan → azalan → sıralamayı kaldır
export default function SortableTh({ label, field, ordering, onSort, className }) {
  const active = ordering === field ? 'asc' : ordering === '-' + field ? 'desc' : null

  function next() {
    if (active === 'asc') return '-' + field
    if (active === 'desc') return ''
    return field
  }

  return (
    <th className={className} aria-sort={active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : 'none'}>
      <button className="sort-button" onClick={() => onSort(next())}>
        {label}
        <span className="sort-arrow">{active === 'asc' ? '▲' : active === 'desc' ? '▼' : ''}</span>
      </button>
    </th>
  )
}
