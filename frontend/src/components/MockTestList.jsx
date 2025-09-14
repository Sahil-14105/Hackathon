import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { mockTestAPI } from '../services/api';

const MockTestList = ({ onEdit, refreshTrigger, onDataChange }) => {
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(null);
  const [sortBy, setSortBy] = useState('date'); // date, subject, score
  const [sortOrder, setSortOrder] = useState('desc'); // asc, desc
  const [filterSubject, setFilterSubject] = useState('all');

  const fetchTests = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      console.log('Fetching mock tests...');
      
      const data = await mockTestAPI.getAll();
      console.log('Raw API response:', data);
      
      // Check if data is an array
      if (Array.isArray(data)) {
        setTests(data);
        console.log('Successfully set tests:', data.length, 'items');
      } else if (data && Array.isArray(data.results)) {
        // Handle paginated response
        setTests(data.results);
        console.log('Successfully set tests from results:', data.results.length, 'items');
      } else {
        console.error('Unexpected API response format:', data);
        setError('Unexpected data format received from server');
        setTests([]); // Ensure tests is always an array
      }
      
      // Notify parent component of data change
      if (onDataChange) {
        onDataChange();
      }
    } catch (err) {
      console.error('Error fetching mock tests:', err);
      setError(err.message || 'Failed to fetch mock tests');
      setTests([]); // Ensure tests is always an array
    } finally {
      setLoading(false);
    }
  }, [onDataChange]);

  const uniqueSubjects = useMemo(() => {
    const subjects = [...new Set(tests.map(test => test.subject).filter(Boolean))];
    return subjects.sort();
  }, [tests]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests, refreshTrigger]);

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this mock test?')) {
      return;
    }

    try {
      setDeleteLoading(id);
      await mockTestAPI.delete(id);
      setTests(prevTests => prevTests.filter(test => test.id !== id));
      
      // Notify parent component of data change
      if (onDataChange) {
        onDataChange();
      }
      
      console.log('Mock test deleted successfully');
    } catch (err) {
      console.error('Error deleting mock test:', err);
      alert(err.message || 'Failed to delete mock test');
    } finally {
      setDeleteLoading(null);
    }
  };

  const formatDate = useCallback((dateString) => {
    if (!dateString) return 'Invalid Date';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return 'Invalid Date';
      }
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      console.error('Date formatting error:', error);
      return 'Invalid Date';
    }
  }, []);

  const getScoreColor = useCallback((score) => {
    const numScore = Number(score) || 0;
    if (numScore >= 80) return 'text-green-600';
    if (numScore >= 60) return 'text-yellow-600';
    return 'text-red-600';
  }, []);

  const getScoreBadgeColor = useCallback((score) => {
    const numScore = Number(score) || 0;
    if (numScore >= 80) return 'bg-green-100 text-green-800';
    if (numScore >= 60) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  }, []);

  // Sorting and filtering logic
  const sortedAndFilteredTests = useMemo(() => {
    let filteredTests = [...tests];
    
    // Filter by subject
    if (filterSubject !== 'all') {
      filteredTests = filteredTests.filter(test => test.subject === filterSubject);
    }
    
    // Sort tests
    filteredTests.sort((a, b) => {
      let aVal, bVal;
      
      switch (sortBy) {
        case 'subject':
          aVal = (a.subject || '').toLowerCase();
          bVal = (b.subject || '').toLowerCase();
          break;
        case 'score':
          aVal = Number(a.score) || 0;
          bVal = Number(b.score) || 0;
          break;
        case 'accuracy':
          aVal = Number(a.accuracy) || 0;
          bVal = Number(b.accuracy) || 0;
          break;
        case 'date':
        default:
          aVal = new Date(a.date || 0);
          bVal = new Date(b.date || 0);
          break;
      }
      
      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
      } else {
        return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
      }
    });
    
    return filteredTests;
  }, [tests, filterSubject, sortBy, sortOrder]);

  const handleSortChange = useCallback((newSortBy) => {
    if (sortBy === newSortBy) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(newSortBy);
      setSortOrder('desc');
    }
  }, [sortBy]);

  if (loading) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <div className="flex justify-center items-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <span className="ml-2 text-gray-600">Loading mock tests...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <div className="text-center py-8">
          <div className="text-red-600 mb-4">Error: {error}</div>
          <div className="text-sm text-gray-600 mb-4">
            Check the browser console for more details.
          </div>
          <button 
            onClick={fetchTests}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Extra safety check
  if (!Array.isArray(tests)) {
    console.error('Tests is not an array:', tests);
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <div className="text-center py-8">
          <div className="text-red-600 mb-4">Data format error</div>
          <div className="text-sm text-gray-600 mb-4">
            Expected array but got: {typeof tests}
          </div>
          <button 
            onClick={fetchTests}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Mock Test History</h2>
          <div className="text-sm text-gray-600">
            Total Tests: {tests.length} | Showing: {sortedAndFilteredTests.length}
          </div>
        </div>
        
        {/* Filters and Sorting */}
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          >
            <option value="all">All Subjects</option>
            {uniqueSubjects.map(subject => (
              <option key={subject} value={subject}>{subject}</option>
            ))}
          </select>
          
          <div className="flex gap-1">
            <button
              onClick={() => handleSortChange('date')}
              className={`px-3 py-2 text-sm rounded-l-md border ${
                sortBy === 'date' 
                  ? 'bg-blue-500 text-white border-blue-500' 
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              Date {sortBy === 'date' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSortChange('score')}
              className={`px-3 py-2 text-sm border-t border-b ${
                sortBy === 'score' 
                  ? 'bg-blue-500 text-white border-blue-500' 
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              Score {sortBy === 'score' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSortChange('subject')}
              className={`px-3 py-2 text-sm rounded-r-md border ${
                sortBy === 'subject' 
                  ? 'bg-blue-500 text-white border-blue-500' 
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              Subject {sortBy === 'subject' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
          </div>
        </div>
      </div>

      {sortedAndFilteredTests.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <div className="text-6xl mb-4">📝</div>
          <p className="text-lg mb-2">
            {tests.length === 0 ? 'No mock tests recorded yet' : 'No tests match your filters'}
          </p>
          <p className="text-sm">
            {tests.length === 0 
              ? 'Add your first mock test to start tracking your progress!' 
              : 'Try adjusting your filters to see more results.'
            }
          </p>
          {filterSubject !== 'all' && (
            <button
              onClick={() => setFilterSubject('all')}
              className="mt-2 text-blue-500 hover:text-blue-700 text-sm underline"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedAndFilteredTests.map((test) => (
            <div
              key={test.id}
              className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-4 mb-3">
                    <h3 className="text-lg font-semibold text-gray-800">
                      {test.subject || 'N/A'}
                    </h3>
                    <span className="text-sm text-gray-500">
                      {formatDate(test.date)}
                    </span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getScoreBadgeColor(test.score || 0)}`}>
                      {test.score || 0}%
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-3">
                    <div className="flex items-center">
                      <span className="text-sm text-gray-600 mr-2">Score:</span>
                      <span className={`font-semibold ${getScoreColor(test.score || 0)}`}>
                        {test.score || 0}%
                      </span>
                    </div>
                    <div className="flex items-center">
                      <span className="text-sm text-gray-600 mr-2">Accuracy:</span>
                      <span className={`font-semibold ${getScoreColor(test.accuracy || 0)}`}>
                        {test.accuracy || 0}%
                      </span>
                    </div>
                    <div className="flex items-center col-span-2 md:col-span-1">
                      <span className="text-sm text-gray-600 mr-2">Added:</span>
                      <span className="text-sm text-gray-500">
                        {formatDate(test.created_at)}
                      </span>
                    </div>
                  </div>

                  {test.weak_areas && test.weak_areas.trim() && (
                    <div className="mb-3">
                      <span className="text-sm text-gray-600 block mb-1">Weak Areas:</span>
                      <p className="text-sm text-gray-700 bg-gray-50 p-2 rounded border-l-4 border-orange-400">
                        {test.weak_areas}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 ml-4">
                  {onEdit && (
                    <button
                      onClick={() => onEdit(test)}
                      className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition-colors"
                      title="Edit this test"
                    >
                      Edit
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(test.id)}
                    disabled={deleteLoading === test.id}
                    className="px-3 py-1 text-sm bg-red-500 text-white rounded hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="Delete this test"
                  >
                    {deleteLoading === test.id ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MockTestList;