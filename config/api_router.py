from django.conf import settings
from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework.routers import SimpleRouter

from recipe_book.users.api.auth import CsrfTokenView
from recipe_book.users.api.auth import EmailVerificationView
from recipe_book.users.api.auth import RegistrationView
from recipe_book.users.api.auth import ResendVerificationView
from recipe_book.users.api.auth import SessionLoginView
from recipe_book.users.api.auth import SessionLogoutView
from recipe_book.users.api.auth import SessionView
from recipe_book.users.api.views import UserViewSet

router = DefaultRouter() if settings.DEBUG else SimpleRouter()

router.register("users", UserViewSet)


app_name = "api"
urlpatterns = [
    *router.urls,
    path("auth/csrf/", CsrfTokenView.as_view(), name="auth-csrf"),
    path("auth/register/", RegistrationView.as_view(), name="auth-register"),
    path(
        "auth/verify-email/",
        EmailVerificationView.as_view(),
        name="auth-verify-email",
    ),
    path(
        "auth/resend-verification/",
        ResendVerificationView.as_view(),
        name="auth-resend-verification",
    ),
    path("auth/login/", SessionLoginView.as_view(), name="auth-login"),
    path("auth/logout/", SessionLogoutView.as_view(), name="auth-logout"),
    path("auth/session/", SessionView.as_view(), name="auth-session"),
]
