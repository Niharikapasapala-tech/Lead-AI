
import { useUser } from "@clerk/react";

export default function UserAvatar({ size = 32 }) {
  const { isLoaded, isSignedIn, user } = useUser();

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
  );
}
