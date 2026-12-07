# Rutas de la API de autenticación.
# Se exponen bajo el prefijo /api/auth/ (ver core/urls.py).

from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .api_views import MeAPIView, RegistroAPIView, RepartidoresAPIView

urlpatterns = [
    # Registro público de clientes
    path('register/', RegistroAPIView.as_view(), name='api-register'),
    # Obtención y renovación de tokens JWT
    path('token/', TokenObtainPairView.as_view(), name='api-token'),
    path('token/refresh/', TokenRefreshView.as_view(), name='api-token-refresh'),
    # Perfil del usuario autenticado
    path('me/', MeAPIView.as_view(), name='api-me'),
    # Listado de repartidores (solo administradores)
    path('repartidores/', RepartidoresAPIView.as_view(), name='api-repartidores'),
]
