from django.db import models
from django.utils import timezone
from datetime import datetime, timedelta
from decimal import Decimal
import math

class DailyProductivity(models.Model):
    """
    Model to track daily productivity metrics
    """
    date = models.DateField(unique=True)
    
    # Raw metrics
    study_minutes = models.IntegerField(default=0)  # From PomodoroSession
    tasks_completed = models.IntegerField(default=0)  # From Todo
    tasks_created = models.IntegerField(default=0)  # From Todo
    mock_tests_taken = models.IntegerField(default=0)  # From MockTest
    average_mock_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    topics_completed = models.IntegerField(default=0)  # From Topics
    revisions_completed = models.IntegerField(default=0)  # From Revisions
    
    # Calculated scores (0-100)
    study_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    task_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    performance_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    
    # Overall productivity score (0-100)
    productivity_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    
    # Streak tracking
    is_productive = models.BooleanField(default=False)  # True if score >= 50
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-date']
        verbose_name = 'Daily Productivity'
        verbose_name_plural = 'Daily Productivity Records'
        indexes = [
            models.Index(fields=['date']),
            models.Index(fields=['is_productive']),
            models.Index(fields=['productivity_score']),
        ]
    
    def __str__(self):
        return f"{self.date} - Score: {self.productivity_score}"
    
    def calculate_productivity_score(self):
        """Calculate the overall productivity score based on different metrics"""
        
        # Study Score (40% weight) - Based on study time
        # Target: 2+ hours = 100 points
        target_study_minutes = 120  # 2 hours
        if self.study_minutes >= target_study_minutes:
            self.study_score = 100
        else:
            self.study_score = min(100, (self.study_minutes / target_study_minutes) * 100)
        
        # Task Score (35% weight) - Based on task completion ratio
        if self.tasks_created > 0:
            completion_ratio = self.tasks_completed / self.tasks_created
            self.task_score = min(100, completion_ratio * 100)
            
            # Bonus for completing many tasks
            if self.tasks_completed >= 5:
                self.task_score = min(100, self.task_score + 10)
        else:
            # If no tasks created but some completed (existing tasks), give partial score
            if self.tasks_completed > 0:
                self.task_score = min(50, self.tasks_completed * 10)
            else:
                self.task_score = 0
        
        # Performance Score (25% weight) - Based on mock tests and learning
        performance_components = []
        
        # Mock test component
        if self.mock_tests_taken > 0 and self.average_mock_score is not None:
            mock_component = float(self.average_mock_score)
            performance_components.append(mock_component)
        
        # Topic completion component
        if self.topics_completed > 0:
            topic_component = min(100, self.topics_completed * 25)  # 4 topics = 100 points
            performance_components.append(topic_component)
        
        # Revision component
        if self.revisions_completed > 0:
            revision_component = min(100, self.revisions_completed * 20)  # 5 revisions = 100 points
            performance_components.append(revision_component)
        
        if performance_components:
            self.performance_score = sum(performance_components) / len(performance_components)
        else:
            self.performance_score = 0
        
        # Calculate weighted overall score
        weights = {
            'study': 0.40,
            'task': 0.35,
            'performance': 0.25
        }
        
        self.productivity_score = (
            float(self.study_score) * weights['study'] +
            float(self.task_score) * weights['task'] +
            float(self.performance_score) * weights['performance']
        )
        
        # Round to 2 decimal places
        self.productivity_score = round(self.productivity_score, 2)
        
        # Determine if this day is considered productive
        self.is_productive = self.productivity_score >= 50
        
        return self.productivity_score
    
    def save(self, *args, **kwargs):
        """Override save to calculate score before saving"""
        self.calculate_productivity_score()
        super().save(*args, **kwargs)
    
    @classmethod
    def get_or_create_for_date(cls, date):
        """Get or create productivity record for a specific date"""
        productivity, created = cls.objects.get_or_create(
            date=date,
            defaults={
                'study_minutes': 0,
                'tasks_completed': 0,
                'tasks_created': 0,
                'mock_tests_taken': 0,
                'topics_completed': 0,
                'revisions_completed': 0,
            }
        )
        return productivity, created
    
    @classmethod
    def update_study_metrics(cls, date, additional_minutes):
        """Update study metrics for a date"""
        productivity, _ = cls.get_or_create_for_date(date)
        productivity.study_minutes += additional_minutes
        productivity.save()
        return productivity
    
    @classmethod
    def update_task_metrics(cls, date, completed_delta=0, created_delta=0):
        """Update task metrics for a date"""
        productivity, _ = cls.get_or_create_for_date(date)
        productivity.tasks_completed += completed_delta
        productivity.tasks_created += created_delta
        productivity.save()
        return productivity
    
    @classmethod
    def update_mock_test_metrics(cls, date, score):
        """Update mock test metrics for a date"""
        productivity, _ = cls.get_or_create_for_date(date)
        productivity.mock_tests_taken += 1
        
        # Calculate running average
        if productivity.average_mock_score is None:
            productivity.average_mock_score = score
        else:
            total_score = (productivity.average_mock_score * (productivity.mock_tests_taken - 1)) + score
            productivity.average_mock_score = total_score / productivity.mock_tests_taken
        
        productivity.save()
        return productivity
    
    @classmethod
    def update_learning_metrics(cls, date, topics_completed=0, revisions_completed=0):
        """Update learning metrics for a date"""
        productivity, _ = cls.get_or_create_for_date(date)
        productivity.topics_completed += topics_completed
        productivity.revisions_completed += revisions_completed
        productivity.save()
        return productivity


class ProductivityStreak(models.Model):
    """
    Model to track productivity streaks and achievements
    """
    STREAK_TYPES = [
        ('current', 'Current Streak'),
        ('longest', 'Longest Streak'),
    ]
    
    streak_type = models.CharField(max_length=10, choices=STREAK_TYPES, unique=True)
    days = models.IntegerField(default=0)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)  # Only for longest streak
    last_updated = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'Productivity Streak'
        verbose_name_plural = 'Productivity Streaks'
    
    def __str__(self):
        return f"{self.get_streak_type_display()}: {self.days} days"
    
    @classmethod
    def update_streaks(cls):
        """Update current and longest streaks based on recent productivity"""
        from django.db.models import Q
        
        # Get recent productive days
        recent_days = DailyProductivity.objects.filter(
            is_productive=True
        ).order_by('-date')[:365]  # Check last year
        
        if not recent_days:
            # No productive days, reset current streak
            current_streak, _ = cls.objects.get_or_create(
                streak_type='current',
                defaults={'days': 0, 'start_date': None}
            )
            current_streak.days = 0
            current_streak.start_date = None
            current_streak.save()
            return
        
        # Calculate current streak
        today = timezone.now().date()
        current_streak_days = 0
        current_start_date = None
        
        # Check if today is productive
        today_productive = recent_days.filter(date=today).exists()
        
        if today_productive:
            current_streak_days = 1
            current_start_date = today
            
            # Count consecutive days backwards
            check_date = today - timedelta(days=1)
            while recent_days.filter(date=check_date).exists():
                current_streak_days += 1
                current_start_date = check_date
                check_date -= timedelta(days=1)
        
        # Update current streak
        current_streak, _ = cls.objects.get_or_create(
            streak_type='current',
            defaults={'days': 0, 'start_date': None}
        )
        current_streak.days = current_streak_days
        current_streak.start_date = current_start_date
        current_streak.save()
        
        # Update longest streak if current is longer
        longest_streak, _ = cls.objects.get_or_create(
            streak_type='longest',
            defaults={'days': 0, 'start_date': None, 'end_date': None}
        )
        
        if current_streak_days > longest_streak.days:
            longest_streak.days = current_streak_days
            longest_streak.start_date = current_start_date
            longest_streak.end_date = today if current_streak_days > 0 else None
            longest_streak.save()


