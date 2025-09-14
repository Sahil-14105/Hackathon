from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ProductivityViewSet,
    ProductivityStreakViewSet,
    ProductivityAchievementViewSet
)

# Create a router for the ViewSets
router = DefaultRouter()
router.register(r'productivity', ProductivityViewSet, basename='productivity')
router.register(r'streaks', ProductivityStreakViewSet, basename='productivity-streaks')
router.register(r'achievements', ProductivityAchievementViewSet, basename='productivity-achievements')

# URL patterns
urlpatterns = [
    path('', include(router.urls)),
]
