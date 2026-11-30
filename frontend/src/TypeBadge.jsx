// Parça türü / yazılım kategorisi rozeti. Renkler Yönetim özetindeki dağılım çubuğuyla aynı:
// CPU mavi, GPU yeşil, RAM turuncu, Genel gri.
export default function TypeBadge({ type }) {
  return <span className={`badge type-${String(type).toLowerCase()}`}>{type}</span>
}

// Boş değer yerine soluk bir çizgi gösterir
export function Dim() {
  return <span className="dim">-</span>
}
