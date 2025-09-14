from django.contrib import admin
from .models import Todo, PomodoroSession, Subject, Topic

@admin.register(Todo)
class TodoAdmin(admin.ModelAdmin):
    """
    Admin configuration for Todo model
    """
    list_display = ['title', 'completed', 'created_at', 'updated_at']
    list_filter = ['completed', 'created_at']
    search_fields = ['title', 'description']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(PomodoroSession)
class PomodoroSessionAdmin(admin.ModelAdmin):
    """
    Admin configuration for PomodoroSession model
    """
    list_display = ['session_type', 'duration_minutes', 'completed', 'start_time', 'end_time', 'actual_duration_minutes']
    list_filter = ['session_type', 'completed', 'created_at']
    readonly_fields = ['created_at', 'actual_duration_minutes']
    ordering = ['-created_at']


class TopicInline(admin.TabularInline):
    """
    Inline admin for Topics within Subject admin
    """
    model = Topic
    extra = 1
    fields = ['name', 'description', 'completed']


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    """
    Admin configuration for Subject model
    """
    list_display = ['name', 'total_topics', 'completed_topics', 'completion_percentage', 'created_at']
    list_filter = ['created_at']
    search_fields = ['name', 'description']
    readonly_fields = ['created_at', 'updated_at', 'total_topics', 'completed_topics', 'completion_percentage']
    inlines = [TopicInline]
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('name', 'description', 'color')
        }),
        ('Statistics', {
            'fields': ('total_topics', 'completed_topics', 'completion_percentage'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    """
    Admin configuration for Topic model
    """
    list_display = ['name', 'subject', 'completed', 'created_at', 'updated_at']
    list_filter = ['completed', 'subject', 'created_at']
    search_fields = ['name', 'description', 'subject__name']
    readonly_fields = ['created_at', 'updated_at']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('subject', 'name', 'description', 'completed')
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )