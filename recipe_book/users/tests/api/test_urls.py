from django.urls import resolve
from django.urls import reverse

from recipe_book.users.models import User


def test_user_detail(user: User):
    assert (
        reverse("api:user-detail", kwargs={"pk": user.pk}) == f"/api/users/{user.pk}/"
    )
    assert resolve(f"/api/users/{user.pk}/").view_name == "api:user-detail"


def test_user_list():
    assert reverse("api:user-list") == "/api/users/"
    assert resolve("/api/users/").view_name == "api:user-list"


def test_user_me():
    assert reverse("api:user-me") == "/api/users/me/"
    assert resolve("/api/users/me/").view_name == "api:user-me"


def test_auth_endpoints():
    endpoints = {
        "api:auth-csrf": "/api/auth/csrf/",
        "api:auth-register": "/api/auth/register/",
        "api:auth-verify-email": "/api/auth/verify-email/",
        "api:auth-resend-verification": "/api/auth/resend-verification/",
        "api:auth-login": "/api/auth/login/",
        "api:auth-logout": "/api/auth/logout/",
        "api:auth-session": "/api/auth/session/",
    }

    for name, url in endpoints.items():
        assert reverse(name) == url
        assert resolve(url).view_name == name
