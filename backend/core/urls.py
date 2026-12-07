# Importaciones de Django para enrutamiento
from django.contrib import admin
from django.urls import path, include

# Vistas de drf-spectacular para documentar la API
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
)

urlpatterns = [
    path('admin/', admin.site.urls),  # Panel de Admin Django
    # Documentación de la API (OpenAPI y Swagger)
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    # Endpoints de autenticación (registro, JWT y perfil)
    path('api/auth/', include('accounts.api_urls')),
    # Endpoints de la app de envíos (envíos, tarifas y reportes)
    path('api/', include('envios.urls')),
    # Vistas renderizadas de la app accounts (login, paneles por rol, etc.)
    path('', include('accounts.urls')),
]
