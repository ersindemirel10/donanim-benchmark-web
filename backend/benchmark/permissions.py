from rest_framework import permissions

from .models import SystemBuild


class IsCreatorOrReadOnly(permissions.BasePermission):
    """Okuma herkese açık; değiştirme/silme kaydı oluşturan kullanıcıya ve yöneticilere (is_staff)
    açık. Yönetici, sahibi silinmiş (sahipsiz) kayıtları da düzenleyebilir."""

    message = 'Bu kaydı sadece oluşturan kullanıcı veya bir yönetici değiştirebilir veya silebilir.'

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if request.user.is_staff:
            return True
        return obj.created_by_id == request.user.id


class IsBuildOwner(permissions.BasePermission):
    """Sistem kişiseldir: okuma dahil her işlem sadece sahibine açık.
    Sisteme bağlı kayıtlarda (ayar profili, test sonucu) sahiplik, bağlı olduğu sistemden okunur."""

    message = 'Bu sistem size ait değil.'

    def has_object_permission(self, request, view, obj):
        build = obj if isinstance(obj, SystemBuild) else obj.build
        return build.owner_id == request.user.id
