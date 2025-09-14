from rest_framework import serializers
from .models import Todo, PomodoroSession, Subject, Topic, TopicRevision

class TodoSerializer(serializers.ModelSerializer):
    """
    Serializer for Todo model
    """
    class Meta:
        model = Todo
        fields = ['id', 'title', 'description', 'completed', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']


class PomodoroSessionSerializer(serializers.ModelSerializer):
    """
    Serializer for PomodoroSession model
    """
    actual_duration_minutes = serializers.ReadOnlyField()
    
    class Meta:
        model = PomodoroSession
        fields = [
            'id', 'session_type', 'start_time', 'end_time', 
            'duration_minutes', 'completed', 'actual_duration_minutes', 'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'actual_duration_minutes']


class TopicRevisionSerializer(serializers.ModelSerializer):
    """
    Serializer for TopicRevision model
    """
    class Meta:
        model = TopicRevision
        fields = [
            'id', 'topic', 'revision_date', 'revision_number', 
            'quality_rating', 'notes'
        ]
        read_only_fields = ['id', 'revision_date']


class TopicSerializer(serializers.ModelSerializer):
    """
    Serializer for Topic model with revision fields - FIXED
    """
    is_due_for_revision = serializers.ReadOnlyField()
    days_until_revision = serializers.ReadOnlyField()
    revision_status = serializers.ReadOnlyField()
    revisions = TopicRevisionSerializer(many=True, read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    subject_color = serializers.CharField(source='subject.color', read_only=True)
    
    class Meta:
        model = Topic
        fields = [
            'id', 'name', 'description', 'subject', 'subject_name', 'subject_color',
            'completed', 'created_at', 'updated_at', 'completed_date', 
            'next_revision_date', 'revision_count',
            'is_due_for_revision', 'days_until_revision', 
            'revision_status', 'revisions'
        ]
        read_only_fields = [
            'id', 'created_at', 'updated_at', 'subject_name', 'subject_color',
            'next_revision_date', 'revision_count', 'is_due_for_revision', 
            'days_until_revision', 'revision_status'
        ]
    
    def validate_subject(self, value):
        """
        Validate that the subject exists
        """
        if not value:
            raise serializers.ValidationError("Subject is required")
        
        # Check if subject exists
        if not Subject.objects.filter(id=value.id if hasattr(value, 'id') else value).exists():
            raise serializers.ValidationError("Subject does not exist")
        
        return value
    
    def validate_name(self, value):
        """
        Validate topic name
        """
        if not value or not value.strip():
            raise serializers.ValidationError("Topic name cannot be empty")
        return value.strip()
    
    def validate(self, data):
        """
        Additional validation for topic creation/update
        """
        # Check for duplicate names within the same subject
        subject = data.get('subject')
        name = data.get('name')
        
        if subject and name:
            # For updates, exclude the current instance
            queryset = Topic.objects.filter(subject=subject, name__iexact=name)
            if self.instance:
                queryset = queryset.exclude(id=self.instance.id)
            
            if queryset.exists():
                raise serializers.ValidationError({
                    'name': 'A topic with this name already exists in this subject'
                })
        
        return data


class TopicSummarySerializer(serializers.ModelSerializer):
    """
    Lighter serializer for Topic model without revisions data
    """
    is_due_for_revision = serializers.ReadOnlyField()
    days_until_revision = serializers.ReadOnlyField()
    revision_status = serializers.ReadOnlyField()
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    subject_color = serializers.CharField(source='subject.color', read_only=True)
    
    class Meta:
        model = Topic
        fields = [
            'id', 'name', 'subject', 'subject_name', 'subject_color',
            'completed', 'completed_date', 'next_revision_date', 
            'revision_count', 'is_due_for_revision', 'days_until_revision',
            'revision_status'
        ]


class SubjectSerializer(serializers.ModelSerializer):
    """
    Serializer for Subject model - FIXED with proper topic handling
    """
    topics = TopicSerializer(many=True, read_only=True)
    total_topics = serializers.ReadOnlyField()
    completed_topics = serializers.ReadOnlyField()
    completion_percentage = serializers.ReadOnlyField()
    
    class Meta:
        model = Subject
        fields = [
            'id', 'name', 'description', 'color', 'created_at', 'updated_at',
            'topics', 'total_topics', 'completed_topics', 'completion_percentage'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'topics', 'total_topics', 'completed_topics', 'completion_percentage']
    
    def validate_name(self, value):
        """
        Validate subject name
        """
        if not value or not value.strip():
            raise serializers.ValidationError("Subject name cannot be empty")
        return value.strip()
    
    def validate_color(self, value):
        """
        Validate hex color code
        """
        if value and not value.startswith('#'):
            raise serializers.ValidationError("Color must be a valid hex color code starting with #")
        if value and len(value) != 7:
            raise serializers.ValidationError("Color must be a 7-character hex color code (e.g., #3B82F6)")
        return value or '#3B82F6'
    
    def validate(self, data):
        """
        Additional validation for subject creation/update
        """
        name = data.get('name')
        if name:
            # Check for duplicate names
            queryset = Subject.objects.filter(name__iexact=name)
            if self.instance:
                queryset = queryset.exclude(id=self.instance.id)
            
            if queryset.exists():
                raise serializers.ValidationError({
                    'name': 'A subject with this name already exists'
                })
        
        return data


class SubjectSummarySerializer(serializers.ModelSerializer):
    """
    Lighter serializer for Subject model without topics data
    """
    total_topics = serializers.ReadOnlyField()
    completed_topics = serializers.ReadOnlyField()
    completion_percentage = serializers.ReadOnlyField()
    
    class Meta:
        model = Subject
        fields = [
            'id', 'name', 'description', 'color', 'created_at', 'updated_at',
            'total_topics', 'completed_topics', 'completion_percentage'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'total_topics', 'completed_topics', 'completion_percentage']