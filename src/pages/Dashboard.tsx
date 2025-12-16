import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Briefcase, Wand2, TrendingUp, Clock, CheckCircle } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useCurrentProfile } from '../context/AppContext';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
  href: string;
}

function StatCard({ title, value, icon: Icon, color, href }: StatCardProps) {
  return (
    <Link
      to={href}
      className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 hover:shadow-lg transition-shadow"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${color}`}>
          <Icon className="h-6 w-6 text-white" />
        </div>
      </div>
    </Link>
  );
}

export function Dashboard() {
  const { currentProfile } = useCurrentProfile();
  const [recentActivity, setRecentActivity] = useState<Array<{
    type: string;
    title: string;
    date: Date;
  }>>([]);

  // Calculate profile completion percentage
  const profileCompletion = (() => {
    if (!currentProfile) return 0;
    let score = 0;
    const checks = [
      currentProfile.contact.name,
      currentProfile.contact.email,
      currentProfile.contact.phone,
      currentProfile.contact.location,
      currentProfile.skills.length > 0,
      currentProfile.experience.length > 0,
      currentProfile.education.length > 0,
    ];
    checks.forEach(check => { if (check) score++; });
    return Math.round((score / checks.length) * 100);
  })();

  // Live queries for counts
  const resumeCount = useLiveQuery(() => db.resumes.count(), []) ?? 0;
  const jobCount = useLiveQuery(() => db.jobDescriptions.count(), []) ?? 0;
  const tailoredCount = useLiveQuery(
    async () => {
      const resumes = await db.resumes.toArray();
      return resumes.filter(r => r.isTailored).length;
    },
    []
  ) ?? 0;

  // Get recent resumes and jobs for activity feed
  const recentResumes = useLiveQuery(
    () => db.resumes.orderBy('updatedAt').reverse().limit(3).toArray(),
    []
  );
  const recentJobs = useLiveQuery(
    () => db.jobDescriptions.orderBy('addedAt').reverse().limit(3).toArray(),
    []
  );

  useEffect(() => {
    const activities: Array<{ type: string; title: string; date: Date }> = [];
    
    recentResumes?.forEach((resume) => {
      activities.push({
        type: 'resume',
        title: resume.name,
        date: new Date(resume.updatedAt),
      });
    });

    recentJobs?.forEach((job) => {
      activities.push({
        type: 'job',
        title: job.jobTitle,
        date: new Date(job.addedAt),
      });
    });

    // Sort by date and take top 5
    activities.sort((a, b) => b.date.getTime() - a.date.getTime());
    setRecentActivity(activities.slice(0, 5));
  }, [recentResumes, recentJobs]);

  return (
    <div className="space-y-6">
      {/* Welcome section */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl p-6 text-white">
        <h2 className="text-2xl font-bold">
          Welcome{currentProfile?.contact.name ? `, ${currentProfile.contact.name}` : ''}!
        </h2>
        <p className="mt-2 text-primary-100">
          {currentProfile
            ? 'Your resume dashboard is ready. Start tailoring your resume for your dream job.'
            : 'Get started by setting up your master profile to begin creating tailored resumes.'}
        </p>
        {!currentProfile && (
          <Link
            to="/profile"
            className="inline-flex items-center mt-4 px-4 py-2 bg-white text-primary-700 rounded-lg font-medium hover:bg-primary-50 transition-colors"
          >
            Set Up Profile
          </Link>
        )}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Resumes"
          value={resumeCount}
          icon={FileText}
          color="bg-blue-500"
          href="/resumes"
        />
        <StatCard
          title="Job Descriptions"
          value={jobCount}
          icon={Briefcase}
          color="bg-purple-500"
          href="/jobs"
        />
        <StatCard
          title="Tailored Resumes"
          value={tailoredCount}
          icon={Wand2}
          color="bg-green-500"
          href="/resumes"
        />
        <StatCard
          title="Profile Complete"
          value={`${profileCompletion}%`}
          icon={TrendingUp}
          color="bg-orange-500"
          href="/profile"
        />
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick actions */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              to="/tailor"
              className="flex items-center gap-4 p-4 bg-primary-50 dark:bg-primary-900/30 rounded-lg hover:bg-primary-100 dark:hover:bg-primary-900/50 transition-colors"
            >
              <div className="p-2 bg-primary-600 rounded-lg">
                <Wand2 className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Tailor Resume</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">One-click optimization</p>
              </div>
            </Link>
            <Link
              to="/jobs"
              className="flex items-center gap-4 p-4 bg-purple-50 dark:bg-purple-900/30 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors"
            >
              <div className="p-2 bg-purple-600 rounded-lg">
                <Briefcase className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Add Job Description</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Import a new JD</p>
              </div>
            </Link>
            <Link
              to="/resumes"
              className="flex items-center gap-4 p-4 bg-blue-50 dark:bg-blue-900/30 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
            >
              <div className="p-2 bg-blue-600 rounded-lg">
                <FileText className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Create Resume</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Start from scratch</p>
              </div>
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-4 p-4 bg-green-50 dark:bg-green-900/30 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/50 transition-colors"
            >
              <div className="p-2 bg-green-600 rounded-lg">
                <CheckCircle className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Update Profile</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Manage your data</p>
              </div>
            </Link>
          </div>
        </div>

        {/* Recent activity */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Activity</h3>
          {recentActivity.length > 0 ? (
            <div className="space-y-4">
              {recentActivity.map((activity, index) => (
                <div key={index} className="flex items-start gap-3">
                  <div className={`p-1.5 rounded-lg ${
                    activity.type === 'resume' ? 'bg-blue-100 dark:bg-blue-900/50' : 'bg-purple-100 dark:bg-purple-900/50'
                  }`}>
                    {activity.type === 'resume' ? (
                      <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    ) : (
                      <Briefcase className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {activity.title}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(activity.date)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">No recent activity</p>
          )}
        </div>
      </div>

      {/* Getting started guide (shown when no profile) */}
      {!currentProfile && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Getting Started</h3>
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-primary-100 dark:bg-primary-900/50 rounded-full flex items-center justify-center text-primary-700 dark:text-primary-300 font-semibold">
                1
              </div>
              <div>
                <h4 className="font-medium text-gray-900 dark:text-white">Set up your Master Profile</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Upload your base resume or manually enter your experience, skills, and education.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-primary-100 dark:bg-primary-900/50 rounded-full flex items-center justify-center text-primary-700 dark:text-primary-300 font-semibold">
                2
              </div>
              <div>
                <h4 className="font-medium text-gray-900 dark:text-white">Add Job Descriptions</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Import job descriptions you're interested in. The system will analyze requirements.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-primary-100 dark:bg-primary-900/50 rounded-full flex items-center justify-center text-primary-700 dark:text-primary-300 font-semibold">
                3
              </div>
              <div>
                <h4 className="font-medium text-gray-900 dark:text-white">Tailor Your Resume</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  One-click tailoring to match your resume with specific job requirements.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
