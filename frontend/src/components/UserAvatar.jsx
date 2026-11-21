
import './UserAvatar.css'

export default function UserAvatar({ name, size = 40 }) {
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
