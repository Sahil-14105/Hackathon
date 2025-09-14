# backend/calendarapp/admin.py

from django.contrib import admin
from .models import StudySchedule, StudySession

@admin.register(StudySchedule)
class StudyScheduleAdmin(admin.ModelAdmin):
    list_display = [
        'title', 
        'weekday_name', 
        'start_time', 
        'end_time', 
        'subject_name', 
        'duration_minutes',
        'is_completed',
        'is_recurring'
    ]
    list_filter = [
        'weekday', 
        'subject_name', 
        'is_completed', 
        'is_recurring',
        'created_at'
    ]
    search_fields = ['title', 'subject_name', 'topic_name', 'description']
    ordering = ['weekday', 'start_time']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('title', 'description')
        }),
        ('Schedule', {
            'fields': ('weekday', 'start_time', 'end_time', 'is_recurring')
        }),
        ('Subject/Topic', {
            'fields': ('subject_name', 'topic_name')
        }),
        ('Appearance', {
            'fields': ('color',)
        }),
        ('Status', {
            'fields': ('is_completed',)
        }),
    )
    
    def weekday_name(self, obj):
        return obj.weekday_name
    weekday_name.short_description = 'Day'


@admin.register(StudySession)
class StudySessionAdmin(admin.ModelAdmin):
    list_display = [
        'schedule', 
        'actual_start_time', 
        'actual_end_time',
        'actual_duration_minutes',
        'is_completed',
        'productivity_rating'
    ]
    list_filter = [
        'is_completed',
        'productivity_rating', 
        'actual_start_time',
        'schedule__subject_name'
    ]
    search_fields = [
        'schedule__title', 
        'schedule__subject_name', 
        'notes'
    ]
    ordering = ['-actual_start_time']
    
    fieldsets = (
        ('Session Info', {
            'fields': ('schedule',)
        }),
        ('Timing', {
            'fields': ('actual_start_time', 'actual_end_time', 'is_completed')
        }),
        ('Feedback', {
            'fields': ('notes', 'productivity_rating')
        }),
    )
    
    readonly_fields = ['actual_duration_minutes']