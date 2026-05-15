import React, { useState, useEffect } from 'react';
import api from '../../services/api';

interface Metrics {
  activeUsers: number;
  messagesPerMinute: number;
  errorRate: number;
}

const DashboardMetrics: React.FC = () => {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMetrics = async () => {
    try {
      const res = await api.get('/api/admin/dashboard');
      setMetrics(res.data);
      setError('');
    } catch {
      setError('Failed to load metrics');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000);
    return () => clearInterval(interval);
  }, []);

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm"
      >
        {error}
      </div>
    );
  }

  const cards = [
    {
      label: 'Active Users',
      value: metrics?.activeUsers?.toLocaleString() ?? '—',
      icon: '👥',
      color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    },
    {
      label: 'Messages / min',
      value: metrics?.messagesPerMinute?.toFixed(1) ?? '—',
      icon: '💬',
      color: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    },
    {
      label: 'Error Rate',
      value: metrics?.errorRate !== undefined ? `${(metrics.errorRate * 100).toFixed(2)}%` : '—',
      icon: '⚠️',
      color: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5"
        >
          <div className={`inline-flex items-center justify-center h-10 w-10 rounded-lg text-xl mb-3 ${card.color}`}>
            {card.icon}
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{card.value}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{card.label}</p>
        </div>
      ))}
    </div>
  );
};

export default DashboardMetrics;
