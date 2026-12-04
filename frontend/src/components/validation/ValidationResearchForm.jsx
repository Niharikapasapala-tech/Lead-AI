
import './ValidationResearchForm.css'

function ValidationResearchForm({ values = {}, onChange }) {
  const handleChange = (event) => {
    const { name, value } = event.target

    onChange?.({
      ...values,
      [name]: value,
    })
  }

  return (
    <section className="validation-research-form">
      <h2>Lead Research Information</h2>

      <p>
        Enter the professional and company details
        collected during lead research.
      </p>

      <div className="validation-form-group">
        <label htmlFor="linkedin_url">
          LinkedIn / Profile URL
        </label>
        <input
          id="linkedin_url"
          name="linkedin_url"
          type="url"
          placeholder="Enter LinkedIn profile URL"
          value={values.linkedin_url || ''}
          onChange={handleChange}
        />
      </div>

      <div className="validation-form-group">
        <label htmlFor="company_website">
          Company Website
        </label>
        <input
          id="company_website"
          name="company_website"
          type="url"
          placeholder="Enter company website"
          value={values.company_website || ''}
          onChange={handleChange}
        />
      </div>

      <div className="validation-form-group">
        <label htmlFor="job_title">
          Job Title
        </label>
        <input
          id="job_title"
          name="job_title"
          type="text"
          placeholder="Enter job title"
          value={values.job_title || ''}
          onChange={handleChange}
        />
      </div> 

      <div className="validation-form-group">
        <label htmlFor="industry">
          Industry
        </label>
        <input
          id="industry"
          name="industry"
          type="text"
          placeholder="Enter industry"
          value={values.industry || ''}
          onChange={handleChange}
        />
      </div>
    </section>
  )
}

export default ValidationResearchForm
