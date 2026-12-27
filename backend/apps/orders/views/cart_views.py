from django.conf import settings
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.serializers.cart_serializers import (
    CartCheckoutSerializer,
    CartQuoteSerializer,
)
from apps.orders.services.cart_service import CartService


def _handle_cart_value_error(ve):
    if hasattr(ve, 'to_dict'):
        return Response(
            {
                'status': 'error',
                **ve.to_dict(),
                'data': getattr(ve, 'payload', {}),
            },
            status=getattr(ve, 'status_code', status.HTTP_400_BAD_REQUEST),
        )
    if getattr(ve, 'code', None) == 'FLASH_SALE_PRICE_CHANGED':
        return Response(
            {
                'status': 'error',
                'code': ve.code,
                'message': str(ve),
                'data': getattr(ve, 'payload', {}),
            },
            status=status.HTTP_409_CONFLICT,
        )
    return Response(
        {'status': 'error', 'message': str(ve)},
        status=status.HTTP_400_BAD_REQUEST,
    )


class CartQuoteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = CartQuoteSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {
                    'status': 'error',
                    'message': 'Thông tin giỏ hàng không hợp lệ.',
                    'errors': serializer.errors,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            quote = CartService.quote_cart(serializer.validated_data, customer=request.user)
            return Response({'status': 'success', 'data': quote}, status=status.HTTP_200_OK)
        except ValueError as ve:
            return _handle_cart_value_error(ve)
        except Exception as exc:
            msg = f'Lỗi khi tính giá giỏ hàng: {exc}' if getattr(settings, 'DEBUG', False) else 'Không thể tính giá giỏ hàng. Vui lòng thử lại.'
            return Response({'status': 'error', 'message': msg}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class CartCheckoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = CartCheckoutSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {
                    'status': 'error',
                    'message': 'Thông tin thanh toán giỏ hàng không hợp lệ.',
                    'errors': serializer.errors,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            booking = CartService.checkout_cart(serializer.validated_data, customer=request.user)
            return Response(
                {
                    'status': 'success',
                    'message': f"Đặt giỏ hàng thành công! Mã đơn của bạn là #{booking['order_code']}.",
                    'data': booking,
                },
                status=status.HTTP_201_CREATED,
            )
        except ValueError as ve:
            return _handle_cart_value_error(ve)
        except Exception as exc:
            msg = f'Lỗi khi thanh toán giỏ hàng: {exc}' if getattr(settings, 'DEBUG', False) else 'Lỗi hệ thống khi thanh toán giỏ hàng. Vui lòng thử lại.'
            return Response({'status': 'error', 'message': msg}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
