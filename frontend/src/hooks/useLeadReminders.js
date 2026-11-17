import { useEffect } from 'react'
import { getLeads } from '../data/leadStore.js'

const NOTIFIED_KEY = 'lead-pilot-notified-followups-v1'

// Browser-side scheduler: checks due follow-ups every minute while the app is open.
// A server cron job will be required for reliable execution while the browser is closed.
export function useLeadReminders() {
  useEffect(() => {
    const checkDueFollowUps = () => {
      const now = Date.now()
      let notified = {}
      try { notified = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}') } catch { notified = {} }

      getLeads().forEach((lead) => {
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
        window.dispatchEvent(new CustomEvent('lead-followup-due', { detail: { lead, message } }))
      })
    }

    checkDueFollowUps()
    const timer = window.setInterval(checkDueFollowUps, 60 * 1000)
    return () => window.clearInterval(timer)
  }, [])
}
