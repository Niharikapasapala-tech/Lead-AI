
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
]

function LeadActivity() {
  return (
    <section className="lead-activity">
      <h3 className="lead-activity__heading">Activity Timeline</h3>

      <div className="lead-activity__list">
        {sampleActivities.map((activity) => (
          <div className="lead-activity__item" key={activity.id}>
            <div className={`lead-activity__icon lead-activity__icon--${activity.type}`}>
              {activity.type === 'created' ? '+' : activity.type === 'status' ? '↻' : '✎'}
            </div>

            <div className="lead-activity__content">
              <h4>{activity.title}</h4>
              <p>{activity.message}</p>
              <time dateTime={activity.date}>
                {new Date(activity.date).toLocaleString()}
              </time>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default LeadActivity
