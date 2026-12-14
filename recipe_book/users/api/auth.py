import logging
import smtplib

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth import login
from django.contrib.auth import logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import PermissionDenied
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.csrf import ensure_csrf_cookie
from drf_spectacular.utils import OpenApiParameter
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from recipe_book.users.email_verification import EmailDeliveryError
from recipe_book.users.email_verification import send_verification_code
from recipe_book.users.email_verification import verify_email_code
from recipe_book.users.models import User

logger = logging.getLogger(__name__)


class AuthenticatedUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "name"]
        read_only_fields = fields


class RegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        style={"input_type": "password"},
    )

    class Meta:
        model = User
        fields = ["email", "name", "password"]
        extra_kwargs = {"name": {"required": False, "allow_blank": True}}

    def validate_password(self, value):
        user = User(
            email=self.initial_data.get("email", ""),
            name=self.initial_data.get("name", ""),
        )
        try:
            validate_password(value, user=user)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value

    @transaction.atomic
    def create(self, validated_data):
        return User.objects.create_user(is_active=False, **validated_data)


class SessionLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        style={"input_type": "password"},
    )

    def validate(self, attrs):
        user = authenticate(
            request=self.context.get("request"),
            email=attrs["email"],
            password=attrs["password"],
        )
        if user is None:
            msg = "Invalid email or password."
            raise serializers.ValidationError(msg)
        attrs["user"] = user
        return attrs


class EmailVerificationSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.RegexField(r"^\d{6}$", trim_whitespace=False)


class ResendVerificationSerializer(serializers.Serializer):
    email = serializers.EmailField()


class VerificationPendingSerializer(serializers.Serializer):
    email = serializers.EmailField()
    detail = serializers.CharField()


class ErrorDetailSerializer(serializers.Serializer):
    detail = serializers.CharField()


class CsrfTokenSerializer(serializers.Serializer):
    csrf_token = serializers.CharField()


def _email_delivery_failure() -> Response:
    logger.exception("Verification email delivery failed.")
    return Response(
        {"detail": "The verification email could not be sent. Please try again."},
        status=status.HTTP_503_SERVICE_UNAVAILABLE,
    )


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfTokenView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="auth_csrf",
        tags=["Authentication"],
        responses=CsrfTokenSerializer,
    )
    def get(self, request):
        return Response({"csrf_token": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
class RegistrationView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = "auth-register"

    @extend_schema(
        operation_id="auth_register",
        tags=["Authentication"],
        parameters=[
            OpenApiParameter(
                name="X-CSRFToken",
                type=str,
                location=OpenApiParameter.HEADER,
                required=True,
            ),
        ],
        request=RegistrationSerializer,
        responses={
            status.HTTP_202_ACCEPTED: VerificationPendingSerializer,
            status.HTTP_503_SERVICE_UNAVAILABLE: ErrorDetailSerializer,
        },
    )
    def post(self, request):
        if not settings.ALLOW_USER_REGISTRATION:
            msg = "User registration is currently disabled."
            raise PermissionDenied(msg)

        serializer = RegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = serializer.save()
                send_verification_code(user)
        except (EmailDeliveryError, OSError, smtplib.SMTPException):
            return _email_delivery_failure()

        return Response(
            {
                "email": user.email,
                "detail": "A verification code has been sent to your email address.",
            },
            status=status.HTTP_202_ACCEPTED,
        )


@method_decorator(csrf_protect, name="dispatch")
class EmailVerificationView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = "auth-verify"

    @extend_schema(
        operation_id="auth_verify_email",
        tags=["Authentication"],
        parameters=[
            OpenApiParameter(
                name="X-CSRFToken",
                type=str,
                location=OpenApiParameter.HEADER,
                required=True,
            ),
        ],
        request=EmailVerificationSerializer,
        responses=AuthenticatedUserSerializer,
    )
    def post(self, request):
        serializer = EmailVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"],
            is_active=False,
        ).first()
        if user is None or not verify_email_code(
            user,
            serializer.validated_data["code"],
        ):
            return Response(
                {"code": ["The verification code is invalid or expired."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        login(request, user)
        return Response(AuthenticatedUserSerializer(user).data)


@method_decorator(csrf_protect, name="dispatch")
class ResendVerificationView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = "auth-resend"

    @extend_schema(
        operation_id="auth_resend_verification",
        tags=["Authentication"],
        parameters=[
            OpenApiParameter(
                name="X-CSRFToken",
                type=str,
                location=OpenApiParameter.HEADER,
                required=True,
            ),
        ],
        request=ResendVerificationSerializer,
        responses={
            status.HTTP_202_ACCEPTED: VerificationPendingSerializer,
            status.HTTP_503_SERVICE_UNAVAILABLE: ErrorDetailSerializer,
        },
    )
    def post(self, request):
        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(email__iexact=email, is_active=False).first()
        if user is not None:
            try:
                with transaction.atomic():
                    send_verification_code(user, enforce_cooldown=True)
            except (EmailDeliveryError, OSError, smtplib.SMTPException):
                return _email_delivery_failure()

        return Response(
            {
                "email": email,
                "detail": "If the account needs verification, a code will be sent.",
            },
            status=status.HTTP_202_ACCEPTED,
        )


@method_decorator(csrf_protect, name="dispatch")
class SessionLoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = "auth-login"

    @extend_schema(
        operation_id="auth_login",
        tags=["Authentication"],
        parameters=[
            OpenApiParameter(
                name="X-CSRFToken",
                type=str,
                location=OpenApiParameter.HEADER,
                required=True,
            ),
        ],
        request=SessionLoginSerializer,
        responses=AuthenticatedUserSerializer,
    )
    def post(self, request):
        serializer = SessionLoginSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        login(request, user)
        return Response(AuthenticatedUserSerializer(user).data)


@method_decorator(csrf_protect, name="dispatch")
class SessionLogoutView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    @extend_schema(
        operation_id="auth_logout",
        tags=["Authentication"],
        parameters=[
            OpenApiParameter(
                name="X-CSRFToken",
                type=str,
                location=OpenApiParameter.HEADER,
                required=True,
            ),
        ],
        request=None,
        responses={status.HTTP_204_NO_CONTENT: None},
    )
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SessionView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    @extend_schema(
        operation_id="auth_session",
        tags=["Authentication"],
        responses=AuthenticatedUserSerializer,
    )
    def get(self, request):
        return Response(AuthenticatedUserSerializer(request.user).data)
