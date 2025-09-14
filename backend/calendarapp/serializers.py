# backend/calendarapp/serializers.py

from rest_framework import serializers
from .models import StudySchedule, StudySession

class StudyScheduleSerializer(serializers.ModelSerializer):
    """Serializer for StudySchedule model"""
    
    duration_minutes = serializers.ReadOnlyField()
    weekday_name = serializers.ReadOnlyField()
    
    class Meta:
        model = StudySchedule
        fields = [
            'id',
            'title',
            'description',
            'weekday',
            'weekday_name',
            'start_time',
            'end_time',
            'subject_name',
            'topic_name',
            'color',
            'is_completed',
            'is_recurring',
            'duration_minutes',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def validate(self, data):
        """Validate schedule data"""
        start_time = data.get('start_time')
        end_time = data.get('end_time')
        
        if start_time and end_time and end_time <= start_time:
            raise serializers.ValidationError("End time must be after start time")
        
        return data
    
    def validate_color(self, value):
        """Validate hex color format"""
        if value and not value.startswith('#'):
            raise serializers.ValidationError("Color must be in hex format (e.g., #3B82F6)")
        if value and len(value) != 7:
            raise serializers.ValidationError("Color must be 7 characters long including #")
        return value


class StudySessionSerializer(serializers.ModelSerializer):
    """Serializer for StudySession model"""
    
    schedule_title = serializers.CharField(source='schedule.title', read_only=True)
    schedule_subject = serializers.CharField(source='schedule.subject_name', read_only=True)
    actual_duration_minutes = serializers.ReadOnlyField()
    
    class Meta:
        model = StudySession
        fields = [
            'id',
            'schedule',
            'schedule_title',
            'schedule_subject',
            'actual_start_time',
            'actual_end_time',
            'is_completed',
            'notes',
            'productivity_rating',
            'actual_duration_minutes',
            'created_at'
        ]
        read_only_fields = ['id', 'created_at']
    
    def validate(self, data):
        """Validate session data"""
        actual_start_time = data.get('actual_start_time')
        actual_end_time = data.get('actual_end_time')
        
        if actual_start_time and actual_end_time and actual_end_time <= actual_start_time:
            raise serializers.ValidationError("End time must be after start time")
        
        return data


class WeeklyScheduleSerializer(serializers.Serializer):
    """Serializer for weekly schedule overview"""
    
    weekday = serializers.IntegerField()
    weekday_name = serializers.CharField()
    schedules = StudyScheduleSerializer(many=True)
    total_hours = serializers.FloatField()


class CalendarStatsSerializer(serializers.Serializer):
    """Serializer for calendar statistics"""
    
    total_scheduled_hours = serializers.FloatField()
    total_completed_sessions = serializers.IntegerField()
    total_planned_sessions = serializers.IntegerField()
    completion_rate = serializers.FloatField()
    most_productive_day = serializers.CharField()
    average_productivity_rating = serializers.FloatField()
    subjects_breakdown = serializers.DictField()
    weekly_hours_by_day = serializers.DictField()