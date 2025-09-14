import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import { CalendarDays, CheckSquare, BarChart3, BookOpen, Timer, TestTube, Plus, Edit2, Trash2 } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

// Import existing components
import TodoList from './components/TodoList';
import ProgressTracker from './components/ProgressTracker';
import PomodoroTimer from './components/PomodoroTimer';
import RevisionList from './components/RevisionList';
import Calendar from './components/Calendar';

// Memoized Mock Test Form Component to prevent focus loss
const MockTestFormComponent = memo(({ 
  initialFormData,
  onFormSubmit, 
  onCancel, 
  mockTestError, 
  mockTestLoading, 
  editingTest 
}) => {
  // Internal form state to prevent parent re-renders from affecting inputs
  const [localFormData, setLocalFormData] = useState(initialFormData);

  // Update local form data when initialFormData changes (for editing)
  useEffect(() => {
    setLocalFormData(initialFormData);
  }, [initialFormData]);

  // Local form change handler - no dependencies on parent state
  const handleLocalFormChange = useCallback((e) => {
    const { name, value } = e.target;
    setLocalFormData(prev => ({ ...prev, [name]: value }));
  }, []);

  // Handle form submission with local data
  const handleSubmit = useCallback((e) => {
    e.preventDefault();
    onFormSubmit(e, localFormData);
  }, [onFormSubmit, localFormData]);

  return (
    <div className="bg-white p-6 rounded-lg shadow-md border-2 border-blue-200">
      <h3 className="text-xl font-bold mb-4">
        {editingTest ? 'Edit Mock Test' : 'Add New Mock Test'}
      </h3>
      
      {mockTestError && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {mockTestError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="date"
              value={localFormData.date}
              onChange={handleLocalFormChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="subject"
              value={localFormData.subject}
              onChange={handleLocalFormChange}
              required
              placeholder="e.g., Mathematics, Physics"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Score (%) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="score"
              value={localFormData.score}
              onChange={handleLocalFormChange}
              required
              min="0"
              max="100"
              placeholder="85"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Accuracy (%) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="accuracy"
              value={localFormData.accuracy}
              onChange={handleLocalFormChange}
              required
              min="0"
              max="100"
              step="0.01"
              placeholder="87.5"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Weak Areas (Optional)
          </label>
          <textarea
            name="weak_areas"
            value={localFormData.weak_areas}
            onChange={handleLocalFormChange}
            rows="3"
            placeholder="e.g., Algebra, Thermodynamics"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-vertical"
          />
        </div>

        <div className="flex space-x-4">
          <button
            type="submit"
            disabled={mockTestLoading}
            className="bg-blue-500 text-white py-2 px-4 rounded-md hover:bg-blue-600 disabled:opacity-50"
          >
            {mockTestLoading ? 'Saving...' : (editingTest ? 'Update' : 'Add Mock Test')}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="bg-gray-500 text-white py-2 px-4 rounded-md hover:bg-gray-600"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
});

function App() {
  const [activeTab, setActiveTab] = useState('calendar');
  
  // Mock Test State Management (keeping existing functionality)
  const [mockTests, setMockTests] = useState([]);
  const [showMockTestForm, setShowMockTestForm] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const [mockTestLoading, setMockTestLoading] = useState(false);
  const [mockTestError, setMockTestError] = useState('');
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    subject: '',
    score: '',
    accuracy: '',
    weak_areas: ''
  });

  // Ref to track error clearing
  const errorClearedRef = useRef(false);

  // Load mock tests from localStorage on component mount
  useEffect(() => {
    const savedTests = localStorage.getItem('mockTests');
    if (savedTests) {
      try {
        setMockTests(JSON.parse(savedTests));
      } catch (error) {
        console.error('Error loading mock tests:', error);
      }
    }
  }, []);

  // Save mock tests to localStorage whenever mockTests changes
  useEffect(() => {
    if (mockTests.length > 0 || localStorage.getItem('mockTests')) {
      localStorage.setItem('mockTests', JSON.stringify(mockTests));
    }
  }, [mockTests]);

  // Tabs (Calendar moved to 3rd position; Productivity removed)
  const tabs = [
    { id: 'todos', name: 'Todo List', icon: CheckSquare, color: 'text-blue-600' },
    { id: 'progress', name: 'Progress Tracker', icon: BarChart3, color: 'text-green-600' },
    { id: 'calendar', name: 'Study Calendar', icon: CalendarDays, color: 'text-purple-600' }, 
    { id: 'pomodoro', name: 'Timer', icon: Timer, color: 'text-red-600' },
    { id: 'revision', name: 'Revision Tracker', icon: BookOpen, color: 'text-indigo-600' },
    { id: 'mocktest', name: 'Mock Tests', icon: TestTube, color: 'text-orange-600' },
  ];

  // Mock Test Functions (keeping all existing functionality)
  const handleFormSubmit = async (e, submittedFormData = formData) => {
    e.preventDefault();
    setMockTestLoading(true);
    setMockTestError('');

    try {
      // Validate form data
      if (!submittedFormData.subject.trim()) {
        throw new Error('Subject is required');
      }
      if (!submittedFormData.score || submittedFormData.score < 0 || submittedFormData.score > 100) {
        throw new Error('Score must be between 0 and 100');
      }
      if (!submittedFormData.accuracy || submittedFormData.accuracy < 0 || submittedFormData.accuracy > 100) {
        throw new Error('Accuracy must be between 0 and 100');
      }

      const testData = {
        id: editingTest ? editingTest.id : Date.now(),
        date: submittedFormData.date,
        subject: submittedFormData.subject.trim(),
        score: parseInt(submittedFormData.score),
        accuracy: parseFloat(submittedFormData.accuracy),
        weak_areas: submittedFormData.weak_areas.trim(),
        created_at: editingTest ? editingTest.created_at : new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      if (editingTest) {
        // Update existing test
        setMockTests(prev => prev.map(test => test.id === editingTest.id ? testData : test));
      } else {
        // Add new test
        setMockTests(prev => [testData, ...prev]);
      }

      // Reset form
      setFormData({
        date: new Date().toISOString().split('T')[0],
        subject: '',
        score: '',
        accuracy: '',
        weak_areas: ''
      });
      setShowMockTestForm(false);
      setEditingTest(null);
      
    } catch (err) {
      setMockTestError(err.message);
    } finally {
      setMockTestLoading(false);
    }
  };

  const handleEdit = (test) => {
    setEditingTest(test);
    setFormData({
      date: new Date(test.date).toISOString().split('T')[0],
      subject: test.subject,
      score: test.score.toString(),
      accuracy: test.accuracy.toString(),
      weak_areas: test.weak_areas
    });
    setShowMockTestForm(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this mock test?')) {
      setMockTests(prev => prev.filter(test => test.id !== id));
    }
  };

  // Stable form change handler to prevent input focus loss
  const handleFormChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  }, []);

  const cancelForm = () => {
    setShowMockTestForm(false);
    setEditingTest(null);
    setMockTestError('');
    // Reset form data
    setFormData({
      date: new Date().toISOString().split('T')[0],
      subject: '',
      score: '',
      accuracy: '',
      weak_areas: ''
    });
  };

  // Mock Test Statistics (keeping existing functionality)
  const getMockTestStats = () => {
    if (mockTests.length === 0) {
      return {
        total_tests: 0,
        average_score: 0,
        average_accuracy: 0,
        subjects: [],
        score_trend: [],
        subject_performance: []
      };
    }

    const totalTests = mockTests.length;
    const avgScore = mockTests.reduce((sum, test) => sum + test.score, 0) / totalTests;
    const avgAccuracy = mockTests.reduce((sum, test) => sum + test.accuracy, 0) / totalTests;
    const subjects = [...new Set(mockTests.map(test => test.subject))];
    
    const scoreTrend = mockTests
      .slice(0, 10)
      .reverse()
      .map(test => ({
        date: test.date,
        score: test.score,
        subject: test.subject
      }));

    const subjectPerformance = subjects.map(subject => {
      const subjectTests = mockTests.filter(test => test.subject === subject);
      const subjectAvgScore = subjectTests.reduce((sum, test) => sum + test.score, 0) / subjectTests.length;
      const subjectAvgAccuracy = subjectTests.reduce((sum, test) => sum + test.accuracy, 0) / subjectTests.length;
      
      return {
        subject,
        average_score: Math.round(subjectAvgScore * 10) / 10,
        average_accuracy: Math.round(subjectAvgAccuracy * 10) / 10,
        test_count: subjectTests.length
      };
    });

    return {
      total_tests: totalTests,
      average_score: Math.round(avgScore * 10) / 10,
      average_accuracy: Math.round(avgAccuracy * 10) / 10,
      subjects,
      score_trend: scoreTrend,
      subject_performance: subjectPerformance
    };
  };

  // Chart Data Functions (keeping existing functionality)
  const getTrendChartData = (stats) => {
    if (!stats.score_trend || stats.score_trend.length === 0) return null;

    return {
      labels: stats.score_trend.map(item => 
        new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      ),
      datasets: [{
        label: 'Score (%)',
        data: stats.score_trend.map(item => item.score),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: 'rgb(59, 130, 246)',
        pointBorderColor: 'rgb(59, 130, 246)',
        pointRadius: 5,
      }]
    };
  };

  const getSubjectChartData = (stats) => {
    if (!stats.subject_performance || stats.subject_performance.length === 0) return null;

    return {
      labels: stats.subject_performance.map(item => item.subject),
      datasets: [
        {
          label: 'Average Score (%)',
          data: stats.subject_performance.map(item => item.average_score),
          backgroundColor: 'rgba(59, 130, 246, 0.6)',
          borderColor: 'rgba(59, 130, 246, 1)',
          borderWidth: 1,
        },
        {
          label: 'Average Accuracy (%)',
          data: stats.subject_performance.map(item => item.average_accuracy),
          backgroundColor: 'rgba(16, 185, 129, 0.6)',
          borderColor: 'rgba(16, 185, 129, 1)',
          borderWidth: 1,
        }
      ]
    };
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        title: { display: true, text: 'Percentage' },
        ticks: { callback: function(value) { return value + '%'; } }
      }
    }
  };

  // Format date helper
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBadgeColor = (score) => {
    if (score >= 80) return 'bg-green-100 text-green-800';
    if (score >= 60) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  // Mock Test Component (keeping existing functionality)
  const MockTestContent = () => {
    const [activeChart, setActiveChart] = useState('trend');
    const stats = getMockTestStats();
    const trendData = getTrendChartData(stats);
    const subjectData = getSubjectChartData(stats);

    return (
      <div className="space-y-6">
        {/* Add Mock Test Button */}
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-800">Mock Test Management</h2>
          <button
            onClick={() => setShowMockTestForm(true)}
            className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>Add Mock Test</span>
          </button>
        </div>

        {/* Mock Test Form */}
        {showMockTestForm && (
          <MockTestFormComponent
            initialFormData={formData}
            onFormSubmit={handleFormSubmit}
            onCancel={cancelForm}
            mockTestError={mockTestError}
            mockTestLoading={mockTestLoading}
            editingTest={editingTest}
          />
        )}

        {/* Statistics Dashboard */}
        {stats.total_tests > 0 && (
          <div className="bg-white p-6 rounded-lg shadow-md">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-800">Performance Analytics</h3>
              <div className="flex space-x-2">
                <button
                  onClick={() => setActiveChart('trend')}
                  className={`px-3 py-1 text-sm rounded ${
                    activeChart === 'trend'
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  Score Trend
                </button>
                <button
                  onClick={() => setActiveChart('subject')}
                  className={`px-3 py-1 text-sm rounded ${
                    activeChart === 'subject'
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  Subject Performance
                </button>
              </div>
            </div>

            {/* Stats Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-blue-50 p-4 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-600">{stats.total_tests}</div>
                <div className="text-sm text-gray-600">Total Tests</div>
              </div>
              <div className="bg-green-50 p-4 rounded-lg text-center">
                <div className="text-2xl font-bold text-green-600">{stats.average_score}%</div>
                <div className="text-sm text-gray-600">Avg Score</div>
              </div>
              <div className="bg-purple-50 p-4 rounded-lg text-center">
                <div className="text-2xl font-bold text-purple-600">{stats.average_accuracy}%</div>
                <div className="text-sm text-gray-600">Avg Accuracy</div>
              </div>
              <div className="bg-orange-50 p-4 rounded-lg text-center">
                <div className="text-2xl font-bold text-orange-600">{stats.subjects.length}</div>
                <div className="text-sm text-gray-600">Subjects</div>
              </div>
            </div>

            {/* Chart */}
            <div className="relative" style={{ height: '400px' }}>
              {activeChart === 'trend' && trendData && (
                <Line data={trendData} options={chartOptions} />
              )}
              {activeChart === 'subject' && subjectData && (
                <Bar data={subjectData} options={chartOptions} />
              )}
              {((activeChart === 'trend' && !trendData) || (activeChart === 'subject' && !subjectData)) && (
                <div className="flex items-center justify-center h-full text-gray-500">
                  <div className="text-center">
                    <div className="text-4xl mb-2">📈</div>
                    <p className="text-lg">No data available for this chart</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mock Test List */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Test History</h3>
          
          {mockTests.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-6xl mb-4">📝</div>
              <p className="text-lg mb-2">No mock tests recorded yet</p>
              <p className="text-sm">Add your first mock test to start tracking your progress!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {mockTests.map((test) => (
                <div key={test.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-4 mb-3">
                        <h4 className="text-lg font-semibold text-gray-800">{test.subject}</h4>
                        <span className="text-sm text-gray-500">{formatDate(test.date)}</span>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getScoreBadgeColor(test.score)}`}>
                          {test.score}%
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-3">
                        <div className="flex items-center">
                          <span className="text-sm text-gray-600 mr-2">Score:</span>
                          <span className={`font-semibold ${getScoreColor(test.score)}`}>{test.score}%</span>
                        </div>
                        <div className="flex items-center">
                          <span className="text-sm text-gray-600 mr-2">Accuracy:</span>
                          <span className={`font-semibold ${getScoreColor(test.accuracy)}`}>{test.accuracy}%</span>
                        </div>
                      </div>

                      {test.weak_areas && (
                        <div className="mb-3">
                          <span className="text-sm text-gray-600 block mb-1">Weak Areas:</span>
                          <p className="text-sm text-gray-700 bg-gray-50 p-2 rounded border-l-4 border-orange-400">
                            {test.weak_areas}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 ml-4">
                      <button
                        onClick={() => handleEdit(test)}
                        className="p-2 text-blue-500 hover:bg-blue-50 rounded"
                        title="Edit test"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(test.id)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded"
                        title="Delete test"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Updated renderTabContent (Productivity removed)
  const renderTabContent = () => {
    switch (activeTab) {
      case 'calendar':
        return <Calendar />;
      case 'todos':
        return <TodoList />;
      case 'progress':
        return <ProgressTracker />;
      case 'pomodoro':
        return <PomodoroTimer />;
      case 'revision':
        return <RevisionList />;
      case 'mocktest':
        return <MockTestContent />;
      default:
        return <Calendar />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-2 rounded-lg">
                <BookOpen className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Smart Study Planner</h1>
                <p className="text-sm text-gray-600">Organize your learning journey</p>
              </div>
            </div>
            {/* "New Feature" badges removed */}
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-1 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-blue-50 text-blue-700 border-b-2 border-blue-700'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${activeTab === tab.id ? tab.color : ''}`} />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Welcome message for Calendar feature */}
        {activeTab === 'calendar' && (
          <div className="bg-gradient-to-r from-purple-500 to-blue-600 text-white p-6 rounded-lg mb-6">
            <div className="flex items-center space-x-3">
              <CalendarDays className="h-8 w-8" />
              <div>
                <h2 className="text-xl font-semibold">Weekly Study Calendar</h2>
                <p className="text-purple-100 mt-1">
                  Plan your study sessions by Adding Schedules. Organize subjects by day and track your progress!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content */}
        <div className="transition-opacity duration-200">
          {renderTabContent()}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
            <div className="flex items-center space-x-2">
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-1 rounded">
                <BookOpen className="h-5 w-5 text-white" />
              </div>
              <span className="text-gray-700 font-medium">Smart Study Planner</span>
            </div>
            
            <div className="flex items-center space-x-6 text-sm text-gray-600">
              <span>© 2024 Smart Study Planner</span>
              <span>•</span>
              <span>Built with React & Tailwind CSS</span>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 text-sm text-gray-500">
                <span>Version 2.0</span>
                <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs">
                  Active
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
