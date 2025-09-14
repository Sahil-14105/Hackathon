# productivity/views.py
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.db.models import Avg, Sum, Count, Q
from datetime import datetime, timedelta, date
from decimal import Decimal
from .productivity_models import DailyProductivity, ProductivityStreak, ProductivityAchievement
from .productivity_serializers import (
    DailyProductivitySerializer,
    ProductivityStreakSerializer,
    ProductivityAchievementSerializer,
    ProductivityStatsSerializer,
    ProductivitySummarySerializer,
    ProductivityUpdateSerializer,
    ProductivityHistorySerializer
)

class ProductivityViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing productivity data
    """
    queryset = DailyProductivity.objects.all()
    serializer_class = DailyProductivitySerializer
    
    def get_queryset(self):
        """
        Filter productivity records by date range if provided
        """
        queryset = DailyProductivity.objects.all()
        
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        
        if start_date:
            try:
                start_date = datetime.strptime(start_date, '%Y-%m-%d').date()
                queryset = queryset.filter(date__gte=start_date)
            except ValueError:
                pass
        
        if end_date:
            try:
                end_date = datetime.strptime(end_date, '%Y-%m-%d').date()
                queryset = queryset.filter(date__lte=end_date)
            except ValueError:
                pass
        
        return queryset.order_by('-date')
    
    @action(detail=False, methods=['get'])
    def dashboard(self, request):
        """
        Get productivity dashboard data
        """
        try:
            today = timezone.now().date()
            
            # Get or create today's productivity
            today_productivity, _ = DailyProductivity.get_or_create_for_date(today)
            
            # Get current streak - handle case where no streaks exist
            try:
                current_streak = ProductivityStreak.objects.filter(streak_type='current').first()
                current_streak_days = current_streak.days if current_streak else 0
            except Exception:
                current_streak_days = 0
            
            # Calculate week average (last 7 days)
            week_start = today - timedelta(days=6)
            week_records = DailyProductivity.objects.filter(
                date__gte=week_start,
                date__lte=today
            )
            
            if week_records.exists():
                week_average = week_records.aggregate(avg=Avg('productivity_score'))['avg'] or 0
                week_average = float(week_average)
            else:
                week_average = 0
            
            # Get recent achievements (last 7 days) - handle case where model doesn't exist
            try:
                recent_achievements = ProductivityAchievement.get_recent_achievements(7)
                achievements_data = ProductivityAchievementSerializer(recent_achievements, many=True).data
            except Exception as e:
                print(f"Warning: Could not fetch achievements: {e}")
                recent_achievements = []
                achievements_data = []
            
            # Calculate total days tracked
            total_days = DailyProductivity.objects.count()
            
            dashboard_data = {
                'current_streak': current_streak_days,
                'today_score': float(today_productivity.productivity_score),
                'week_average': round(week_average, 2),
                'recent_achievements': achievements_data,
                'is_productive_today': today_productivity.is_productive,
                'days_tracked': total_days,
            }
            
            return Response(dashboard_data)
            
        except Exception as e:
            print(f"Dashboard error: {e}")  # Log the actual error
            return Response(
                {'error': f'Failed to get dashboard data: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Get comprehensive productivity statistics
        """
        try:
            today = timezone.now().date()
            
            # Get streaks - handle missing streaks gracefully
            try:
                current_streak = ProductivityStreak.objects.filter(streak_type='current').first()
                longest_streak = ProductivityStreak.objects.filter(streak_type='longest').first()
                current_streak_days = current_streak.days if current_streak else 0
                longest_streak_days = longest_streak.days if longest_streak else 0
            except Exception:
                current_streak_days = 0
                longest_streak_days = 0
            
            # Get today's score
            today_productivity, _ = DailyProductivity.get_or_create_for_date(today)
            today_score = float(today_productivity.productivity_score)
            
            # Calculate averages
            week_start = today - timedelta(days=6)
            month_start = today - timedelta(days=29)
            
            week_records = DailyProductivity.objects.filter(date__gte=week_start, date__lte=today)
            month_records = DailyProductivity.objects.filter(date__gte=month_start, date__lte=today)
            
            week_average = week_records.aggregate(avg=Avg('productivity_score'))['avg'] or 0
            month_average = month_records.aggregate(avg=Avg('productivity_score'))['avg'] or 0
            
            # Calculate totals
            all_records = DailyProductivity.objects.all()
            total_study_hours = (all_records.aggregate(total=Sum('study_minutes'))['total'] or 0) / 60
            total_tasks_completed = all_records.aggregate(total=Sum('tasks_completed'))['total'] or 0
            total_mock_tests = all_records.aggregate(total=Sum('mock_tests_taken'))['total'] or 0
            
            # Get total achievements - handle missing achievement model
            try:
                total_achievements = ProductivityAchievement.objects.count()
                achievement_counts = {}
                for achievement_type, _ in ProductivityAchievement.ACHIEVEMENT_TYPES:
                    count = ProductivityAchievement.objects.filter(achievement_type=achievement_type).count()
                    achievement_counts[achievement_type] = count
            except Exception:
                total_achievements = 0
                achievement_counts = {}
            
            # Get recent daily scores for chart (last 30 days)
            recent_records = DailyProductivity.objects.filter(
                date__gte=month_start,
                date__lte=today
            ).order_by('date')
            
            daily_scores = [
                {
                    'date': record.date.isoformat(),
                    'score': float(record.productivity_score),
                    'study_minutes': record.study_minutes,
                    'tasks_completed': record.tasks_completed,
                    'is_productive': record.is_productive
                }
                for record in recent_records
            ]
            
            # Weekly breakdown (last 4 weeks)
            weeks = []
            for i in range(4):
                week_end = today - timedelta(weeks=i)
                week_start = week_end - timedelta(days=6)
                week_data = DailyProductivity.objects.filter(
                    date__gte=week_start,
                    date__lte=week_end
                )
                
                if week_data.exists():
                    avg_score = week_data.aggregate(avg=Avg('productivity_score'))['avg'] or 0
                    productive_days = week_data.filter(is_productive=True).count()
                else:
                    avg_score = 0
                    productive_days = 0
                
                weeks.append({
                    'week': f"Week {4-i}",
                    'average_score': round(float(avg_score), 2),
                    'productive_days': productive_days,
                    'total_days': week_data.count()
                })
            
            weekly_breakdown = {f"week_{i+1}": week for i, week in enumerate(reversed(weeks))}
            
            # Calculate trend
            if len(daily_scores) >= 7:
                recent_avg = sum(day['score'] for day in daily_scores[-7:]) / 7
                previous_avg = sum(day['score'] for day in daily_scores[-14:-7]) / 7 if len(daily_scores) >= 14 else recent_avg
                
                if recent_avg > previous_avg + 5:
                    score_trend = 'up'
                elif recent_avg < previous_avg - 5:
                    score_trend = 'down'
                else:
                    score_trend = 'stable'
            else:
                score_trend = 'stable'
            
            # Productive days this month
            productive_days_this_month = month_records.filter(is_productive=True).count()
            total_days_tracked = DailyProductivity.objects.count()
            
            stats_data = {
                'current_streak': current_streak_days,
                'longest_streak': longest_streak_days,
                'today_score': today_score,
                'week_average': round(float(week_average), 2),
                'month_average': round(float(month_average), 2),
                'total_study_hours': round(total_study_hours, 2),
                'total_tasks_completed': total_tasks_completed,
                'total_mock_tests': total_mock_tests,
                'total_achievements': total_achievements,
                'daily_scores': daily_scores,
                'weekly_breakdown': weekly_breakdown,
                'achievement_counts': achievement_counts,
                'score_trend': score_trend,
                'productive_days_this_month': productive_days_this_month,
                'total_days_tracked': total_days_tracked
            }
            
            return Response(stats_data)
            
        except Exception as e:
            print(f"Stats error: {e}")  # Log the actual error
            return Response(
                {'error': f'Failed to get statistics: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['post'])
    def update_metrics(self, request):
        """
        Update productivity metrics manually or from other components
        """
        try:
            serializer = ProductivityUpdateSerializer(data=request.data)
            if serializer.is_valid():
                result = serializer.update_productivity()
                
                # Handle achievements safely
                try:
                    achievements_data = ProductivityAchievementSerializer(result['new_achievements'], many=True).data
                except Exception:
                    achievements_data = []
                
                response_data = {
                    'success': True,
                    'productivity': DailyProductivitySerializer(result['productivity']).data,
                    'new_achievements': achievements_data,
                    'created': result['created']
                }
                
                return Response(response_data, status=status.HTTP_200_OK)
            else:
                return Response(
                    {'error': 'Validation failed', 'details': serializer.errors}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
        except Exception as e:
            print(f"Update metrics error: {e}")
            return Response(
                {'error': f'Failed to update metrics: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['get'])
    def history(self, request):
        """
        Get historical productivity data
        """
        try:
            serializer = ProductivityHistorySerializer(data=request.query_params)
            if serializer.is_valid():
                history_data = serializer.get_history_data()
                return Response(history_data)
            else:
                return Response(
                    {'error': 'Invalid parameters', 'details': serializer.errors}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
        except Exception as e:
            print(f"History error: {e}")
            return Response(
                {'error': f'Failed to get history: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['post'])
    def sync_from_existing_data(self, request):
        """
        Sync productivity data from existing app data (todos, pomodoro sessions, etc.)
        This is useful for initial setup or backfilling data
        """
        try:
            # Import existing models - handle import errors gracefully
            try:
                from todos.models import Todo, PomodoroSession
            except ImportError:
                # If todos app doesn't exist, create dummy data or skip
                return Response({
                    'success': True,
                    'message': 'No existing data to sync (todos app not found)',
                    'synced_days': 0,
                    'new_achievements': 0,
                    'date_range': {
                        'start_date': timezone.now().date().isoformat(),
                        'end_date': timezone.now().date().isoformat()
                    }
                })
            
            try:
                from topics.models import Topic, TopicRevision
            except ImportError:
                # Create dummy classes if topics app doesn't exist
                class Topic:
                    objects = type('MockManager', (), {'filter': lambda **kwargs: type('MockQuerySet', (), {'count': lambda: 0})()})()
                
                class TopicRevision:
                    objects = type('MockManager', (), {'filter': lambda **kwargs: type('MockQuerySet', (), {'count': lambda: 0})()})()
            
            days_to_sync = int(request.data.get('days', 30))  # Default to last 30 days
            end_date = timezone.now().date()
            start_date = end_date - timedelta(days=days_to_sync)
            
            synced_days = 0
            total_achievements = 0
            
            # Process each day in the range
            current_date = start_date
            while current_date <= end_date:
                # Get or create productivity record for this date
                productivity, created = DailyProductivity.get_or_create_for_date(current_date)
                
                # Sync Pomodoro sessions (study minutes)
                try:
                    day_sessions = PomodoroSession.objects.filter(
                        created_at__date=current_date,
                        session_type='study',
                        completed=True
                    )
                    
                    study_minutes = sum([
                        session.actual_duration_minutes for session in day_sessions
                        if hasattr(session, 'actual_duration_minutes') and session.actual_duration_minutes
                    ])
                except Exception:
                    study_minutes = 0
                
                # Sync todos (tasks completed)
                try:
                    completed_todos = Todo.objects.filter(
                        updated_at__date=current_date,
                        completed=True
                    )
                except Exception:
                    completed_todos = type('MockQuerySet', (), {'count': lambda: 0})()
                
                # Sync topics (completed topics)
                try:
                    completed_topics = Topic.objects.filter(
                        updated_at__date=current_date,
                        completed=True
                    )
                except Exception:
                    completed_topics = type('MockQuerySet', (), {'count': lambda: 0})()
                
                # Sync revisions
                try:
                    revisions = TopicRevision.objects.filter(
                        revision_date__date=current_date
                    )
                except Exception:
                    revisions = type('MockQuerySet', (), {'count': lambda: 0})()
                
                # Update productivity record
                productivity.study_minutes = max(productivity.study_minutes, int(study_minutes))
                productivity.tasks_completed = max(productivity.tasks_completed, completed_todos.count())
                productivity.topics_completed = max(productivity.topics_completed, completed_topics.count())
                productivity.revisions_completed = max(productivity.revisions_completed, revisions.count())
                
                # Save to recalculate scores
                productivity.save()
                
                # Check for achievements - handle safely
                try:
                    achievements = ProductivityAchievement.check_and_award_achievements(current_date)
                    total_achievements += len(achievements)
                except Exception:
                    pass  # Skip achievements if there are issues
                
                if created or study_minutes > 0 or completed_todos.count() > 0:
                    synced_days += 1
                
                current_date += timedelta(days=1)
            
            # Update streaks after syncing - handle safely
            try:
                ProductivityStreak.update_streaks()
            except Exception:
                pass  # Skip streak updates if there are issues
            
            return Response({
                'success': True,
                'message': f'Successfully synced {synced_days} days of productivity data',
                'synced_days': synced_days,
                'new_achievements': total_achievements,
                'date_range': {
                    'start_date': start_date.isoformat(),
                    'end_date': end_date.isoformat()
                }
            })
            
        except Exception as e:
            print(f"Sync error: {e}")
            return Response(
                {'error': f'Failed to sync data: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class ProductivityStreakViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for productivity streaks (read-only)
    """
    queryset = ProductivityStreak.objects.all()
    serializer_class = ProductivityStreakSerializer
    
    @action(detail=False, methods=['post'])
    def update_streaks(self, request):
        """
        Manually trigger streak updates
        """
        try:
            ProductivityStreak.update_streaks()
            
            # Get updated streaks
            current_streak = ProductivityStreak.objects.filter(streak_type='current').first()
            longest_streak = ProductivityStreak.objects.filter(streak_type='longest').first()
            
            return Response({
                'success': True,
                'current_streak': current_streak.days if current_streak else 0,
                'longest_streak': longest_streak.days if longest_streak else 0,
                'message': 'Streaks updated successfully'
            })
            
        except Exception as e:
            print(f"Update streaks error: {e}")
            return Response(
                {'error': f'Failed to update streaks: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class ProductivityAchievementViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for productivity achievements (read-only)
    """
    queryset = ProductivityAchievement.objects.all()
    serializer_class = ProductivityAchievementSerializer
    
    def get_queryset(self):
        """
        Filter achievements by date range or type if provided
        """
        queryset = ProductivityAchievement.objects.all()
        
        # Filter by achievement type
        achievement_type = self.request.query_params.get('type')
        if achievement_type:
            queryset = queryset.filter(achievement_type=achievement_type)
        
        # Filter by date range
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        
        if start_date:
            try:
                start_date = datetime.strptime(start_date, '%Y-%m-%d').date()
                queryset = queryset.filter(earned_date__gte=start_date)
            except ValueError:
                pass
        
        if end_date:
            try:
                end_date = datetime.strptime(end_date, '%Y-%m-%d').date()
                queryset = queryset.filter(earned_date__lte=end_date)
            except ValueError:
                pass
        
        return queryset.order_by('-earned_date')
    
    @action(detail=False, methods=['get'])
    def recent(self, request):
        """
        Get recent achievements
        """
        try:
            days = int(request.query_params.get('days', 30))
            recent_achievements = ProductivityAchievement.get_recent_achievements(days)
            
            serializer = self.get_serializer(recent_achievements, many=True)
            
            return Response({
                'achievements': serializer.data,
                'count': len(serializer.data),
                'days': days
            })
            
        except Exception as e:
            print(f"Recent achievements error: {e}")
            # Return empty achievements instead of error
            return Response({
                'achievements': [],
                'count': 0,
                'days': int(request.query_params.get('days', 30))
            })
    
    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Get achievement statistics
        """
        try:
            # Count achievements by type
            achievement_stats = {}
            total_achievements = 0
            
            for achievement_type, display_name in ProductivityAchievement.ACHIEVEMENT_TYPES:
                count = ProductivityAchievement.objects.filter(achievement_type=achievement_type).count()
                achievement_stats[achievement_type] = {
                    'count': count,
                    'display_name': display_name,
                    'emoji': ProductivityAchievement(achievement_type=achievement_type).badge_emoji
                }
                total_achievements += count
            
            # Get recent achievements (last 30 days)
            recent_count = ProductivityAchievement.get_recent_achievements(30).count()
            
            # Get first and latest achievement dates
            first_achievement = ProductivityAchievement.objects.order_by('earned_date').first()
            latest_achievement = ProductivityAchievement.objects.order_by('-earned_date').first()
            
            return Response({
                'total_achievements': total_achievements,
                'recent_achievements': recent_count,
                'achievement_types': achievement_stats,
                'first_achievement_date': first_achievement.earned_date if first_achievement else None,
                'latest_achievement_date': latest_achievement.earned_date if latest_achievement else None
            })
            
        except Exception as e:
            print(f"Achievement stats error: {e}")
            # Return empty stats instead of error
            return Response({
                'total_achievements': 0,
                'recent_achievements': 0,
                'achievement_types': {},
                'first_achievement_date': None,
                'latest_achievement_date': None
            })