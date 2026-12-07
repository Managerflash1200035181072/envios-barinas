# Migración inicial de la app envios.
# Crea las tablas Tarifa, Envio e HistorialEstado del núcleo del negocio.
# Se incluye escrita manualmente para que solo sea necesario ejecutar `migrate`.

from decimal import Decimal

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        # Depende del modelo de usuario configurado en el proyecto.
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Tarifa',
            fields=[
                (
                    'id',
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name='ID',
                    ),
                ),
                (
                    'tipo_servicio',
                    models.CharField(
                        choices=[
                            ('estandar', 'Estándar'),
                            ('express', 'Express'),
                            ('fragil', 'Frágil'),
                            ('documento', 'Documento'),
                        ],
                        max_length=20,
                        unique=True,
                    ),
                ),
                (
                    'precio_base',
                    models.DecimalField(
                        decimal_places=2,
                        default=Decimal('0.00'),
                        max_digits=10,
                    ),
                ),
                (
                    'precio_por_kg',
                    models.DecimalField(
                        decimal_places=2,
                        default=Decimal('0.00'),
                        max_digits=10,
                    ),
                ),
                ('activo', models.BooleanField(default=True)),
            ],
            options={
                'verbose_name': 'Tarifa',
                'verbose_name_plural': 'Tarifas',
                'ordering': ['tipo_servicio'],
            },
        ),
        migrations.CreateModel(
            name='Envio',
            fields=[
                (
                    'id',
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name='ID',
                    ),
                ),
                (
                    'codigo_rastreo',
                    models.CharField(
                        blank=True,
                        editable=False,
                        max_length=12,
                        unique=True,
                    ),
                ),
                ('remitente_nombre', models.CharField(max_length=120)),
                ('remitente_telefono', models.CharField(blank=True, max_length=30)),
                ('destinatario_nombre', models.CharField(max_length=120)),
                ('destinatario_telefono', models.CharField(blank=True, max_length=30)),
                (
                    'articulo',
                    models.CharField(
                        help_text='Descripción del artículo a enviar.',
                        max_length=200,
                    ),
                ),
                (
                    'peso_kg',
                    models.DecimalField(
                        decimal_places=2,
                        default=Decimal('1.00'),
                        max_digits=8,
                    ),
                ),
                (
                    'dimensiones',
                    models.CharField(
                        blank=True,
                        help_text='Ej.: 30x20x10 cm',
                        max_length=60,
                    ),
                ),
                ('direccion_origen', models.CharField(max_length=200)),
                ('direccion_destino', models.CharField(max_length=200)),
                (
                    'tipo_servicio',
                    models.CharField(
                        choices=[
                            ('estandar', 'Estándar'),
                            ('express', 'Express'),
                            ('fragil', 'Frágil'),
                            ('documento', 'Documento'),
                        ],
                        default='estandar',
                        max_length=20,
                    ),
                ),
                (
                    'estado',
                    models.CharField(
                        choices=[
                            ('pendiente', 'Pendiente'),
                            ('en_transito', 'En tránsito'),
                            ('entregado', 'Entregado'),
                            ('cancelado', 'Cancelado'),
                        ],
                        default='pendiente',
                        max_length=20,
                    ),
                ),
                (
                    'estado_pago',
                    models.CharField(
                        choices=[
                            ('pendiente', 'Pendiente'),
                            ('pagado', 'Pagado'),
                            ('contra_entrega', 'Contra entrega'),
                        ],
                        default='pendiente',
                        max_length=20,
                    ),
                ),
                (
                    'costo',
                    models.DecimalField(
                        blank=True,
                        decimal_places=2,
                        max_digits=10,
                        null=True,
                    ),
                ),
                ('fecha_creacion', models.DateTimeField(auto_now_add=True)),
                ('fecha_actualizacion', models.DateTimeField(auto_now=True)),
                (
                    'cliente',
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name='envios',
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    'repartidor',
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name='envios_asignados',
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    'tarifa',
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name='envios',
                        to='envios.tarifa',
                    ),
                ),
            ],
            options={
                'verbose_name': 'Envío',
                'verbose_name_plural': 'Envíos',
                'ordering': ['-fecha_creacion'],
            },
        ),
        migrations.CreateModel(
            name='HistorialEstado',
            fields=[
                (
                    'id',
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name='ID',
                    ),
                ),
                (
                    'estado',
                    models.CharField(
                        choices=[
                            ('pendiente', 'Pendiente'),
                            ('en_transito', 'En tránsito'),
                            ('entregado', 'Entregado'),
                            ('cancelado', 'Cancelado'),
                        ],
                        max_length=20,
                    ),
                ),
                ('comentario', models.CharField(blank=True, max_length=255)),
                ('fecha', models.DateTimeField(auto_now_add=True)),
                (
                    'envio',
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name='historial',
                        to='envios.envio',
                    ),
                ),
                (
                    'usuario',
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                'verbose_name': 'Historial de estado',
                'verbose_name_plural': 'Historial de estados',
                'ordering': ['-fecha'],
            },
        ),
    ]
