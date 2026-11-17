import './UserAvatar.css'

function UserAvatar({ name, size = 40 }) {
  const initials = name.split(" ").map(w => w[0]).join("").toUpperCase()

  return (
    <div className="user-avatar" style={{ width: size, height: size }}>
      {initials}
    </div>
  )
}

export default UserAvatar