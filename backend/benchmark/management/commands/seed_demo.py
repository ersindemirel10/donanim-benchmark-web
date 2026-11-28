"""Sayfalama ve filtrelemeyi göstermek için demo verisi üretir.

    python manage.py seed_demo            # onay ister
    python manage.py seed_demo --yes      # onaysız
    python manage.py seed_demo --reset    # önce eski demo verisini siler

Tüm kayıtlar "demo" kullanıcısına aittir (şifre: demo12345). Başka kullanıcıların
verisine dokunulmaz. --reset sadece demo kullanıcısının kayıtlarını siler.
"""
import random

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from benchmark.models import (
    BenchmarkRun, BenchmarkSoftware, Component, SystemBuild, TuningProfile,
)
from benchmark.services import detect_throttle

User = get_user_model()
DEMO_USERNAME = 'demo'
DEMO_PASSWORD = 'demo12345'


def make_cpu(rng, i):
    brand = rng.choice(['Intel', 'AMD'])
    if brand == 'Intel':
        name = f"Core i{rng.choice([3, 5, 7, 9])}-{rng.randint(10, 14)}{rng.randint(100, 900)}{rng.choice(['K', 'F', 'H', ''])}"
    else:
        name = f"Ryzen {rng.choice([3, 5, 7, 9])} {rng.randint(3, 9)}{rng.randint(100, 900)}{rng.choice(['X', 'HS', 'U', ''])}"
    base = rng.randrange(1800, 4200, 100)
    return dict(
        type='CPU', brand=brand, name=name, cores=rng.choice([4, 6, 8, 10, 12, 16, 24]),
        base_clock_mhz=base, boost_clock_mhz=base + rng.randrange(400, 1800, 100),
        tdp_w=rng.choice([15, 28, 35, 45, 65, 95, 125, 170]), max_temp_c=rng.randint(90, 105),
    )


def make_gpu(rng, i):
    brand = rng.choice(['NVIDIA', 'AMD', 'Intel'])
    if brand == 'NVIDIA':
        name = f"GeForce RTX {rng.choice([20, 30, 40, 50])}{rng.choice([50, 60, 70, 80, 90])}"
    elif brand == 'AMD':
        name = f"Radeon RX {rng.choice([5, 6, 7, 9])}{rng.choice([600, 700, 800, 900])}"
    else:
        name = f"Arc A{rng.choice([380, 580, 750, 770])}"
    return dict(
        type='GPU', brand=brand, name=name, memory_gb=rng.choice([4, 6, 8, 12, 16, 24]),
        tdp_w=rng.choice([75, 115, 150, 200, 250, 320, 450]), max_temp_c=rng.randint(83, 95),
    )


def make_ram(rng, i):
    memory_type = rng.choice(['DDR4', 'DDR5'])
    if memory_type == 'DDR4':
        speed, cl = rng.choice([2666, 3000, 3200, 3600]), rng.randint(15, 19)
    else:
        speed, cl = rng.choice([4800, 5200, 5600, 6000, 6400]), rng.randint(28, 40)
    gb = rng.choice([8, 16, 32, 64])
    return dict(
        type='RAM', brand=rng.choice(['Corsair', 'G.Skill', 'Kingston', 'Crucial']),
        name=f'{memory_type}-{speed} CL{cl} {gb}GB', memory_type=memory_type,
        base_clock_mhz=speed, memory_gb=gb, cas_latency=cl,
    )


