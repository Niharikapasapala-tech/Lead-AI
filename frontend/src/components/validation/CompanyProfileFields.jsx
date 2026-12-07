
import "./CompanyProfileFields.css";

function CompanyProfileFields({ company = {}, onChange }) {
  const handleChange = (e) => {
    const { name, value } = e.target;

    onChange?.({
      ...company,
      [name]: value,
    });
  };

  return (
    <section className="company-profile">
      <h3>Company Information</h3>

      <p className="company-profile-description">
        Enter the details about the lead's company.
      </p>

      <div className="company-profile-fields">
        <div className="company-profile-field">
          <label htmlFor="companyName">Company Name</label>
          <input
            id="companyName"
            name="companyName"
            type="text"
            placeholder="Enter company name"
            value={company.companyName || ""}
            onChange={handleChange}
          />
        </div>

        <div className="company-profile-field">
          <label htmlFor="companyLocation">Company Location</label>
          <input
            id="companyLocation"
            name="companyLocation"
            type="text"
            placeholder="Enter company location"
            value={company.companyLocation || ""}
            onChange={handleChange}
          />
        </div>

        <div className="company-profile-field">
          <label htmlFor="companySize">Company Size</label>
          <select 
            id="companySize"
            name="companySize"
            value={company.companySize || ""}
            onChange={handleChange}
          >
            <option value="">Select company size</option>
            <option value="1-10">1–10 employees</option>
            <option value="11-50">11–50 employees</option>
            <option value="51-200">51–200 employees</option>
            <option value="201-500">201–500 employees</option>
            <option value="501-1000">501–1000 employees</option>
            <option value="1000+">1000+ employees</option>
          </select>
        </div>

        <div className="company-profile-field">
          <label htmlFor="companyDescription">
            Company Description
          </label>
          <textarea
            id="companyDescription"
            name="companyDescription"
            placeholder="Describe the company..."
            rows={4}
            value={company.companyDescription || ""}
            onChange={handleChange}
          />
        </div>
      </div>
    </section>
  );
}

export default CompanyProfileFields;
