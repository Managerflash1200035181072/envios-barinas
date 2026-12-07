# Permisos de objeto de la app envios.

from rest_framework import permissions

from accounts.views import es_administrador, es_repartidor


class EsDuenoOAdministrador(permissions.BasePermission):
    """
    Permiso a nivel de objeto para un Envio.

    - Administrador: acceso total.
    - Repartidor: solo sobre los envíos que tiene asignados.
    - Cliente: solo sobre sus propios envíos.
    """

    message = 'No tienes permiso sobre este envío.'

    def has_object_permission(self, request, view, obj):
        if es_administrador(request.user):
            return True
        if es_repartidor(request.user):
            return obj.repartidor_id == request.user.id
        return obj.cliente_id == request.user.id
