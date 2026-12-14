from http import HTTPStatus

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from recipe_book.users.models import User

pytestmark = pytest.mark.django_db


def test_session_authentication_flow(settings):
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

    assert response.status_code == HTTPStatus.CREATED
    user = User.objects.get(email=email)
    assert user.name == "Recipe Reader"
    assert user.check_password(secret)
    assert response.data == {"id": user.pk, "email": email, "name": "Recipe Reader"}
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


def test_session_authentication_requires_csrf_for_login(settings):
    settings.COMPRESS_ENABLED = False
    client = APIClient(enforce_csrf_checks=True)
    response = client.post(
        reverse("api:auth-login"),
        {"email": "reader@example.com", "password": "not-a-password"},
        format="json",
    )
    assert response.status_code == HTTPStatus.FORBIDDEN


def test_signup_and_login_pages_use_django_sessions(client, settings):
    settings.COMPRESS_ENABLED = False
    signup_response = client.get(reverse("users:signup"))
    login_response = client.get(reverse("users:login"))

    assert signup_response.status_code == HTTPStatus.OK
    assert b'id="sign-up-link"' in signup_response.content
    assert b'id="log-in-link"' in login_response.content
    assert login_response.status_code == HTTPStatus.OK


def test_web_signup_starts_a_session(client, settings):
    settings.COMPRESS_ENABLED = False
    response = client.post(
        reverse("users:signup"),
        {
            "email": "web-reader@example.com",
            "name": "Web Reader",
            "password1": "v7#RecipeLib-Session-Auth-38!x",
            "password2": "v7#RecipeLib-Session-Auth-38!x",
        },
    )

    user = User.objects.get(email="web-reader@example.com")
    assert response.status_code == HTTPStatus.FOUND
    assert client.session["_auth_user_id"] == str(user.pk)
