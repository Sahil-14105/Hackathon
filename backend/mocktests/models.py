from django.db import models
from django.utils import timezone

class MockTest(models.Model):
    date = models.DateTimeField(default=timezone.now)
    subject = models.CharField(max_length=100)
    score = models.IntegerField()
    accuracy = models.DecimalField(max_digits=5, decimal_places=2)  # e.g., 85.50%
    weak_areas = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date']

    def __str__(self):
        return f"{self.subject} - {self.date.strftime('%Y-%m-%d')} - {self.score}%"

