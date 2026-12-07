# Configuración del Django Admin para la app envios.

from django.contrib import admin

from .models import Envio, HistorialEstado, Tarifa


class HistorialEstadoInline(admin.TabularInline):
    """Permite ver el historial de estados dentro del formulario del envío."""

    model = HistorialEstado
    extra = 0
    readonly_fields = ('estado', 'comentario', 'usuario', 'fecha')


@admin.register(Tarifa)
class TarifaAdmin(admin.ModelAdmin):
    """Administración de las tarifas por tipo de servicio."""

    list_display = ('tipo_servicio', 'precio_base', 'precio_por_kg', 'activo')
    list_filter = ('activo', 'tipo_servicio')


@admin.register(Envio)
class EnvioAdmin(admin.ModelAdmin):
    """Administración de los envíos y sus datos de seguimiento."""

    list_display = (
        'codigo_rastreo',
        'cliente',
        'destinatario_nombre',
        'estado',
        'tipo_servicio',
        'estado_pago',
        'costo',
        'fecha_creacion',
    )
    list_filter = ('estado', 'tipo_servicio', 'estado_pago')
    search_fields = (
        'codigo_rastreo',
        'cliente__username',
        'destinatario_nombre',
        'remitente_nombre',
    )
    readonly_fields = (
        'codigo_rastreo',
        'costo',
        'fecha_creacion',
        'fecha_actualizacion',
    )
    inlines = [HistorialEstadoInline]


@admin.register(HistorialEstado)
class HistorialEstadoAdmin(admin.ModelAdmin):
    """Administración del historial de estados de los envíos."""

    list_display = ('envio', 'estado', 'usuario', 'fecha')
    list_filter = ('estado',)
    search_fields = ('envio__codigo_rastreo',)
