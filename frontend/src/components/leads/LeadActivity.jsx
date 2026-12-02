
import { useEffect, useState } from 'react'
import { getLeadActivities } from '../../api/leadsService.js'
import './LeadActivity.css'

function getActivityDetails(type) {
  const details = {
    lead_created: {
      type: 'created',
      title: 'Lead created',
      icon: '+',
    },
    lead_updated: {
      type: 'updated',
      title: 'Lead updated',
      icon: '✎',
    },
    status_changed: {
      type: 'status',
      title: 'Status changed',
      icon: '↻',
    },
    callback_added: {
      type: 'followup',
      title: 'Callback added',
      icon: '✓',
    },
    transferred_to_closing: {
      type: 'status',
      title: 'Transferred to closing',
      icon: '↻',
    },
    closing_updated: {
      type: 'updated',
      title: 'Closing updated',
      icon: '✎',
    },
  }

  return details[type] || {
    type: 'updated',
    title: 'Activity',
    icon: '•',
  }
}

function getRelativeTime(date) {
  const activityDate = new Date(date)

  if (Number.isNaN(activityDate.getTime())) {
    return 'Date unavailable'
  }

  const difference = Math.max(
    0,
    Math.floor((new Date() - activityDate) / 1000)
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

function LeadActivity({ leadId }) {
  const [activities, setActivities] = useState([])
  const [visibleCount, setVisibleCount] = useState(3)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [nextPage, setNextPage] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function loadActivities() {
      if (!leadId) {
        setActivities([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')
      setActivities([])
      setVisibleCount(3)
      setNextPage(null)

      try {
        const response = await getLeadActivities(leadId, 1)

        if (cancelled) return

        const results = Array.isArray(response?.results)
          ? response.results
          : []

        setActivities(results)
        setNextPage(response?.next || null)
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.response?.data?.detail ||
            err?.response?.data?.message ||
            err?.message ||
            'Unable to load activities.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadActivities()

    return () => {
      cancelled = true
    }
  }, [leadId])

  const sortedActivities = [...activities].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  )

  const visibleActivities = sortedActivities.slice(0, visibleCount)

  async function handleLoadMore() {
    if (visibleCount < sortedActivities.length) {
      setVisibleCount((count) => count + 3)
      return
    }

    if (!nextPage || loadingMore) return

    setLoadingMore(true)
    setError('')

    try {
      const response = await getLeadActivities(
        leadId,
        getNextPageNumber(nextPage)
      )

      const newActivities = Array.isArray(response?.results)
        ? response.results
        : []

      setActivities((current) => {
        const existingIds = new Set(current.map((item) => item.id))
        return [
          ...current,
          ...newActivities.filter((item) => !existingIds.has(item.id)),
        ]
      })

      setNextPage(response?.next || null)
      setVisibleCount((count) => count + 3)
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Unable to load more activities.'
      )
    } finally {
      setLoadingMore(false)
    }
  }

  function getNextPageNumber(nextUrl) {
    try {
      const url = new URL(nextUrl, window.location.origin)
      return Number(url.searchParams.get('page')) || 2
    } catch {
      return 2
    }
  }

  return (
    <section className="lead-activity">
      <h3 className="lead-activity__heading">
        Activity Timeline
      </h3>

      {loading ? (
        <p>Loading activities...</p>
      ) : error && activities.length === 0 ? (
        <div className="lead-activity__empty">
          <p>Unable to load activities</p>
          <span>{error}</span>
        </div>
      ) : sortedActivities.length === 0 ? (
        <div className="lead-activity__empty">
          <p>No activities yet</p>
          <span>
            Activities related to this lead will appear here.
          </span>
        </div>
      ) : (
        <>
          <div className="lead-activity__list">
            {visibleActivities.map((activity) => {
              const details = getActivityDetails(activity.type)
              const date = activity.created_at

              return (
                <div className="lead-activity__item" key={activity.id}>
                  <div
                    className={`lead-activity__icon lead-activity__icon--${details.type}`}
                  >
                    {details.icon}
                  </div>

                  <div className="lead-activity__content">
                    <h4>{details.title}</h4>

                    <p>{activity.message}</p>

                    <time
                      dateTime={date}
                      title={
                        date
                          ? new Date(date).toLocaleString()
                          : ''
                      }
                    >
                      {getRelativeTime(date)}
                    </time>
                  </div>
                </div>
              )
            })}
          </div>

          {(visibleCount < sortedActivities.length || nextPage) && (
            <button
              className="lead-activity__load-more"
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
            >
              {loadingMore ? 'Loading...' : 'Load more'}
            </button>
          )}

          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  )
}

export default LeadActivity
