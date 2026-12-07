# Serializers de la app envios: tarifas, envíos, historial y rastreo público.

from rest_framework import serializers

from .models import Envio, HistorialEstado, Tarifa


class TarifaSerializer(serializers.ModelSerializer):
    """Tarifa por tipo de servicio (precio base + precio por kilogramo)."""

    tipo_servicio_display = serializers.CharField(
        source='get_tipo_servicio_display', read_only=True
    )

    class Meta:
        model = Tarifa
        fields = (
            'id',
            'tipo_servicio',
            'tipo_servicio_display',
            'precio_base',
            'precio_por_kg',
            'activo',
        )


class HistorialEstadoSerializer(serializers.ModelSerializer):
    """Entrada del historial de estados (uso interno/autenticado)."""

    estado_display = serializers.CharField(
        source='get_estado_display', read_only=True
    )
    usuario = serializers.SerializerMethodField()

    class Meta:
        model = HistorialEstado
        fields = ('id', 'estado', 'estado_display', 'comentario', 'usuario', 'fecha')

    def get_usuario(self, obj):
        """Nombre del usuario que registró el cambio, o None si fue el sistema."""
        return obj.usuario.username if obj.usuario_id else None


class HistorialPublicoSerializer(serializers.ModelSerializer):
    """Historial sin datos del usuario, apto para el rastreo público."""

    estado_display = serializers.CharField(
        source='get_estado_display', read_only=True
    )

    class Meta:
        model = HistorialEstado
        fields = ('id', 'estado', 'estado_display', 'comentario', 'fecha')
        read_only_fields = fields


class EnvioSerializer(serializers.ModelSerializer):
    """
    Serializer principal de los envíos.

    El cliente, repartidor, estado, tarifa y costo son de solo lectura desde
    la API: el cliente se toma de la sesión, el repartidor se asigna con la
    acción `asignar`, el estado cambia con la acción `estado` y la tarifa/costo
    se resuelven automáticamente según el tipo de servicio y el peso.
    """

    cliente = serializers.SerializerMethodField()
    repartidor = serializers.SerializerMethodField()
    tipo_servicio_display = serializers.CharField(
        source='get_tipo_servicio_display', read_only=True
    )
    estado_display = serializers.CharField(
        source='get_estado_display', read_only=True
    )
    estado_pago_display = serializers.CharField(
        source='get_estado_pago_display', read_only=True
    )
    historial = HistorialEstadoSerializer(many=True, read_only=True)

    class Meta:
        model = Envio
        fields = (
            'id',
            'codigo_rastreo',
            'cliente',
            'repartidor',
            'remitente_nombre',
            'remitente_telefono',
            'destinatario_nombre',
            'destinatario_telefono',
            'articulo',
            'peso_kg',
            'dimensiones',
            'direccion_origen',
            'direccion_destino',
            'tipo_servicio',
            'tipo_servicio_display',
            'estado',
            'estado_display',
            'estado_pago',
            'estado_pago_display',
            'tarifa',
            'costo',
            'fecha_creacion',
            'fecha_actualizacion',
            'historial',
        )
        read_only_fields = (
            'id',
            'codigo_rastreo',
            'cliente',
            'repartidor',
            'estado',
            'tarifa',
            'costo',
            'fecha_creacion',
            'fecha_actualizacion',
            'historial',
        )

    def get_cliente(self, obj):
        """Devuelve el cliente como objeto anidado (id y nombre de usuario)."""
        return {'id': obj.cliente_id, 'username': obj.cliente.username}

    def get_repartidor(self, obj):
        """Devuelve el repartidor asignado o None si aún no tiene uno."""
        if obj.repartidor_id:
            return {'id': obj.repartidor_id, 'username': obj.repartidor.username}
        return None

    def _buscar_tarifa(self, validated_data):
        """Busca la tarifa activa del tipo de servicio indicado."""
        tipo = validated_data.get('tipo_servicio')
        if tipo:
            return Tarifa.objects.filter(tipo_servicio=tipo, activo=True).first()
        return None

    def create(self, validated_data):
        """Asigna la tarifa correspondiente antes de crear el envío."""
        tarifa = self._buscar_tarifa(validated_data)
        if tarifa:
            validated_data['tarifa'] = tarifa
        return super().create(validated_data)

    def update(self, instance, validated_data):
        """Actualiza la tarifa si el tipo de servicio fue modificado."""
        # El estado de pago solo se cambia por la acción dedicada (Administrador).
        validated_data.pop('estado_pago', None)
        if 'tipo_servicio' in validated_data:
            instance.tarifa = self._buscar_tarifa(validated_data)
        return super().update(instance, validated_data)


class RastreoSerializer(serializers.ModelSerializer):
    """Datos mínimos y sin información personal para el rastreo público."""

    estado_display = serializers.CharField(
        source='get_estado_display', read_only=True
    )
    tipo_servicio_display = serializers.CharField(
        source='get_tipo_servicio_display', read_only=True
    )
    historial = HistorialPublicoSerializer(many=True, read_only=True)

    class Meta:
        model = Envio
        fields = (
            'codigo_rastreo',
            'estado',
            'estado_display',
            'tipo_servicio',
            'tipo_servicio_display',
            'fecha_creacion',
            'fecha_actualizacion',
            'historial',
        )
        read_only_fields = fields
