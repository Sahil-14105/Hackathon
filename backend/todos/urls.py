from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import TodoViewSet, PomodoroSessionViewSet, SubjectViewSet, TopicViewSet, TopicRevisionViewSet

# Create router and register viewsets
router = DefaultRouter()
router.register(r'todos', TodoViewSet)
router.register(r'pomodoro-sessions', PomodoroSessionViewSet)
router.register(r'subjects', SubjectViewSet)
router.register(r'topics', TopicViewSet)
router.register(r'topic-revisions', TopicRevisionViewSet)

urlpatterns = [
    path('', include(router.urls)),
]