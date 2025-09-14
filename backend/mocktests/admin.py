from django.contrib import admin
from .models import MockTest

@admin.register(MockTest)
class MockTestAdmin(admin.ModelAdmin):
    list_display = ('subject', 'date', 'score', 'accuracy', 'created_at')
    list_filter = ('subject', 'date', 'created_at')
    search_fields = ('subject', 'weak_areas')
    ordering = ('-date',)
    readonly_fields = ('created_at', 'updated_at')
    
    fieldsets = (
        ('Test Details', {
            'fields': ('date', 'subject', 'score', 'accuracy')
        }),
        ('Additional Information', {
            'fields': ('weak_areas',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )