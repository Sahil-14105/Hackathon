import React, { useState } from 'react';

const SubjectCard = ({ 
  subject, 
  onDeleteSubject, 
  onAddTopic, 
  onDeleteTopic, 
  onToggleTopicComplete,
  onEditSubject 
}) => {
  const [newTopicName, setNewTopicName] = useState('');
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [topicError, setTopicError] = useState(null);

  // Get progress data from API response structure
  const totalTopics = subject.total_topics || 0;
  const completedTopics = subject.completed_topics || 0;
  const progressPercentage = subject.completion_percentage || 0;
  
  // Get topics array - handle different possible structures
  const topics = subject.topics || [];

  // Calculate revision stats for this subject
  const revisionStats = React.useMemo(() => {
    const completedTopicsWithRevisions = topics.filter(topic => topic.completed);
    const dueForRevision = completedTopicsWithRevisions.filter(topic => topic.is_due_for_revision);
    const inRevisionCycle = completedTopicsWithRevisions.filter(topic => topic.next_revision_date);
    const completedAllRevisions = completedTopicsWithRevisions.filter(topic => !topic.next_revision_date && topic.revision_count > 0);
    
    return {
      total: completedTopicsWithRevisions.length,
      dueForRevision: dueForRevision.length,
      inRevisionCycle: inRevisionCycle.length,
      completedAllRevisions: completedAllRevisions.length
    };
  }, [topics]);

  // Handle adding new topic
  const handleAddTopic = async (e) => {
    e.preventDefault();
    if (!newTopicName.trim()) return;
    
    setIsLoading(true);
    setTopicError(null);
    
    try {
      await onAddTopic(subject.id, newTopicName.trim());
      setNewTopicName('');
      setShowAddTopic(false);
    } catch (error) {
      console.error('Error adding topic:', error);
      setTopicError('Failed to add topic. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle topic completion toggle
  const handleToggleTopic = async (topicId) => {
    setIsLoading(true);
    setTopicError(null);
    
    try {
      await onToggleTopicComplete(subject.id, topicId);
    } catch (error) {
      console.error('Error toggling topic:', error);
      setTopicError('Failed to update topic status. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle topic deletion
  const handleDeleteTopic = async (topicId, topicName) => {
    if (!window.confirm(`Are you sure you want to delete "${topicName}"?`)) {
      return;
    }
    
    setIsLoading(true);
    setTopicError(null);
    
    try {
      await onDeleteTopic(subject.id, topicId);
    } catch (error) {
      console.error('Error deleting topic:', error);
      setTopicError('Failed to delete topic. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle subject deletion
  const handleDeleteSubject = () => {
    if (window.confirm(`Are you sure you want to delete "${subject.name}" and all its topics?`)) {
      onDeleteSubject(subject.id);
    }
  };

  // Get revision status badge styling
  const getRevisionBadgeStyle = (topic) => {
    if (!topic.completed) return '';
    
    if (topic.is_due_for_revision) {
      return 'bg-orange-100 text-orange-700 border border-orange-200';
    } else if (topic.next_revision_date) {
      return 'bg-blue-100 text-blue-700 border border-blue-200';
    } else if (topic.revision_count > 0) {
      return 'bg-green-100 text-green-700 border border-green-200';
    }
    
    return 'bg-gray-100 text-gray-600 border border-gray-200';
  };

  // Get revision status text
  const getRevisionStatusText = (topic) => {
    if (!topic.completed) return '';
    
    if (topic.is_due_for_revision) {
      const daysOverdue = Math.abs(topic.days_until_revision || 0);
      if (daysOverdue === 0) return 'Due today';
      return `Overdue ${daysOverdue}d`;
    } else if (topic.next_revision_date) {
      const days = topic.days_until_revision || 0;
      return `Due in ${days}d`;
    } else if (topic.revision_count > 0) {
      return 'Complete';
    }
    
    return 'Scheduled';
  };

  // Clear error after 5 seconds
  React.useEffect(() => {
    if (topicError) {
      const timer = setTimeout(() => {
        setTopicError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [topicError]);

  return (
    <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200 overflow-hidden">
      {/* Subject Header with Color Accent */}
      <div 
        className="h-2" 
        style={{ backgroundColor: subject.color || '#3B82F6' }}
      />
      
      <div className="p-6">
        {/* Subject Header */}
        <div className="flex justify-between items-start mb-4">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">
              {subject.name}
            </h3>
            {subject.description && (
              <p className="text-gray-600 text-sm">
                {subject.description}
              </p>
            )}
          </div>
          
          {/* Action Buttons */}
          <div className="flex space-x-1 ml-2">
            <button
              onClick={() => onEditSubject && onEditSubject(subject)}
              className="text-blue-500 hover:text-blue-700 p-1 rounded transition-colors duration-200"
              title="Edit Subject"
              disabled={isLoading}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button
              onClick={handleDeleteSubject}
              className="text-red-500 hover:text-red-700 p-1 rounded transition-colors duration-200"
              title="Delete Subject"
              disabled={isLoading}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Progress Section */}
        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-600">
              {completedTopics} of {totalTopics} topics completed
            </span>
            <span 
              className="text-sm font-semibold"
              style={{ color: subject.color || '#3B82F6' }}
            >
              {progressPercentage}%
            </span>
          </div>
          
          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="h-3 rounded-full transition-all duration-500 ease-out"
              style={{ 
                backgroundColor: subject.color || '#3B82F6',
                width: `${progressPercentage}%`
              }}
            />
          </div>
        </div>

        {/* Revision Statistics */}
        {revisionStats.total > 0 && (
          <div className="mb-4 p-3 bg-gray-50 rounded-lg border">
            <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center">
              <svg className="w-4 h-4 mr-1 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Revision Status
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {revisionStats.dueForRevision > 0 && (
                <div className="flex justify-between">
                  <span className="text-orange-600">Due for revision:</span>
                  <span className="font-medium text-orange-700">{revisionStats.dueForRevision}</span>
                </div>
              )}
              {revisionStats.inRevisionCycle > 0 && (
                <div className="flex justify-between">
                  <span className="text-blue-600">In cycle:</span>
                  <span className="font-medium text-blue-700">{revisionStats.inRevisionCycle}</span>
                </div>
              )}
              {revisionStats.completedAllRevisions > 0 && (
                <div className="flex justify-between">
                  <span className="text-green-600">All complete:</span>
                  <span className="font-medium text-green-700">{revisionStats.completedAllRevisions}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Error Message for Topic Operations */}
        {topicError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center">
              <svg className="w-4 h-4 text-red-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <p className="text-red-700 text-sm">{topicError}</p>
            </div>
          </div>
        )}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500 mr-2"></div>
              <p className="text-blue-700 text-sm">Processing...</p>
            </div>
          </div>
        )}

        {/* Topics List */}
        <div className="mb-4">
          <h4 className="text-md font-medium text-gray-700 mb-3">
            Topics ({topics.length})
          </h4>
          
          {topics.length === 0 ? (
            <div className="text-center py-4 text-gray-500">
              <p className="text-sm">No topics added yet</p>
              <p className="text-xs">Click "Add Topic" below to get started</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {topics.map(topic => (
                <div 
                  key={topic.id} 
                  className={`flex items-start justify-between p-3 rounded-lg border transition-all duration-200 ${
                    topic.completed 
                      ? 'bg-green-50 border-green-200' 
                      : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  <div className="flex items-start space-x-3 flex-1">
                    {/* Checkbox */}
                    <button
                      onClick={() => handleToggleTopic(topic.id)}
                      disabled={isLoading}
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all duration-200 mt-0.5 ${
                        topic.completed
                          ? 'bg-green-500 border-green-500 text-white'
                          : 'border-gray-300 hover:border-green-400'
                      } ${isLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      {topic.completed && (
                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </button>
                    
                    {/* Topic Content */}
                    <div className="flex-1 min-w-0">
                      <span className={`text-sm flex-1 block ${
                        topic.completed 
                          ? 'line-through text-gray-500' 
                          : 'text-gray-800'
                      }`}>
                        {topic.name}
                      </span>
                      
                      {/* Revision Status Badge */}
                      {topic.completed && (
                        <div className="mt-1">
                          <span className={`inline-block px-2 py-1 text-xs rounded-full ${getRevisionBadgeStyle(topic)}`}>
                            {topic.revision_count > 0 && `R${topic.revision_count} • `}
                            {getRevisionStatusText(topic)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Delete Topic Button */}
                  <button
                    onClick={() => handleDeleteTopic(topic.id, topic.name)}
                    disabled={isLoading}
                    className="text-red-400 hover:text-red-600 ml-2 p-1 rounded transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Delete Topic"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Topic Section */}
        <div>
          {!showAddTopic ? (
            <button
              onClick={() => setShowAddTopic(true)}
              disabled={isLoading}
              className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 px-4 rounded-md transition-colors duration-200 text-sm font-medium border border-dashed border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + Add Topic
            </button>
          ) : (
            <form onSubmit={handleAddTopic} className="space-y-3">
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={newTopicName}
                  onChange={(e) => setNewTopicName(e.target.value)}
                  placeholder="Enter topic name..."
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  autoFocus
                  disabled={isLoading}
                />
              </div>
              <div className="flex space-x-2">
                <button
                  type="submit"
                  disabled={!newTopicName.trim() || isLoading}
                  className={`flex-1 py-2 px-4 rounded-md transition-colors duration-200 text-sm font-medium ${
                    newTopicName.trim() && !isLoading
                      ? 'bg-blue-500 hover:bg-blue-600 text-white'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                >
                  {isLoading ? 'Adding...' : 'Add Topic'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddTopic(false);
                    setNewTopicName('');
                    setTopicError(null);
                  }}
                  disabled={isLoading}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-2 px-4 rounded-md transition-colors duration-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default SubjectCard;