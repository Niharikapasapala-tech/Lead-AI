
import { useUser } from "@clerk/react";
import './UserAvatar.css'

/**
 * - With a `name` prop (e.g. lead rows): renders an initial-letter avatar.
 * - Without `name` (e.g. app header): renders the signed-in Clerk user's photo.
 */
export default function UserAvatar({ name, size = 32 }) {
  const { isLoaded, isSignedIn, user } = useUser();

  if (name !== undefined) {
    const initial = name?.trim()?.charAt(0)?.toUpperCase() || '?'

    return (
      <div
        className="user-avatar"
        style={{ width: size, height: size }}
        aria-label={name || 'Lead'}
      >
        <span className="avatar-initial">{initial}</span>
      </div>
    )
  }

  if (!isLoaded) {
    return <p>Loading user...</p>;
  }

  if (!isSignedIn) {
    return null;
  }

  return (
    <div className="user-avatar">
      <img
        src={user.imageUrl}
        alt="User profile"
        className="avatar-image"
        width={size}
        height={size}
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover' }}
      />
    </div>
  )
}
