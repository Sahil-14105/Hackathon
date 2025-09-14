from rest_framework import serializers
from .productivity_models import DailyProductivity, ProductivityStreak, ProductivityAchievement
from django.utils import timezone
from datetime import datetime, timedelta

class DailyProductivitySerializer(serializers.ModelSerializer):
    """
    Serializer for DailyProductivity model
    """
    productivity_score = serializers.ReadOnlyField()
    study_score = serializers.ReadOnlyField()
    task_score = serializers.ReadOnlyField()
    performance_score = serializers.ReadOnlyField()
    is_productive = serializers.ReadOnlyField()
    
    class Meta:
        model = DailyProductivity
        fields = [
            'id', 'date', 'study_minutes', 'tasks_completed', 'tasks_created',
            'mock_tests_taken', 'average_mock_score', 'topics_completed',
            'revisions_completed', 'study_score', 'task_score', 'performance_score',
            'productivity_score', 'is_productive', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'study_score', 'task_score', 'performance_score',
            'productivity_score', 'is_productive', 'created_at', 'updated_at'
        ]


class ProductivityStreakSerializer(serializers.ModelSerializer):
    """
    Serializer for ProductivityStreak model
    """
    streak_type_display = serializers.CharField(source='get_streak_type_display', read_only=True)
    
    class Meta:
        model = ProductivityStreak
        fields = [
            'id', 'streak_type', 'streak_type_display', 'days',
            'start_date', 'end_date', 'last_updated'
        ]
        read_only_fields = ['id', 'streak_type_display', 'last_updated']


class ProductivityAchievementSerializer(serializers.ModelSerializer):
    """
    Serializer for ProductivityAchievement model
    """
    achievement_type_display = serializers.CharField(source='get_achievement_type_display', read_only=True)
    badge_emoji = serializers.ReadOnlyField()
    title = serializers.ReadOnlyField()
    
    class Meta:
        model = ProductivityAchievement
        fields = [
            'id', 'achievement_type', 'achievement_type_display', 'title',
            'badge_emoji', 'earned_date', 'details', 'created_at'
        ]
        read_only_fields = ['id', 'achievement_type_display', 'title', 'badge_emoji', 'created_at']


class ProductivityStatsSerializer(serializers.Serializer):
    """
    Serializer for comprehensive productivity statistics
    """
    # Current stats
    current_streak = serializers.IntegerField()
    longest_streak = serializers.IntegerField()
    today_score = serializers.DecimalField(max_digits=5, decimal_places=2)
    week_average = serializers.DecimalField(max_digits=5, decimal_places=2)
    month_average = serializers.DecimalField(max_digits=5, decimal_places=2)
    
    # Totals
    total_study_hours = serializers.DecimalField(max_digits=10, decimal_places=2)
    total_tasks_completed = serializers.IntegerField()
    total_mock_tests = serializers.IntegerField()
    total_achievements = serializers.IntegerField()
    
    # Recent data for charts
    daily_scores = serializers.ListField(child=serializers.DictField())
    weekly_breakdown = serializers.DictField()
    achievement_counts = serializers.DictField()
    
    # Trends
    score_trend = serializers.CharField()  # 'up', 'down', 'stable'
    productive_days_this_month = serializers.IntegerField()
    total_days_tracked = serializers.IntegerField()


class ProductivitySummarySerializer(serializers.Serializer):
    """
    Simplified serializer for productivity dashboard summary
    """
    current_streak = serializers.IntegerField()
    today_score = serializers.DecimalField(max_digits=5, decimal_places=2)
    week_average = serializers.DecimalField(max_digits=5, decimal_places=2)
    recent_achievements = ProductivityAchievementSerializer(many=True, read_only=True)
    is_productive_today = serializers.BooleanField()
    days_tracked = serializers.IntegerField()


