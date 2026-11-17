import './LeadTags.css'

function LeadTags({ tags }) {
  if (tags.length === 0) {
    return <p className="lead-tags-empty">No tags</p>
  }

  return (
    <div className="lead-tags">
      {tags.map((tag) => (
        <span key={tag} className="lead-tags-chip">
          {tag}
        </span>
      ))}
    </div>
  )
}

export default LeadTags