class ProductivityAchievement(models.Model):
    """
    Model to track productivity achievements and badges
    """
    ACHIEVEMENT_TYPES = [
        ('streak_3', '3 Day Streak'),
        ('streak_7', '7 Day Streak'),
        ('streak_30', '30 Day Streak'),
        ('streak_100', '100 Day Streak'),
        ('perfect_week', 'Perfect Week'),
        ('study_marathon', 'Study Marathon'),  # 5+ hours in a day
        ('task_master', 'Task Master'),  # 10+ tasks in a day
        ('consistent_learner', 'Consistent Learner'),  # 30 days with score > 70
        ('high_performer', 'High Performer'),  # Average score > 80 for a week
    ]
    
    achievement_type = models.CharField(max_length=20, choices=ACHIEVEMENT_TYPES)
    earned_date = models.DateField()
    details = models.TextField(blank=True, null=True)  # Additional context
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ['achievement_type', 'earned_date']
        ordering = ['-earned_date', 'achievement_type']
        verbose_name = 'Productivity Achievement'
        verbose_name_plural = 'Productivity Achievements'
    
    def __str__(self):
        return f"{self.get_achievement_type_display()} - {self.earned_date}"
    
    @property
    def badge_emoji(self):
        """Return emoji badge for achievement"""
        emoji_map = {
            'streak_3': 'ðŸ”¥',
            'streak_7': 'âš¡',
            'streak_30': 'ðŸ’Ž',
            'streak_100': 'ðŸ‘‘',
            'perfect_week': 'â­',
            'study_marathon': 'ðŸ“š',
            'task_master': 'âœ…',
            'consistent_learner': 'ðŸŽ¯',
            'high_performer': 'ðŸ†',
        }
        return emoji_map.get(self.achievement_type, 'ðŸ…')
    
    @property
    def title(self):
        """Return display title for achievement"""
        return self.get_achievement_type_display()
    
    @classmethod
    def check_and_award_achievements(cls, date):
        """Check and award achievements for a specific date"""
        achievements_earned = []
        
        try:
            # Get productivity record for the date
            productivity = DailyProductivity.objects.get(date=date)
            
            # Check streak achievements
            current_streak = ProductivityStreak.objects.filter(streak_type='current').first()
            if current_streak:
                streak_days = current_streak.days
                
                # Award streak badges
                for days, achievement_type in [(3, 'streak_3'), (7, 'streak_7'), (30, 'streak_30'), (100, 'streak_100')]:
                    if streak_days >= days:
                        achievement, created = cls.objects.get_or_create(
                            achievement_type=achievement_type,
                            earned_date=date,
                            defaults={'details': f'Achieved {days} day productivity streak'}
                        )
                        if created:
                            achievements_earned.append(achievement)
            
            # Study Marathon (5+ hours study)
            if productivity.study_minutes >= 300:  # 5 hours
                achievement, created = cls.objects.get_or_create(
                    achievement_type='study_marathon',
                    earned_date=date,
                    defaults={'details': f'Studied for {productivity.study_minutes // 60} hours'}
                )
                if created:
                    achievements_earned.append(achievement)
            
            # Task Master (10+ tasks completed)
            if productivity.tasks_completed >= 10:
                achievement, created = cls.objects.get_or_create(
                    achievement_type='task_master',
                    earned_date=date,
                    defaults={'details': f'Completed {productivity.tasks_completed} tasks'}
                )
                if created:
                    achievements_earned.append(achievement)
            
            # Perfect Week - Check if all 7 days of the week had score > 80
            if productivity.productivity_score >= 80:
                week_start = date - timedelta(days=date.weekday())
                week_days = [week_start + timedelta(days=i) for i in range(7)]
                
                week_scores = DailyProductivity.objects.filter(
                    date__in=week_days,
                    productivity_score__gte=80
                ).count()
                
                if week_scores == 7:  # All 7 days had score >= 80
                    achievement, created = cls.objects.get_or_create(
                        achievement_type='perfect_week',
                        earned_date=date,
                        defaults={'details': f'Perfect week ending {date}'}
                    )
                    if created:
                        achievements_earned.append(achievement)
            
            return achievements_earned
            
        except DailyProductivity.DoesNotExist:
            return []
    
    @classmethod
    def get_recent_achievements(cls, days=30):
        """Get recent achievements"""
        cutoff_date = timezone.now().date() - timedelta(days=days)
        return cls.objects.filter(earned_date__gte=cutoff_date).order_by('-earned_date')