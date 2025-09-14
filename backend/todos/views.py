# todos/views.py
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.db import transaction
from django.db.models import Avg, Count, Q
from datetime import datetime, timedelta

# Import models from the correct apps
from .models import Todo, PomodoroSession, Subject, Topic, TopicRevision
from .serializers import (
    TodoSerializer, 
    PomodoroSessionSerializer, 
    SubjectSerializer, 
    TopicSerializer, 
    TopicRevisionSerializer
)

class TodoViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Todo model - provides CRUD operations
    """
    queryset = Todo.objects.all()
    serializer_class = TodoSerializer
    
    def create(self, request, *args, **kwargs):
        """
        Override create with proper error handling and validation
        """
        try:
            title = request.data.get('title', '').strip()
            
            if not title:
                return Response(
                    {'error': 'Title is required and cannot be empty'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            with transaction.atomic():
                todo_data = {
                    'title': title,
                    'description': request.data.get('description', '').strip(),
                    'completed': request.data.get('completed', False)
                }
                
                serializer = self.get_serializer(data=todo_data)
                if serializer.is_valid():
                    todo = serializer.save()
                    return Response(serializer.data, status=status.HTTP_201_CREATED)
                else:
                    return Response(
                        {'error': 'Validation failed', 'details': serializer.errors}, 
                        status=status.HTTP_400_BAD_REQUEST
                    )
                    
        except Exception as e:
            return Response(
                {'error': f'Internal server error: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['patch'])
    def toggle_complete(self, request, pk=None):
        """
        Toggle the completed status of a todo
        """
        try:
            todo = self.get_object()
            todo.completed = not todo.completed
            todo.save()
            
            serializer = self.get_serializer(todo)
            return Response(serializer.data)
            
        except Todo.DoesNotExist:
            return Response(
                {'error': 'Todo not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': f'Failed to toggle todo status: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class PomodoroSessionViewSet(viewsets.ModelViewSet):
    """
    ViewSet for PomodoroSession model
    """
    queryset = PomodoroSession.objects.all()
    serializer_class = PomodoroSessionSerializer
    
    def create(self, request, *args, **kwargs):
        """
        Create a new Pomodoro session
        """
        try:
            session_data = {
                'session_type': request.data.get('session_type', 'study'),
                'duration_minutes': request.data.get('duration_minutes', 25),
                'start_time': timezone.now(),
                'completed': False
            }
            
            serializer = self.get_serializer(data=session_data)
            if serializer.is_valid():
                session = serializer.save()
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            else:
                return Response(
                    {'error': 'Validation failed', 'details': serializer.errors}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
        except Exception as e:
            return Response(
                {'error': f'Failed to create session: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['patch'])
    def complete_session(self, request, pk=None):
        """
        Mark a session as completed
        """
        try:
            session = self.get_object()
            session.completed = True
            session.end_time = timezone.now()
            session.save()
            
            serializer = self.get_serializer(session)
            return Response(serializer.data)
            
        except PomodoroSession.DoesNotExist:
            return Response(
                {'error': 'Session not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': f'Failed to complete session: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['patch'])
    def interrupt_session(self, request, pk=None):
        """
        Interrupt/stop a session
        """
        try:
            session = self.get_object()
            session.completed = False
            session.end_time = timezone.now()
            session.save()
            
            serializer = self.get_serializer(session)
            return Response(serializer.data)
            
        except PomodoroSession.DoesNotExist:
            return Response(
                {'error': 'Session not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': f'Failed to interrupt session: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Get Pomodoro session statistics
        """
        try:
            sessions = PomodoroSession.objects.all()
            
            total_sessions = sessions.count()
            completed_sessions = sessions.filter(completed=True).count()
            
            if total_sessions == 0:
                return Response({
                    'total_sessions': 0,
                    'completed_sessions': 0,
                    'completion_rate': 0,
                    'total_minutes': 0,
                    'average_session_length': 0
                })
            
            # Calculate total minutes for completed sessions
            total_minutes = sum([
                (session.end_time - session.start_time).total_seconds() / 60 
                for session in sessions.filter(completed=True, end_time__isnull=False)
            ])
            
            completion_rate = (completed_sessions / total_sessions) * 100
            avg_session_length = total_minutes / completed_sessions if completed_sessions > 0 else 0
            
            stats = {
                'total_sessions': total_sessions,
                'completed_sessions': completed_sessions,
                'completion_rate': round(completion_rate, 1),
                'total_minutes': round(total_minutes),
                'average_session_length': round(avg_session_length, 1)
            }
            
            return Response(stats)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to calculate statistics: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class SubjectViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Subject model - FIXED with proper CRUD operations
    """
    queryset = Subject.objects.all()
    serializer_class = SubjectSerializer
    
    def create(self, request, *args, **kwargs):
        """
        Create a new subject with proper validation
        """
        try:
            name = request.data.get('name', '').strip()
            
            if not name:
                return Response(
                    {'error': 'Subject name is required and cannot be empty'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Check for duplicate names
            if Subject.objects.filter(name__iexact=name).exists():
                return Response(
                    {'error': 'A subject with this name already exists'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            subject_data = {
                'name': name,
                'description': request.data.get('description', '').strip(),
                'color': request.data.get('color', '#3B82F6')
            }
            
            serializer = self.get_serializer(data=subject_data)
            if serializer.is_valid():
                subject = serializer.save()
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            else:
                return Response(
                    {'error': 'Validation failed', 'details': serializer.errors}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
        except Exception as e:
            return Response(
                {'error': f'Failed to create subject: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def update(self, request, *args, **kwargs):
        """
        Update a subject with proper validation
        """
        try:
            subject = self.get_object()
            name = request.data.get('name', '').strip()
            
            if not name:
                return Response(
                    {'error': 'Subject name is required and cannot be empty'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Check for duplicate names (excluding current subject)
            if Subject.objects.filter(name__iexact=name).exclude(id=subject.id).exists():
                return Response(
                    {'error': 'A subject with this name already exists'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            subject_data = {
                'name': name,
                'description': request.data.get('description', '').strip(),
                'color': request.data.get('color', subject.color)
            }
            
            serializer = self.get_serializer(subject, data=subject_data)
            if serializer.is_valid():
                subject = serializer.save()
                return Response(serializer.data)
            else:
                return Response(
                    {'error': 'Validation failed', 'details': serializer.errors}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
        except Subject.DoesNotExist:
            return Response(
                {'error': 'Subject not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': f'Failed to update subject: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def destroy(self, request, *args, **kwargs):
        """
        Delete a subject and all its topics
        """
        try:
            subject = self.get_object()
            subject_name = subject.name
            
            # Delete the subject (topics will be deleted due to CASCADE)
            subject.delete()
            
            return Response(
                {'message': f'Subject "{subject_name}" and all its topics have been deleted successfully'}, 
                status=status.HTTP_204_NO_CONTENT
            )
            
        except Subject.DoesNotExist:
            return Response(
                {'error': 'Subject not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': f'Failed to delete subject: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


# Fixed views.py - Key changes for revision tracker

class TopicViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Topic model - FIXED with proper revision tracking
    """
    queryset = Topic.objects.all()
    serializer_class = TopicSerializer
    
    def get_queryset(self):
        """
        Filter topics by subject if subject parameter is provided
        """
        queryset = Topic.objects.select_related('subject').prefetch_related('revisions')
        subject_id = self.request.query_params.get('subject', None)
        if subject_id is not None:
            queryset = queryset.filter(subject=subject_id)
        return queryset
    
    @action(detail=True, methods=['patch'])
    def toggle_complete(self, request, pk=None):
        """
        Toggle the completed status of a topic and handle revision scheduling
        """
        try:
            topic = self.get_object()
            was_completed = topic.completed
            topic.completed = not topic.completed
            
            if not was_completed and topic.completed:
                # Topic is being completed for the first time
                topic.completed_date = timezone.now()
                topic.revision_count = 0  # Reset revision count
                topic.schedule_next_revision()
                print(f"DEBUG: Topic {topic.name} completed. Next revision: {topic.next_revision_date}")
            elif was_completed and not topic.completed:
                # Topic is being uncompleted
                topic.completed_date = None
                topic.next_revision_date = None
                topic.revision_count = 0
                print(f"DEBUG: Topic {topic.name} uncompleted. Revision data cleared.")
            
            topic.save()
            
            serializer = self.get_serializer(topic)
            return Response(serializer.data)
            
        except Topic.DoesNotExist:
            return Response(
                {'error': 'Topic not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            print(f"DEBUG: Error in toggle_complete: {str(e)}")
            return Response(
                {'error': f'Failed to toggle topic completion: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['get'])
    def due_for_revision(self, request):
        """
        Get all topics that are due for revision - COMPLETELY FIXED
        """
        try:
            from django.utils import timezone
            from datetime import datetime
            
            # Get today's date
            today = timezone.now().date()
            print(f"DEBUG: Today's date: {today}")
            
            # Get all completed topics with revision scheduling
            completed_topics = Topic.objects.filter(completed=True).select_related('subject')
            print(f"DEBUG: Found {completed_topics.count()} completed topics")
            
            # Filter for topics that have revision dates and are due
            due_topics = []
            all_revision_topics = []
            
            for topic in completed_topics:
                print(f"DEBUG: Topic {topic.name} - next_revision: {topic.next_revision_date}, completed_date: {topic.completed_date}")
                
                # Add to all revision topics if it has a next revision date or should have one
                if topic.next_revision_date or topic.completed_date:
                    all_revision_topics.append(topic)
                
                # Check if due for revision
                if topic.next_revision_date:
                    revision_date = topic.next_revision_date.date() if hasattr(topic.next_revision_date, 'date') else topic.next_revision_date
                    if revision_date <= today:
                        due_topics.append(topic)
                        print(f"DEBUG: Topic {topic.name} is due for revision")
            
            # If no topics are in revision cycle but we have completed topics, include them
            if not all_revision_topics and completed_topics.exists():
                print("DEBUG: No topics in revision cycle, including all completed topics")
                all_revision_topics = list(completed_topics)
            
            print(f"DEBUG: Found {len(due_topics)} topics due for revision")
            print(f"DEBUG: Found {len(all_revision_topics)} topics in revision system")
            
            # Use due topics if available, otherwise show all revision topics
            topics_to_show = due_topics if due_topics else all_revision_topics
            
            # Serialize the topics
            serializer = self.get_serializer(topics_to_show, many=True)
            
            # Calculate statistics
            total_due = len(topics_to_show)
            due_today = len([t for t in topics_to_show if t.next_revision_date and 
                           (t.next_revision_date.date() if hasattr(t.next_revision_date, 'date') else t.next_revision_date) == today])
            overdue = len([t for t in topics_to_show if t.next_revision_date and 
                          (t.next_revision_date.date() if hasattr(t.next_revision_date, 'date') else t.next_revision_date) < today])
            
            # Prepare response data in the format expected by frontend
            response_data = {
                'topics': serializer.data,
                'stats': {
                    'total_due': total_due,
                    'due_today': due_today,
                    'overdue': overdue
                }
            }
            
            print(f"DEBUG: Response data - topics: {len(serializer.data)}, stats: {response_data['stats']}")
            
            return Response(response_data)
            
        except Exception as e:
            print(f"DEBUG: Exception in due_for_revision: {str(e)}")
            import traceback
            print(f"DEBUG: Traceback: {traceback.format_exc()}")
            return Response(
                {'error': f'Failed to get topics due for revision: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def mark_revision_complete(self, request, pk=None):
        """
        Mark a revision as complete and schedule the next one
        """
        try:
            topic = self.get_object()
            
            if not topic.completed:
                return Response(
                    {'error': 'Topic must be completed before marking revisions'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Allow marking revision complete even if not strictly due
            # This provides more flexibility for users
            
            # Get revision data from request
            quality_rating = request.data.get('quality_rating')
            notes = request.data.get('notes', '')
            time_spent = request.data.get('time_spent_minutes')
            
            with transaction.atomic():
                # Create the revision record
                revision = TopicRevision.objects.create(
                    topic=topic,
                    revision_number=topic.revision_count + 1,
                    quality_rating=quality_rating,
                    notes=notes.strip() if notes else '',
                    time_spent_minutes=time_spent
                )
                
                # Update topic revision count and schedule next
                topic.revision_count = revision.revision_number
                topic.schedule_next_revision()
                topic.save(update_fields=['revision_count', 'next_revision_date', 'updated_at'])
                
                print(f"DEBUG: Revision {revision.revision_number} completed for {topic.name}. Next: {topic.next_revision_date}")
                
                # Return updated topic data
                serializer = self.get_serializer(topic)
                return Response({
                    'topic': serializer.data,
                    'revision': {
                        'id': revision.id,
                        'revision_number': revision.revision_number,
                        'quality_rating': revision.quality_rating,
                        'notes': revision.notes,
                        'revision_date': revision.revision_date
                    },
                    'message': f'Revision #{revision.revision_number} completed successfully'
                })
            
        except Topic.DoesNotExist:
            return Response(
                {'error': 'Topic not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            print(f"DEBUG: Error in mark_revision_complete: {str(e)}")
            return Response(
                {'error': f'Failed to mark revision complete: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class TopicRevisionViewSet(viewsets.ModelViewSet):
    """
    ViewSet for TopicRevision model
    """
    queryset = TopicRevision.objects.all()
    serializer_class = TopicRevisionSerializer
    
    def get_queryset(self):
        """
        Filter revisions by topic if topic parameter is provided
        """
        queryset = TopicRevision.objects.all()
        topic_id = self.request.query_params.get('topic', None)
        if topic_id is not None:
            queryset = queryset.filter(topic=topic_id)
        return queryset
    
    def create(self, request, *args, **kwargs):
        """
        Create a new topic revision record
        """
        try:
            topic_id = request.data.get('topic')
            if not topic_id:
                return Response(
                    {'error': 'Topic is required'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Verify topic exists and is completed
            try:
                topic = Topic.objects.get(id=topic_id)
            except Topic.DoesNotExist:
                return Response(
                    {'error': 'Topic not found'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if not topic.completed:
                return Response(
                    {'error': 'Topic must be completed before creating revision records'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            revision_data = {
                'topic': topic_id,
                'revision_number': topic.revision_count + 1,
                'quality_rating': request.data.get('quality_rating'),
                'notes': request.data.get('notes', '').strip(),
                'time_spent_minutes': request.data.get('time_spent_minutes')
            }
            
            serializer = self.get_serializer(data=revision_data)
            if serializer.is_valid():
                revision = serializer.save()
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            else:
                return Response(
                    {'error': 'Validation failed', 'details': serializer.errors}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
        except Exception as e:
            return Response(
                {'error': f'Failed to create revision: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Get revision statistics
        """
        try:
            revisions = TopicRevision.objects.all()
            
            if revisions.count() == 0:
                return Response({
                    'total_revisions': 0,
                    'average_quality': 0,
                    'quality_distribution': {},
                    'total_time_spent': 0,
                    'average_time_per_revision': 0
                })
            
            # Calculate statistics
            total_revisions = revisions.count()
            
            # Quality statistics
            quality_ratings = revisions.filter(quality_rating__isnull=False)
            avg_quality = quality_ratings.aggregate(avg=Avg('quality_rating'))['avg'] or 0
            
            # Quality distribution
            quality_dist = {}
            for i in range(1, 6):
                count = quality_ratings.filter(quality_rating=i).count()
                quality_dist[str(i)] = count
            
            # Time statistics
            time_records = revisions.filter(time_spent_minutes__isnull=False)
            total_time = sum(r.time_spent_minutes for r in time_records)
            avg_time = total_time / time_records.count() if time_records.count() > 0 else 0
            
            stats = {
                'total_revisions': total_revisions,
                'average_quality': round(avg_quality, 2),
                'quality_distribution': quality_dist,
                'total_time_spent': total_time,
                'average_time_per_revision': round(avg_time, 1),
                'revisions_with_quality_rating': quality_ratings.count(),
                'revisions_with_time_tracking': time_records.count()
            }
            
            return Response(stats)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to calculate revision statistics: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )