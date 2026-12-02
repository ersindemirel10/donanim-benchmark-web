from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db.models import Max
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from .models import BenchmarkRun, BenchmarkSoftware, Component, SystemBuild, TuningProfile

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'password']
        extra_kwargs = {'email': {'required': True, 'allow_blank': False}}

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


# Parça türüne göre zorunlu ve yasak alanlar (frontend formundaki alanlarla aynı)
REQUIRED_BY_TYPE = {
    'CPU': ['base_clock_mhz', 'tdp_w', 'max_temp_c'],
    'GPU': ['tdp_w', 'memory_gb', 'max_temp_c'],
    'RAM': ['base_clock_mhz', 'memory_gb', 'memory_type', 'cas_latency'],
}
FORBIDDEN_BY_TYPE = {
    'CPU': ['memory_gb', 'memory_type', 'cas_latency'],
    'GPU': ['cores', 'memory_type', 'cas_latency'],
    'RAM': ['cores', 'boost_clock_mhz', 'tdp_w', 'max_temp_c'],
}


class ComponentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Component
        fields = [
            'id', 'type', 'brand', 'name', 'cores',
            'base_clock_mhz', 'boost_clock_mhz', 'tdp_w',
            'max_temp_c', 'memory_gb', 'memory_type', 'cas_latency', 'created_by',
        ]
        read_only_fields = ['id', 'created_by']  # created_by giriş yapan kullanıcıdan alınır
        # Mantıksız değerleri engellemek için üst sınırlar (özellikle max_temp_c throttle tespitinde kullanılır)
        extra_kwargs = {
            'cores': {'min_value': 1, 'max_value': 512},
            'base_clock_mhz': {'min_value': 1, 'max_value': 10000},
            'boost_clock_mhz': {'min_value': 1, 'max_value': 10000},
            'tdp_w': {'min_value': 1, 'max_value': 2000},
            'max_temp_c': {'min_value': 1, 'max_value': 150},
            'memory_gb': {'min_value': 1, 'max_value': 4096},
            'cas_latency': {'min_value': 9, 'max_value': 70},
        }

    def validate(self, attrs):
        # PATCH'te gelmeyen alanlar kayıttaki mevcut değerinden okunur
        def value(field):
            if field in attrs:
                return attrs[field]
            return getattr(self.instance, field, None) if self.instance else None

        comp_type = value('type')
        errors = {}
        for field in REQUIRED_BY_TYPE.get(comp_type, []):
            if value(field) is None:
                errors[field] = f'{comp_type} için bu alan zorunludur.'
        for field in FORBIDDEN_BY_TYPE.get(comp_type, []):
            if value(field) is not None:
                errors[field] = f'{comp_type} için bu alan boş olmalıdır.'
        base, boost = value('base_clock_mhz'), value('boost_clock_mhz')
        if comp_type != 'RAM' and base and boost and base > boost:
            errors['boost_clock_mhz'] = 'Boost saat, baz saatten küçük olamaz.'
        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class BuildSerializer(serializers.ModelSerializer):
    # Parçalar id listesi olarak gönderilir ve döner: "components": [1, 2]
    components = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Component.objects.all(), required=False
    )
    # Okuma için parçaların tam bilgisi. Frontend, sistemin parçalarını göstermek için
    # tüm parça kataloğunu çekmek zorunda kalmaz (katalog büyük ve sayfalı).
    component_details = ComponentSerializer(source='components', many=True, read_only=True)
    # Sistem kartları için: test sayısı ve son testin zamanı. Liste uçları bunları annotate
    # ile tek sorguda getirir; tek kayıt uçlarında (detay, ekleme) burada hesaplanır.
    runs_count = serializers.SerializerMethodField()
    last_run_at = serializers.SerializerMethodField()

    class Meta:
        model = SystemBuild
        fields = [
            'id', 'name', 'form_factor', 'description', 'owner',
            'components', 'component_details', 'created_at', 'runs_count', 'last_run_at',
        ]
        read_only_fields = ['id', 'owner', 'created_at']  # owner giriş yapan kullanıcıdan alınır

    def get_runs_count(self, obj) -> int:
        if hasattr(obj, 'runs_count'):
            return obj.runs_count
        return obj.runs.count()

    def get_last_run_at(self, obj) -> str | None:
        last = obj.last_run if hasattr(obj, 'last_run') else obj.runs.aggregate(m=Max('created_at'))['m']
        return serializers.DateTimeField().to_representation(last) if last else None


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = TuningProfile
        fields = [
            'id', 'build', 'name', 'cpu_undervolt_mv', 'gpu_undervolt_mv',
            'power_limit_w', 'fan_profile', 'notes',
        ]
        read_only_fields = ['id', 'build']  # build adresten (URL) alınır
        # Negatif ve 0 için aynı, anlaşılır mesaj
        extra_kwargs = {
            'power_limit_w': {
                'min_value': 1,
                'error_messages': {'min_value': "Güç limiti 0'dan büyük olmalı."},
            },
        }

    def _check_undervolt(self, value):
        if value is not None and not (-250 <= value <= 0):
            raise serializers.ValidationError('Undervolt değeri -250 ile 0 mV arasında olmalı.')
        return value

    def validate_cpu_undervolt_mv(self, value):
        return self._check_undervolt(value)

    def validate_gpu_undervolt_mv(self, value):
        return self._check_undervolt(value)


