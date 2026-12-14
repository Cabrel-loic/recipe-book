import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password
from django.contrib.auth.hashers import make_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from recipe_book.users.models import EmailVerificationCode
from recipe_book.users.models import User

CODE_EXPIRY = timedelta(minutes=10)
RESEND_COOLDOWN = timedelta(seconds=60)
MAX_VERIFICATION_ATTEMPTS = 5


class EmailDeliveryError(Exception):
    pass


def send_verification_code(user: User, *, enforce_cooldown: bool = False) -> bool:
    now = timezone.now()
    code = f"{secrets.randbelow(1_000_000):06d}"

    with transaction.atomic():
        verification, created = (
            EmailVerificationCode.objects.select_for_update().get_or_create(
                user=user,
                defaults={
                    "code_hash": make_password(code),
                    "expires_at": now + CODE_EXPIRY,
                    "last_sent_at": now,
                },
            )
        )
        if not created:
            if enforce_cooldown and now - verification.last_sent_at < RESEND_COOLDOWN:
                return False
            verification.code_hash = make_password(code)
            verification.created_at = now
            verification.expires_at = now + CODE_EXPIRY
            verification.last_sent_at = now
            verification.attempts = 0
            verification.save(
                update_fields=[
                    "code_hash",
                    "created_at",
                    "expires_at",
                    "last_sent_at",
                    "attempts",
                ],
            )

    sent_count = send_mail(
        subject="Your Recipe Book verification code",
        message=(
            f"Your Recipe Book verification code is {code}. "
            "It expires in 10 minutes. If you did not request this, ignore this email."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )
    if sent_count != 1:
        msg = "The email verification code could not be delivered."
        raise EmailDeliveryError(msg)
    return True


@transaction.atomic
def verify_email_code(user: User, code: str) -> bool:
    verification = (
        EmailVerificationCode.objects.select_for_update().filter(user=user).first()
    )
    if verification is None or verification.attempts >= MAX_VERIFICATION_ATTEMPTS:
        return False
    if verification.expires_at <= timezone.now():
        return False
    if not check_password(code, verification.code_hash):
        verification.attempts += 1
        verification.save(update_fields=["attempts"])
        return False

    user.is_active = True
    user.save(update_fields=["is_active"])
    verification.delete()
    return True
