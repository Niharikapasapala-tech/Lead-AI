import LeadStatusChange from './LeadStatusChange'

export default function LeadDetails({ lead, onClose, onEdit, onStatusChanged }) {
  if (!lead) return null
  const field = (label, value) => <div><dt>{label}</dt><dd>{value || 'Not provided'}</dd></div>
  return (
    <div className="lead-dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="lead-dialog" role="dialog" aria-modal="true" aria-labelledby="lead-detail-title">
        <header className="lead-dialog-header"><div><span className="leads-kicker">{lead.id}</span><h2 id="lead-detail-title">{lead.name}</h2></div><button className="lead-close" type="button" onClick={onClose} aria-label="Close">×</button></header>
        <LeadStatusChange lead={lead} onStatusChanged={onStatusChanged} />
        <dl className="lead-detail-grid">{field('Email', lead.email)}{field('Phone', lead.phone)}{field('Company', lead.company)}{field('Status', lead.status)}{field('Source', lead.source)}{field('Follow-up', lead.followUpAt ? new Date(lead.followUpAt).toLocaleString() : 'Not scheduled')}<div className="lead-detail-wide">{field('Notes', lead.notes)}</div></dl>
        <footer className="lead-dialog-actions"><button className="btn btn-ghost" type="button" onClick={onClose}>Close</button><button className="btn btn-primary" type="button" onClick={() => onEdit(lead)}>Edit lead</button></footer>
      </section>
    </div>
  )
}
