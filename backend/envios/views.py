# Vistas de la API de envíos: CRUD, asignación, cambios de estado,
# rastreo público y resumen para administradores.

from django.contrib.auth.models import User
from django.db.models import Count, Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import EsAdministrador
from accounts.views import es_administrador, es_repartidor

from .models import Envio, EstadoEnvio, EstadoPago, HistorialEstado, Tarifa
from .permissions import EsDuenoOAdministrador
from .serializers import (
    EnvioSerializer,
    HistorialEstadoSerializer,
    RastreoSerializer,
    TarifaSerializer,
)


class EnvioViewSet(viewsets.ModelViewSet):
    """
    CRUD de envíos.

    El queryset se filtra según el rol del usuario y cada cambio de estado o
    asignación queda registrado automáticamente en el historial.
    """

    serializer_class = EnvioSerializer
    permission_classes = [IsAuthenticated, EsDuenoOAdministrador]
    search_fields = [
        'codigo_rastreo',
        'destinatario_nombre',
        'remitente_nombre',
        'articulo',
    ]
    ordering_fields = ['fecha_creacion', 'estado', 'costo']
    ordering = ['-fecha_creacion']

    def get_queryset(self):
        """Limita los envíos visibles según el rol del usuario autenticado."""
        user = self.request.user
        qs = Envio.objects.select_related(
            'cliente', 'repartidor', 'tarifa'
        ).prefetch_related('historial')

        # Sin autenticación no se expone ningún envío (también protege la
        # generación del esquema OpenAPI, que usa un usuario anónimo).
        if not user or not user.is_authenticated:
            return qs.none()

        if es_administrador(user):
            base = qs
        elif es_repartidor(user):
            base = qs.filter(repartidor=user)
        else:
            base = qs.filter(cliente=user)

        # Filtro opcional por estado (?estado=pendiente).
        estado = self.request.query_params.get('estado')
        if estado:
            base = base.filter(estado=estado)
        return base

    def perform_create(self, serializer):
        """Crea el envío a nombre del usuario y registra el estado inicial."""
        envio = serializer.save(cliente=self.request.user)
        HistorialEstado.objects.create(
            envio=envio,
            estado=envio.estado,
            comentario='Envío registrado.',
            usuario=self.request.user,
        )

    def destroy(self, request, *args, **kwargs):
        """Solo un administrador puede eliminar envíos (no se pierde el historial)."""
        if not es_administrador(request.user):
            return Response(
                {'detail': 'Solo un administrador puede eliminar envíos.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def cancelar(self, request, pk=None):
        """Cancela un envío propio (cliente) o cualquiera (administrador)."""
        envio = self.get_object()
        user = request.user

        # El repartidor asignado puede verlo, pero no cancelarlo.
        if not es_administrador(user) and envio.cliente_id != user.id:
            return Response(
                {'detail': 'No tienes permiso para cancelar este envío.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if envio.estado != EstadoEnvio.PENDIENTE:
            return Response(
                {'detail': 'Solo se puede cancelar un envío pendiente.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        envio.estado = EstadoEnvio.CANCELADO
        envio.save()
        HistorialEstado.objects.create(
            envio=envio,
            estado=envio.estado,
            comentario='Envío cancelado.',
            usuario=user,
        )
        return Response(
            EnvioSerializer(envio, context={'request': request}).data
        )

    @action(detail=True, methods=['get'])
    def historial(self, request, pk=None):
        """Devuelve el historial de estados del envío."""
        envio = self.get_object()
        data = HistorialEstadoSerializer(envio.historial.all(), many=True).data
        return Response(data)

    @action(
        detail=True,
        methods=['post'],
        permission_classes=[IsAuthenticated, EsAdministrador],
    )
    def asignar(self, request, pk=None):
        """Asigna un repartidor al envío (solo Administrador)."""
        envio = self.get_object()
        repartidor_id = request.data.get('repartidor_id')
        repartidor = User.objects.filter(
            pk=repartidor_id,
            groups__name='Repartidor',
            is_active=True,
        ).first()

        if not repartidor:
            return Response(
                {'detail': 'Repartidor no válido.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        envio.repartidor = repartidor
        envio.save()
        HistorialEstado.objects.create(
            envio=envio,
            estado=envio.estado,
            comentario=f'Asignado al repartidor {repartidor.username}.',
            usuario=request.user,
        )
        return Response(
            EnvioSerializer(envio, context={'request': request}).data
        )

    @action(detail=True, methods=['post'])
    def estado(self, request, pk=None):
        """Actualiza el estado del envío (Administrador o Repartidor asignado)."""
        envio = self.get_object()

        # El cliente puede ver su envío, pero no cambiar el estado.
        if not (es_administrador(request.user) or es_repartidor(request.user)):
            return Response(
                {'detail': 'No tienes permiso para cambiar el estado.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        nuevo_estado = request.data.get('estado')
        if nuevo_estado not in dict(EstadoEnvio.choices):
            return Response(
                {'detail': 'Estado no válido.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        envio.estado = nuevo_estado
        envio.save()
        HistorialEstado.objects.create(
            envio=envio,
            estado=nuevo_estado,
            comentario=request.data.get('comentario', ''),
            usuario=request.user,
        )
        return Response(
            EnvioSerializer(envio, context={'request': request}).data
        )

    @action(
        detail=True,
        methods=['post'],
        permission_classes=[IsAuthenticated, EsAdministrador],
    )
    def pago(self, request, pk=None):
        """Actualiza el estado de pago del envío (solo Administrador)."""
        envio = self.get_object()
        nuevo_pago = request.data.get('estado_pago')
        if nuevo_pago not in dict(EstadoPago.choices):
            return Response(
                {'detail': 'Estado de pago no válido.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        envio.estado_pago = nuevo_pago
        envio.save()
        HistorialEstado.objects.create(
            envio=envio,
            estado=envio.estado,
            comentario=f'Estado de pago actualizado a "{envio.get_estado_pago_display()}".',
            usuario=request.user,
        )
        return Response(
            EnvioSerializer(envio, context={'request': request}).data
        )


class TarifaViewSet(viewsets.ModelViewSet):
    """Tarifas: lectura para autenticados, escritura solo para administradores."""

    queryset = Tarifa.objects.all()
    serializer_class = TarifaSerializer
    search_fields = ['tipo_servicio']
    ordering = ['tipo_servicio']

    def get_permissions(self):
        """Restringe las operaciones de escritura al rol Administrador."""
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAuthenticated(), EsAdministrador()]
        return [IsAuthenticated()]


class RastreoView(APIView):
    """Rastreo público de un envío por su código único (sin autenticación)."""

    permission_classes = [AllowAny]

    def get(self, request, codigo):
        envio = Envio.objects.filter(codigo_rastreo__iexact=codigo).first()
        if not envio:
            return Response(
                {'detail': 'No se encontró un envío con ese código.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(RastreoSerializer(envio).data)


class ResumenView(APIView):
    """Resumen operativo del sistema, disponible solo para administradores."""

    permission_classes = [IsAuthenticated, EsAdministrador]

    def get(self, request):
        por_estado = {
            fila['estado']: fila['total']
            for fila in Envio.objects.values('estado').annotate(total=Count('id'))
        }
        ingresos = (
            Envio.objects.filter(estado_pago=EstadoPago.PAGADO)
            .aggregate(total=Sum('costo'))['total']
            or 0
        )
        return Response(
            {
                'total_envios': Envio.objects.count(),
                'por_estado': por_estado,
                'ingresos_pagados': ingresos,
            }
        )
