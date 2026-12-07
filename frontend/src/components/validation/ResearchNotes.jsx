
import './ResearchNotes.css'

function ResearchNotes({ value = '', onChange }) {
  return (
    <section className="research-notes">
      <h2>Research Notes</h2>

      <p>
        Record the findings and observations collected
        during lead research.
      </p>

      <div className="research-notes-group">
        <label htmlFor="research_summary">
          Research Summary
        </label>

        <textarea
          id="research_summary"
          name="research_summary"
          rows="4"
          placeholder="Write a short summary of your research..."
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
        />
      </div>

      <div className="research-notes-info">
        <span>Include important findings and observations.</span>
      </div>
    </section>
  )
}

export default ResearchNotes
 