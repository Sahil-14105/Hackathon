# backend/calendarapp/models.py

from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from django.utils import timezone

class StudySchedule(models.Model):
    """Model to store weekly study schedule entries"""
    
    WEEKDAY_CHOICES = [
        (0, 'Monday'),
        (1, 'Tuesday'),
        (2, 'Wednesday'),
        (3, 'Thursday'),
        (4, 'Friday'),
        (5, 'Saturday'),
        (6, 'Sunday'),
    ]
    
    # Basic schedule info
    title = models.CharField(max_length=200, help_text="Study session title")
    description = models.TextField(blank=True, help_text="Additional notes or description")
    
    # Time scheduling
    weekday = models.IntegerField(
        choices=WEEKDAY_CHOICES,
        validators=[MinValueValidator(0), MaxValueValidator(6)],
        help_text="Day of the week (0=Monday, 6=Sunday)"
    )
    start_time = models.TimeField(help_text="Start time of the study session")
    end_time = models.TimeField(help_text="End time of the study session")
    
    # Subject/Topic linking (optional - can be linked to existing subjects/topics)
    subject_name = models.CharField(max_length=100, blank=True, help_text="Subject name")
    topic_name = models.CharField(max_length=200, blank=True, help_text="Topic name")
    
    # Visual customization
    color = models.CharField(
        max_length=7, 
        default='#3B82F6',
        help_text="Hex color code for calendar display"
    )
    
    # Status tracking
    is_completed = models.BooleanField(default=False)
    is_recurring = models.BooleanField(default=True, help_text="Whether this repeats weekly")
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['weekday', 'start_time']
        indexes = [
            models.Index(fields=['weekday', 'start_time']),
            models.Index(fields=['subject_name']),
        ]
    
    def __str__(self):
        weekday_name = dict(self.WEEKDAY_CHOICES)[self.weekday]
        return f"{self.title} - {weekday_name} {self.start_time}-{self.end_time}"
    
    def clean(self):
        """Validate that end_time is after start_time"""
        from django.core.exceptions import ValidationError
        if self.start_time and self.end_time and self.end_time <= self.start_time:
            raise ValidationError("End time must be after start time")
    
    @property
    def duration_minutes(self):
        """Calculate duration in minutes"""
        if self.start_time and self.end_time:
            start_datetime = timezone.datetime.combine(timezone.datetime.today(), self.start_time)
            end_datetime = timezone.datetime.combine(timezone.datetime.today(), self.end_time)
            return int((end_datetime - start_datetime).total_seconds() / 60)
        return 0
    
    @property
    def weekday_name(self):
        """Get human-readable weekday name"""
        return dict(self.WEEKDAY_CHOICES)[self.weekday]


class StudySession(models.Model):
    """Model to track actual study sessions based on schedule"""
    
    schedule = models.ForeignKey(
        StudySchedule, 
        on_delete=models.CASCADE,
        related_name='sessions'
    )
    
    # Actual session details
    actual_start_time = models.DateTimeField()
    actual_end_time = models.DateTimeField(null=True, blank=True)
    
    # Session tracking
    is_completed = models.BooleanField(default=False)
    notes = models.TextField(blank=True, help_text="Session notes or reflections")
    
    # Productivity metrics
    productivity_rating = models.IntegerField(
        null=True, 
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="Rate productivity from 1-5"
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-actual_start_time']
    
    def __str__(self):
        return f"Session: {self.schedule.title} on {self.actual_start_time.date()}"
    
    @property
    def actual_duration_minutes(self):
        """Calculate actual duration in minutes"""
        if self.actual_start_time and self.actual_end_time:
            return int((self.actual_end_time - self.actual_start_time).total_seconds() / 60)
        return 0