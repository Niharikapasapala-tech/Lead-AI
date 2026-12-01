
import { useState } from 'react'
import './LeadActivity.css'

const sampleActivities = [
  {
    id: 1,
    type: 'created',
    title: 'Lead created',
    message: 'New lead was added to the system.',
    date: '2026-11-30T09:30:00',
  },
  {
    id: 2,
    type: 'status',
    title: 'Status changed',
    message: 'Lead status changed from Cold to Warm.',
    date: '2026-11-30T10:15:00',
  },
  {
    id: 3,
    type: 'updated',
    title: 'Lead updated',
    message: 'Lead contact details were updated.',
    date: '2026-11-30T11:00:00',
  },
  {
    id: 4,
    type: 'status',
    title: 'Status changed',
    message: 'Lead status changed from Warm to Hot.',
    date: '2026-11-30T12:00:00',
  },
  {
    id: 5,
    type: 'updated',
    title: 'Lead updated',
    message: 'Lead company information was updated.',
    date: '2026-11-30T13:00:00',
  },
  {
    id: 6,
    type: 'followup',
    title: 'Follow-up added',
    message: 'A new follow-up activity was added.',
    date: '2026-11-30T14:00:00',
  },
]

function getRelativeTime(date) {
  const now = new Date()
  const activityDate = new Date(date)

  const difference = Math.max(
    0,
    Math.floor((now - activityDate) / 1000)
  )

  if (difference < 60) return 'Just now'

  const minutes = Math.floor(difference / 60)

  if (minutes < 60) {
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`
  }

  const hours = Math.floor(minutes / 60)

  if (hours < 24) {
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  }

  const days = Math.floor(hours / 24)

  if (days === 1) return 'Yesterday'

  return `${days} days ago`
}

function LeadActivity({ activities = sampleActivities } = {}) {
  const [visibleCount, setVisibleCount] = useState(3)

  const sortedActivities = [...activities].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  )

  const visibleActivities = sortedActivities.slice(0, visibleCount)

  function handleLoadMore() {
    setVisibleCount((previousCount) => previousCount + 3)
  }

  return (
    <section className="lead-activity">
      <h3 className="lead-activity__heading">
        Activity Timeline
      </h3>

      {sortedActivities.length === 0 ? (
        <div className="lead-activity__empty">
          <p>No activities yet</p>
          <span>
            Activities related to this lead will appear here.
          </span>
        </div>
      ) : (
        <>
          <div className="lead-activity__list">
            {visibleActivities.map((activity) => (
              <div className="lead-activity__item" key={activity.id}>
                <div
                  className={`lead-activity__icon lead-activity__icon--${activity.type}`}
                >
                  {activity.type === 'created'
                    ? '+'
                    : activity.type === 'status'
                      ? '↻'
                      : activity.type === 'followup'
                        ? '✓'
                        : '✎'}
                </div>

                <div className="lead-activity__content">
                  <h4>{activity.title}</h4>

                  <p>{activity.message}</p>

                  <time
                    dateTime={activity.date}
                    title={new Date(activity.date).toLocaleString()}
                  >
                    {getRelativeTime(activity.date)}
                  </time>
                </div>
              </div>
            ))}
          </div>

          {visibleCount < sortedActivities.length && (
            <button
              className="lead-activity__load-more"
              type="button"
              onClick={handleLoadMore}
            >
              Load more
            </button>
          )}
        </>
      )}
    </section>
  )
}

export default LeadActivity