class ProductivityUpdateSerializer(serializers.Serializer):
    """
    Serializer for updating productivity metrics manually
    """
    date = serializers.DateField(required=False, default=timezone.now().date)
    study_minutes = serializers.IntegerField(required=False, min_value=0)
    tasks_completed = serializers.IntegerField(required=False, min_value=0)
    tasks_created = serializers.IntegerField(required=False, min_value=0)
    mock_test_score = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, min_value=0, max_value=100)
    topics_completed = serializers.IntegerField(required=False, min_value=0)
    revisions_completed = serializers.IntegerField(required=False, min_value=0)
    
    def validate_date(self, value):
        """
        Validate that date is not in the future
        """
        if value > timezone.now().date():
            raise serializers.ValidationError("Date cannot be in the future")
        
        # Don't allow dates too far in the past (more than 1 year)
        one_year_ago = timezone.now().date() - timedelta(days=365)
        if value < one_year_ago:
            raise serializers.ValidationError("Date cannot be more than 1 year in the past")
        
        return value
    
    def update_productivity(self):
        """
        Update productivity metrics based on provided data
        """
        date = self.validated_data.get('date', timezone.now().date())
        
        # Update or create productivity record
        productivity, created = DailyProductivity.get_or_create_for_date(date)
        
        # Update individual metrics if provided
        if 'study_minutes' in self.validated_data:
            productivity.study_minutes += self.validated_data['study_minutes']
        
        if 'tasks_completed' in self.validated_data:
            productivity.tasks_completed += self.validated_data['tasks_completed']
        
        if 'tasks_created' in self.validated_data:
            productivity.tasks_created += self.validated_data['tasks_created']
        
        if 'mock_test_score' in self.validated_data:
            productivity.mock_tests_taken += 1
            score = self.validated_data['mock_test_score']
            
            # Calculate running average
            if productivity.average_mock_score is None:
                productivity.average_mock_score = score
            else:
                total_score = (productivity.average_mock_score * (productivity.mock_tests_taken - 1)) + score
                productivity.average_mock_score = total_score / productivity.mock_tests_taken
        
        if 'topics_completed' in self.validated_data:
            productivity.topics_completed += self.validated_data['topics_completed']
        
        if 'revisions_completed' in self.validated_data:
            productivity.revisions_completed += self.validated_data['revisions_completed']
        
        # Save and recalculate scores
        productivity.save()
        
        # Update streaks
        ProductivityStreak.update_streaks()
        
        # Check for new achievements
        achievements = ProductivityAchievement.check_and_award_achievements(date)
        
        return {
            'productivity': productivity,
            'new_achievements': achievements,
            'created': created
        }


class ProductivityHistorySerializer(serializers.Serializer):
    """
    Serializer for historical productivity data
    """
    period = serializers.ChoiceField(
        choices=[('week', 'Week'), ('month', 'Month'), ('year', 'Year')],
        default='month'
    )
    
    def get_history_data(self):
        """
        Get historical productivity data based on period
        """
        period = self.validated_data.get('period', 'month')
        end_date = timezone.now().date()
        
        if period == 'week':
            start_date = end_date - timedelta(days=7)
        elif period == 'month':
            start_date = end_date - timedelta(days=30)
        else:  # year
            start_date = end_date - timedelta(days=365)
        
        # Get productivity records for the period
        records = DailyProductivity.objects.filter(
            date__gte=start_date,
            date__lte=end_date
        ).order_by('date')
        
        # Serialize the records
        serializer = DailyProductivitySerializer(records, many=True)
        
        # Calculate summary statistics
        total_records = records.count()
        if total_records > 0:
            avg_score = sum(float(r.productivity_score) for r in records) / total_records
            productive_days = records.filter(is_productive=True).count()
            total_study_hours = sum(r.study_minutes for r in records) / 60  # Convert to hours
            total_tasks = sum(r.tasks_completed for r in records)
        else:
            avg_score = 0
            productive_days = 0
            total_study_hours = 0
            total_tasks = 0
        
        return {
            'period': period,
            'start_date': start_date,
            'end_date': end_date,
            'records': serializer.data,
            'summary': {
                'total_days': total_records,
                'productive_days': productive_days,
                'productivity_rate': round((productive_days / max(total_records, 1)) * 100, 1),
                'average_score': round(avg_score, 2),
                'total_study_hours': round(total_study_hours, 2),
                'total_tasks_completed': total_tasks,
            }
        }