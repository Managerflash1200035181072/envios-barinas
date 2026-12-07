# Rutas de la API de la app envios.
# Se exponen bajo el prefijo /api/ (ver core/urls.py).

from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import EnvioViewSet, RastreoView, ResumenView, TarifaViewSet

# Router de DRF: genera automáticamente las rutas CRUD.
router = DefaultRouter()
router.register('envios', EnvioViewSet, basename='envio')
router.register('tarifas', TarifaViewSet, basename='tarifa')

urlpatterns = [
    # Rastreo público por código (no requiere autenticación)
    path('envios/rastreo/<str:codigo>/', RastreoView.as_view(), name='envio-rastreo'),
    # Resumen operativo para administradores
    path('reportes/resumen/', ResumenView.as_view(), name='reporte-resumen'),
]

# Rutas generadas por el router (/api/envios/ y /api/tarifas/).
urlpatterns += router.urls
