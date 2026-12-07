# Permisos de DRF basados en los roles (Grupos de Django) del sistema SGAB.
# Se centralizan aquí para poder reutilizarlos en las apps accounts y envios.

from rest_framework import permissions

from .views import es_administrador, es_cliente, es_repartidor


class EsAdministrador(permissions.BasePermission):
    """Permite el acceso solo al rol Administrador (o superusuario)."""

    message = "Requiere el rol Administrador."

    def has_permission(self, request, view):
        return request.user.is_authenticated and es_administrador(request.user)


class EsCliente(permissions.BasePermission):
    """Permite el acceso solo al rol Cliente."""

    message = "Requiere el rol Cliente."

    def has_permission(self, request, view):
        return request.user.is_authenticated and es_cliente(request.user)


class EsRepartidor(permissions.BasePermission):
    """Permite el acceso solo al rol Repartidor."""

    message = "Requiere el rol Repartidor."

    def has_permission(self, request, view):
        return request.user.is_authenticated and es_repartidor(request.user)
