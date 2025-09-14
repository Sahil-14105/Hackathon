from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.db import transaction
from django.db.models import Avg, Count, Max
from decimal import Decimal
import logging
from .models import MockTest
from .serializers import MockTestSerializer

logger = logging.getLogger(__name__)

class MockTestViewSet(viewsets.ModelViewSet):
    """
    ViewSet for MockTest model - provides CRUD operations
    """
    queryset = MockTest.objects.all()
    serializer_class = MockTestSerializer
    
    def list(self, request, *args, **kwargs):
        """
        Override list with proper error handling
        """
        try:
            queryset = self.get_queryset()
            serializer = self.get_serializer(queryset, many=True)
            logger.info(f"Retrieved {len(serializer.data)} mock tests")
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error listing mock tests: {str(e)}")
            return Response(
                {'error': f'Failed to retrieve mock tests: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def create(self, request, *args, **kwargs):
        """
        Override create with proper error handling and validation
        """
        try:
            # Clean and validate input data
            subject = request.data.get('subject', '').strip()
            score = request.data.get('score')
            accuracy = request.data.get('accuracy')
            
            if not subject:
                return Response(
                    {'error': 'Subject is required and cannot be empty'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if score is None:
                return Response(
                    {'error': 'Score is required'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
            if accuracy is None:
                return Response(
                    {'error': 'Accuracy is required'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Create mock test with transaction for data consistency
            with transaction.atomic():
                test_data = {
                    'subject': subject,
                    'score': int(score),
                    'accuracy': float(accuracy),
                    'weak_areas': request.data.get('weak_areas', '').strip(),
                    'date': request.data.get('date') or timezone.now()
                }
                
                serializer = self.get_serializer(data=test_data)
                if serializer.is_valid():
                    mocktest = serializer.save()
                    logger.info(f"Created mock test: {mocktest.subject} - {mocktest.score}%")
                    return Response(serializer.data, status=status.HTTP_201_CREATED)
                else:
                    logger.warning(f"Validation failed: {serializer.errors}")
                    return Response(
                        {'error': 'Validation failed', 'details': serializer.errors}, 
                        status=status.HTTP_400_BAD_REQUEST
                    )
                    
        except ValueError as e:
            return Response(
                {'error': f'Invalid data format: {str(e)}'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.error(f"Error creating mock test: {str(e)}")
            return Response(
                {'error': f'Internal server error: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def retrieve(self, request, *args, **kwargs):
        """
        Override retrieve with error handling
        """
        try:
            instance = self.get_object()
            serializer = self.get_serializer(instance)
            return Response(serializer.data)
        except MockTest.DoesNotExist:
            return Response(
                {'error': 'Mock test not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            logger.error(f"Error retrieving mock test: {str(e)}")
            return Response(
                {'error': f'Failed to retrieve mock test: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def update(self, request, *args, **kwargs):
        """
        Override update with validation
        """
        try:
            partial = kwargs.pop('partial', False)
            instance = self.get_object()
            
            # Validate subject if provided
            if 'subject' in request.data and not request.data['subject'].strip():
                return Response(
                    {'error': 'Subject cannot be empty'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Clean data
            update_data = {}
            if 'subject' in request.data:
                update_data['subject'] = request.data['subject'].strip()
            if 'score' in request.data:
                update_data['score'] = int(request.data['score'])
            if 'accuracy' in request.data:
                update_data['accuracy'] = float(request.data['accuracy'])
            if 'weak_areas' in request.data:
                update_data['weak_areas'] = request.data['weak_areas'].strip()
            if 'date' in request.data:
                update_data['date'] = request.data['date']
            
            serializer = self.get_serializer(instance, data=update_data, partial=partial)
            if serializer.is_valid():
                with transaction.atomic():
                    updated_test = serializer.save()
                    logger.info(f"Updated mock test: {updated_test.id}")
                return Response(serializer.data)
            else:
                return Response(
                    {'error': 'Validation failed', 'details': serializer.errors}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
        except MockTest.DoesNotExist:
            return Response(
                {'error': 'Mock test not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except ValueError as e:
            return Response(
                {'error': f'Invalid data format: {str(e)}'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.error(f"Error updating mock test: {str(e)}")
            return Response(
                {'error': f'Failed to update mock test: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def destroy(self, request, *args, **kwargs):
        """
        Override destroy with proper error handling
        """
        try:
            instance = self.get_object()
            test_id = instance.id
            test_subject = instance.subject
            
            with transaction.atomic():
                self.perform_destroy(instance)
                
            logger.info(f"Deleted mock test: {test_id} - {test_subject}")
            return Response(status=status.HTTP_204_NO_CONTENT)
            
        except MockTest.DoesNotExist:
            return Response(
                {'error': 'Mock test not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            logger.error(f"Error deleting mock test: {str(e)}")
            return Response(
                {'error': f'Failed to delete mock test: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Get comprehensive mock test statistics
        """
        try:
            tests = MockTest.objects.all()
            
            total_tests = tests.count()
            
            if total_tests == 0:
                return Response({
                    'total_tests': 0,
                    'average_score': 0,
                    'average_accuracy': 0,
                    'subjects': [],
                    'score_trend': [],
                    'subject_performance': []
                })
            
            # Calculate basic stats
            avg_score = tests.aggregate(avg_score=Avg('score'))['avg_score'] or 0
            avg_accuracy = tests.aggregate(avg_accuracy=Avg('accuracy'))['avg_accuracy'] or Decimal('0')
            
            # Get unique subjects
            subjects = list(tests.values_list('subject', flat=True).distinct().order_by('subject'))
            
            # Get score trend (last 15 tests for better visualization)
            recent_tests = tests.order_by('-date')[:15]
            score_trend = []
            for test in recent_tests:
                score_trend.append({
                    'date': test.date.strftime('%Y-%m-%d'),
                    'score': test.score,
                    'subject': test.subject
                })
            
            # Get subject performance with better error handling
            subject_performance = []
            for subject in subjects:
                try:
                    subject_tests = tests.filter(subject=subject)
                    if subject_tests.exists():
                        subject_avg_score = subject_tests.aggregate(avg_score=Avg('score'))['avg_score'] or 0
                        subject_avg_accuracy = subject_tests.aggregate(avg_accuracy=Avg('accuracy'))['avg_accuracy'] or Decimal('0')
                        subject_count = subject_tests.count()
                        
                        # Get latest test date for this subject
                        latest_test = subject_tests.order_by('-date').first()
                        
                        subject_performance.append({
                            'subject': subject,
                            'average_score': round(float(subject_avg_score), 1),
                            'average_accuracy': round(float(subject_avg_accuracy), 1),
                            'test_count': subject_count,
                            'latest_test_date': latest_test.date.strftime('%Y-%m-%d') if latest_test else None
                        })
                except Exception as e:
                    logger.warning(f"Error calculating stats for subject {subject}: {str(e)}")
                    continue
            
            # Sort subject performance by average score (descending)
            subject_performance.sort(key=lambda x: x['average_score'], reverse=True)
            
            stats = {
                'total_tests': total_tests,
                'average_score': round(float(avg_score), 1),
                'average_accuracy': round(float(avg_accuracy), 1),
                'subjects': subjects,
                'score_trend': score_trend,
                'subject_performance': subject_performance,
                'best_subject': subject_performance[0]['subject'] if subject_performance else None,
                'latest_test_date': tests.order_by('-date').first().date.strftime('%Y-%m-%d') if tests.exists() else None
            }
            
            logger.info(f"Generated stats for {total_tests} tests across {len(subjects)} subjects")
            return Response(stats)
            
        except Exception as e:
            logger.error(f"Error calculating statistics: {str(e)}")
            return Response(
                {'error': f'Failed to calculate statistics: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['get'])
    def subject_list(self, request):
        """
        Get list of unique subjects from mock tests with counts
        """
        try:
            # Get subjects with test counts
            subject_data = (
                MockTest.objects
                .values('subject')
                .annotate(
                    test_count=Count('id'),
                    avg_score=Avg('score'),
                    latest_date=Max('date')
                )
                .order_by('subject')
            )
            
            subjects = []
            for item in subject_data:
                subjects.append({
                    'subject': item['subject'],
                    'test_count': item['test_count'],
                    'average_score': round(float(item['avg_score'] or 0), 1),
                    'latest_test': item['latest_date'].strftime('%Y-%m-%d') if item['latest_date'] else None
                })
            
            logger.info(f"Retrieved {len(subjects)} unique subjects")
            return Response(subjects)
            
        except Exception as e:
            logger.error(f"Error getting subject list: {str(e)}")
            return Response(
                {'error': f'Failed to get subject list: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=False, methods=['get'])
    def recent_tests(self, request):
        """
        Get recent mock tests (last 10 by default)
        """
        try:
            limit = request.query_params.get('limit', 10)
            limit = min(int(limit), 50)  # Cap at 50 to prevent abuse
            
            recent_tests = MockTest.objects.order_by('-date')[:limit]
            serializer = self.get_serializer(recent_tests, many=True)
            
            return Response({
                'count': len(serializer.data),
                'results': serializer.data
            })
            
        except ValueError:
            return Response(
                {'error': 'Invalid limit parameter'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.error(f"Error getting recent tests: {str(e)}")
            return Response(
                {'error': f'Failed to get recent tests: {str(e)}'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )