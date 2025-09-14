from django.db import models
from django.utils import timezone
from datetime import timedelta

class Todo(models.Model):
    """
    Todo model for storing study tasks
    """
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, null=True)
    completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return self.title


class PomodoroSession(models.Model):
    """
    Model for storing Pomodoro session history
    """
    SESSION_TYPES = [
        ('study', 'Study'),
        ('break', 'Break'),
    ]
    
    session_type = models.CharField(max_length=10, choices=SESSION_TYPES)
    start_time = models.DateTimeField()
    end_time = models.DateTimeField(null=True, blank=True)
    duration_minutes = models.IntegerField()  # Planned duration
    completed = models.BooleanField(default=False)  # Did the session complete fully?
    created_at = models.DateTimeField(default=timezone.now)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        status = "Completed" if self.completed else "Interrupted"
        return f"{self.get_session_type_display()} - {self.duration_minutes}min ({status})"
    
    @property
    def actual_duration_minutes(self):
        """Calculate actual duration in minutes"""
        if self.end_time:
            duration = self.end_time - self.start_time
            return round(duration.total_seconds() / 60, 1)
        return 0


class Subject(models.Model):
    """
    Model for storing study subjects
    """
    name = models.CharField(max_length=200, unique=True)
    description = models.TextField(blank=True, null=True)
    color = models.CharField(max_length=7, default='#3B82F6')  # Hex color for UI
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['name']
        verbose_name = 'Subject'
        verbose_name_plural = 'Subjects'
    
    def __str__(self):
        return self.name
    
    def clean(self):
        """Custom validation"""
        from django.core.exceptions import ValidationError
        
        # Ensure name is not empty after stripping
        if not self.name or not self.name.strip():
            raise ValidationError({'name': 'Subject name cannot be empty.'})
        
        # Ensure color is a valid hex color
        if self.color and not self.color.startswith('#'):
            self.color = f"#{self.color}"
        
        # Validate hex color format
        import re
        if self.color and not re.match(r'^#[0-9A-Fa-f]{6}$', self.color):
            raise ValidationError({'color': 'Color must be a valid hex color (e.g., #FF0000).'})
    
    def save(self, *args, **kwargs):
        """Override save to clean data before saving"""
        self.name = self.name.strip() if self.name else ''
        self.description = self.description.strip() if self.description else ''
        self.full_clean()  # This calls clean() method
        super().save(*args, **kwargs)
    
    @property
    def total_topics(self):
        """Get total number of topics for this subject"""
        return self.topics.count()
    
    @property
    def completed_topics(self):
        """Get number of completed topics for this subject"""
        return self.topics.filter(completed=True).count()
    
    @property
    def completion_percentage(self):
        """Calculate completion percentage"""
        total = self.total_topics
        if total == 0:
            return 0
        completed = self.completed_topics
        return round((completed / total) * 100, 1)
    
    @property
    def topics_due_for_revision(self):
        """Get topics that are due for revision"""
        return self.topics.filter(
            completed=True,
            next_revision_date__lte=timezone.now().date()
        ).exclude(next_revision_date__isnull=True)
    
    @property
    def revision_stats(self):
        """Get revision statistics for this subject"""
        completed_topics = self.topics.filter(completed=True)
        due_for_revision = self.topics_due_for_revision
        in_revision_cycle = completed_topics.exclude(next_revision_date__isnull=True)
        completed_all_revisions = completed_topics.filter(
            next_revision_date__isnull=True,
            revision_count__gt=0
        )
        
        return {
            'total_completed': completed_topics.count(),
            'due_for_revision': due_for_revision.count(),
            'in_revision_cycle': in_revision_cycle.count(),
            'completed_all_revisions': completed_all_revisions.count()
        }


class Topic(models.Model):
    """
    Model for storing topics within subjects with revision tracking - FIXED
    """
    subject = models.ForeignKey(
        Subject, 
        on_delete=models.CASCADE, 
        related_name='topics'
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True, null=True)
    completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Revision tracking fields
    completed_date = models.DateTimeField(null=True, blank=True)
    next_revision_date = models.DateTimeField(null=True, blank=True)
    revision_count = models.IntegerField(default=0)
    
    class Meta:
        ordering = ['created_at']
        unique_together = ['subject', 'name']
        verbose_name = 'Topic'
        verbose_name_plural = 'Topics'
        indexes = [
            models.Index(fields=['subject', 'completed']),
            models.Index(fields=['next_revision_date']),
            models.Index(fields=['completed_date']),
        ]
    
    def __str__(self):
        return f"{self.subject.name} - {self.name}"
    
    def save(self, *args, **kwargs):
        """Override save to handle completion logic and clean data - FIXED"""
        self.name = self.name.strip() if self.name else ''
        self.description = self.description.strip() if self.description else ''
        
        # Handle completion status change
        if self.pk:  # If updating existing topic
            try:
                old_topic = Topic.objects.get(pk=self.pk)
                # If topic is being completed for the first time
                if not old_topic.completed and self.completed:
                    self.completed_date = timezone.now()
                    self.revision_count = 0  # Reset revision count
                    self.schedule_next_revision()
                    print(f"DEBUG: Topic {self.name} marked completed, next revision: {self.next_revision_date}")
                # If topic is being uncompleted
                elif old_topic.completed and not self.completed:
                    self.completed_date = None
                    self.next_revision_date = None
                    self.revision_count = 0
                    print(f"DEBUG: Topic {self.name} marked uncompleted, revision data cleared")
            except Topic.DoesNotExist:
                pass
        else:  # If creating new topic
            if self.completed:
                self.completed_date = timezone.now()
                self.revision_count = 0
                self.schedule_next_revision()
                print(f"DEBUG: New completed topic {self.name}, next revision: {self.next_revision_date}")
        
        self.full_clean()  # This calls clean() method
        super().save(*args, **kwargs)
    
    def schedule_next_revision(self):
        """
        Schedule the next revision based on spaced repetition intervals - FIXED
        Intervals: 1, 3, 7, 15, 30 days
        """
        if not self.completed:
            self.next_revision_date = None
            print(f"DEBUG: Topic {self.name} not completed, clearing revision date")
            return
        
        # Spaced repetition intervals in days
        intervals = [1, 3, 7, 15, 30]
        
        # If we've completed all intervals, stop scheduling
        if self.revision_count >= len(intervals):
            self.next_revision_date = None
            print(f"DEBUG: Topic {self.name} completed all revisions, clearing next revision")
            return
        
        # Get the current interval (revision_count is 0-based for intervals)
        current_interval = intervals[self.revision_count]
        
        # Schedule next revision from completion date or current time
        base_date = self.completed_date or timezone.now()
        self.next_revision_date = base_date + timedelta(days=current_interval)
        
        print(f"DEBUG: Topic {self.name} - Revision {self.revision_count + 1} scheduled in {current_interval} days: {self.next_revision_date}")
    
    def mark_revision_complete(self):
        """
        Mark a revision as complete and schedule the next one - FIXED
        """
        self.revision_count += 1
        self.schedule_next_revision()
        self.save(update_fields=['revision_count', 'next_revision_date', 'updated_at'])
        print(f"DEBUG: Revision {self.revision_count} completed for {self.name}, next: {self.next_revision_date}")
    
    @property
    def is_due_for_revision(self):
        """Check if topic is due for revision today"""
        if not self.next_revision_date:
            return False
        
        today = timezone.now().date()
        revision_date = self.next_revision_date.date() if hasattr(self.next_revision_date, 'date') else self.next_revision_date
        is_due = revision_date <= today
        
        print(f"DEBUG: Topic {self.name} due check - revision_date: {revision_date}, today: {today}, is_due: {is_due}")
        return is_due
    
    @property
    def days_until_revision(self):
        """Calculate days until next revision (negative if overdue)"""
        if not self.next_revision_date:
            return None
        
        today = timezone.now().date()
        revision_date = self.next_revision_date.date() if hasattr(self.next_revision_date, 'date') else self.next_revision_date
        delta = revision_date - today
        return delta.days
    
    @property
    def revision_status(self):
        """Get human-readable revision status"""
        if not self.completed:
            return "Not completed"
        if not self.next_revision_date:
            if self.revision_count > 0:
                return "All revisions complete"
            else:
                return "Ready for first revision"
        if self.is_due_for_revision:
            days_overdue = abs(self.days_until_revision)
            if days_overdue == 0:
                return "Due today"
            else:
                return f"Overdue by {days_overdue} day{'s' if days_overdue > 1 else ''}"
        else:
            days = self.days_until_revision
            return f"Due in {days} day{'s' if days > 1 else ''}"


class TopicRevision(models.Model):
    """
    Model to track individual revision sessions
    """
    QUALITY_CHOICES = [
        (1, 'Poor - Could not recall'),
        (2, 'Fair - Recalled with difficulty'),
        (3, 'Good - Recalled with some effort'),
        (4, 'Very Good - Recalled easily'),
        (5, 'Excellent - Perfect recall'),
    ]
    
    topic = models.ForeignKey(
        Topic, 
        on_delete=models.CASCADE, 
        related_name='revisions'
    )
    revision_date = models.DateTimeField(default=timezone.now)
    revision_number = models.IntegerField()
    quality_rating = models.IntegerField(
        choices=QUALITY_CHOICES,
        null=True, 
        blank=True,
        help_text="Rate how well you remembered this topic (1-5)"
    )
    notes = models.TextField(
        blank=True, 
        null=True, 
        help_text="Optional notes about this revision"
    )
    time_spent_minutes = models.IntegerField(
        null=True, 
        blank=True,
        help_text="Time spent on this revision in minutes"
    )
    
    class Meta:
        ordering = ['-revision_date']
        unique_together = ['topic', 'revision_number']
        verbose_name = 'Topic Revision'
        verbose_name_plural = 'Topic Revisions'
        indexes = [
            models.Index(fields=['topic', 'revision_date']),
            models.Index(fields=['revision_date']),
            models.Index(fields=['quality_rating']),
        ]
    
    def __str__(self):
        quality_text = f" (Quality: {self.quality_rating})" if self.quality_rating else ""
        return f"{self.topic.name} - Revision #{self.revision_number}{quality_text}"
    
    def clean(self):
        """Custom validation"""
        from django.core.exceptions import ValidationError
        
        # Validate revision number
        if self.revision_number <= 0:
            raise ValidationError({'revision_number': 'Revision number must be positive.'})
        
        # Validate quality rating
        if self.quality_rating is not None:
            if not (1 <= self.quality_rating <= 5):
                raise ValidationError({'quality_rating': 'Quality rating must be between 1 and 5.'})
        
        # Validate time spent
        if self.time_spent_minutes is not None:
            if self.time_spent_minutes < 0:
                raise ValidationError({'time_spent_minutes': 'Time spent cannot be negative.'})
        
        # Validate revision date
        if self.revision_date > timezone.now():
            raise ValidationError({'revision_date': 'Revision date cannot be in the future.'})
    
    def save(self, *args, **kwargs):
        """Override save to clean data and update topic"""
        self.notes = self.notes.strip() if self.notes else ''
        self.full_clean()  # This calls clean() method
        
        # If this is a new revision, update the topic's revision count
        is_new = self.pk is None
        super().save(*args, **kwargs)
        
        if is_new:
            # Update topic's revision count if this revision number is higher
            if self.revision_number > self.topic.revision_count:
                self.topic.revision_count = self.revision_number
                self.topic.schedule_next_revision()
                self.topic.save(update_fields=['revision_count', 'next_revision_date', 'updated_at'])
    
    @property
    def quality_display(self):
        """Get human-readable quality rating"""
        if not self.quality_rating:
            return "Not rated"
        return dict(self.QUALITY_CHOICES)[self.quality_rating]
    
    @property
    def time_spent_display(self):
        """Get formatted time spent display"""
        if not self.time_spent_minutes:
            return "Not tracked"
        
        hours = self.time_spent_minutes // 60
        minutes = self.time_spent_minutes % 60
        
        if hours > 0:
            return f"{hours}h {minutes}m"
        else:
            return f"{minutes}m"


# Signal handlers for maintaining data consistency
from django.db.models.signals import post_delete
from django.dispatch import receiver

@receiver(post_delete, sender=Topic)
def update_subject_on_topic_delete(sender, instance, **kwargs):
    """
    Update subject statistics when a topic is deleted
    This is handled automatically by the properties, but we can add logging here
    """
    pass

@receiver(post_delete, sender=TopicRevision)
def update_topic_on_revision_delete(sender, instance, **kwargs):
    """
    Update topic revision count when a revision is deleted
    """
    topic = instance.topic
    # Recalculate revision count based on remaining revisions
    max_revision = topic.revisions.aggregate(
        max_revision=models.Max('revision_number')
    )['max_revision']
    
    if max_revision is not None:
        topic.revision_count = max_revision
    else:
        topic.revision_count = 0
    
    topic.schedule_next_revision()
    topic.save(update_fields=['revision_count', 'next_revision_date', 'updated_at'])