import { useUser, useClerk } from "@clerk/react";
import "./ProfilePage.css";

export default function ProfilePageUI() {
  const { user, isLoaded } = useUser();
  const { openUserProfile, signOut } = useClerk();

  if (!isLoaded) return <div style={{ padding: 40 }}>Loading...</div>;
  if (!user) return <div style={{ padding: 40 }}>No user</div>;

  const email = user.primaryEmailAddress?.emailAddress || "";
  const displayName = user.fullName || user.firstName || "Not set";
  const initial = (user.fullName || user.firstName || email || "U")
    .charAt(0)
    .toUpperCase();

  return (
    <div className="profile-page">
      <div className="profile-header">
        <p className="profile-eyebrow">ACCOUNT</p>
        <h1 className="profile-title">Profile</h1>
        <p className="profile-subtitle">Manage your account details.</p>
      </div>

      <div className="profile-card">
        <div className="profile-identity">
          <div className="profile-avatar">{initial}</div>
          <div>
            <p className="profile-identity-name">{displayName}</p>
            <p className="profile-identity-email">{email}</p>
          </div>
        </div>

        <div className="profile-field">
          <label className="profile-label">Name</label>
          <input className="profile-input" value={displayName} readOnly />
        </div>

        <div className="profile-field">
          <label className="profile-label">Email</label>
          <input className="profile-input" value={email} readOnly />
        </div>

        <div className="profile-actions">
          <button
            className="profile-btn profile-btn-secondary"
            onClick={() => openUserProfile()}
          >
            Change Password
          </button>
          <button
            className="profile-btn profile-btn-danger"
            onClick={() => signOut()}
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}