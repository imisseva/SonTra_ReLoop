from rest_framework import permissions


def get_user_staff_permissions(user):
    """
    Return the explicit Staffs.permissions list for a staff user.
    Returns None when the user is not staff or has no Staffs profile row (legacy/test fallback).
    Returns [] when the Staffs profile is inactive or has empty permissions.
    """
    if not user or not getattr(user, 'is_authenticated', False):
        return []
    if getattr(user, 'role', '') != 'staff':
        return None
    cached = getattr(user, '_cached_staff_permissions', ...)
    if cached is not ...:
        return cached

    perms = None
    try:
        from apps.accounts.models.user_models import Staffs
        user_id = getattr(user, 'id', None)
        staff_row = (
            Staffs.objects.filter(user_id=user_id).values('is_active', 'permissions').first()
            if user_id is not None
            else None
        )
        if staff_row is not None:
            if not staff_row['is_active']:
                perms = []
            else:
                raw = staff_row['permissions'] or []
                perms = [str(p) for p in raw] if isinstance(raw, (list, tuple, set)) else []
    except Exception:
        perms = None

    try:
        user._cached_staff_permissions = perms
    except Exception:
        pass
    return perms


def has_staff_permission(user, *required_permissions):
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    role = getattr(user, 'role', '')
    if role == 'system_admin':
        return True
    if role != 'staff':
        return False
    if not required_permissions:
        return True
    perms = get_user_staff_permissions(user)
    if perms is None:
        return True
    return '*' in perms or any(perm in perms for perm in required_permissions)


class IsVendor(permissions.BasePermission):
    """
    Allows access only to authenticated vendor users.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and getattr(request.user, 'role', '') in ('vendor_admin', 'vendor'))


class IsBQL(permissions.BasePermission):
    """
    Allows access to Ban Quan Ly (BQL) - system_admin or active staff members.
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        role = getattr(request.user, 'role', '')
        return role in ['system_admin', 'staff']


class StaffPermissionRequired(permissions.BasePermission):
    required_permissions = ()

    def has_permission(self, request, view):
        return has_staff_permission(request.user, *self.required_permissions)


def require_staff_permission(*required_permissions):
    """Return a DRF BasePermission class allowing system_admin or staff with any listed permission."""
    suffix = '_'.join(required_permissions) or 'any'
    return type(
        f'StaffPermission_{suffix}',
        (StaffPermissionRequired,),
        {'required_permissions': tuple(required_permissions)},
    )


class IsGuide(permissions.BasePermission):
    """
    Allows access to tour guides.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and getattr(request.user, 'role', '') == 'guide')


class IsSystemAdmin(permissions.BasePermission):
    """Allows financial administration only to the system administrator role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, 'role', '') == 'system_admin'
        )


class IsVendorOrBQL(permissions.BasePermission):
    """Allows access to authenticated vendor_admin, vendor, system_admin, or staff."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return getattr(request.user, 'role', '') in ['vendor_admin', 'vendor', 'system_admin', 'staff']