class SoftwareSerializer(serializers.ModelSerializer):
    class Meta:
        model = BenchmarkSoftware
        fields = ['id', 'name', 'category', 'score_unit', 'created_by']
        read_only_fields = ['id', 'created_by']  # created_by giriş yapan kullanıcıdan alınır
        # Varsayılan mesaj ham model adını içerir ("Bu name alanına sahip ..."), o yüzden kendi mesajımız
        extra_kwargs = {
            'name': {
                'validators': [
                    UniqueValidator(
                        queryset=BenchmarkSoftware.objects.all(),
                        message='Bu adla bir yazılım zaten var.',
                    )
                ]
            },
        }


class RunSerializer(serializers.ModelSerializer):
    # Yazılım id olarak gönderilir; adı ve birimi cevapta okunur alan olarak döner
    software_name = serializers.CharField(source='software.name', read_only=True)
    score_unit = serializers.CharField(source='software.score_unit', read_only=True)

    class Meta:
        model = BenchmarkRun
        fields = [
            'id', 'build', 'profile', 'software', 'software_name', 'score_unit', 'score',
            'max_cpu_temp_c', 'max_gpu_temp_c', 'avg_cpu_clock_mhz', 'avg_gpu_clock_mhz',
            'ambient_temp_c', 'notes', 'throttled', 'throttle_reason', 'created_at',
        ]
        # build adresten alınır; throttled / throttle_reason kullanıcıdan alınmaz
        read_only_fields = ['id', 'build', 'throttled', 'throttle_reason', 'created_at']
        # Mantıksız ölçüm değerlerini engellemek için sınırlar (throttle tespiti sıcaklıklara bakar)
        extra_kwargs = {
            'score': {'min_value': 0},
            'max_cpu_temp_c': {'max_value': 150},
            'max_gpu_temp_c': {'max_value': 150},
            'avg_cpu_clock_mhz': {'max_value': 10000},
            'avg_gpu_clock_mhz': {'max_value': 10000},
            'ambient_temp_c': {'min_value': -50, 'max_value': 60},
        }

    def validate_profile(self, profile):
        build = self.context.get('build')
        if profile is not None and build is not None and profile.build_id != build.id:
            raise serializers.ValidationError('Bu profil seçilen sisteme ait değil.')
        return profile


class RunUpdateSerializer(RunSerializer):
    """Test sonucu ölçüm olduğu için sonradan sadece not değiştirilebilir."""

    class Meta(RunSerializer.Meta):
        read_only_fields = [f for f in RunSerializer.Meta.fields if f != 'notes']


# ── Profil kıyaslama (sadece cevap şeması, veritabanı modeli değil) ──────────
class CompareRowSerializer(serializers.Serializer):
    profile_id = serializers.IntegerField(allow_null=True)
    profile_name = serializers.CharField(allow_null=True)
    run_count = serializers.IntegerField()
    avg_score = serializers.FloatField()
    max_cpu_temp = serializers.IntegerField(allow_null=True)
    max_gpu_temp = serializers.IntegerField(allow_null=True)
    throttled_count = serializers.IntegerField()


