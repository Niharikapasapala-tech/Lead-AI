
function Profile({
  user,
  profile,
  fullName,
  phone,
  loading,
  saving,
  message,
  error,
  onFullNameChange,
  onPhoneChange,
  onSubmit,
}) {
  if (loading) {
    return (
      <section className="dash-panel profile-card">
        <h2>My Profile</h2>
        <p>Loading profile...</p>
      </section>
    )
  }

  const handlePhoneChange = (event) => {
    const numericValue = event.target.value.replace(/\D/g, '').slice(0, 10)
    onPhoneChange(numericValue)
  }

  return (
    <section
      className="dash-panel profile-card"
      aria-labelledby="profile-title"
    >
      <h2 id="profile-title">My Profile</h2>

      <div className="profile-details">
        {user?.imageUrl && (
          <img
            src={user.imageUrl}
            alt="User profile"
            className="profile-image"
          />
        )}

        <div>
          <h3>{profile?.full_name || user?.name || 'User'}</h3>
          <p>{user?.email || 'No email available'}</p>
          <p>
            <strong>User ID:</strong> {user?.id}
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="profile-form">
        <label htmlFor="profile-full-name">
          Full Name
        </label>

        <input
          id="profile-full-name"
          type="text"
          value={fullName}
          onChange={(event) => onFullNameChange(event.target.value)}
          required
        />

        <label htmlFor="profile-phone">
          Phone Number
        </label>

        <input
          id="profile-phone"
          type="tel"
          inputMode="numeric"
          pattern="[0-9]{10}"
          maxLength={10}
          minLength={10}
          value={phone}
          onChange={handlePhoneChange}
          placeholder="Enter 10-digit phone number"
          required
        />

        <label htmlFor="profile-email">
          Email Address
        </label>

        <input
          id="profile-email"
          type="email"
          value={user?.email || ''}
          disabled
        />

        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Changes'}
        </button>

        {message && (
          <p className="profile-success" role="status">
            {message}
          </p>
        )}

        {error && (
          <p className="profile-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}

export default Profile
