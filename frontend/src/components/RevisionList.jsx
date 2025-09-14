import React, { useState, useEffect } from 'react';
import { topicAPI } from '../services/api';

const RevisionList = () => {
  const [dueTopics, setDueTopics] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [processingRevision, setProcessingRevision] = useState(null);
  const [showQualityModal, setShowQualityModal] = useState(null);
  const [qualityRating, setQualityRating] = useState(3);
  const [revisionNotes, setRevisionNotes] = useState('');

  useEffect(() => {
    fetchDueRevisions();
  }, []);

  const fetchDueRevisions = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await topicAPI.getDueForRevision();
      console.log('Due revisions response:', response);
      
      setDueTopics(response.topics || []);
      setStats(response.stats || {});
      
    } catch (err) {
      console.error('Error fetching due revisions:', err);
      setError(`Failed to fetch revision topics: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRevision = async (topicId, topicName) => {
    try {
      setProcessingRevision(topicId);
      setError('');
      
      const revisionData = {
        quality_rating: qualityRating,
        notes: revisionNotes.trim()
      };
      
      const response = await topicAPI.completeRevision(topicId, revisionData);
      console.log('Complete revision response:', response);
      
      // Remove the topic from due list
      setDueTopics(prev => prev.filter(topic => topic.id !== topicId));
      
      // Update stats
      setStats(prev => ({
        ...prev,
        total_due: prev.total_due - 1,
        due_today: prev.due_today > 0 ? prev.due_today - 1 : 0
      }));
      
      // Close modal and reset form
      setShowQualityModal(null);
      setQualityRating(3);
      setRevisionNotes('');
      
    } catch (err) {
      console.error('Error completing revision:', err);
      setError(`Failed to complete revision: ${err.message}`);
    } finally {
      setProcessingRevision(null);
    }
  };

  const openQualityModal = (topic) => {
    setShowQualityModal(topic);
    setQualityRating(3);
    setRevisionNotes('');
  };

  const closeQualityModal = () => {
    setShowQualityModal(null);
    setQualityRating(3);
    setRevisionNotes('');
  };

  const getStatusBadgeColor = (topic) => {
    if (topic.days_until_revision === 0) {
      return 'bg-blue-100 text-blue-800 border-blue-200';
    } else if (topic.days_until_revision < 0) {
      return 'bg-red-100 text-red-800 border-red-200';
    }
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        <span className="ml-2 text-gray-600">Loading revisions...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-lg p-6 mb-8">
        <h1 className="text-3xl font-bold mb-2">🔁 Revision Planner</h1>
        <p className="text-purple-100">Spaced repetition to enhance long-term retention</p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
          <div className="flex justify-between items-center">
            <span>{error}</span>
            <button 
              onClick={() => setError('')}
              className="text-red-700 hover:text-red-900"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-blue-100 text-blue-600 mr-4">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.due_today || 0}</p>
              <p className="text-gray-600">Due Today</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-red-500">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-red-100 text-red-600 mr-4">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.overdue || 0}</p>
              <p className="text-gray-600">Overdue</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-500">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-green-100 text-green-600 mr-4">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.total_due || 0}</p>
              <p className="text-gray-600">Total Due</p>
            </div>
          </div>
        </div>
      </div>

      {/* Due Topics List */}
      <div className="bg-white rounded-lg shadow-md">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-800">
            Topics Due for Revision ({dueTopics.length})
          </h2>
          <p className="text-gray-600 text-sm mt-1">
            Complete your revisions to strengthen long-term memory
          </p>
        </div>

        <div className="p-6">
          {dueTopics.length === 0 ? (
            <div className="text-center py-12">
              <div className="p-6 rounded-full bg-green-100 text-green-600 w-24 h-24 mx-auto mb-4 flex items-center justify-center">
                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">All caught up!</h3>
              <p className="text-gray-600">No topics are due for revision today.</p>
              <p className="text-gray-500 text-sm mt-2">Check back tomorrow or complete more topics to schedule revisions.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {dueTopics.map(topic => (
                <div 
                  key={topic.id} 
                  className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow duration-200"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      {/* Topic Info */}
                      <div className="flex items-center space-x-3 mb-2">
                        <div 
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: topic.subject_color || '#3B82F6' }}
                        />
                        <span className="text-sm font-medium text-gray-600">
                          {topic.subject_name}
                        </span>
                        <span 
                          className={`px-2 py-1 text-xs rounded-full border ${getStatusBadgeColor(topic)}`}
                        >
                          {topic.revision_status}
                        </span>
                      </div>
                      
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">
                        {topic.name}
                      </h3>
                      
                      <div className="flex items-center space-x-4 text-sm text-gray-500">
                        <span>Revision #{topic.revision_count + 1}</span>
                        {topic.completed_date && (
                          <span>
                            Completed: {new Date(topic.completed_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Button */}
                    <button
                      onClick={() => openQualityModal(topic)}
                      disabled={processingRevision === topic.id}
                      className={`px-6 py-2 rounded-lg font-medium transition-colors duration-200 ${
                        processingRevision === topic.id
                          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          : 'bg-green-500 hover:bg-green-600 text-white'
                      }`}
                    >
                      {processingRevision === topic.id ? (
                        <div className="flex items-center">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-500 mr-2"></div>
                          Processing...
                        </div>
                      ) : (
                        'Mark Revised'
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quality Rating Modal */}
      {showQualityModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">
              Complete Revision: {showQualityModal.name}
            </h3>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                How well did you remember this topic? (1-5)
              </label>
              <div className="flex space-x-2">
                {[1, 2, 3, 4, 5].map(rating => (
                  <button
                    key={rating}
                    onClick={() => setQualityRating(rating)}
                    className={`w-12 h-12 rounded-full border-2 font-semibold transition-colors duration-200 ${
                      qualityRating === rating
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
                    }`}
                  >
                    {rating}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Poor</span>
                <span>Excellent</span>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notes (optional)
              </label>
              <textarea
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                placeholder="Any thoughts about this revision..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows="3"
              />
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => handleCompleteRevision(showQualityModal.id, showQualityModal.name)}
                disabled={processingRevision === showQualityModal.id}
                className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors duration-200 ${
                  processingRevision === showQualityModal.id
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-green-500 hover:bg-green-600 text-white'
                }`}
              >
                {processingRevision === showQualityModal.id ? 'Processing...' : 'Complete Revision'}
              </button>
              <button
                onClick={closeQualityModal}
                disabled={processingRevision === showQualityModal.id}
                className="flex-1 py-2 px-4 bg-gray-300 hover:bg-gray-400 text-gray-700 rounded-lg font-medium transition-colors duration-200 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Info Section */}
      {dueTopics.length > 0 && (
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-2">
            📚 About Spaced Repetition
          </h3>
          <p className="text-blue-800 text-sm">
            Revisions are scheduled at optimal intervals: 1, 3, 7, 15, and 30 days after completion. 
            This scientifically-proven method helps transfer knowledge from short-term to long-term memory.
          </p>
        </div>
      )}

      {/* Recent Activity */}
      <div className="mt-8">
        <button
          onClick={fetchDueRevisions}
          className="mb-4 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors duration-200"
        >
          Refresh Revisions
        </button>
      </div>
    </div>
  );
};

export default RevisionList;
