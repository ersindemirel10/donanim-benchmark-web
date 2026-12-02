// Araç çubuğunun altındaki sonuç sayısı: "1020 parça" / filtreliyken "26 parça bulundu".
// ready false iken (istek sürüyor, sayfa yok) gizlenir, böylece bayat sayı görünmez.
export default function ResultCount({ count, noun, filtered, ready }) {
  if (!ready) return null
  return (
    <p className="result-count">
      <strong>{count}</strong> {noun}{filtered ? ' bulundu' : ''}
    </p>
  )
}
