// Sıralama: alan seçici + yön düğmesi (↑ artan, ↓ azalan).
// options: [[alan, etiket, azalanBaşlasın], ...]; ordering ve yardımcılar için sortOptions.js'e bak.
import { buildOrdering, fieldOf, isDesc } from './sortOptions.js'

export default function SortControl({ ordering, options, onChange }) {
  const field = fieldOf(ordering)
  const desc = isDesc(ordering)

  function changeField(next) {
    // Yeni alanda doğal yön: sayısal alanlarda çoktan aza, metinde A-Z
    const startDesc = options.find(([f]) => f === next)?.[2] ?? false
    onChange(buildOrdering(next, startDesc))
  }

  return (
    <span className="sort-control">
      <select aria-label="Sıralama" value={field} onChange={(e) => changeField(e.target.value)}>
        {options.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      <button
        type="button"
        className="secondary sort-dir"
        aria-label={`Sıralama yönü: ${desc ? 'azalan' : 'artan'}. Değiştirmek için tıkla`}
        title={desc ? 'Azalan' : 'Artan'}
        onClick={() => onChange(buildOrdering(field, !desc))}
      >
        {desc ? '↓' : '↑'}
      </button>
    </span>
  )
}