class CompareSerializer(serializers.Serializer):
    build_id = serializers.IntegerField()
    build_name = serializers.CharField()
    software_id = serializers.IntegerField()
    software_name = serializers.CharField()
    score_unit = serializers.CharField(allow_blank=True)
    rows = CompareRowSerializer(many=True)


class MeSerializer(serializers.ModelSerializer):
    """Giriş yapan kullanıcının bilgileri (şifre asla dönmez)."""

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'is_staff']
        read_only_fields = ['is_staff']
        extra_kwargs = {
            'is_staff': {'label': 'Yönetici', 'help_text': 'Yönetici yetkisi (tüm parça ve yazılımları yönetebilir).'}
        }


class MeUpdateSerializer(serializers.ModelSerializer):
    """Hesap bilgilerini güncelleme: kullanıcı adı ve e-posta (şifre ayrı uçtan değişir)."""

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'is_staff']
        read_only_fields = ['id', 'is_staff']
        extra_kwargs = {
            'email': {'required': True, 'allow_blank': False},
            'is_staff': {'label': 'Yönetici', 'help_text': 'Yönetici yetkisi (tüm parça ve yazılımları yönetebilir).'},
        }


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_new_password(self, value):
        # Django'nun şifre kuralları (kullanıcı adına benzerlik, çok kısa, sadece rakam vb.)
        validate_password(value, user=self.context['request'].user)
        return value


class DeleteAccountSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True)


class AdminUserSerializer(serializers.ModelSerializer):
    """Yönetici ekranı için kullanıcı: hesap bilgileri ve ekledikleri kayıtların sayısı.
    Sayılar view'daki annotate ile gelir (şifre asla dönmez)."""

    builds_count = serializers.IntegerField(read_only=True, label='Sistem sayısı')
    components_count = serializers.IntegerField(read_only=True, label='Eklediği parça sayısı')
    software_count = serializers.IntegerField(read_only=True, label='Eklediği yazılım sayısı')

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'is_active', 'is_staff', 'date_joined', 'last_login',
            'builds_count', 'components_count', 'software_count',
        ]
        read_only_fields = ['id', 'date_joined', 'last_login']
        extra_kwargs = {
            'email': {'required': False, 'allow_blank': False},
            'is_active': {'label': 'Aktif', 'help_text': 'Pasif kullanıcı giriş yapamaz.'},
            'is_staff': {'label': 'Yönetici'},
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Kullanıcı adı çakışmasını view 409 ile bildirir (kayıt ve /auth/me/ ile aynı).
        # Alanın benzersizlik doğrulayıcısı 400 verdiği için çıkarılır; karakter kuralı kalır.
        username = self.fields['username']
        username.validators = [v for v in username.validators if not isinstance(v, UniqueValidator)]


# Yönetici özeti cevabı (view elle üretir; bu sınıflar Swagger şeması içindir)
class _UsersStatsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    active = serializers.IntegerField()
    staff = serializers.IntegerField()
    new_last_7_days = serializers.IntegerField()


class _ComponentsStatsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    cpu = serializers.IntegerField()
    gpu = serializers.IntegerField()
    ram = serializers.IntegerField()


class _RunsStatsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    throttled = serializers.IntegerField()
    throttled_percent = serializers.FloatField(help_text='Tüm testlerin yüzde kaçı throttle oldu')


class _TopSoftwareSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    runs_count = serializers.IntegerField()


class AdminStatsSerializer(serializers.Serializer):
    users = _UsersStatsSerializer()
    components = _ComponentsStatsSerializer()
    software = serializers.IntegerField(help_text='Toplam benchmark yazılımı sayısı')
    builds = serializers.IntegerField(help_text='Toplam sistem sayısı (tüm kullanıcılar)')
    runs = _RunsStatsSerializer()
    top_software = _TopSoftwareSerializer(many=True)
    recent_users = AdminUserSerializer(many=True)
