# Serializers de la API de autenticación y usuarios.
# Se reutiliza el modelo User nativo de Django y los roles por Grupos.

from django.contrib.auth.models import Group, User
from rest_framework import serializers


class UserSerializer(serializers.ModelSerializer):
    """Datos públicos del usuario, incluyendo sus roles del sistema."""

    roles = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'first_name',
            'last_name',
            'email',
            'is_superuser',
            'roles',
        )
        read_only_fields = fields

    def get_roles(self, obj):
        """Devuelve los nombres de los grupos y agrega Administrador al superusuario."""
        nombres = list(obj.groups.values_list('name', flat=True))
        if obj.is_superuser and 'Administrador' not in nombres:
            nombres.append('Administrador')
        return nombres


class RegistroSerializer(serializers.ModelSerializer):
    """Registro de nuevos clientes con confirmación de contraseña."""

    password = serializers.CharField(write_only=True, min_length=8)
    password2 = serializers.CharField(write_only=True, label='Confirmar contraseña')

    class Meta:
        model = User
        fields = (
            'username',
            'first_name',
            'last_name',
            'email',
            'password',
            'password2',
        )

    def validate(self, attrs):
        """Verifica que ambas contraseñas coincidan antes de crear el usuario."""
        if attrs.get('password') != attrs.get('password2'):
            raise serializers.ValidationError(
                {'password2': 'Las contraseñas no coinciden.'}
            )
        return attrs

    def create(self, validated_data):
        """Crea el usuario con la contraseña cifrada y le asigna el rol Cliente."""
        validated_data.pop('password2')
        password = validated_data.pop('password')

        user = User(**validated_data)
        user.set_password(password)
        user.save()

        # El rol se representa con el grupo "Cliente" (se crea si no existe).
        grupo_cliente, _ = Group.objects.get_or_create(name='Cliente')
        user.groups.add(grupo_cliente)
        return user
