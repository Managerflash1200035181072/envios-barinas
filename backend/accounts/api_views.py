# Vistas de la API de autenticación (registro, perfil y listado de repartidores).

from django.contrib.auth.models import User
from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from .permissions import EsAdministrador
from .serializers import RegistroSerializer, UserSerializer


class RegistroAPIView(generics.CreateAPIView):
    """Registro público de nuevos clientes (no requiere autenticación)."""

    serializer_class = RegistroSerializer
    permission_classes = [permissions.AllowAny]


class MeAPIView(APIView):
    """Devuelve los datos del usuario autenticado (útil para el frontend)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class RepartidoresAPIView(generics.ListAPIView):
    """Lista los repartidores activos. Solo disponible para administradores."""

    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated, EsAdministrador]
    # Sin paginación: el frontend usa esta lista para asignar envíos.
    pagination_class = None

    def get_queryset(self):
        return User.objects.filter(
            groups__name='Repartidor', is_active=True
        ).order_by('username')
