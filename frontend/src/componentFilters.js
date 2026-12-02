// Parçalar sayfasının tür seçimine göre değişen ek filtreleri (sıralamadaki gibi: tür seçilince
// o türe özel, "Tüm türler"de ortak olanlar). Her filtre bir seçicidir: [param, etiket, seçenekler],
// seçenek = [değer, görünen metin]. Param adları API'deki sorgu parametreleridir
// (örn. tdp_w_max=95, memory_gb_min=8, brand=AMD).

const opts = (values, text) => values.map((v) => [v, text(v)])

const BRAND = (brands) => ['brand', 'Marka', opts(brands, (b) => b)]
const TDP = (values) => ['tdp_w_max', 'TDP', opts(values, (v) => `≤ ${v} W`)]
const TEMP = (values) => ['max_temp_c_min', 'Sıcaklık sınırı', opts(values, (v) => `${v}+ °C`)]

const CPU_FILTERS = [
  BRAND(['Intel', 'AMD']),
  ['cores_min', 'Çekirdek', opts([4, 8, 12, 16], (v) => `${v}+ çekirdek`)],
  ['boost_clock_mhz_min', 'Boost saat', opts([3000, 4000, 5000], (v) => `${v}+ MHz`)],
  TDP([35, 65, 95, 125]),
  TEMP([90, 95, 100]),
]

const GPU_FILTERS = [
  BRAND(['NVIDIA', 'AMD', 'Intel']),
  ['memory_gb_min', 'VRAM', opts([8, 12, 16, 24], (v) => `${v}+ GB`)],
  TDP([75, 150, 250, 320]),
  TEMP([85, 90, 95]),
]

const RAM_FILTERS = [
  BRAND(['Corsair', 'G.Skill', 'Kingston', 'Crucial']),
  ['memory_type', 'Bellek türü', opts(['DDR4', 'DDR5'], (v) => v)],
  ['memory_gb_min', 'Kapasite', opts([8, 16, 32, 64], (v) => `${v}+ GB`)],
  ['base_clock_mhz_min', 'Hız', opts([3200, 4800, 5600, 6000], (v) => `${v}+ MHz`)],
  ['cas_latency_max', 'CL', opts([16, 18, 30, 36], (v) => `CL ≤ ${v}`)],
]

// "Tüm türler": yalnızca üç türde de bulunan alanlar. Saat, CPU/GPU'da baz saat, RAM'de hızdır.
// TDP, sıcaklık sınırı ve bellek her türde olmadığı için burada yok, tür seçilince çıkar.
const COMMON_FILTERS = [
  BRAND(['Intel', 'AMD', 'NVIDIA', 'Corsair', 'G.Skill', 'Kingston', 'Crucial']),
  ['base_clock_mhz_min', 'Saat', opts([2000, 3000, 4000, 5000], (v) => `${v}+ MHz`)],
]

const BY_TYPE = { CPU: CPU_FILTERS, GPU: GPU_FILTERS, RAM: RAM_FILTERS }

export const filtersFor = (type) => BY_TYPE[type] ?? COMMON_FILTERS

// Adreste ek filtre olarak tutulan tüm parametreler (temizlerken hepsine bakılır)
export const FILTER_PARAMS = [
  ...new Set([CPU_FILTERS, GPU_FILTERS, RAM_FILTERS, COMMON_FILTERS].flat().map(([param]) => param)),
]

// Tür değişince yeni türde olmayan ya da seçeneği olmayan filtreleri temizleyen değişiklik nesnesi
export function filterChangesForType(type, get) {
  const changes = {}
  const allowed = filtersFor(type)
  for (const param of FILTER_PARAMS) {
    const current = get(param)
    if (!current) continue
    const def = allowed.find(([p]) => p === param)
    const valid = def && def[2].some(([value]) => String(value) === current)
    if (!valid) changes[param] = ''
  }
  return changes
}

export const clearedFilters = () => Object.fromEntries(FILTER_PARAMS.map((p) => [p, '']))
