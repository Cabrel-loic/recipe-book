from django.conf import settings


def registration_settings(request):
    return {"ALLOW_USER_REGISTRATION": settings.ALLOW_USER_REGISTRATION}
