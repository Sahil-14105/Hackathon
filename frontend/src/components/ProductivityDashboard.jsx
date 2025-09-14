import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  Calendar, 
  Target, 
  Award, 
  Clock, 
  CheckCircle, 
  BarChart3, 
  Flame,
  Trophy,
  Zap,
  BookOpen,
  Users,
  RefreshCw,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  Minus
} from 'lucide-react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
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
  ArcElement,
  Filler
} from 'chart.js';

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
  ArcElement,
  Filler
);

// Fixed productivityAPI with correct endpoints
const productivityAPI = {
  getDashboard: async () => {
    const response = await fetch('http://localhost:8000/api/productivity/productivity/dashboard/', {
      headers: { 'Content-Type': 'application/json' }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    return await response.json();
  },
  
  getStats: async () => {
    const response = await fetch('http://localhost:8000/api/productivity/productivity/stats/', {
      headers: { 'Content-Type': 'application/json' }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    return await response.json();
  },
  
  getRecentAchievements: async (days = 7) => {
    const response = await fetch(`http://localhost:8000/api/productivity/achievements/recent/?days=${days}`, {
      headers: { 'Content-Type': 'application/json' }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    return await response.json();
  },
  
  syncFromExistingData: async (days = 30) => {
    const response = await fetch('http://localhost:8000/api/productivity/productivity/sync_from_existing_data/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days })
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    return await response.json();
  }
};

const ProductivityDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [statsData, setStatsData] = useState(null);
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [syncLoading, setSyncLoading] = useState(false);

  // Load dashboard data
  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [dashboard, stats, recentAchievements] = await Promise.all([
        productivityAPI.getDashboard(),
        productivityAPI.getStats(),
        productivityAPI.getRecentAchievements(7)
      ]);
      
      setDashboardData(dashboard);
      setStatsData(stats);
      setAchievements(recentAchievements?.achievements || []);
      
    } catch (err) {
      console.error('Error loading productivity data:', err);
      setError(err.message || 'Failed to load productivity data');
    } finally {
      setLoading(false);
    }
  };

  // Sync existing data
  const handleSyncData = async () => {
    try {
      setSyncLoading(true);
      await productivityAPI.syncFromExistingData(30);
      await loadDashboardData(); // Reload data after sync
    } catch (err) {
      console.error('Error syncing data:', err);
      setError(err.message || 'Failed to sync data');
    } finally {
      setSyncLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Achievement badge mapping
  const getAchievementIcon = (type) => {
    const iconMap = {
      'streak_3': <Flame className="h-5 w-5 text-orange-500" />,
      'streak_7': <Zap className="h-5 w-5 text-yellow-500" />,
      'streak_30': <Trophy className="h-5 w-5 text-purple-500" />,
      'streak_100': <Award className="h-5 w-5 text-amber-500" />,
      'perfect_week': <Target className="h-5 w-5 text-blue-500" />,
      'study_marathon': <BookOpen className="h-5 w-5 text-green-500" />,
      'task_master': <CheckCircle className="h-5 w-5 text-indigo-500" />,
      'consistent_learner': <BarChart3 className="h-5 w-5 text-teal-500" />,
      'high_performer': <TrendingUp className="h-5 w-5 text-red-500" />,
    };
    return iconMap[type] || <Award className="h-5 w-5 text-gray-500" />;
  };

  // Score color helper
  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    if (score >= 40) return 'text-orange-600';
    return 'text-red-600';
  };

  const getScoreBgColor = (score) => {
    if (score >= 80) return 'bg-green-100 border-green-300';
    if (score >= 60) return 'bg-yellow-100 border-yellow-300';
    if (score >= 40) return 'bg-orange-100 border-orange-300';
    return 'bg-red-100 border-red-300';
  };

  // Trend indicator
  const getTrendIcon = (trend) => {
    switch (trend) {
      case 'up': return <ArrowUp className="h-4 w-4 text-green-600" />;
      case 'down': return <ArrowDown className="h-4 w-4 text-red-600" />;
      default: return <Minus className="h-4 w-4 text-gray-600" />;
    }
  };

  // Chart configurations
  const getScoreTrendChart = () => {
    if (!statsData?.daily_scores) return null;
    
    const last7Days = statsData.daily_scores.slice(-7);
    return {
      labels: last7Days.map(day => 
        new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })
      ),
      datasets: [{
        label: 'Daily Score',
        data: last7Days.map(day => day.score),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: 'rgb(59, 130, 246)',
      }]
    };
  };

  const getScoreBreakdownChart = () => {
    if (!dashboardData) return null;
    
    // This would need to be calculated from individual scores
    // For now, using dummy data - you can update based on your needs
    return {
      labels: ['Study Time', 'Tasks', 'Performance'],
      datasets: [{
        data: [40, 35, 25], // These should come from actual score breakdown
        backgroundColor: [
          'rgba(59, 130, 246, 0.8)',
          'rgba(16, 185, 129, 0.8)',
          'rgba(245, 158, 11, 0.8)'
        ],
        borderColor: [
          'rgb(59, 130, 246)',
          'rgb(16, 185, 129)',
          'rgb(245, 158, 11)'
        ],
        borderWidth: 2,
      }]
    };
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
      }
    }
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
      },
    },
    cutout: '60%',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-500 mx-auto mb-4" />
          <p className="text-gray-600">Loading productivity data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center space-x-3">
          <AlertCircle className="h-6 w-6 text-red-500" />
          <div>
            <h3 className="text-lg font-medium text-red-800">Error Loading Data</h3>
            <p className="text-red-600 mt-1">{error}</p>
            <div className="mt-4 space-x-3">
              <button
                onClick={loadDashboardData}
                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
              >
                Retry
              </button>
              <button
                onClick={handleSyncData}
                disabled={syncLoading}
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
              >
                {syncLoading ? 'Syncing...' : 'Sync Data'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Productivity Dashboard</h1>
          <p className="text-gray-600 mt-1">Track your study progress and achievements</p>
        </div>
        
        <div className="flex space-x-3">
          <button
            onClick={handleSyncData}
            disabled={syncLoading}
            className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncLoading ? 'animate-spin' : ''}`} />
            <span>{syncLoading ? 'Syncing...' : 'Sync Data'}</span>
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Today's Score */}
        <div className={`p-6 rounded-lg border-2 ${getScoreBgColor(dashboardData?.today_score || 0)}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Today's Score</p>
              <p className={`text-3xl font-bold ${getScoreColor(dashboardData?.today_score || 0)}`}>
                {Math.round(dashboardData?.today_score || 0)}%
              </p>
              {dashboardData?.is_productive_today ? (
                <span className="text-sm text-green-600 font-medium">Productive Day!</span>
              ) : (
                <span className="text-sm text-gray-600">Keep going!</span>
              )}
            </div>
            <Target className={`h-8 w-8 ${getScoreColor(dashboardData?.today_score || 0)}`} />
          </div>
        </div>

        {/* Current Streak */}
        <div className="bg-orange-50 border-2 border-orange-200 p-6 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Current Streak</p>
              <p className="text-3xl font-bold text-orange-600">
                {dashboardData?.current_streak || 0}
              </p>
              <p className="text-sm text-gray-600">days</p>
            </div>
            <Flame className="h-8 w-8 text-orange-500" />
          </div>
        </div>

        {/* Week Average */}
        <div className="bg-blue-50 border-2 border-blue-200 p-6 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Week Average</p>
              <p className="text-3xl font-bold text-blue-600">
                {Math.round(dashboardData?.week_average || 0)}%
              </p>
              <div className="flex items-center mt-1">
                {getTrendIcon(statsData?.score_trend)}
                <span className="text-sm text-gray-600 ml-1">
                  vs last week
                </span>
              </div>
            </div>
            <Calendar className="h-8 w-8 text-blue-500" />
          </div>
        </div>

        {/* Days Tracked */}
        <div className="bg-purple-50 border-2 border-purple-200 p-6 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Days Tracked</p>
              <p className="text-3xl font-bold text-purple-600">
                {dashboardData?.days_tracked || 0}
              </p>
              <p className="text-sm text-gray-600">total</p>
            </div>
            <BarChart3 className="h-8 w-8 text-purple-500" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {[
              { id: 'overview', name: 'Overview', icon: BarChart3 },
              { id: 'achievements', name: 'Achievements', icon: Trophy },
              { id: 'statistics', name: 'Statistics', icon: TrendingUp },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Score Trend */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">7-Day Score Trend</h3>
                  <div style={{ height: '200px' }}>
                    {getScoreTrendChart() ? (
                      <Line data={getScoreTrendChart()} options={chartOptions} />
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-500">
                        <div className="text-center">
                          <BarChart3 className="h-8 w-8 mx-auto mb-2" />
                          <p>No data available</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Score Breakdown */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Score Breakdown</h3>
                  <div style={{ height: '200px' }}>
                    <Doughnut data={getScoreBreakdownChart()} options={doughnutOptions} />
                  </div>
                </div>
              </div>

              {/* Recent Performance */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Performance</h3>
                {statsData?.daily_scores?.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
                    {statsData.daily_scores.slice(-7).map((day, index) => (
                      <div key={index} className="text-center">
                        <div className="text-xs text-gray-600 mb-1">
                          {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
                        </div>
                        <div className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center text-sm font-bold ${
                          day.is_productive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {Math.round(day.score)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-4">No recent data available</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'achievements' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-medium text-gray-900">Recent Achievements</h3>
                <span className="text-sm text-gray-600">
                  {achievements.length} achievement{achievements.length !== 1 ? 's' : ''} this week
                </span>
              </div>

              {achievements.length > 0 ? (
                <div className="grid gap-4">
                  {achievements.map((achievement, index) => (
                    <div key={index} className="flex items-center space-x-4 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200">
                      <div className="flex-shrink-0">
                        {getAchievementIcon(achievement.achievement_type)}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900">
                          {achievement.title}
                        </h4>
                        <p className="text-sm text-gray-600">
                          {achievement.details || 'Achievement unlocked!'}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(achievement.earned_date).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-2xl">
                        {achievement.badge_emoji}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Trophy className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-lg mb-2">No achievements yet</p>
                  <p className="text-sm">Keep studying to unlock your first achievement!</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'statistics' && (
            <div className="space-y-6">
              {/* Summary Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <Clock className="h-8 w-8 text-blue-600" />
                    <div>
                      <p className="text-sm text-gray-600">Total Study Hours</p>
                      <p className="text-2xl font-bold text-blue-600">
                        {Math.round(statsData?.total_study_hours || 0)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <CheckCircle className="h-8 w-8 text-green-600" />
                    <div>
                      <p className="text-sm text-gray-600">Tasks Completed</p>
                      <p className="text-2xl font-bold text-green-600">
                        {statsData?.total_tasks_completed || 0}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-purple-50 p-4 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <Users className="h-8 w-8 text-purple-600" />
                    <div>
                      <p className="text-sm text-gray-600">Mock Tests</p>
                      <p className="text-2xl font-bold text-purple-600">
                        {statsData?.total_mock_tests || 0}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Monthly Progress */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-lg font-medium text-gray-900 mb-4">This Month</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-blue-600">
                      {Math.round(statsData?.month_average || 0)}%
                    </p>
                    <p className="text-sm text-gray-600">Average Score</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-green-600">
                      {statsData?.productive_days_this_month || 0}
                    </p>
                    <p className="text-sm text-gray-600">Productive Days</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-purple-600">
                      {statsData?.longest_streak || 0}
                    </p>
                    <p className="text-sm text-gray-600">Longest Streak</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-orange-600">
                      {statsData?.total_achievements || 0}
                    </p>
                    <p className="text-sm text-gray-600">Total Achievements</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductivityDashboard;