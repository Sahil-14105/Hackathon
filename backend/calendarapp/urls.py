# backend/calendarapp/urls.py

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import StudyScheduleViewSet, StudySessionViewSet

# Create router and register viewsets
router = DefaultRouter()
router.register('schedules', StudyScheduleViewSet, basename='schedule')
router.register('sessions', StudySessionViewSet, basename='session')

urlpatterns = [
    path('calendar/', include(router.urls)),
]