from django.apps import AppConfig


class EnviosConfig(AppConfig):
    """Configuración de la aplicación de gestión de envíos."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'envios'
    verbose_name = 'Gestión de envíos'
