from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.tours.views.tour_views import TourBookingCreateView, CustomerTourBookingsListView
from .views.booking_quote import BookingQuoteView
from .views.cart_views import CartCheckoutView, CartQuoteView

app_name = 'orders'
router = DefaultRouter()

urlpatterns = [
    path('booking/quote/', BookingQuoteView.as_view(), name='booking-quote'),
    path('booking/', TourBookingCreateView.as_view(), name='order-booking'),
    path('cart-quote/', CartQuoteView.as_view(), name='cart-quote'),
    path('cart-checkout/', CartCheckoutView.as_view(), name='cart-checkout'),
    path('my-bookings/', CustomerTourBookingsListView.as_view(), name='customer-orders-my-bookings'),
    path('', include(router.urls)),
]
