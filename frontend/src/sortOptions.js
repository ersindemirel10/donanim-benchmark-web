// Sıralama yardımcıları (SortControl bileşeni ve sayfalar paylaşır).
// ordering sunucunun anladığı biçimdedir: "tdp_w" (artan), "-tdp_w" (azalan), "" (varsayılan sıra).
// "id" alanı varsayılan sıradır ve artansa adreste boş kalır.
export const fieldOf = (ordering) => ordering.replace(/^-/, '') || 'id'

export const isDesc = (ordering) => ordering.startsWith('-')

export function buildOrdering(field, desc) {
  if (field === 'id' && !desc) return ''
  return `${desc ? '-' : ''}${field}`
}

// Varsayılan sırası "en yeni önce" olan listeler (sistemler, testler) için: adreste boş ordering
// varsayılanı (def, örn. "-id") gösterir. Seçici bileşene giderken boş değer varsayılana çevrilir;
// bileşenden gelen değer varsayılansa adres boş kalır. SortControl "id artan" için boş değer
// verdiği için o durumda adrese açıkça "id" yazılır.
export const defaultSort = (def) => ({
  current: (ordering) => ordering || def,
  fromControl: (value) => (value === def ? '' : value === '' ? 'id' : value),
})

// options: [[alan, etiket, azalanBaşlasın], ...]
export function hasSortField(options, ordering) {
  return options.some(([field]) => field === fieldOf(ordering))
}
