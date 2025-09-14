import React, { useState, useEffect, useMemo } from 'react';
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
import { mockTestAPI } from '../services/api';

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

const MockTestChart = ({ refreshTrigger }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeChart, setActiveChart] = useState('trend');

  useEffect(() => {
    fetchStats();
  }, [refreshTrigger]);

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('Fetching mock test stats...');
      
      const data = await mockTestAPI.getStats();
      console.log('Stats data received:', data);
      
      setStats(data);
    } catch (err) {
      console.error('Error fetching mock test stats:', err);
      setError(err.message || 'Failed to fetch statistics');
      setStats(null);
    } finally {
      setLoading(false);
    }
  };

  const getTrendChartData = useMemo(() => {
    if (!stats || !stats.score_trend || !Array.isArray(stats.score_trend) || stats.score_trend.length === 0) {
      return null;
    }

    const trendData = [...stats.score_trend].reverse(); // Show chronological order

    return {
      labels: trendData.map((item, index) => {
        try {
          return new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        } catch (e) {
          console.error('Date parsing error:', e);
          return item.date || `Test ${index + 1}`;
        }
      }),
      datasets: [
        {
          label: 'Score (%)',
          data: trendData.map(item => item.score || 0),
          borderColor: 'rgb(59, 130, 246)',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          borderWidth: 2,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: 'rgb(59, 130, 246)',
          pointBorderColor: 'rgb(59, 130, 246)',
          pointHoverBackgroundColor: 'rgb(29, 78, 216)',
          pointHoverBorderColor: 'rgb(29, 78, 216)',
          pointRadius: 5,
          pointHoverRadius: 7,
        }
      ]
    };
  }, [stats]);

  const getSubjectChartData = useMemo(() => {
    if (!stats || !stats.subject_performance || !Array.isArray(stats.subject_performance) || stats.subject_performance.length === 0) {
      return null;
    }

    return {
      labels: stats.subject_performance.map(item => item.subject || 'Unknown'),
      datasets: [
        {
          label: 'Average Score (%)',
          data: stats.subject_performance.map(item => item.average_score || 0),
          backgroundColor: 'rgba(59, 130, 246, 0.6)',
          borderColor: 'rgba(59, 130, 246, 1)',
          borderWidth: 1,
        },
        {
          label: 'Average Accuracy (%)',
          data: stats.subject_performance.map(item => item.average_accuracy || 0),
          backgroundColor: 'rgba(16, 185, 129, 0.6)',
          borderColor: 'rgba(16, 185, 129, 1)',
          borderWidth: 1,
        }
      ]
    };
  }, [stats]);

  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
      },
      tooltip: {
        mode: 'index',
        intersect: false,
        callbacks: {
          afterLabel: function(context) {
            if (activeChart === 'trend' && stats && stats.score_trend) {
              const dataIndex = context.dataIndex;
              const trendData = [...stats.score_trend].reverse();
              const item = trendData[dataIndex];
              return item ? `Subject: ${item.subject}` : '';
            } else if (activeChart === 'subject' && stats && stats.subject_performance) {
              const dataIndex = context.dataIndex;
              const item = stats.subject_performance[dataIndex];
              return item ? `Total Tests: ${item.test_count}` : '';
            }
            return '';
          }
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        title: {
          display: true,
          text: activeChart === 'trend' ? 'Score (%)' : 'Percentage'
        },
        ticks: {
          callback: function(value) {
            return value + '%';
          }
        }
      },
      x: {
        title: {
          display: true,
          text: activeChart === 'trend' ? 'Date' : 'Subjects'
        }
      }
    }
  }), [activeChart, stats]);

  if (loading) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <div className="flex justify-center items-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <span className="ml-2 text-gray-600">Loading statistics...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <div className="text-center py-8">
          <div className="text-red-600 mb-4">Error: {error}</div>
          <button 
            onClick={fetchStats}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!stats || stats.total_tests === 0) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <div className="text-center py-8 text-gray-500">
          <div className="text-6xl mb-4">📊</div>
          <p className="text-lg mb-2">No data to display</p>
          <p className="text-sm">Add some mock tests to see charts and statistics!</p>
        </div>
      </div>
    );
  }

  const trendData = getTrendChartData;
  const subjectData = getSubjectChartData;

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <h2 className="text-2xl font-bold text-gray-800">Performance Analytics</h2>
        
        <div className="flex space-x-2">
          <button
            onClick={() => setActiveChart('trend')}
            className={`px-3 py-1 text-sm rounded transition-colors ${
              activeChart === 'trend'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Score Trend
          </button>
          <button
            onClick={() => setActiveChart('subject')}
            className={`px-3 py-1 text-sm rounded transition-colors ${
              activeChart === 'subject'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Subject Performance
          </button>
        </div>
      </div>

      {/* Statistics Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-blue-50 p-4 rounded-lg text-center">
          <div className="text-2xl font-bold text-blue-600">{stats.total_tests || 0}</div>
          <div className="text-sm text-gray-600">Total Tests</div>
        </div>
        <div className="bg-green-50 p-4 rounded-lg text-center">
          <div className="text-2xl font-bold text-green-600">{stats.average_score || 0}%</div>
          <div className="text-sm text-gray-600">Avg Score</div>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg text-center">
          <div className="text-2xl font-bold text-purple-600">{stats.average_accuracy || 0}%</div>
          <div className="text-sm text-gray-600">Avg Accuracy</div>
        </div>
        <div className="bg-orange-50 p-4 rounded-lg text-center">
          <div className="text-2xl font-bold text-orange-600">{stats.subjects ? stats.subjects.length : 0}</div>
          <div className="text-sm text-gray-600">Subjects</div>
        </div>
      </div>

      {/* Chart Container */}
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
              <p className="text-sm text-gray-400 mt-1">
                {activeChart === 'trend' 
                  ? 'Add more mock tests to see the trend' 
                  : 'Subject performance will appear here'
                }
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Chart Information */}
      <div className="mt-4 text-sm text-gray-600 text-center">
        {activeChart === 'trend' && trendData && (
          <p>Showing score progression for the last {trendData.labels.length} tests</p>
        )}
        {activeChart === 'subject' && subjectData && (
          <p>Comparing performance across {subjectData.labels.length} subjects</p>
        )}
      </div>
    </div>
  );
};

export default MockTestChart;