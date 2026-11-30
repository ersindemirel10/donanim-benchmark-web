// Sıralama yardımcıları (SortControl bileşeni ve sayfalar paylaşır).
// ordering sunucunun anladığı biçimdedir: "tdp_w" (artan), "-tdp_w" (azalan), "" (varsayılan sıra).
// "id" alanı varsayılan sıradır ve artansa adreste boş kalır.
export const fieldOf = (ordering) => ordering.replace(/^-/, '') || 'id'

export const isDesc = (ordering) => ordering.startsWith('-')

export function buildOrdering(field, desc) {
  if (field === 'id' && !desc) return ''
  return `${desc ? '-' : ''}${field}`
}

// options: [[alan, etiket, azalanBaşlasın], ...]
export function hasSortField(options, ordering) {
  return options.some(([field]) => field === fieldOf(ordering))
}
