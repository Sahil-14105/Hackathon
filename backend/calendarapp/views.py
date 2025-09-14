# backend/calendarapp/views.py

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Count, Avg, Sum, Case, When, FloatField
from django.db.models.functions import Cast
from django.utils import timezone
from datetime import datetime, timedelta
from collections import defaultdict

from .models import StudySchedule, StudySession
from .serializers import (
    StudyScheduleSerializer, 
    StudySessionSerializer, 
    WeeklyScheduleSerializer,
    CalendarStatsSerializer
)


class StudyScheduleViewSet(viewsets.ModelViewSet):
    """ViewSet for managing study schedules"""
    
    queryset = StudySchedule.objects.all()
    serializer_class = StudyScheduleSerializer
    
    def get_queryset(self):
        """Filter schedules based on query parameters"""
        queryset = StudySchedule.objects.all()
        
        # Filter by weekday
        weekday = self.request.query_params.get('weekday')
        if weekday is not None:
            queryset = queryset.filter(weekday=weekday)
        
        # Filter by subject
        subject = self.request.query_params.get('subject')
        if subject:
            queryset = queryset.filter(subject_name__icontains=subject)
        
        # Filter by completion status
        is_completed = self.request.query_params.get('is_completed')
        if is_completed is not None:
            queryset = queryset.filter(is_completed=is_completed.lower() == 'true')
        
        return queryset.order_by('weekday', 'start_time')
    
    @action(detail=False, methods=['get'])
    def weekly_overview(self, request):
        """Get complete weekly schedule overview"""
        weekly_data = []
        
        for day in range(7):  # Monday to Sunday
            day_schedules = StudySchedule.objects.filter(weekday=day).order_by('start_time')
            
            # Calculate total hours for the day
            total_minutes = sum(schedule.duration_minutes for schedule in day_schedules)
            total_hours = round(total_minutes / 60, 2)
            
            weekly_data.append({
                'weekday': day,
                'weekday_name': dict(StudySchedule.WEEKDAY_CHOICES)[day],
                'schedules': StudyScheduleSerializer(day_schedules, many=True).data,
                'total_hours': total_hours
            })
        
        return Response(weekly_data)
    
    @action(detail=False, methods=['get'])
    def subjects_list(self, request):
        """Get unique list of subjects from schedules"""
        subjects = StudySchedule.objects.values_list('subject_name', flat=True).distinct()
        subjects = [subject for subject in subjects if subject]  # Remove empty strings
        return Response(sorted(subjects))
    
    @action(detail=True, methods=['post'])
    def start_session(self, request, pk=None):
        """Start a study session for this schedule"""
        schedule = self.get_object()
        
        # Check if there's already an active session
        active_session = StudySession.objects.filter(
            schedule=schedule,
            actual_end_time__isnull=True
        ).first()
        
        if active_session:
            return Response(
                {'error': 'There is already an active session for this schedule'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Create new session
        session = StudySession.objects.create(
            schedule=schedule,
            actual_start_time=timezone.now()
        )
        
        return Response(
            StudySessionSerializer(session).data,
            status=status.HTTP_201_CREATED
        )
    
    @action(detail=True, methods=['patch'])
    def toggle_complete(self, request, pk=None):
        """Toggle completion status of a schedule"""
        schedule = self.get_object()
        schedule.is_completed = not schedule.is_completed
        schedule.save()
        
        return Response(StudyScheduleSerializer(schedule).data)
    
    @action(detail=False, methods=['post'])
    def bulk_create(self, request):
        """Create multiple schedules at once"""
        schedules_data = request.data
        
        if not isinstance(schedules_data, list):
            return Response(
                {'error': 'Expected a list of schedule objects'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        serializer = StudyScheduleSerializer(data=schedules_data, many=True)
        if serializer.is_valid():
            schedules = serializer.save()
            return Response(
                StudyScheduleSerializer(schedules, many=True).data,
                status=status.HTTP_201_CREATED
            )
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class StudySessionViewSet(viewsets.ModelViewSet):
    """ViewSet for managing study sessions"""
    
    queryset = StudySession.objects.all()
    serializer_class = StudySessionSerializer
    
    def get_queryset(self):
        """Filter sessions based on query parameters"""
        queryset = StudySession.objects.all()
        
        # Filter by schedule
        schedule_id = self.request.query_params.get('schedule_id')
        if schedule_id:
            queryset = queryset.filter(schedule_id=schedule_id)
        
        # Filter by completion status
        is_completed = self.request.query_params.get('is_completed')
        if is_completed is not None:
            queryset = queryset.filter(is_completed=is_completed.lower() == 'true')
        
        # Filter by date range
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        
        if start_date:
            try:
                start_date = datetime.fromisoformat(start_date).date()
                queryset = queryset.filter(actual_start_time__date__gte=start_date)
            except ValueError:
                pass
        
        if end_date:
            try:
                end_date = datetime.fromisoformat(end_date).date()
                queryset = queryset.filter(actual_start_time__date__lte=end_date)
            except ValueError:
                pass
        
        return queryset.order_by('-actual_start_time')
    
    @action(detail=True, methods=['patch'])
    def complete_session(self, request, pk=None):
        """Complete a study session"""
        session = self.get_object()
        
        if session.is_completed:
            return Response(
                {'error': 'Session is already completed'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Update session
        session.actual_end_time = timezone.now()
        session.is_completed = True
        
        # Optional: Add notes and productivity rating
        notes = request.data.get('notes', '')
        productivity_rating = request.data.get('productivity_rating')
        
        if notes:
            session.notes = notes
        
        if productivity_rating:
            try:
                rating = int(productivity_rating)
                if 1 <= rating <= 5:
                    session.productivity_rating = rating
            except (ValueError, TypeError):
                pass
        
        session.save()
        
        return Response(StudySessionSerializer(session).data)
    
    @action(detail=False, methods=['get'])
    def recent(self, request):
        """Get recent study sessions"""
        limit = min(int(request.query_params.get('limit', 10)), 50)
        sessions = StudySession.objects.order_by('-actual_start_time')[:limit]
        return Response(StudySessionSerializer(sessions, many=True).data)
    
    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Get session statistics"""
        # Get date range (default to last 30 days)
        end_date = timezone.now().date()
        start_date = end_date - timedelta(days=30)
        
        # Override with query params if provided
        start_param = request.query_params.get('start_date')
        end_param = request.query_params.get('end_date')
        
        if start_param:
            try:
                start_date = datetime.fromisoformat(start_param).date()
            except ValueError:
                pass
        
        if end_param:
            try:
                end_date = datetime.fromisoformat(end_param).date()
            except ValueError:
                pass
        
        # Calculate statistics
        sessions = StudySession.objects.filter(
            actual_start_time__date__range=[start_date, end_date]
        )
        
        total_sessions = sessions.count()
        completed_sessions = sessions.filter(is_completed=True).count()
        
        # Calculate total scheduled hours
        schedules = StudySchedule.objects.all()
        total_scheduled_minutes = sum(schedule.duration_minutes for schedule in schedules) * 7  # Weekly
        total_scheduled_hours = round(total_scheduled_minutes / 60, 2)
        
        # Completion rate
        completion_rate = round((completed_sessions / total_sessions * 100) if total_sessions > 0 else 0, 2)
        
        # Most productive day
        day_counts = defaultdict(int)
        for session in sessions.filter(is_completed=True):
            day_name = session.actual_start_time.strftime('%A')
            day_counts[day_name] += 1
        
        most_productive_day = max(day_counts.items(), key=lambda x: x[1])[0] if day_counts else 'None'
        
        # Average productivity rating
        avg_rating = sessions.filter(
            productivity_rating__isnull=False
        ).aggregate(avg_rating=Avg('productivity_rating'))['avg_rating']
        avg_rating = round(avg_rating, 2) if avg_rating else 0
        
        # Subjects breakdown
        subjects_breakdown = {}
        for schedule in schedules:
            if schedule.subject_name:
                if schedule.subject_name not in subjects_breakdown:
                    subjects_breakdown[schedule.subject_name] = 0
                subjects_breakdown[schedule.subject_name] += schedule.duration_minutes
        
        # Convert to hours
        for subject in subjects_breakdown:
            subjects_breakdown[subject] = round(subjects_breakdown[subject] / 60, 2)
        
        # Weekly hours by day
        weekly_hours_by_day = {}
        for day in range(7):
            day_name = dict(StudySchedule.WEEKDAY_CHOICES)[day]
            day_schedules = schedules.filter(weekday=day)
            total_minutes = sum(schedule.duration_minutes for schedule in day_schedules)
            weekly_hours_by_day[day_name] = round(total_minutes / 60, 2)
        
        stats_data = {
            'total_scheduled_hours': total_scheduled_hours,
            'total_completed_sessions': completed_sessions,
            'total_planned_sessions': total_sessions,
            'completion_rate': completion_rate,
            'most_productive_day': most_productive_day,
            'average_productivity_rating': avg_rating,
            'subjects_breakdown': subjects_breakdown,
            'weekly_hours_by_day': weekly_hours_by_day
        }
        
        return Response(stats_data)