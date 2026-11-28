from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.utils import timezone
from datetime import timedelta
from drf_spectacular.utils import (
    OpenApiParameter, OpenApiResponse, extend_schema, extend_schema_view,
)
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import filtering
from .models import BenchmarkRun, BenchmarkSoftware, Component, SystemBuild
from .serializers import AdminStatsSerializer, AdminUserSerializer

User = get_user_model()

USER_ORDER_FIELDS = ['id', 'username', 'email', 'date_joined', 'last_login']


def users_with_counts():
    """Her kullanıcıya sistem, parça ve yazılım sayıları eklenir (tek sorguda)."""
    return User.objects.annotate(
        builds_count=Count('builds', distinct=True),
        components_count=Count('components', distinct=True),
        software_count=Count('benchmark_software', distinct=True),
    )


@extend_schema(tags=['Admin'])
@extend_schema_view(
    get=extend_schema(
        summary='Kullanıcıları listele (yönetici, sayfalı, filtreli)',
        parameters=[
            OpenApiParameter('search', str, description='Kullanıcı adı veya e-postada arar'),
            OpenApiParameter('is_staff', bool, description='Sadece yöneticiler (true) veya değil (false)'),
            OpenApiParameter('is_active', bool, description='Sadece aktifler (true) veya pasifler (false)'),
            OpenApiParameter(
                'ordering', str, description='Sıralama alanı, tersi için başına - koy. '
                + ', '.join(USER_ORDER_FIELDS)
            ),
        ],
        responses={
            200: AdminUserSerializer(many=True),
            401: OpenApiResponse(description='Giriş gerekli'),
            403: OpenApiResponse(description='Sadece yöneticiler'),
        },
    )
)
class AdminUserListView(generics.ListAPIView):
    """Tüm kullanıcılar. Sadece yöneticiler (is_staff) erişir."""

    serializer_class = AdminUserSerializer
    permission_classes = [permissions.IsAdminUser]

    def get_queryset(self):
        qs = users_with_counts()
        qs = filtering.search(qs, self.request, ['username', 'email'])
        qs = filtering.boolean(qs, self.request, 'is_staff')
        qs = filtering.boolean(qs, self.request, 'is_active')
        return filtering.order(qs, self.request, USER_ORDER_FIELDS, ['id'])


_update_responses = {
    200: AdminUserSerializer,
    400: OpenApiResponse(description='Doğrulama hatası'),
    401: OpenApiResponse(description='Giriş gerekli'),
    403: OpenApiResponse(description='Sadece yöneticiler'),
    404: OpenApiResponse(description='Kullanıcı bulunamadı'),
    409: OpenApiResponse(
        description='Kullanıcı adı veya e-posta başka hesapta kayıtlı; ya da yönetici kendi '
        'hesabını pasifleştiremez veya yöneticilikten çıkaramaz'
    ),
}


