import re
from datetime import timedelta
from http import HTTPStatus
from unittest.mock import Mock

import pytest
from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from recipe_book.users.models import EmailVerificationCode
from recipe_book.users.models import User

pytestmark = pytest.mark.django_db
TEST_PASSWORD = "v7#RecipeLib-Session-Auth-38!x"  # noqa: S105


def test_email_verification_and_session_authentication_flow(settings, mailoutbox):
    settings.COMPRESS_ENABLED = False
    client = APIClient(enforce_csrf_checks=True)
    email = "reader@example.com"
    secret = "v7#RecipeLib-Session-Auth-38!x"  # noqa: S105

    csrf_response = client.get(reverse("api:auth-csrf"))
    assert csrf_response.status_code == HTTPStatus.OK
    csrf_token = csrf_response.data["csrf_token"]

    response = client.post(
        reverse("api:auth-register"),
        {
            "email": email,
            "name": "Recipe Reader",
            "password": secret,
        },
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert response.status_code == HTTPStatus.ACCEPTED
    user = User.objects.get(email=email)
    assert user.name == "Recipe Reader"
    assert user.check_password(secret)
    assert not user.is_active
    assert response.data["email"] == email
    assert len(mailoutbox) == 1
    code = re.search(r"\b(\d{6})\b", mailoutbox[0].body)
    assert code is not None

    response = client.post(
        reverse("api:auth-verify-email"),
        {"email": email, "code": code.group(1)},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert response.status_code == HTTPStatus.OK
    user.refresh_from_db()
    assert user.is_active
    assert response.data == {"id": user.pk, "email": email, "name": "Recipe Reader"}
    assert not EmailVerificationCode.objects.filter(user=user).exists()
    assert client.session["_auth_user_id"] == str(user.pk)

    csrf_token = client.get(reverse("api:auth-csrf")).data["csrf_token"]
    response = client.get(reverse("api:auth-session"))
    assert response.status_code == HTTPStatus.OK
    assert response.data["email"] == email
    response = client.post(
        reverse("api:auth-logout"),
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT
    assert "_auth_user_id" not in client.session

    csrf_token = client.get(reverse("api:auth-csrf")).data["csrf_token"]
    response = client.post(
        reverse("api:auth-login"),
        {"email": email, "password": secret},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert response.status_code == HTTPStatus.OK
    assert client.session["_auth_user_id"] == str(user.pk)


def test_invalid_email_verification_does_not_activate_user(settings, mailoutbox):
    settings.COMPRESS_ENABLED = False
    client = APIClient(enforce_csrf_checks=True)
    csrf_token = client.get(reverse("api:auth-csrf")).data["csrf_token"]
    email = "unverified@example.com"
    secret = "v7#RecipeLib-Session-Auth-38!x"  # noqa: S105

    response = client.post(
        reverse("api:auth-register"),
        {"email": email, "name": "Reader", "password": secret},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert response.status_code == HTTPStatus.ACCEPTED

    sent_code = re.search(r"\b(\d{6})\b", mailoutbox[0].body)
    assert sent_code is not None
    wrong_code = f"{(int(sent_code.group(1)) + 1) % 1_000_000:06d}"
    user = User.objects.get(email=email)
    response = client.post(
        reverse("api:auth-verify-email"),
        {"email": email, "code": wrong_code},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    user.refresh_from_db()
    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert not user.is_active
    assert user.email_verification_code.attempts == 1


def test_resend_verification_is_generic_and_respects_cooldown(
    settings,
    mailoutbox,
):
    settings.COMPRESS_ENABLED = False
    client = APIClient(enforce_csrf_checks=True)
    csrf_token = client.get(reverse("api:auth-csrf")).data["csrf_token"]
    secret = "v7#RecipeLib-Session-Auth-38!x"  # noqa: S105
    user = User.objects.create_user(
        email="waiting@example.com",
        password=secret,
        is_active=False,
    )
    code = EmailVerificationCode.objects.create(
        user=user,
        code_hash="unused",
        expires_at=timezone.now() + timedelta(minutes=10),
        last_sent_at=timezone.now(),
    )

    response = client.post(
        reverse("api:auth-resend-verification"),
        {"email": user.email},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert response.status_code == HTTPStatus.ACCEPTED
    assert not mailoutbox

    code.last_sent_at = timezone.now() - timedelta(minutes=2)
    code.save(update_fields=["last_sent_at"])
    response = client.post(
        reverse("api:auth-resend-verification"),
        {"email": user.email},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert response.status_code == HTTPStatus.ACCEPTED
    assert len(mailoutbox) == 1

    missing_response = client.post(
        reverse("api:auth-resend-verification"),
        {"email": "missing@example.com"},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert missing_response.status_code == HTTPStatus.ACCEPTED
    assert missing_response.data["detail"] == response.data["detail"]


def test_registration_email_failure_returns_service_unavailable_and_rolls_back(
    settings,
    monkeypatch,
):
    settings.COMPRESS_ENABLED = False
    monkeypatch.setattr(
        "recipe_book.users.email_verification.send_mail",
        Mock(side_effect=ConnectionRefusedError),
    )
    client = APIClient(enforce_csrf_checks=True)
    csrf_token = client.get(reverse("api:auth-csrf")).data["csrf_token"]
    email = "delivery-failed@example.com"

    response = client.post(
        reverse("api:auth-register"),
        {
            "email": email,
            "name": "Reader",
            "password": "v7#RecipeLib-Session-Auth-38!x",
        },
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert response.status_code == HTTPStatus.SERVICE_UNAVAILABLE
    assert response.data == {
        "detail": "The verification email could not be sent. Please try again.",
    }
    assert not User.objects.filter(email=email).exists()
    assert not EmailVerificationCode.objects.exists()


def test_resend_email_failure_preserves_existing_code(settings, monkeypatch):
    settings.COMPRESS_ENABLED = False
    cache.clear()
    monkeypatch.setattr(
        "recipe_book.users.email_verification.send_mail",
        Mock(side_effect=ConnectionRefusedError),
    )
    client = APIClient(enforce_csrf_checks=True)
    csrf_token = client.get(reverse("api:auth-csrf")).data["csrf_token"]
    user = User.objects.create_user(
        email="waiting@example.com",
        password=TEST_PASSWORD,
        is_active=False,
    )
    code = EmailVerificationCode.objects.create(
        user=user,
        code_hash="existing-hash",
        expires_at=timezone.now() + timedelta(minutes=10),
        last_sent_at=timezone.now() - timedelta(minutes=2),
        attempts=2,
    )
    original_state = (code.code_hash, code.expires_at, code.last_sent_at, code.attempts)

    response = client.post(
        reverse("api:auth-resend-verification"),
        {"email": user.email},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert response.status_code == HTTPStatus.SERVICE_UNAVAILABLE
    code.refresh_from_db()
    assert (
        code.code_hash,
        code.expires_at,
        code.last_sent_at,
        code.attempts,
    ) == original_state


def test_session_authentication_requires_csrf_for_login(settings):
    settings.COMPRESS_ENABLED = False
    client = APIClient(enforce_csrf_checks=True)
    response = client.post(
        reverse("api:auth-login"),
        {"email": "reader@example.com", "password": "not-a-password"},
        format="json",
    )
    assert response.status_code == HTTPStatus.FORBIDDEN


def test_web_signup_redirects_to_next_frontend(client):
    signup_response = client.get(reverse("users:signup"))

    assert signup_response.status_code == HTTPStatus.FOUND
    assert signup_response.url == "http://localhost:3000/signup"
