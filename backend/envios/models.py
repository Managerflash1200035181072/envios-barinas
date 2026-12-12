# Modelos del núcleo del negocio: tarifas, envíos e historial de estados.
# Estos modelos son la base de la API REST de la app envios.

import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models


class TipoServicio(models.TextChoices):
    """Tipos de servicio ofrecidos por SGAB."""

    ESTANDAR = 'estandar', 'Estándar'
    EXPRESS = 'express', 'Express'
    FRAGIL = 'fragil', 'Frágil'
    DOCUMENTO = 'documento', 'Documento'


class EstadoEnvio(models.TextChoices):
    """Estados por los que pasa un envío durante su ciclo de vida."""

    PENDIENTE = 'pendiente', 'Pendiente'
    EN_TRANSITO = 'en_transito', 'En tránsito'
    ENTREGADO = 'entregado', 'Entregado'
    CANCELADO = 'cancelado', 'Cancelado'


class EstadoPago(models.TextChoices):
    """Estados de pago de un envío (sin pasarela de pago en línea)."""

    PENDIENTE = 'pendiente', 'Pendiente'
    PAGADO = 'pagado', 'Pagado'
    CONTRA_ENTREGA = 'contra_entrega', 'Contra entrega'


class Tarifa(models.Model):
    """
    Precio configurable por tipo de servicio.

    El costo de un envío se calcula como:
        precio_base + (precio_por_kg * peso_kg)
    """

    tipo_servicio = models.CharField(
        max_length=20,
        choices=TipoServicio.choices,
        unique=True,
    )
    precio_base = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    precio_por_kg = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    activo = models.BooleanField(default=True)

    class Meta:
        verbose_name = 'Tarifa'
        verbose_name_plural = 'Tarifas'
        ordering = ['tipo_servicio']

    def __str__(self):
        return f'{self.get_tipo_servicio_display()} - Bs. {self.precio_base}'

    def calcular(self, peso_kg):
        """Calcula el costo para un peso dado y lo redondea a 2 decimales."""
        total = self.precio_base + (self.precio_por_kg * Decimal(str(peso_kg)))
        return total.quantize(Decimal('0.01'))


class Envio(models.Model):
    """Solicitud de envío de un artículo, desde su registro hasta la entrega."""

    # Código único de rastreo que se muestra al cliente y usan los visitantes.
    codigo_rastreo = models.CharField(
        max_length=12,
        unique=True,
        editable=False,
        blank=True,
    )
    # Cliente que registra el envío (rol Cliente).
    cliente = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='envios',
    )
    # Repartidor asignado por el administrador (rol Repartidor).
    repartidor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='envios_asignados',
    )

    # Datos del remitente y del destinatario.
    remitente_nombre = models.CharField(max_length=120)
    remitente_telefono = models.CharField(max_length=30, blank=True)
    destinatario_nombre = models.CharField(max_length=120)
    destinatario_telefono = models.CharField(max_length=30, blank=True)

    # Descripción y características del paquete.
    articulo = models.CharField(
        max_length=200,
        help_text='Descripción del artículo a enviar.',
    )
    peso_kg = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=Decimal('1.00'),
    )
    dimensiones = models.CharField(
        max_length=60,
        blank=True,
        help_text='Ej.: 30x20x10 cm',
    )

    # Direcciones de origen y destino (texto legible para el usuario).
    direccion_origen = models.CharField(max_length=200)
    direccion_destino = models.CharField(max_length=200)
    # Coordenadas opcionales para mostrar los puntos en el mapa (Leaflet/OSM).
    origen_lat = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    origen_lng = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    destino_lat = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    destino_lng = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )

    # Clasificación, estado y pago del envío.
    tipo_servicio = models.CharField(
        max_length=20,
        choices=TipoServicio.choices,
        default=TipoServicio.ESTANDAR,
    )
    estado = models.CharField(
        max_length=20,
        choices=EstadoEnvio.choices,
        default=EstadoEnvio.PENDIENTE,
    )
    estado_pago = models.CharField(
        max_length=20,
        choices=EstadoPago.choices,
        default=EstadoPago.PENDIENTE,
    )

    # Tarifa aplicada y costo calculado (se recalcula al guardar).
    tarifa = models.ForeignKey(
        Tarifa,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='envios',
    )
    costo = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )

    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Envío'
        verbose_name_plural = 'Envíos'
        ordering = ['-fecha_creacion']

    def __str__(self):
        return f'{self.codigo_rastreo} - {self.destinatario_nombre}'

    def save(self, *args, **kwargs):
        """
        Genera el código de rastreo si no existe y recalcula el costo cuando
        hay una tarifa asociada. Así el costo siempre queda coherente con el
        tipo de servicio y el peso del paquete.
        """
        if not self.codigo_rastreo:
            self.codigo_rastreo = self.generar_codigo()

        if self.tarifa_id:
            self.costo = self.tarifa.calcular(self.peso_kg)

        super().save(*args, **kwargs)

    @staticmethod
    def generar_codigo():
        """Genera un código de rastreo único a partir de un UUID."""
        return uuid.uuid4().hex[:10].upper()


class HistorialEstado(models.Model):
    """Registro cronológico de los cambios de estado de un envío."""

    envio = models.ForeignKey(
        Envio,
        on_delete=models.CASCADE,
        related_name='historial',
    )
    estado = models.CharField(max_length=20, choices=EstadoEnvio.choices)
    comentario = models.CharField(max_length=255, blank=True)
    # Usuario que provocó el cambio (cliente, repartidor o administrador).
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    fecha = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Historial de estado'
        verbose_name_plural = 'Historial de estados'
        ordering = ['-fecha']

    def __str__(self):
        return f'{self.envio.codigo_rastreo} - {self.get_estado_display()}'
