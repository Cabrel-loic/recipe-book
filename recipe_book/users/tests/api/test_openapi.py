from http import HTTPStatus

import pytest
from django.urls import reverse


def test_api_docs_accessible_by_admin(admin_client):
    url = reverse("api-docs")
    response = admin_client.get(url)
    assert response.status_code == HTTPStatus.OK


@pytest.mark.django_db
def test_api_docs_accessible_by_anonymous_users(client):
    url = reverse("api-docs")
    response = client.get(url)
    assert response.status_code == HTTPStatus.OK


@pytest.mark.django_db
def test_api_schema_generated_successfully(client):
    url = reverse("api-schema")
    response = client.get(url)

    assert response.status_code == HTTPStatus.OK
    login_parameters = response.data["paths"]["/api/auth/login/"]["post"]["parameters"]
    assert any(parameter["name"] == "X-CSRFToken" for parameter in login_parameters)
    verification_schema = response.data["paths"]["/api/auth/verify-email/"]["post"]
    assert verification_schema["requestBody"]["content"]["application/json"]["schema"][
        "properties"
    ]["code"]["pattern"] == r"^\d{6}$"
