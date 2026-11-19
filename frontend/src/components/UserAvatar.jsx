import './UserAvatar.css'
import { useUser } from "@clerk/react";

export default function UserAvatar() {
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
      />

      <span>
        {user.fullName ||
          user.username ||
          user.primaryEmailAddress?.emailAddress}
      </span>
    </div>
  );
}