@extend_schema(tags=['Admin'])
@extend_schema_view(
    get=extend_schema(
        summary='Tek kullanıcı (yönetici)',
        responses={
            200: AdminUserSerializer,
            401: OpenApiResponse(description='Giriş gerekli'),
            403: OpenApiResponse(description='Sadece yöneticiler'),
            404: OpenApiResponse(description='Kullanıcı bulunamadı'),
        },
    ),
    patch=extend_schema(
        summary='Kullanıcıyı düzenle (yönetici): kullanıcı adı, e-posta, aktif, yönetici',
        responses=_update_responses,
    ),
    delete=extend_schema(
        summary='Kullanıcıyı sil (yönetici)',
        responses={
            204: None,
            401: OpenApiResponse(description='Giriş gerekli'),
            403: OpenApiResponse(description='Sadece yöneticiler'),
            404: OpenApiResponse(description='Kullanıcı bulunamadı'),
            409: OpenApiResponse(description='Yönetici kendi hesabını silemez'),
        },
    ),
)
class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Bir kullanıcıyı görür, düzenler veya siler. Sadece yöneticiler (is_staff) erişir.
    Şifre buradan değiştirilmez. Silinen kullanıcının sistemleri (profil ve testleriyle)
    silinir; eklediği parça ve yazılımlar katalogda sahipsiz kalır."""

    serializer_class = AdminUserSerializer
    permission_classes = [permissions.IsAdminUser]
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return users_with_counts()

    def update(self, request, *args, **kwargs):
        # Sıra: 404 (get_object), 400 (doğrulama), 409 (çakışma ve kendine yasaklar)
        target = self.get_object()
        serializer = self.get_serializer(target, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        username = data.get('username')
        email = data.get('email')
        if username and User.objects.filter(username=username).exclude(pk=target.pk).exists():
            return Response(
                {'detail': 'Bu kullanıcı adı zaten kayıtlı.'}, status=status.HTTP_409_CONFLICT
            )
        if email and User.objects.filter(email__iexact=email).exclude(pk=target.pk).exists():
            return Response(
                {'detail': 'Bu e-posta zaten kayıtlı.'}, status=status.HTTP_409_CONFLICT
            )

        # Yönetici kendini kilitleyemesin: bu kural sistemde hep en az bir aktif yönetici
        # kalmasını da sağlar (istek atan yönetici aktif ve yönetici olmak zorunda)
        if target.pk == request.user.pk:
            if data.get('is_active') is False:
                return Response(
                    {'detail': 'Kendi hesabını pasifleştiremezsin.'},
                    status=status.HTTP_409_CONFLICT,
                )
            if data.get('is_staff') is False:
                return Response(
                    {'detail': 'Kendi yönetici yetkini kaldıramazsın.'},
                    status=status.HTTP_409_CONFLICT,
                )

        self.perform_update(serializer)
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        target = self.get_object()
        if target.pk == request.user.pk:
            return Response(
                {'detail': 'Kendi hesabını buradan silemezsin.'},
                status=status.HTTP_409_CONFLICT,
            )
        self.perform_destroy(target)
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(
    tags=['Admin'],
    summary='Özet istatistikler (yönetici)',
    responses={
        200: AdminStatsSerializer,
        401: OpenApiResponse(description='Giriş gerekli'),
        403: OpenApiResponse(description='Sadece yöneticiler'),
    },
)
class AdminStatsView(APIView):
    """Yönetim sayfasının özeti: toplam sayılar, throttle oranı, en çok test edilen yazılımlar
    ve son kayıt olan kullanıcılar. Sadece yöneticiler (is_staff) erişir."""

    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        week_ago = timezone.now() - timedelta(days=7)
        user_counts = User.objects.aggregate(
            total=Count('id'),
            active=Count('id', filter=Q(is_active=True)),
            staff=Count('id', filter=Q(is_staff=True)),
            new_last_7_days=Count('id', filter=Q(date_joined__gte=week_ago)),
        )
        by_type = Component.objects.aggregate(
            total=Count('id'),
            cpu=Count('id', filter=Q(type=Component.Type.CPU)),
            gpu=Count('id', filter=Q(type=Component.Type.GPU)),
            ram=Count('id', filter=Q(type=Component.Type.RAM)),
        )
        run_counts = BenchmarkRun.objects.aggregate(
            total=Count('id'), throttled=Count('id', filter=Q(throttled=True))
        )
        run_counts['throttled_percent'] = (
            round(run_counts['throttled'] * 100 / run_counts['total'], 1)
            if run_counts['total'] else 0.0
        )
        top_software = (
            BenchmarkSoftware.objects.annotate(runs_count=Count('runs'))
            .filter(runs_count__gt=0)
            .order_by('-runs_count', 'name')
            .values('id', 'name', 'runs_count')[:5]
        )
        recent_users = users_with_counts().order_by('-date_joined', '-id')[:5]

        return Response({
            'users': user_counts,
            'components': by_type,
            'software': BenchmarkSoftware.objects.count(),
            'builds': SystemBuild.objects.count(),
            'runs': run_counts,
            'top_software': list(top_software),
            'recent_users': AdminUserSerializer(recent_users, many=True).data,
        })
