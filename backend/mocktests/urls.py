# mocktests/urls.py
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import MockTestViewSet

# Create router and register viewsets
router = DefaultRouter()
router.register(r'mocktests', MockTestViewSet)

urlpatterns = [
    path('', include(router.urls)),
]