class Command(BaseCommand):
    help = 'Sayfalama/filtreleme gösterimi için demo parça, sistem ve test verisi üretir.'

    def add_arguments(self, parser):
        parser.add_argument('--components', type=int, default=1000, help='Parça sayısı (varsayılan 1000)')
        parser.add_argument('--runs', type=int, default=300, help='Ana sistemdeki test sayısı (varsayılan 300)')
        parser.add_argument('--reset', action='store_true', help='Önce demo kullanıcısının verisini sil')
        parser.add_argument('--yes', action='store_true', help='Onay sorma')

    def handle(self, *args, **options):
        demo = User.objects.filter(username=DEMO_USERNAME).first()
        if demo and not options['reset']:
            raise CommandError(
                'Demo verisi zaten var. Yeniden üretmek için: python manage.py seed_demo --reset'
            )
        if not BenchmarkSoftware.objects.filter(created_by__isnull=True).exists():
            raise CommandError('Hazır benchmark yazılımı yok. Önce: python manage.py migrate')

        if not options['yes']:
            try:
                answer = input(
                    f"'{DEMO_USERNAME}' kullanıcısı için {options['components']} parça ve "
                    f"{options['runs']} test eklenecek (--reset ile eski demo verisi silinir). Devam? [e/H] "
                )
            except EOFError:
                raise CommandError('Onay alınamadı. Etkileşimsiz çalıştırıyorsan --yes ekle.')
            if answer.strip().lower() not in ('e', 'evet', 'y', 'yes'):
                self.stdout.write('İptal edildi.')
                return

        with transaction.atomic():
            if demo:
                self._reset(demo)
            demo = self._demo_user()
            self._seed(demo, options['components'], options['runs'])

        self.stdout.write(self.style.SUCCESS(
            f"Hazır. Giriş: kullanıcı '{DEMO_USERNAME}', şifre '{DEMO_PASSWORD}'. "
            f"Parça: {Component.objects.count()}, test: {BenchmarkRun.objects.count()}."
        ))

    def _demo_user(self):
        return User.objects.create_user(
            username=DEMO_USERNAME, email='demo@example.com', password=DEMO_PASSWORD
        )

    def _reset(self, demo):
        # Sistemler silinince profilleri ve testleri de silinir. Parça sahibi SET_NULL
        # olduğu için demo kullanıcısının parçaları önce açıkça silinir.
        demo.builds.all().delete()
        # Demo kullanıcısının sistemleri gitti. Başka bir kullanıcının sistemine eklenmiş
        # demo parçası varsa silinmez (o sistemden parça düşmesin), sahipsiz kalır.
        Component.objects.filter(created_by=demo, builds__isnull=True).delete()
        kept = Component.objects.filter(created_by=demo).count()
        if kept:
            self.stdout.write(
                f'{kept} demo parçası başka kullanıcıların sistemlerinde kullanıldığı için silinmedi.'
            )
        demo.delete()

    def _seed(self, demo, component_count, run_count):
        rng = random.Random(42)  # her çalıştırmada aynı veri
        makers = [make_cpu, make_gpu, make_ram]
        Component.objects.bulk_create(
            [Component(created_by=demo, **makers[i % 3](rng, i)) for i in range(component_count)]
        )

        # Ana demo sistemi: sabit, gerçekçi parçalar ve termal sınırlar
        cpu = Component.objects.create(
            created_by=demo, type='CPU', brand='AMD', name='Ryzen 7 5800H', cores=8,
            base_clock_mhz=3200, boost_clock_mhz=4400, tdp_w=45, max_temp_c=95,
        )
        gpu = Component.objects.create(
            created_by=demo, type='GPU', brand='NVIDIA', name='GeForce RTX 3050',
            memory_gb=4, tdp_w=80, max_temp_c=87,
        )
        ram = Component.objects.create(
            created_by=demo, type='RAM', brand='Kingston', name='DDR4-3200 CL22 16GB',
            memory_type='DDR4', base_clock_mhz=3200, memory_gb=16, cas_latency=22,
        )
        build = SystemBuild.objects.create(
            owner=demo, name='Demo Laptop', form_factor='Laptop',
            description='Sayfalama ve kıyas gösterimi için demo sistemi.',
        )
        build.components.set([cpu, gpu, ram])

        # Profiller: undervolt arttıkça sıcaklık düşer, skor biraz değişir
        profiles = [
            TuningProfile.objects.create(build=build, name=n, cpu_undervolt_mv=uv, gpu_undervolt_mv=uv // 2,
                                         power_limit_w=pl, fan_profile=fan)
            for n, uv, pl, fan in [
                ('Varsayılan', 0, 80, 'Dengeli'), ('Hafif undervolt', -60, 80, 'Dengeli'),
                ('Sessiz', -100, 60, 'Sessiz'), ('Performans', -30, 100, 'Maksimum'),
            ]
        ]
        # Sadece hazır yazılımlar (migration'ın eklediği, sahibi olmayanlar); kullanıcıların
        # eklediği deneme yazılımları demo testlerine karışmasın.
        software = list(BenchmarkSoftware.objects.filter(created_by__isnull=True))
        base_scores = {s.id: rng.randint(2000, 15000) for s in software}

        runs = []
        for i in range(run_count):
            profile = profiles[i % len(profiles)]
            sw = rng.choice(software)
            heat = {'Varsayılan': 0, 'Hafif undervolt': -6, 'Sessiz': -12, 'Performans': 5}[profile.name]
            cpu_t = rng.randint(72, 96) + heat
            gpu_t = rng.randint(65, 88) + heat
            throttled, reason = detect_throttle(build, cpu_t, gpu_t)
            runs.append(BenchmarkRun(
                build=build, profile=profile, software=sw,
                score=round(base_scores[sw.id] * rng.uniform(0.9, 1.1) * (0.9 if throttled else 1.0), 1),
                max_cpu_temp_c=cpu_t, max_gpu_temp_c=gpu_t,
                avg_cpu_clock_mhz=rng.randint(3400, 4400), avg_gpu_clock_mhz=rng.randint(1300, 1750),
                ambient_temp_c=rng.randint(20, 32), throttled=throttled, throttle_reason=reason,
            ))
        BenchmarkRun.objects.bulk_create(runs)

        # Birkaç küçük sistem daha: sistem listesi ve filtreleri için
        for n in range(1, 26):  # 25 sistem + ana sistem: varsayılan sayfa boyutunu (20) aşar
            extra = SystemBuild.objects.create(
                owner=demo, name=f'Demo Sistem {n}',
                form_factor='Laptop' if n % 2 else 'Masaüstü', description='Demo verisi.',
            )
            extra.components.set(rng.sample(list(Component.objects.filter(created_by=demo)[:200]), 3))
