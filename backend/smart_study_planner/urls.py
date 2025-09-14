from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('todos.urls')),  # Include todos app URLs
     path('api/', include('mocktests.urls')),
     path('api/', include('calendarapp.urls')),
    #  path('api/', include('productivity.urls')),
]