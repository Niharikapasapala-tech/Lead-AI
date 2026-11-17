
import { useEffect } from 'react'
import { listLeads } from '../api/leadsService.js'

const NOTIFIED_KEY = 'lead-pilot-notified-followups-v1'

// Checks due follow-ups every minute while the app is open.
export function useLeadReminders() {
  useEffect(() => {
    let active = true

    const checkDueFollowUps = async () => {
      try {
        const now = Date.now()
        let notified = {}

        try {
          notified = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}')
        } catch {
          notified = {}
        }

        const result = await listLeads({ page: 1, pageSize: 10000 })

        if (!active) return

        result.items.forEach((lead) => {
          if (!lead.followUpAt || lead.followUpDone) return

          const dueTime = new Date(lead.followUpAt).getTime()
          if (!Number.isFinite(dueTime) || dueTime > now) return

          const key = `${lead.id}:${lead.followUpAt}`
          if (notified[key]) return

          const message = `Follow up with ${lead.name}${lead.company ? ` at ${lead.company}` : ''}.`

          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Lead follow-up due', { body: message })
          }

          notified[key] = true
          localStorage.setItem(NOTIFIED_KEY, JSON.stringify(notified))

          window.dispatchEvent(
            new CustomEvent('lead-followup-due', {
              detail: { lead, message },
            })
          )
        })
      } catch (error) {
        console.error('Unable to check lead reminders:', error)
      }
    }

    checkDueFollowUps()

    const timer = window.setInterval(checkDueFollowUps, 60 * 1000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])
}
