"""Liste uçları için ortak filtre, arama ve sıralama yardımcıları.

Hepsi sorgu parametresiyle çalışır (örn. /components/?type=CPU&search=ryzen&ordering=-tdp_w).
Geçersiz bir değer sessizce yok sayılmaz, 400 döner. Böylece yazım hatası
"filtre uygulandı" sanılmaz.
"""
from django.db.models import F, Q
from rest_framework.exceptions import ValidationError


def _param(request, name):
    return request.query_params.get(name, '').strip()


def choice(queryset, request, name, choices, field=None):
    """?name=<seçenek>: büyük/küçük harf fark etmez, listede olmayan değer 400."""
    value = _param(request, name)
    if not value:
        return queryset
    by_lower = {c.lower(): c for c in choices}
    if value.lower() not in by_lower:
        raise ValidationError({name: f"Geçersiz değer. Seçenekler: {', '.join(choices)}."})
    return queryset.filter(**{field or name: by_lower[value.lower()]})


def integer(queryset, request, name, field=None):
    """?name=<sayı>: sayı değilse 400."""
    value = _param(request, name)
    if not value:
        return queryset
    if not value.isdigit():
        raise ValidationError({name: 'Sayı olmalı.'})
    return queryset.filter(**{field or name: int(value)})


def int_range(queryset, request, fields):
    """?<alan>_min=N ve ?<alan>_max=N: sayısal alanda alt ve üst sınır (sınır değerleri dahil).
    Sayı değilse 400. Alanı boş olan kayıtlar (örn. RAM'in TDP'si) sınır verilince elenir."""
    for field in fields:
        for suffix, lookup in (('min', 'gte'), ('max', 'lte')):
            name = f'{field}_{suffix}'
            value = _param(request, name)
            if not value:
                continue
            if not value.isdigit():
                raise ValidationError({name: 'Sıfır veya pozitif bir tam sayı olmalı.'})
            queryset = queryset.filter(**{f'{field}__{lookup}': int(value)})
    return queryset


def boolean(queryset, request, name):
    """?name=true|false"""
    value = _param(request, name).lower()
    if not value:
        return queryset
    if value not in ('true', 'false'):
        raise ValidationError({name: 'true veya false olmalı.'})
    return queryset.filter(**{name: value == 'true'})


def iexact(queryset, request, name):
    """?name=<metin>: büyük/küçük harf fark etmeden birebir eşleşme."""
    value = _param(request, name)
    return queryset.filter(**{f'{name}__iexact': value}) if value else queryset


def search(queryset, request, fields):
    """?search=<metin>: verilen alanlardan herhangi birinde geçenleri getirir."""
    text = _param(request, 'search')
    if not text:
        return queryset
    query = Q()
    for field in fields:
        query |= Q(**{f'{field}__icontains': text})
    return queryset.filter(query)


def order(queryset, request, allowed, default):
    """?ordering=alan veya ?ordering=-alan: sadece izin verilen alanlarla sıralar.
    Boş değerler (örn. RAM'in TDP'si) iki yönde de sona gider; böylece artan sıralamada
    liste boş satırlarla başlamaz. Eşitlikte sıra değişmesin diye id ikinci ölçüt olur
    (sayfalar karışmaz)."""
    value = _param(request, 'ordering')
    if not value:
        return queryset.order_by(*default)
    if value.lstrip('-') not in allowed:
        raise ValidationError({'ordering': f"Geçersiz alan. Seçenekler: {', '.join(allowed)}."})
    field = F(value.lstrip('-'))
    primary = field.desc(nulls_last=True) if value.startswith('-') else field.asc(nulls_last=True)
    return queryset.order_by(primary, 'id')
