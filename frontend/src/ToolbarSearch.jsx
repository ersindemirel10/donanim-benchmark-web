// Araç çubuğundaki arama kutusu (büyüteç simgeli). Enter ile aranır; sayfa kendi
// <form onSubmit> işleyicisinde "search" alanını okur. key: adres değişince (geri tuşu,
// filtre temizleme) kutu adresteki değerle yeniden kurulur.
export default function ToolbarSearch({ value, placeholder }) {
  return (
    <div className="toolbar-search">
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M13 13l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        key={value}
        name="search"
        type="search"
        aria-label="Ara"
        defaultValue={value}
        placeholder={placeholder}
      />
    </div>
  )
}
